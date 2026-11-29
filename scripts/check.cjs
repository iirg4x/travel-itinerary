'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

function run(args) {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
function files(dir, extension) {
  return fs.readdirSync(path.join(root, dir), { recursive: true })
    .filter(file => file.endsWith(extension)).sort().map(file => path.join(dir, file));
}

run(['scripts/release.cjs', '--check']);
for (const file of ['service-worker.js', ...files('assets', '.js')]) run(['--check', file]);
for (const file of files('tests', '.cjs').filter(file => !file.endsWith('browser-smoke.cjs'))) run([file]);
