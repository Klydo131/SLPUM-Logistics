// The practice copy, on this computer only: npm run demo
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const { DATABASE_URL, ...env } = process.env;
spawn(process.execPath, [createRequire(import.meta.url).resolve('next/dist/bin/next'), process.argv[2] ?? 'dev', '-p', process.env.PORT ?? '4880', '-H', 'localhost'], { stdio: 'inherit', env: { ...env, DEMO: '1' } });
