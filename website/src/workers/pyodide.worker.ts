import { loadPyodide } from 'pyodide';
import type { RunRequest, WorkerResponse, PythonStream } from '../components/python/protocol';

const workerScope = self as unknown as {
  location: { origin: string };
  postMessage: (message: WorkerResponse) => void;
  onmessage: ((event: MessageEvent<RunRequest>) => void) | null;
};
let runtimePromise: ReturnType<typeof loadPyodide> | undefined;
const postMessage = workerScope.postMessage.bind(workerScope);

function send(message: WorkerResponse): void {
  postMessage(message);
}

function getRuntime() {
  if (!runtimePromise) {
    // BASE_URL is set by Astro/Vite and includes the GitHub Pages repository path.
    const indexURL = new URL(`${import.meta.env.BASE_URL}pyodide/`, workerScope.location.origin).href;
    runtimePromise = loadPyodide({ indexURL });
  }
  return runtimePromise;
}

workerScope.onmessage = async (event: MessageEvent<RunRequest>) => {
  const request = event.data;
  if (request?.type !== 'run') return;

  const { id, code } = request;
  const maxOutputChars = Math.min(Math.max(request.maxOutputChars || 20_000, 1_000), 100_000);
  send({ type: 'loading', id });

  let runtime: Awaited<ReturnType<typeof loadPyodide>>;
  try {
    runtime = await getRuntime();
  } catch (error) {
    send({ type: 'error', id, message: `Python could not start: ${error instanceof Error ? error.message : String(error)}` });
    return;
  }

  let remaining = maxOutputChars;
  let reachedLimit = false;
  const emit = (stream: PythonStream, text: string) => {
    if (reachedLimit) return;
    const chunk = `${text}\n`;
    if (chunk.length > remaining) {
      if (remaining > 0) send({ type: 'output', id, stream, text: chunk.slice(0, remaining) });
      remaining = 0;
      reachedLimit = true;
      send({ type: 'output-limit', id });
      return;
    }
    remaining -= chunk.length;
    send({ type: 'output', id, stream, text: chunk });
  };

  runtime.setStdout({ batched: (text: string) => emit('stdout', text) });
  runtime.setStderr({ batched: (text: string) => emit('stderr', text) });
  // input() cannot open a browser prompt or leave a suspended worker behind.
  runtime.setStdin({ error: true });
  send({ type: 'ready', id });

  const startedAt = performance.now();
  const dictionary = runtime.globals.get('dict');
  const globals = dictionary();
  dictionary.destroy();
  try {
    const result = await runtime.runPythonAsync(code, { globals });
    if (result && typeof result === 'object' && 'destroy' in result) {
      (result as { destroy: () => void }).destroy();
    }
    send({ type: 'complete', id, durationMs: performance.now() - startedAt });
  } catch (error) {
    send({
      type: 'error',
      id,
      message: error instanceof Error ? error.message : String(error),
      durationMs: performance.now() - startedAt,
    });
  } finally {
    globals.destroy();
  }
};
