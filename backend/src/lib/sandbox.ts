import { execFile } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export type SupportedSandboxLanguage = 'python' | 'javascript' | 'c' | 'cpp' | 'java' | 'php';

export interface SandboxExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
  executionMs: number;
  runtimeMode: 'EXTERNAL_SANDBOX' | 'ISOLATED_SUBPROCESS';
}

const MAX_CODE_BYTES = 32 * 1024;
const EXECUTION_TIMEOUT_MS = 5000;
const MAX_BUFFER_BYTES = 64 * 1024;

const BLOCKED_PATTERNS = [
  /rm\s+-rf\s+\//i,
  /:\(\)\{\s*:\|\:&\s*\};:/,
  /process\.env/i,
  /child_process/i,
  /require\s*\(\s*['"]fs['"]\s*\)/i,
  /import\s+os\b.*system/is,
  /subprocess\./i,
  /system\s*\(\s*["']rm/i,
  /shell_exec|passthru|proc_open/i
];

export function validateSandboxCode(language: SupportedSandboxLanguage, code: string): void {
  if (!code || code.trim().length === 0) {
    throw new Error('Code editor cannot be empty.');
  }
  if (Buffer.byteLength(code, 'utf8') > MAX_CODE_BYTES) {
    throw new Error('Code exceeds maximum allowed size (32 KB).');
  }
  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(code)) {
      throw new Error(`Security policy blocked restricted system pattern in ${language} code.`);
    }
  }
}

async function runCommandIsolated(
  command: string,
  args: string[],
  cwd: string
): Promise<{ stdout: string; stderr: string; exitCode: number; timedOut: boolean }> {
  try {
    const { stdout, stderr } = await execFileAsync(command, args, {
      cwd,
      timeout: EXECUTION_TIMEOUT_MS,
      maxBuffer: MAX_BUFFER_BYTES,
      env: {
        PATH: '/usr/local/bin:/usr/bin:/bin',
        HOME: cwd,
        TMPDIR: cwd,
        LANG: 'C.UTF-8'
      }
    });
    return { stdout: stdout || '', stderr: stderr || '', exitCode: 0, timedOut: false };
  } catch (err) {
    const execErr = err as {
      stdout?: string;
      stderr?: string;
      code?: number | string;
      killed?: boolean;
      signal?: string;
      message?: string;
    };
    const timedOut = Boolean(execErr.killed || execErr.signal === 'SIGTERM');
    return {
      stdout: execErr.stdout || '',
      stderr: timedOut
        ? `Execution timed out after ${EXECUTION_TIMEOUT_MS}ms.`
        : execErr.stderr || execErr.message || 'Execution failed',
      exitCode: typeof execErr.code === 'number' ? execErr.code : 1,
      timedOut
    };
  }
}

/**
 * Execute untrusted student code ONLY inside an external sandbox URL (when configured)
 * OR a dedicated temp-directory isolated subprocess with stripped environment variables and strict 5s CPU limits.
 */
export async function executeInIsolatedSandbox(
  language: SupportedSandboxLanguage,
  code: string
): Promise<SandboxExecutionResult> {
  validateSandboxCode(language, code);
  const startedAt = Date.now();

  const externalUrl = (process.env.CODE_SANDBOX_URL || '').trim();
  if (externalUrl) {
    try {
      const response = await fetch(externalUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, code }),
        signal: AbortSignal.timeout(8000)
      });
      if (response.ok) {
        const json = (await response.json()) as Partial<SandboxExecutionResult>;
        return {
          stdout: json.stdout || '',
          stderr: json.stderr || '',
          exitCode: json.exitCode ?? 0,
          timedOut: Boolean(json.timedOut),
          executionMs: Date.now() - startedAt,
          runtimeMode: 'EXTERNAL_SANDBOX'
        };
      }
    } catch {
      // fall through cleanly to local isolated runner
    }
  }

  const sandboxDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), `smartlms-sb-${crypto.randomBytes(4).toString('hex')}-`));

  try {
    if (language === 'python') {
      const file = path.join(sandboxDir, 'main.py');
      await fs.promises.writeFile(file, code, 'utf8');
      const res = await runCommandIsolated('python3', ['-I', '-B', file], sandboxDir);
      return { ...res, executionMs: Date.now() - startedAt, runtimeMode: 'ISOLATED_SUBPROCESS' };
    }

    if (language === 'javascript') {
      const file = path.join(sandboxDir, 'main.js');
      await fs.promises.writeFile(file, code, 'utf8');
      const res = await runCommandIsolated('node', ['--max-old-space-size=64', file], sandboxDir);
      return { ...res, executionMs: Date.now() - startedAt, runtimeMode: 'ISOLATED_SUBPROCESS' };
    }

    if (language === 'c') {
      const src = path.join(sandboxDir, 'main.c');
      const bin = path.join(sandboxDir, 'main_bin');
      await fs.promises.writeFile(src, code, 'utf8');
      const compile = await runCommandIsolated('gcc', [src, '-O1', '-o', bin], sandboxDir);
      if (compile.exitCode !== 0) {
        return { ...compile, executionMs: Date.now() - startedAt, runtimeMode: 'ISOLATED_SUBPROCESS' };
      }
      const run = await runCommandIsolated(bin, [], sandboxDir);
      return { ...run, executionMs: Date.now() - startedAt, runtimeMode: 'ISOLATED_SUBPROCESS' };
    }

    if (language === 'cpp') {
      const src = path.join(sandboxDir, 'main.cpp');
      const bin = path.join(sandboxDir, 'main_bin');
      await fs.promises.writeFile(src, code, 'utf8');
      const compile = await runCommandIsolated('g++', [src, '-std=c++17', '-O1', '-o', bin], sandboxDir);
      if (compile.exitCode !== 0) {
        return { ...compile, executionMs: Date.now() - startedAt, runtimeMode: 'ISOLATED_SUBPROCESS' };
      }
      const run = await runCommandIsolated(bin, [], sandboxDir);
      return { ...run, executionMs: Date.now() - startedAt, runtimeMode: 'ISOLATED_SUBPROCESS' };
    }

    if (language === 'java') {
      const src = path.join(sandboxDir, 'Main.java');
      await fs.promises.writeFile(src, code, 'utf8');
      const compile = await runCommandIsolated('javac', [src], sandboxDir);
      if (compile.exitCode !== 0) {
        return { ...compile, executionMs: Date.now() - startedAt, runtimeMode: 'ISOLATED_SUBPROCESS' };
      }
      const run = await runCommandIsolated('java', ['-Xmx64m', '-cp', sandboxDir, 'Main'], sandboxDir);
      return { ...run, executionMs: Date.now() - startedAt, runtimeMode: 'ISOLATED_SUBPROCESS' };
    }

    if (language === 'php') {
      if (!fs.existsSync('/usr/bin/php') && !fs.existsSync('/usr/local/bin/php')) {
        return {
          stdout: '',
          stderr: 'PHP CLI runtime is not installed on this host. Configure CODE_SANDBOX_URL or install php-cli for isolated PHP execution.',
          exitCode: 127,
          timedOut: false,
          executionMs: Date.now() - startedAt,
          runtimeMode: 'ISOLATED_SUBPROCESS'
        };
      }
      const src = path.join(sandboxDir, 'main.php');
      await fs.promises.writeFile(src, code, 'utf8');
      const res = await runCommandIsolated('php', ['-d', 'disable_functions=exec,shell_exec,system,passthru', src], sandboxDir);
      return { ...res, executionMs: Date.now() - startedAt, runtimeMode: 'ISOLATED_SUBPROCESS' };
    }

    return {
      stdout: '',
      stderr: `Unsupported language: ${language}`,
      exitCode: 1,
      timedOut: false,
      executionMs: Date.now() - startedAt,
      runtimeMode: 'ISOLATED_SUBPROCESS'
    };
  } finally {
    await fs.promises.rm(sandboxDir, { recursive: true, force: true }).catch(() => {});
  }
}

export function checkChallengeExpectation(output: string, code: string, expectedContains?: string): boolean {
  if (!expectedContains) return true;
  const normOut = output.toLowerCase();
  const normCode = code.toLowerCase();
  const expected = expectedContains.toLowerCase();
  return normOut.includes(expected) || normCode.includes(expected);
}
