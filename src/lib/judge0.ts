'use server';

import { execFile } from 'child_process';
import { mkdtemp, writeFile, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export interface Judge0Result {
  stdout: string | null;
  stderr: string | null;
  compile_output: string | null;
  message: string | null;
  status: {
    id: number;
    description: string;
  };
}

const TIMEOUT_MS = 10000;

async function runCmd(
  cmd: string,
  args: string[],
  cwd: string
): Promise<{ stdout: string; stderr: string; code: number }> {
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, {
      cwd,
      timeout: TIMEOUT_MS,
      maxBuffer: 1024 * 1024,
    });
    return { stdout: stdout || '', stderr: stderr || '', code: 0 };
  } catch (err: any) {
    if (err?.killed) {
      return {
        stdout: err?.stdout || '',
        stderr: 'Execution timed out (10s limit).',
        code: 124,
      };
    }
    return {
      stdout: err?.stdout || '',
      stderr: err?.stderr || err?.message || 'Execution failed.',
      code: typeof err?.code === 'number' ? err.code : 1,
    };
  }
}

export async function runCode(
  languageId: number,
  sourceCode: string,
  _stdin?: string
): Promise<Judge0Result> {
  const workDir = await mkdtemp(join(tmpdir(), 'codenote-run-'));

  try {
    // 62: Java
    if (languageId === 62) {
      const classMatch = sourceCode.match(/public\s+class\s+([A-Za-z_][A-Za-z0-9_]*)/);
      const className = classMatch ? classMatch[1] : 'Main';
      const filePath = join(workDir, `${className}.java`);
      await writeFile(filePath, sourceCode, 'utf-8');

      const compile = await runCmd('javac', [`${className}.java`], workDir);
      if (compile.code !== 0) {
        return {
          stdout: null,
          stderr: compile.stderr,
          compile_output: compile.stderr,
          message: 'Compilation Error',
          status: { id: 6, description: 'Compilation Error' },
        };
      }

      const run = await runCmd('java', [className], workDir);
      return {
        stdout: run.stdout || null,
        stderr: run.stderr || null,
        compile_output: null,
        message: run.code === 0 ? 'Accepted' : 'Runtime Error',
        status: {
          id: run.code === 0 ? 3 : 11,
          description: run.code === 0 ? 'Accepted' : 'Runtime Error',
        },
      };
    }

    // 63: JavaScript (Node.js)
    if (languageId === 63) {
      const filePath = join(workDir, 'index.js');
      await writeFile(filePath, sourceCode, 'utf-8');
      const run = await runCmd('node', ['index.js'], workDir);
      return {
        stdout: run.stdout || null,
        stderr: run.stderr || null,
        compile_output: null,
        message: run.code === 0 ? 'Accepted' : 'Runtime Error',
        status: {
          id: run.code === 0 ? 3 : 11,
          description: run.code === 0 ? 'Accepted' : 'Runtime Error',
        },
      };
    }

    // 71: Python
    if (languageId === 71) {
      const filePath = join(workDir, 'main.py');
      await writeFile(filePath, sourceCode, 'utf-8');
      let run = await runCmd('python', ['main.py'], workDir);
      if (run.code !== 0 && run.stderr.includes('ENOENT')) {
        run = await runCmd('python3', ['main.py'], workDir);
      }
      return {
        stdout: run.stdout || null,
        stderr: run.stderr || null,
        compile_output: null,
        message: run.code === 0 ? 'Accepted' : 'Runtime Error',
        status: {
          id: run.code === 0 ? 3 : 11,
          description: run.code === 0 ? 'Accepted' : 'Runtime Error',
        },
      };
    }

    // 50: C, 54: C++
    if (languageId === 50 || languageId === 54) {
      const isCpp = languageId === 54;
      const srcName = isCpp ? 'main.cpp' : 'main.c';
      const outName = process.platform === 'win32' ? 'main.exe' : 'main.out';
      await writeFile(join(workDir, srcName), sourceCode, 'utf-8');

      const compiler = isCpp ? 'g++' : 'gcc';
      const compile = await runCmd(compiler, [srcName, '-o', outName], workDir);
      if (compile.code !== 0) {
        return {
          stdout: null,
          stderr: compile.stderr,
          compile_output: compile.stderr,
          message: 'Compilation Error',
          status: { id: 6, description: 'Compilation Error' },
        };
      }

      const run = await runCmd(join(workDir, outName), [], workDir);
      return {
        stdout: run.stdout || null,
        stderr: run.stderr || null,
        compile_output: null,
        message: run.code === 0 ? 'Accepted' : 'Runtime Error',
        status: {
          id: run.code === 0 ? 3 : 11,
          description: run.code === 0 ? 'Accepted' : 'Runtime Error',
        },
      };
    }

    return {
      stdout: null,
      stderr: `Local runner does not support language ID ${languageId} yet. Supported: Java, JavaScript, Python, C, C++.`,
      compile_output: null,
      message: 'Unsupported Language',
      status: { id: 6, description: 'Unsupported Language' },
    };
  } finally {
    await rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
