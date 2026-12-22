import { spawn } from 'node:child_process';
import process from 'node:process';

const isProd = process.argv.includes('--prod');
const scriptName = isProd ? 'start' : 'dev';

const services = [
  { name: 'BACKEND', color: '\x1b[36m', prefix: 'backend', url: 'http://localhost:4000' },
  { name: 'STUDENT', color: '\x1b[32m', prefix: 'student-frontend', url: 'http://localhost:3000' },
  { name: 'MANAGEMENT', color: '\x1b[35m', prefix: 'management-frontend', url: 'http://localhost:3001' }
];

const reset = '\x1b[0m';
const children = [];
let shuttingDown = false;

console.log(`\nStarting SmartLMS (${isProd ? 'production' : 'development'} mode)...`);
for (const svc of services) {
  console.log(`  ${svc.color}[${svc.name}]${reset} -> ${svc.url}`);
}
console.log('Press Ctrl+C to stop all services.\n');

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('\nShutting down SmartLMS services...');
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  setTimeout(() => {
    for (const child of children) {
      if (!child.killed) child.kill('SIGKILL');
    }
    process.exit(exitCode);
  }, 1500).unref();
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

for (const svc of services) {
  const child = spawn('npm', ['--prefix', svc.prefix, 'run', scriptName], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env
  });

  const tag = `${svc.color}[${svc.name}]${reset}`;

  child.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.length > 0) process.stdout.write(`${tag} ${line}\n`);
    }
  });

  child.stderr.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.length > 0) process.stderr.write(`${tag} ${line}\n`);
    }
  });

  child.on('exit', (code, signal) => {
    if (!shuttingDown) {
      console.error(`${tag} exited unexpectedly (code=${code}, signal=${signal}).`);
      shutdown(code ?? 1);
    }
  });

  children.push(child);
}
