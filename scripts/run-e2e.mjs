#!/usr/bin/env node
// pnpm forwards the literal `--` separator to package scripts:
//   pnpm test:e2e -- --grep "..." -> node scripts/run-e2e.mjs -- --grep "..."
// Playwright treats everything after a leading `--` as positional and ignores
// options such as --grep/--project/--list. Strip one leading separator so both
// `pnpm test:e2e --grep ...` and `pnpm test:e2e -- --grep ...` work.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const playwrightCli = require.resolve('@playwright/test/cli');
const args = process.argv.slice(2);
if (args[0] === '--') args.shift();

const child = spawn(process.execPath, [playwrightCli, 'test', ...args], {
	stdio: 'inherit',
	env: process.env
});

for (const signal of ['SIGINT', 'SIGTERM']) {
	process.on(signal, () => child.kill(signal));
}

child.on('error', (error) => {
	console.error(error);
	process.exit(1);
});
child.on('exit', (code, signal) => {
	process.exit(code ?? (signal ? 1 : 0));
});
