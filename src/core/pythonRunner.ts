import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import {
  PYTHON_PRACTICE_LIMITS,
  validatePythonPracticeInput,
  type PythonRunResult,
} from './pythonPractice';

const PYTHON_SANDBOX_CORE = `
import ast
import builtins
import io
import sys
import traceback

try:
    import resource
except ImportError:
    resource = None

ALLOWED_MODULES = {
    "bisect",
    "collections",
    "copy",
    "dataclasses",
    "datetime",
    "decimal",
    "enum",
    "fractions",
    "functools",
    "heapq",
    "itertools",
    "json",
    "math",
    "random",
    "re",
    "statistics",
    "string",
    "typing",
}

BLOCKED_DUNDERS = {
    "__builtins__",
    "__class__",
    "__bases__",
    "__subclasses__",
    "__mro__",
    "__globals__",
    "__code__",
    "__closure__",
    "__dict__",
    "__import__",
    "__loader__",
    "__spec__",
}

BLOCKED_CALLS = {
    "__import__",
    "breakpoint",
    "compile",
    "delattr",
    "eval",
    "exec",
    "getattr",
    "globals",
    "locals",
    "open",
    "setattr",
    "vars",
}

class SandboxSecurityError(Exception):
    pass

def _validate_ast(source: str) -> ast.Module:
    tree = ast.parse(source, filename="<practice.py>", mode="exec")
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                root = alias.name.split(".")[0]
                if root not in ALLOWED_MODULES:
                    raise SandboxSecurityError(
                        f"Import '{root}' is disabled in Python Lab. Allowed modules include math, random, collections, itertools, functools, re, json, datetime, statistics, heapq, bisect, string."
                    )
        elif isinstance(node, ast.ImportFrom):
            root = (node.module or "").split(".")[0]
            if root not in ALLOWED_MODULES:
                raise SandboxSecurityError(
                    f"Import '{root}' is disabled in Python Lab. Allowed modules include math, random, collections, itertools, functools, re, json, datetime, statistics, heapq, bisect, string."
                )
        elif isinstance(node, ast.Attribute):
            if node.attr in BLOCKED_DUNDERS:
                raise SandboxSecurityError(
                    f"Access to internal attribute '{node.attr}' is disabled in Python Lab."
                )
        elif isinstance(node, ast.Name):
            if node.id in BLOCKED_DUNDERS or node.id in BLOCKED_CALLS:
                if isinstance(node.ctx, ast.Load):
                    raise SandboxSecurityError(
                        f"Built-in '{node.id}' is disabled in Python Lab."
                    )
    return tree

def _safe_import(name, globals=None, locals=None, fromlist=(), level=0):
    root = str(name).split(".")[0]
    if level != 0 or root not in ALLOWED_MODULES:
        raise ImportError(f"Module '{root}' is not enabled in Python Lab.")
    return builtins.__import__(name, globals, locals, fromlist, level)

def _clean_traceback(raw_tb: str) -> str:
    lines = raw_tb.splitlines()
    cleaned = [
        line
        for line in lines
        if "harness" not in line
        and 'File "<string>"' not in line
        and 'File "<exec>"' not in line
        and "in run_sandboxed" not in line
    ]
    return "\\n".join(cleaned) if cleaned else raw_tb

def _apply_limits():
    if resource is None:
        return
    try:
        resource.setrlimit(resource.RLIMIT_CPU, (2, 2))
    except Exception:
        pass
    try:
        resource.setrlimit(resource.RLIMIT_FSIZE, (0, 0))
    except Exception:
        pass

def run_sandboxed(code: str, user_stdin: str) -> int:
    _apply_limits()

    try:
        tree = _validate_ast(code)
    except SyntaxError:
        print(_clean_traceback(traceback.format_exc(limit=4)), file=sys.stderr)
        return 1
    except SandboxSecurityError as exc:
        print(f"SecurityError: {exc}", file=sys.stderr)
        return 2

    safe_builtins = {}
    for name in dir(builtins):
        if name.startswith("_") or name in BLOCKED_CALLS or name in ("exit", "quit", "help", "copyright", "credits", "license"):
            continue
        safe_builtins[name] = getattr(builtins, name)
    safe_builtins["__import__"] = _safe_import
    safe_builtins["__build_class__"] = builtins.__build_class__

    stdin_stream = io.StringIO(user_stdin)
    def _safe_input(prompt=""):
        if prompt:
            print(prompt, end="", flush=True)
        line = stdin_stream.readline()
        if line == "":
            raise EOFError("EOF when reading a line (add lines in Program Input)")
        return line.rstrip("\\r\\n")

    safe_builtins["input"] = _safe_input

    env_globals = {
        "__name__": "__main__",
        "__builtins__": safe_builtins,
    }

    try:
        compiled = compile(tree, "<practice.py>", "exec")
        exec(compiled, env_globals, env_globals)
        return 0
    except SystemExit as exc:
        return exc.code if isinstance(exc.code, int) else 0
    except Exception:
        print(_clean_traceback(traceback.format_exc()), file=sys.stderr)
        return 1
`.trim();

