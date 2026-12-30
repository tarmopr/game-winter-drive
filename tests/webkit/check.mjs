// Starts the game in the WebKit of this Mac, the engine of every iPhone browser.
import { execFileSync, spawn } from 'node:child_process';
import path from 'node:path';
import { GAME, OUT, serve } from '../browser.mjs';

const PORT = 8937;
const runner = path.join(OUT, 'webkit-runner');
const local = (body, file) => (/\.(css|js|html)$/.test(file) && !file.includes('node_modules')
  ? body.toString().replaceAll('(pointer: coarse)', '(min-width: 1px)').replaceAll(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\/build\//g, '/three/')
  : body);

execFileSync('swiftc', [path.join(import.meta.dirname, 'runner.swift'), '-o', runner]);
serve(GAME, { port: PORT, change: local });
spawn(runner, [path.join(OUT, 'webkit-'), '844', '390', path.join(import.meta.dirname, 'steps.js')], { stdio: 'inherit' }).on('exit', (code) => process.exit(code));
