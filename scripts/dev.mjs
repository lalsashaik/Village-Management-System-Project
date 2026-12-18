import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const API_PORT = Number(process.env.PORT || 5001);

const EXTRA_VITE_ARGS = process.argv.slice(2);

function checkBackendHealth() {
  return new Promise((resolve) => {
    const req = http.get(
      { host: '127.0.0.1', port: API_PORT, path: '/api/health', timeout: 1200 },
      (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      }
    );
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

function prefixStream(stream, label, colorCode, writeFn) {
  if (!stream) return;
  let buffer = '';
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (line.length > 0) {
        writeFn(`\x1b[${colorCode}m[${label}]\x1b[0m ${line}\n`);
      }
    }
  });
  stream.on('end', () => {
    if (buffer.length > 0) {
      writeFn(`\x1b[${colorCode}m[${label}]\x1b[0m ${buffer}\n`);
      buffer = '';
    }
  });
}

function killProcessTree(child) {
  if (!child || child.killed || !child.pid) return;
  if (process.platform === 'win32') {
    try {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
      return;
    } catch {
      // Fallback to standard kill
    }
  }
  try {
    child.kill('SIGTERM');
  } catch {
    // Ignore already-exited process
  }
}

async function main() {
  console.log('\x1b[32m[VMS-PORTAL]\x1b[0m Starting Mana Ooru full stack (Express API + Vite Web)...');

  const children = [];
  let shuttingDown = false;

  const shutdown = (exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    children.forEach(killProcessTree);
    setTimeout(() => process.exit(exitCode), 250);
  };

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));

  const backendAlreadyUp = await checkBackendHealth();
  if (backendAlreadyUp) {
    console.log(
      `\x1b[36m[API]\x1b[0m Express backend is already running on http://localhost:${API_PORT}.`
    );
  } else {
    const backend = spawn(process.execPath, [path.join(PROJECT_ROOT, 'server/index.js')], {
      cwd: PROJECT_ROOT,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    children.push(backend);
    prefixStream(backend.stdout, 'API', '36', (s) => process.stdout.write(s));
    prefixStream(backend.stderr, 'API', '33', (s) => process.stderr.write(s));

    backend.on('exit', (code) => {
      if (!shuttingDown) {
        console.error(`\x1b[31m[API]\x1b[0m Express server exited unexpectedly (code ${code}).`);
        shutdown(code || 1);
      }
    });
  }

  const viteBin = path.join(PROJECT_ROOT, 'node_modules/vite/bin/vite.js');
  const frontend = spawn(process.execPath, [viteBin, ...EXTRA_VITE_ARGS], {
    cwd: PROJECT_ROOT,
    env: process.env,
    stdio: ['inherit', 'pipe', 'pipe'],
    windowsHide: true,
  });
  children.push(frontend);
  prefixStream(frontend.stdout, 'WEB', '32', (s) => process.stdout.write(s));
  prefixStream(frontend.stderr, 'WEB', '31', (s) => process.stderr.write(s));

  frontend.on('exit', (code) => {
    if (!shuttingDown) {
      shutdown(code || 0);
    }
  });
}

main().catch((err) => {
  console.error('[VMS-PORTAL] Failed to start dev environment:', err);
  process.exit(1);
});