const NATIVE_PYTHON_HARNESS = `
import json
${PYTHON_SANDBOX_CORE}

def main():
    raw = sys.stdin.read()
    payload = json.loads(raw)
    code = payload["code"]
    user_stdin = payload.get("stdin", "")
    sys.exit(run_sandboxed(code, user_stdin))

if __name__ == "__main__":
    main()
`.trim();

const PYODIDE_WORKER_SCRIPT = `
const { parentPort, workerData } = require('node:worker_threads');

let pyodideReadyPromise = null;

async function ensurePyodide() {
  if (!pyodideReadyPromise) {
    pyodideReadyPromise = (async () => {
      const { loadPyodide } = await import(workerData.pyodideModuleUrl);
      const py = await loadPyodide({ indexURL: workerData.pyodideIndexUrl });
      py.runPython(workerData.sandboxCore);
      return py;
    })();
  }
  return pyodideReadyPromise;
}

parentPort.on('message', async (msg) => {
  if (!msg || msg.type !== 'run') return;
  try {
    const py = await ensurePyodide();
    parentPort.postMessage({ type: 'started', id: msg.id });

    const decoder = new TextDecoder();
    py.setStdout({
      write: (buf) => {
        const text = decoder.decode(buf, { stream: true });
        if (text) {
          parentPort.postMessage({ type: 'stdout', id: msg.id, data: text });
        }
        return buf.length;
      },
    });
    py.setStderr({
      write: (buf) => {
        const text = decoder.decode(buf, { stream: true });
        if (text) {
          parentPort.postMessage({ type: 'stderr', id: msg.id, data: text });
        }
        return buf.length;
      },
    });

    py.globals.set('__cx_code__', msg.code);
    py.globals.set('__cx_stdin__', msg.stdin);
    const exitCode = py.runPython('int(run_sandboxed(__cx_code__, __cx_stdin__))');
    try {
      py.globals.delete('__cx_code__');
      py.globals.delete('__cx_stdin__');
    } catch {
      // Ignore cleanup failures
    }

    const tailOut = decoder.decode();
    if (tailOut) {
      parentPort.postMessage({ type: 'stdout', id: msg.id, data: tailOut });
    }
    parentPort.postMessage({ type: 'done', id: msg.id, exitCode: Number(exitCode) || 0 });
  } catch (err) {
    parentPort.postMessage({
      type: 'error',
      id: msg.id,
      error: err && err.message ? err.message : String(err),
    });
  }
});

ensurePyodide()
  .then(() => {
    parentPort.postMessage({ type: 'ready' });
  })
  .catch((err) => {
    parentPort.postMessage({
      type: 'init-error',
      error: err && err.message ? err.message : String(err),
    });
  });
`;

export interface RunPythonPracticeOptions {
  runtime?: 'auto' | 'native' | 'pyodide';
}

