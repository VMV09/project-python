export type PythonStream = 'stdout' | 'stderr';

export type RunRequest = {
  type: 'run';
  id: string;
  code: string;
  maxOutputChars: number;
};

export type WorkerResponse =
  | { type: 'loading' | 'ready'; id: string }
  | { type: 'output'; id: string; stream: PythonStream; text: string }
  | { type: 'output-limit'; id: string }
  | { type: 'complete'; id: string; durationMs: number }
  | { type: 'error'; id: string; message: string; durationMs?: number };
