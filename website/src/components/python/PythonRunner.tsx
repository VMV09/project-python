import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { LoaderCircle, Play, RotateCcw, Square } from 'lucide-react';
import type { PythonStream, WorkerResponse } from './protocol';
import './python-runner.css';

const MonacoCodeEditor = lazy(() => import('./MonacoCodeEditor'));

type RunStatus = 'idle' | 'loading' | 'running' | 'complete' | 'stopped' | 'timeout' | 'error';
type OutputChunk = { stream: PythonStream; text: string };

export type PythonRunnerProps = {
  initialCode: string;
  storageKey?: string;
  readOnly?: boolean;
  filename?: string;
  timeoutMs?: number;
  maxOutputChars?: number;
  theme?: 'dark' | 'light';
  presentation?: 'concept' | 'standard';
};

function documentTheme(): 'dark' | 'light' {
  if (typeof document === 'undefined') return 'dark';
  const root = document.documentElement;
  return root.dataset.theme === 'light' || root.classList.contains('light') ? 'light' : 'dark';
}

export function PythonRunner({
  initialCode,
  storageKey,
  readOnly = false,
  filename = 'main.py',
  timeoutMs = 10_000,
  maxOutputChars = 20_000,
  theme,
  presentation = 'standard',
}: PythonRunnerProps) {
  const [code, setCode] = useState(initialCode);
  const [status, setStatus] = useState<RunStatus>('idle');
  const [output, setOutput] = useState<OutputChunk[]>([]);
  const [message, setMessage] = useState('');
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [activeTheme, setActiveTheme] = useState<'dark' | 'light'>(theme ?? 'dark');
  const [mounted, setMounted] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const activeRunRef = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const pendingOutputRef = useRef<OutputChunk[]>([]);
  const frameRef = useRef<number | null>(null);
  const runStartedRef = useRef(0);

  const flushOutput = useCallback(() => {
    frameRef.current = null;
    const queued = pendingOutputRef.current.splice(0);
    if (queued.length) setOutput((previous) => [...previous, ...queued]);
  }, []);

  const queueOutput = useCallback((chunk: OutputChunk) => {
    pendingOutputRef.current.push(chunk);
    if (frameRef.current === null) frameRef.current = requestAnimationFrame(flushOutput);
  }, [flushOutput]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  const terminateWorker = useCallback(() => {
    clearTimer();
    workerRef.current?.terminate();
    workerRef.current = null;
    activeRunRef.current = null;
  }, [clearTimer]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (readOnly || !storageKey) {
      setCode(initialCode);
      return;
    }
    try {
      setCode(localStorage.getItem(`project-python:code:${storageKey}`) ?? initialCode);
    } catch {
      setCode(initialCode);
    }
  }, [initialCode, readOnly, storageKey]);

  useEffect(() => {
    if (readOnly || !storageKey) return;
    const saveTimer = window.setTimeout(() => {
      try {
        localStorage.setItem(`project-python:code:${storageKey}`, code);
      } catch {
        // Private browsing and storage quota restrictions must not block editing.
      }
    }, 250);
    return () => window.clearTimeout(saveTimer);
  }, [code, readOnly, storageKey]);

  useEffect(() => {
    if (theme) {
      setActiveTheme(theme);
      return;
    }
    const updateTheme = () => setActiveTheme(documentTheme());
    updateTheme();
    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    return () => observer.disconnect();
  }, [theme]);

  useEffect(() => () => {
    terminateWorker();
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
  }, [terminateWorker]);

  const stop = useCallback(() => {
    if (activeRunRef.current === null) return;
    terminateWorker();
    setDurationMs(performance.now() - runStartedRef.current);
    setStatus('stopped');
    setMessage('Execution stopped. A fresh Python runtime will start on the next run.');
  }, [terminateWorker]);

  const run = useCallback(() => {
    if (activeRunRef.current !== null) return;
    const id = crypto.randomUUID();
    activeRunRef.current = id;
    setOutput([]);
    pendingOutputRef.current = [];
    setMessage('');
    setDurationMs(null);
    setStatus('loading');
    runStartedRef.current = performance.now();

    const worker = workerRef.current ?? new Worker(new URL('../../workers/pyodide.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;

    const fail = (text: string, nextStatus: RunStatus = 'error') => {
      terminateWorker();
      setStatus(nextStatus);
      setMessage(text);
      setDurationMs(performance.now() - runStartedRef.current);
    };

    worker.onerror = (event) => {
      event.preventDefault();
      fail(event.message || 'Python worker failed to load.');
    };
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const response = event.data;
      if (response.id !== activeRunRef.current) return;
      switch (response.type) {
        case 'loading':
          setStatus('loading');
          break;
        case 'ready':
          clearTimer();
          setStatus('running');
          runStartedRef.current = performance.now();
          timerRef.current = window.setTimeout(
            () => fail(`Execution exceeded the ${Math.round(Math.min(Math.max(timeoutMs, 1_000), 60_000) / 1_000)} second limit.`, 'timeout'),
            Math.min(Math.max(timeoutMs, 1_000), 60_000),
          );
          break;
        case 'output':
          queueOutput({ stream: response.stream, text: response.text });
          break;
        case 'output-limit':
          fail(`Output reached the ${Math.min(Math.max(maxOutputChars, 1_000), 100_000).toLocaleString()} character limit.`, 'stopped');
          break;
        case 'complete':
          clearTimer();
          activeRunRef.current = null;
          setStatus('complete');
          setDurationMs(response.durationMs);
          break;
        case 'error':
          clearTimer();
          activeRunRef.current = null;
          if (response.durationMs === undefined) terminateWorker();
          setStatus('error');
          setMessage(response.message);
          setDurationMs(response.durationMs ?? null);
          break;
      }
    };

    timerRef.current = window.setTimeout(() => fail('Python runtime could not start within 90 seconds.'), 90_000);
    worker.postMessage({ type: 'run', id, code, maxOutputChars });
  }, [clearTimer, code, maxOutputChars, queueOutput, terminateWorker, timeoutMs]);

  const reset = () => {
    if (activeRunRef.current !== null) terminateWorker();
    setCode(initialCode);
    setOutput([]);
    pendingOutputRef.current = [];
    setMessage('');
    setDurationMs(null);
    setStatus('idle');
    if (storageKey && !readOnly) {
      try { localStorage.removeItem(`project-python:code:${storageKey}`); } catch { /* Storage may be unavailable. */ }
    }
  };

  const busy = status === 'loading' || status === 'running';
  const statusText = status === 'loading' ? 'Starting Python…' : status === 'running' ? 'Running…' : status === 'idle' ? 'Ready' : status === 'complete' ? 'Finished' : status === 'timeout' ? 'Timed out' : status === 'stopped' ? 'Stopped' : 'Error';

  return (
    <section className="python-runner" data-theme={activeTheme} aria-label="Browser Python editor">
      <div className="python-runner__toolbar">
        <div className="python-runner__file"><span className="python-runner__file-dot" />{filename}</div>
        <div className="python-runner__actions">
          <span className="python-runner__shortcut" aria-hidden="true">⌘ / Ctrl + Enter</span>
          <button type="button" className="python-runner__button python-runner__button--quiet" onClick={reset} aria-label="Reset code and output"><RotateCcw size={14} />Reset</button>
          <button type="button" className="python-runner__button python-runner__button--stop" onClick={stop} disabled={!busy} aria-label="Stop Python execution"><Square size={13} />Stop</button>
          <button type="button" className="python-runner__button python-runner__button--run" onClick={run} disabled={busy} aria-label="Run Python code">
            {busy ? <LoaderCircle size={14} className="python-runner__spinner" /> : <Play size={14} fill="currentColor" />}
            {busy ? 'Running' : 'Run code'}
          </button>
        </div>
      </div>
      <div className="python-runner__editor" aria-label="Python source code">
        {mounted ? <Suspense fallback={<div className="python-runner__editor-loading">Loading editor…</div>}>
          <MonacoCodeEditor value={code} onChange={setCode} onRun={run} readOnly={readOnly} theme={activeTheme} filename={filename} presentation={presentation} />
        </Suspense> : <div className="python-runner__editor-loading">Loading editor…</div>}
      </div>
      <div className="python-runner__terminal">
        <div className="python-runner__terminal-head"><span>OUTPUT</span><span className="python-runner__status" data-status={status}>{statusText}{durationMs !== null ? ` · ${(durationMs / 1_000).toFixed(2)}s` : ''}</span></div>
        <div className="python-runner__terminal-body" role="log" aria-live="polite" aria-label="Python terminal output">
          {output.length === 0 && !message ? <span className="python-runner__empty">Run the code to see its output.</span> : null}
          {output.map((chunk, index) => <span key={index} className={chunk.stream === 'stderr' ? 'python-runner__stderr' : undefined}>{chunk.text}</span>)}
          {message ? <span className="python-runner__message">{message}\n</span> : null}
        </div>
      </div>
    </section>
  );
}

export default PythonRunner;
