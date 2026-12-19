// The WebGL adapter is useful for framing. It does not trace rays.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { seconds } from '../shots/cuts.ts';
import { checkEngine, engine, root } from './engine.mjs';

const [, , name, flag] = process.argv;
if (!Object.hasOwn(seconds, name) || (flag && flag !== '--check')) {
  throw Error('Usage: node tools/web.mjs <shot> [--check]');
}
checkEngine();
const { bundlePage, serve, launch } = await import(join(engine, 'tools/three/browser.ts'));
const { html } = await bundlePage(name, join(root, 'shots', name + '.ts'), join(engine, 'tools/three/view.ts'));
const { server, origin } = await serve();
const url = origin + html;
if (!flag) {
  console.log('Play:', url + '?stats=1', '\nOrbit:', url + '?play=0', '\nCtrl-C to stop');
} else {
  let browser;
  try {
    browser = await launch();
    const result = await browser.run(url + '?check=1&stats=1&width=640&height=360', 60000);
    if (!result.ok) throw Error(result.error);
    console.log(result.text);
    mkdirSync(join(root, 'out/web'), { recursive: true });
    writeFileSync(join(root, 'out/web', name + '.png'), Buffer.from(result.image.split(',')[1], 'base64'));
  } finally {
    browser?.close();
    server.close();
  }
}
