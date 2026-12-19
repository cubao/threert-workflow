// Cross-build on the development Mac, then ship the renderer and already bundled shots.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { bundleGame } from '../.cache/ThreeRT/tools/bundle-game.ts';
import { fps, seconds } from '../shots/cuts.ts';
import { checkEngine, engine, portableTargets as targets, revision, root } from './engine.mjs';
import { hash, saveJSON } from './media.mjs';

const [name, extra] = process.argv.slice(2);
if (!Object.hasOwn(targets, name) || extra !== undefined)
  throw Error('Choose one target: ' + Object.keys(targets).join(' | '));
checkEngine();
const spec = targets[name];
const base = join(root, '.cache/portable');
const cwd = join(engine, 'renderer');
const env = {
  ...process.env,
  PATH: join(base, 'tool/release') + delimiter + process.env.PATH,
  CARGO_TARGET_DIR: join(base, 'target'),
  CARGO_BUILD_JOBS: process.env.CARGO_BUILD_JOBS ?? '6',
  CARGO_PROFILE_RELEASE_LTO: 'off',
  COPYFILE_DISABLE: '1',
};
const capture = (cmd, ...args) => execFileSync(cmd, args, { cwd, env, encoding: 'utf8' }).trim();
if (spec.includes('apple')) env.SDKROOT ??= capture('xcrun', '--sdk', 'macosx', '--show-sdk-path');
else delete env.SDKROOT;
const compiler = capture('rustc', '-V');
const portable = capture('cargo', 'portable', '--version');
const binary = name.startsWith('windows') ? 'threert-render.exe' : 'threert-render';
const target = spec.split('.')[0];
const source = join(env.CARGO_TARGET_DIR, target, 'release', binary);
// rquickjs-sys 0.12.2 has no pre-generated bindings for aarch64-pc-windows-gnullvm.
const features = name === 'windows-arm64' ? ['--features', 'rquickjs/bindgen'] : [];
console.log(compiler, portable, spec);
execFileSync('cargo', ['portable', 'build', '--release', '--locked', '--audit', '--target', spec, '--bin', 'threert-render', ...features],
  { cwd, env, stdio: 'inherit' });

const dest = join(root, 'out/portable');
mkdirSync(dest, { recursive: true });
const tmp = mkdtempSync(join(dest, '.pack-'));
const stem = 'threert-' + name;
const stage = join(tmp, stem);
const archive = stem + '.tar.gz';
try {
  mkdirSync(join(stage, 'presets'), { recursive: true });
  mkdirSync(join(stage, 'shots'));
  copyFileSync(source, join(stage, binary));
  if (name === 'macos') {
    // The linker signs only the ARM slice. Sign both for local tests, without a developer identity.
    capture('codesign', '--force', '--sign', '-', '--timestamp=none', join(stage, binary));
    capture('codesign', '--verify', '--strict', '--all-architectures', join(stage, binary));
  }
  for (const file of ['presets/preview.json', 'presets/cinematic.json', 'LICENSE', 'THIRD_PARTY_NOTICES.md'])
    copyFileSync(join(engine, file), join(stage, file));
  const shots = {};
  for (const [shot, duration] of Object.entries(seconds)) {
    const file = join(stage, 'shots', shot + '.js');
    await bundleGame(join(root, 'shots', shot + '.ts'), file);
    shots[shot] = { seconds: duration, sha256: hash(readFileSync(file)) };
  }
  const [audit] = JSON.parse(capture('cargo', 'portable', 'audit', '--json', '--target', spec, join(stage, binary)));
  if (!audit?.ok) throw Error('Binary audit failed');
  audit.file = binary;
  saveJSON(join(stage, 'manifest.json'), {
    revision, compiler, portable, spec, features: features.slice(1), lto: 'off',
    binary, sha256: hash(readFileSync(join(stage, binary))), audit, fps, shots,
  });
  writeFileSync(join(stage, 'RUN.txt'), [
    'Only run trusted scene bundles. See manifest.json for target and shot metadata.',
    'Run from this directory. Use a compatible GPU and system graphics driver.',
    ...Object.keys(shots).map(shot => './' + binary + ' stats shots/' + shot + '.js --seed 42'),
    './' + binary + ' info',
    './' + binary + ' render shots/harbor.js --preset preview --width 480 --height 270 --spp 6 --seed 42 --time 1.58333333 -o harbor.png', '',
  ].join('\n'));
  const path = join(tmp, archive);
  capture('tar', '-czf', path, '-C', tmp, stem);
  const digest = hash(readFileSync(path));
  renameSync(path, join(dest, archive));
  writeFileSync(join(dest, archive + '.sha256'), digest + '  ' + archive + '\n');
  console.log(join(dest, archive), digest);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
