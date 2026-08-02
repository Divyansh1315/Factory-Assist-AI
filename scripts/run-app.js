import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');
const isPreview = process.argv.includes('--preview');

const processes = [
  spawn(process.execPath, [path.join(rootDir, 'server', 'index.js')], {
    cwd: rootDir,
    stdio: 'inherit'
  }),
  spawn(process.execPath, [viteBin, ...(isPreview ? ['preview'] : [])], {
    cwd: rootDir,
    stdio: 'inherit'
  })
];

let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of processes) {
    if (!child.killed) child.kill();
  }

  process.exitCode = exitCode;
}

for (const child of processes) {
  child.on('error', error => {
    console.error(`Failed to start application process: ${error.message}`);
    shutdown(1);
  });

  child.on('exit', code => {
    if (!shuttingDown) shutdown(code ?? 1);
  });
}

process.on('SIGINT', () => shutdown());
process.on('SIGTERM', () => shutdown());
