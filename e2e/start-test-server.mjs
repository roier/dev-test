import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sourceDbPath = path.resolve(__dirname, '../data/users.json');
const serverEntryPath = path.resolve(__dirname, '../api/src/server.js');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smart-pump-e2e-'));
const tempDbPath = path.join(tmpDir, 'users.json');

fs.copyFileSync(sourceDbPath, tempDbPath);

let cleanedUp = false;
function cleanup() {
  if (cleanedUp) return;
  cleanedUp = true;
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    // Ignore cleanup errors on exit
  }
}

const child = spawn(process.execPath, [serverEntryPath], {
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: process.env.PORT || '3101',
    SERVE_STATIC: 'true',
    DB_PATH: tempDbPath,
  },
});

function shutdown(signal) {
  if (!child.killed) {
    child.kill(signal);
  }
  cleanup();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('exit', cleanup);

child.on('exit', (code, signal) => {
  cleanup();
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
