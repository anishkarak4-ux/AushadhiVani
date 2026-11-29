import { spawn } from 'node:child_process';

const apiServer = spawn(process.execPath, ['server/index.mjs'], {
  stdio: 'inherit',
  env: { ...process.env, API_ONLY: '1', PORT: '4000' },
});

const isWin = process.platform === 'win32';
const viteProcess = spawn(isWin ? 'npx.cmd' : 'npx', ['vite', '--host', '0.0.0.0', '--port', '3000'], {
  stdio: 'inherit',
  shell: isWin,
  env: process.env,
});

function cleanup() {
  apiServer.kill();
  viteProcess.kill();
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
viteProcess.on('exit', (code) => {
  apiServer.kill();
  process.exit(code ?? 0);
});