function appendWithCap(current: string, chunk: Buffer, maxBytes: number): { value: string; truncated: boolean } {
  const remaining = maxBytes - Buffer.byteLength(current, 'utf8');
  if (remaining <= 0) {
    return { value: current, truncated: true };
  }
  if (chunk.byteLength <= remaining) {
    return { value: current + chunk.toString('utf8'), truncated: false };
  }
  return {
    value: current + chunk.subarray(0, remaining).toString('utf8'),
    truncated: true,
  };
}

function isExecutableFile(candidate: string): boolean {
  try {
    fs.accessSync(candidate, fs.constants.X_OK);
    return fs.statSync(candidate).isFile();
  } catch {
    return false;
  }
}

export function resolvePythonBinary(): string | null {
  const candidates: string[] = [];
  if (process.env.PYTHON_BIN?.trim()) {
    candidates.push(process.env.PYTHON_BIN.trim());
  }
  candidates.push('/usr/bin/python3', '/usr/local/bin/python3', '/opt/homebrew/bin/python3');

  const pathEnv = process.env.PATH || '';
  for (const dir of pathEnv.split(path.delimiter)) {
    if (!dir) continue;
    candidates.push(path.join(dir, 'python3'));
  }

  for (const candidate of candidates) {
    if (isExecutableFile(candidate)) {
      return candidate;
    }
  }
  return null;
}

let cachedPyodideWorker: Worker | null = null;
let pyodideQueue: Promise<unknown> = Promise.resolve();
let pyodideRequestSeq = 0;

function resolvePyodideAssetUrls(): { pyodideModuleUrl: string; pyodideIndexUrl: string } {
  const req = createRequire(path.resolve(process.cwd(), 'package.json'));
  const pyodideEntryPath = req.resolve('pyodide');
  const pyodideDir = path.dirname(pyodideEntryPath);
  const mjsPath = path.join(pyodideDir, 'pyodide.mjs');
  return {
    pyodideModuleUrl: pathToFileURL(fs.existsSync(mjsPath) ? mjsPath : pyodideEntryPath).href,
    pyodideIndexUrl: `${pyodideDir}${path.sep}`,
  };
}

function getOrCreatePyodideWorker(): Worker {
  if (cachedPyodideWorker) {
    return cachedPyodideWorker;
  }
  const { pyodideModuleUrl, pyodideIndexUrl } = resolvePyodideAssetUrls();
  const worker = new Worker(PYODIDE_WORKER_SCRIPT, {
    eval: true,
    workerData: {
      pyodideModuleUrl,
      pyodideIndexUrl,
      sandboxCore: PYTHON_SANDBOX_CORE,
    },
  });
  worker.once('exit', () => {
    if (cachedPyodideWorker === worker) {
      cachedPyodideWorker = null;
    }
  });
  cachedPyodideWorker = worker;
  return worker;
}

