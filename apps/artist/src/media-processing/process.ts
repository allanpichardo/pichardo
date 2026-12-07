import {spawn} from 'node:child_process';

const children = new Set<ReturnType<typeof spawn>>();
let stopped = false;
export function stopMediaProcesses() {
  stopped = true;
  for (const child of children) child.kill('SIGKILL');
}
let workerGuard: (() => Promise<void>) | undefined;
export function setWorkerGuard(guard: () => Promise<void>) {
  workerGuard = guard;
}
export async function assertWorkerActive() {
  if (workerGuard) await workerGuard();
  if (stopped) throw new Error('Media worker has stopped.');
}
export async function runProcess(
  command: string,
  args: string[],
  timeout = 60 * 60 * 1000,
  onStdoutLine?: (line: string) => void,
): Promise<string> {
  await assertWorkerActive();
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {stdio: ['ignore', 'pipe', 'pipe']});
    children.add(child);
    let output = '';
    let lineBuffer = '';
    let error = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), timeout);
    child.stdout.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      if (!onStdoutLine && output.length < 2_000_000) output += text;
      if (onStdoutLine) {
        lineBuffer += text;
        const lines = lineBuffer.split(/\r?\n/);
        lineBuffer = lines.pop() ?? '';
        for (const line of lines) onStdoutLine(line);
      }
    });
    child.stderr.on('data', (chunk: Buffer) => {
      error = (error + chunk.toString()).slice(-8000);
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      children.delete(child);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      children.delete(child);
      if (onStdoutLine && lineBuffer) onStdoutLine(lineBuffer);
      if (code === 0) resolve(output);
      else
        reject(
          new Error(`${command} failed (${code ?? 'terminated'}): ${error}`),
        );
    });
  });
}
