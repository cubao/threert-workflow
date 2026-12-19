import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { checkEngine, engine, revision, root } from './engine.mjs';

const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: engine, stdio: 'inherit' });
if (!existsSync(engine)) {
  const local = resolve(root, '../ThreeRT');
  const source = existsSync(resolve(local, '.git')) ? local : 'https://github.com/meshy-dev/ThreeRT.git';
  execFileSync('git', ['clone', '--no-checkout', source, engine], { stdio: 'inherit' });
  run('git', 'checkout', '--detach', revision);
}
checkEngine();
run('npm', 'ci', '--no-audit', '--no-fund');
run('cargo', 'build', '--manifest-path', 'renderer/Cargo.toml', '--locked', '--release', '--bin', 'threert-render');