function runSingleInPyodideWorker(
  code: string,
  stdin: string,
  timeoutMs: number,
): Promise<PythonRunResult> {
  return new Promise<PythonRunResult>((resolve) => {
    let worker: Worker;
    try {
      worker = getOrCreatePyodideWorker();
    } catch (err) {
      resolve({
        ok: false,
        stdout: '',
        stderr: err instanceof Error ? err.message : 'Unable to start Python WebAssembly runtime.',
        exitCode: 1,
        timedOut: false,
        truncated: false,
        durationMs: 0,
      });
      return;
    }

    worker.ref();
    const requestId = ++pyodideRequestSeq;
    let execStartMs = Date.now();
    let stdout = '';
    let stderr = '';
    let truncated = false;
    let timedOut = false;
    let settled = false;
    let execTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = (terminateWorker: boolean) => {
      if (execTimer) {
        clearTimeout(execTimer);
        execTimer = null;
      }
      worker.off('message', onMessage);
      worker.off('error', onWorkerError);
      worker.off('exit', onWorkerExit);
      if (terminateWorker) {
        if (cachedPyodideWorker === worker) {
          cachedPyodideWorker = null;
        }
        void worker.terminate();
      } else {
        worker.unref();
      }
    };

    const finish = (exitCode: number | null, terminateWorker: boolean, extraErr?: string) => {
      if (settled) return;
      settled = true;
      cleanup(terminateWorker);

      const durationMs = Math.max(1, Date.now() - execStartMs);
      let finalStderr = stderr.trimEnd();
      if (extraErr) {
        finalStderr = finalStderr ? `${finalStderr}\n${extraErr}` : extraErr;
      }
      if (timedOut) {
        const timeoutMsg = `TimeoutError: Execution stopped after ${(timeoutMs / 1000).toFixed(1)}s (check for infinite loops).`;
        finalStderr = finalStderr ? `${finalStderr}\n${timeoutMsg}` : timeoutMsg;
      } else if (truncated) {
        const truncMsg = 'OutputTruncated: Output exceeded 32 KB limit.';
        finalStderr = finalStderr ? `${finalStderr}\n${truncMsg}` : truncMsg;
      }

      resolve({
        ok: !timedOut && !truncated && !extraErr && exitCode === 0,
        stdout: stdout.replace(/\r\n/g, '\n'),
        stderr: finalStderr,
        exitCode,
        timedOut,
        truncated,
        durationMs,
      });
    };

    const startTimeoutCountdown = () => {
      execStartMs = Date.now();
      if (execTimer) clearTimeout(execTimer);
      execTimer = setTimeout(() => {
        timedOut = true;
        finish(1, true);
      }, timeoutMs);
    };

    const onMessage = (msg: {
      type?: string;
      id?: number;
      data?: string;
      exitCode?: number;
      error?: string;
    }) => {
      if (!msg) return;
      if (msg.type === 'init-error') {
        finish(1, true, msg.error || 'Failed to initialize Python runtime.');
        return;
      }
      if (msg.id !== requestId) return;

      if (msg.type === 'started') {
        startTimeoutCountdown();
        return;
      }

      if (msg.type === 'stdout' && typeof msg.data === 'string') {
        const next = appendWithCap(
          stdout,
          Buffer.from(msg.data, 'utf8'),
          PYTHON_PRACTICE_LIMITS.maxOutputBytes,
        );
        stdout = next.value;
        if (next.truncated) {
          truncated = true;
          finish(1, true);
        }
        return;
      }

      if (msg.type === 'stderr' && typeof msg.data === 'string') {
        const next = appendWithCap(
          stderr,
          Buffer.from(msg.data, 'utf8'),
          PYTHON_PRACTICE_LIMITS.maxOutputBytes,
        );
        stderr = next.value;
        if (next.truncated) {
          truncated = true;
          finish(1, true);
        }
        return;
      }

      if (msg.type === 'done') {
        finish(typeof msg.exitCode === 'number' ? msg.exitCode : 0, false);
        return;
      }

      if (msg.type === 'error') {
        finish(1, true, msg.error || 'Python execution error.');
      }
    };

    const onWorkerError = (err: Error) => {
      finish(1, true, err.message || 'Python worker error.');
    };

    const onWorkerExit = (exitCode: number) => {
      finish(exitCode, false, exitCode !== 0 ? 'Python runtime exited unexpectedly.' : undefined);
    };

    worker.on('message', onMessage);
    worker.on('error', onWorkerError);
    worker.on('exit', onWorkerExit);
    worker.postMessage({ type: 'run', id: requestId, code, stdin });
  });
}

export function runPythonWithPyodideWorker(
  code: string,
  stdin = '',
  timeoutMs: number = PYTHON_PRACTICE_LIMITS.timeoutMs,
): Promise<PythonRunResult> {
  const runTask = () => runSingleInPyodideWorker(code, stdin, timeoutMs);
  const queued = pyodideQueue.then(runTask, runTask);
  pyodideQueue = queued.then(
    () => undefined,
    () => undefined,
  );
  return queued;
}

