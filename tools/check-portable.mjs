// Verify this workspace's archives without executing a foreign binary on the build host.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bundleGame } from '../.cache/ThreeRT/tools/bundle-game.ts';
import { fps, seconds } from '../shots/cuts.ts';
import { checkEngine, engine, portableTargets, revision, root } from './engine.mjs';
import { hash } from './media.mjs';

checkEngine();
const dir = join(root, 'out/portable');
const archives = readdirSync(dir).filter(name => /^threert-[a-z0-9-]+\.tar\.gz$/.test(name));
assert(archives.length, 'Run npm run portable first');
const tmp = mkdtempSync(join(tmpdir(), 'threert-check-'));
try {
  const shots = {};
  for (const [name, duration] of Object.entries(seconds)) {
    const file = join(tmp, name + '.js');
    await bundleGame(join(root, 'shots', name + '.ts'), file);
    shots[name] = { seconds: duration, sha256: hash(readFileSync(file)) };
  }
  for (const archive of archives) {
    const path = join(dir, archive);
    assert.equal(readFileSync(path + '.sha256', 'utf8').trim(), hash(readFileSync(path)) + '  ' + archive);
    const stem = archive.slice(0, -'.tar.gz'.length);
    execFileSync('tar', ['-xzf', path, '-C', tmp]);
    const read = file => readFileSync(join(tmp, stem, file));
    const meta = JSON.parse(read('manifest.json'));
    assert.equal(meta.revision, revision);
    assert.equal(meta.spec, portableTargets[stem.slice('threert-'.length)]);
    assert.equal(meta.audit.ok, true);
    assert.equal(meta.audit.file, meta.binary);
    assert.equal(meta.fps, fps);
    assert.equal(meta.binary, stem.startsWith('threert-windows-') ? 'threert-render.exe' : 'threert-render');
    assert.equal(hash(read(meta.binary)), meta.sha256);
    if (stem === 'threert-macos') {
      assert.deepEqual(meta.audit.slices.map(s => s.arch).sort(), ['aarch64', 'x86_64']);
      if (process.platform === 'darwin')
        execFileSync('codesign', ['--verify', '--strict', '--all-architectures', join(tmp, stem, meta.binary)]);
    }
    assert.deepEqual(meta.shots, shots, 'Stale shot bundle in ' + archive);
    for (const [name, shot] of Object.entries(shots))
      assert.equal(hash(read('shots/' + name + '.js')), shot.sha256);
    for (const file of ['presets/preview.json', 'presets/cinematic.json', 'LICENSE', 'THIRD_PARTY_NOTICES.md'])
      assert.deepEqual(read(file), readFileSync(join(engine, file)));
    console.log(archive, meta.spec, 'contents verified');
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
