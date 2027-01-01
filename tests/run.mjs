// node run.mjs [names...]   AT_ONCE=4 checks run side by side; everything they print and every picture goes to out/
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { OUT } from './browser.mjs';
import { CHECKS } from './checks.mjs';

const AT_ONCE = +(process.env.AT_ONCE ?? 4);
const LONGEST = 180_000;
const PROBLEM = /PAGEERR|SHADER|FAILED|TIMEOUT|REJECT|\[error\]|Error:|did not start| (BAD|WRONG) /;

const names = process.argv.slice(2);
const unknown = names.filter((name) => !CHECKS.some((check) => check.name === name));
if (unknown.length) {
  console.log(`No check called ${unknown.join(', ')}. There are: ${CHECKS.map(({ name }) => name).join(' ')}`);
  process.exit(2);
}
const chosen = CHECKS.filter(({ name }) => !names.length || names.includes(name));
const waiting = chosen.filter(({ only }) => !only || only === process.platform);
const skipped = chosen.filter((check) => !waiting.includes(check));
const total = waiting.length;

const print = ({ name, run, env }) => new Promise((resolve) => {
  const child = spawn(process.execPath, run, { cwd: import.meta.dirname, env: { ...process.env, NAME: name, ...env }, timeout: LONGEST });
  let printed = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (text) => { printed += text; });
  child.on('close', (code, signal) => resolve(signal ? `${printed}\nTIMEOUT after ${LONGEST / 1000} s` : printed));
});

async function judge(check) {
  const started = Date.now();
  const printed = await print(check);
  fs.writeFileSync(path.join(OUT, `${check.name}.txt`), printed);
  const matches = printed.match(new RegExp(check.expects, 'gm'))?.length ?? 0;
  const problems = printed.split('\n').filter((line) => PROBLEM.test(line));
  const hasPassed = matches >= check.times && !problems.length;
  console.log(`${hasPassed ? 'ok  ' : 'FAIL'} ${check.name} ${Math.round((Date.now() - started) / 1000)}s${hasPassed ? '' : ` (${matches} of ${check.times}, see out/${check.name}.txt)`}`);
  for (const problem of problems.slice(0, 3)) console.log(`     ${problem.slice(0, 300)}`);
  return hasPassed;
}

let passed = 0;
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  while (waiting.length) if (await judge(waiting.shift())) passed++;
}));
for (const { name, only } of skipped) console.log(`skip ${name} (needs ${only})`);
console.log(`passed ${passed} of ${total}`);
process.exit(passed === total ? 0 : 1);
