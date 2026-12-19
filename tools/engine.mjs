import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const engine = join(root, '.cache/ThreeRT');
export const revision = 'f485f971fdc03e4c4f58a160d62e9bf8b822df31';
export const renderer = join(engine, 'renderer/target/release/threert-render');

export function output(cmd, ...args) {
  return execFileSync(cmd, args, { cwd: root, encoding: 'utf8' }).trim();
}

export function checkEngine() {
  if (output('git', '-C', engine, 'rev-parse', 'HEAD') !== revision ||
      output('git', '-C', engine, 'status', '--porcelain', '--untracked-files=no')) {
    throw Error('Unexpected engine revision or edited sources. Check .cache/ThreeRT before rebuilding.');
  }
}
