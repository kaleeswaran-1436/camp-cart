import { spawn } from 'child_process';
import { appendFileSync } from 'fs';

const child = spawn('npx', ['tsx', 'server.ts'], { shell: true });

child.stdout.on('data', (data) => {
  appendFileSync('log.txt', data.toString());
});

child.stderr.on('data', (data) => {
  appendFileSync('log.txt', data.toString());
});

child.on('close', (code) => {
  appendFileSync('log.txt', `\nExited with code ${code}\n`);
});