async function runPythonWithNativeBinary(
  pythonBin: string,
  code: string,
  stdin: string,
  timeoutMs: number,
): Promise<{ result: PythonRunResult; missingBinary: boolean }> {
  const sandboxDir = fs.mkdtempSync(path.join(os.tmpdir(), 'codexbase-py-'));
  const startMs = Date.now();

  try {
    return await new Promise<{ result: PythonRunResult; missingBinary: boolean }>((resolve) => {
      const child = spawn(pythonBin, ['-I', '-B', '-E', '-s', '-c', NATIVE_PYTHON_HARNESS], {
        cwd: sandboxDir,
        env: {},
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';
      let truncated = false;
      let timedOut = false;
      let settled = false;

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill('SIGKILL');
      }, timeoutMs);

      child.stdout.on('data', (chunk: Buffer) => {
        const next = appendWithCap(stdout, chunk, PYTHON_PRACTICE_LIMITS.maxOutputBytes);
        stdout = next.value;
        if (next.truncated) {
          truncated = true;
          child.kill('SIGKILL');
        }
      });

      child.stderr.on('data', (chunk: Buffer) => {
        const next = appendWithCap(stderr, chunk, PYTHON_PRACTICE_LIMITS.maxOutputBytes);
        stderr = next.value;
        if (next.truncated) {
          truncated = true;
          child.kill('SIGKILL');
        }
      });

      child.on('error', (err: NodeJS.ErrnoException) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          missingBinary: err.code === 'ENOENT',
          result: {
            ok: false,
            stdout,
            stderr: err.message || 'Python runtime unavailable.',
            exitCode: 1,
            timedOut: false,
            truncated,
            durationMs: Date.now() - startMs,
          },
        });
      });

      child.on('close', (exitCode) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const durationMs = Math.max(1, Date.now() - startMs);
        let finalStderr = stderr.trimEnd();
        if (timedOut) {
          const timeoutMsg = `TimeoutError: Execution stopped after ${(timeoutMs / 1000).toFixed(1)}s (check for infinite loops).`;
          finalStderr = finalStderr ? `${finalStderr}\n${timeoutMsg}` : timeoutMsg;
        } else if (truncated) {
          const truncMsg = 'OutputTruncated: Output exceeded 32 KB limit.';
          finalStderr = finalStderr ? `${finalStderr}\n${truncMsg}` : truncMsg;
        }
        resolve({
          missingBinary: false,
          result: {
            ok: !timedOut && !truncated && exitCode === 0,
            stdout: stdout.replace(/\r\n/g, '\n'),
            stderr: finalStderr,
            exitCode,
            timedOut,
            truncated,
            durationMs,
          },
        });
      });

      child.stdin.write(JSON.stringify({ code, stdin }));
      child.stdin.end();
    });
  } finally {
    fs.rmSync(sandboxDir, { recursive: true, force: true });
  }
}

export async function runPythonPracticeCode(
  code: string,
  stdin = '',
  timeoutMs: number = PYTHON_PRACTICE_LIMITS.timeoutMs,
  options?: RunPythonPracticeOptions,
): Promise<PythonRunResult> {
  const checked = validatePythonPracticeInput({ code, stdin });
  if (!checked.ok) {
    return {
      ok: false,
      stdout: '',
      stderr: checked.error,
      exitCode: 1,
      timedOut: false,
      truncated: false,
      durationMs: 0,
      blockedReason: checked.error,
    };
  }

  const runtime = options?.runtime ?? 'auto';
  if (runtime === 'pyodide') {
    return runPythonWithPyodideWorker(checked.code, checked.stdin, timeoutMs);
  }

  const pythonBin = resolvePythonBinary();
  if (pythonBin) {
    const nativeOutcome = await runPythonWithNativeBinary(
      pythonBin,
      checked.code,
      checked.stdin,
      timeoutMs,
    );
    if (!nativeOutcome.missingBinary || runtime === 'native') {
      return nativeOutcome.result;
    }
  } else if (runtime === 'native') {
    return {
      ok: false,
      stdout: '',
      stderr: 'Native python3 executable not found.',
      exitCode: 1,
      timedOut: false,
      truncated: false,
      durationMs: 0,
    };
  }

  return runPythonWithPyodideWorker(checked.code, checked.stdin, timeoutMs);
}
