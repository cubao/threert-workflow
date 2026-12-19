import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './tools/engine.mjs';
import { catalog, record } from './review/store.mjs';

const mime = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', mp4: 'video/mp4', png: 'image/png' };

function send(req, res, file) {
  const { size } = statSync(file);
  const match = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
  const start = match ? Number(match[1]) : 0;
  const end = match?.[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (start > end) return res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end();
  const headers = { 'Content-Type': mime[file.split('.').at(-1)], 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 };
  if (match) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size;
  res.writeHead(match ? 206 : 200, headers);
  const stream = createReadStream(file, { start, end });
  res.on('close', () => stream.destroy());
  stream.on('error', () => res.destroy()).pipe(res);
}

export function reviewServer(folder) {
  let exporting = false;
  return createServer(async (req, res) => {
    const host = '127.0.0.1:' + req.socket.localPort;
    const json = (status, data) => res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(data));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'");
    if (req.headers.host !== host) return json(403, { error: 'Invalid host' });
    try {
      const path = new URL(req.url, 'http://' + host).pathname;
      if (req.method === 'GET') {
        if (path === '/api') return json(200, catalog().map(v => ({ ...v, review: record(v, null, folder) })));
        if (['/', '/app.js', '/style.css'].includes(path)) return send(req, res, join(root, 'review', path === '/' ? 'index.html' : path));
        if (/^\/out\/[a-z0-9-]+\/(draft|final|still)-[a-f0-9]{12}\/(movie\.mp4|board\.png|frames\/\d{5}\.png)$/.test(path))
          return send(req, res, join(root, path));
      }
      if (req.method === 'POST' && path === '/api') {
        if (req.headers.origin !== 'http://' + host || req.headers['content-type'] !== 'application/json')
          return json(403, { error: 'Local JSON only' });
        let body = '';
        req.setEncoding('utf8');
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 16000) throw Error('Request too long');
        }
        const change = JSON.parse(body);
        const v = catalog().find(v => v.name === change.name && v.id === change.id);
        if (!v || change.type === 'resolve') throw Error('无效版本或操作');
        if (change.type === 'export') {
          const decision = record(v, null, folder);
          if (v.profile !== 'draft' || !decision.approved || decision.revision !== change.revision)
            throw Error('请先确认当前试片');
          if (exporting) throw Error('正在导出，请稍后再试');
          exporting = true;
          try {
            await promisify(execFile)(process.execPath, ['render.mjs', v.name, 'final', 'movie'], {
              cwd: root, env: { ...process.env, REVIEWED_DRAFT: v.id },
            });
            const final = catalog().find(x => x.name === v.name && x.profile === 'final' && x.bundle === v.bundle);
            if (!final) throw Error('未找到对应的成片');
            return json(200, { id: final.id });
          } catch (e) {
            const reason = e.stderr?.match(/^Error: (.+)$/m)?.[1];
            throw Error(reason || '导出失败，请检查渲染日志或在终端复跑');
          } finally {
            exporting = false;
          }
        }
        return json(200, record(v, change, folder));
      }
      return json(404, { error: 'Not found' });
    } catch (e) {
      return json(e.code === 'ENOENT' ? 404 : 400, { error: e.message });
    }
  });
}

if (import.meta.main) {
  const [cmd, name, from, number, to, text] = process.argv.slice(2);
  const versions = catalog();
  if (cmd === 'inbox') {
    const pending = versions.flatMap(v => record(v).rounds.filter(r => !r.result)
      .map(round => ({ shot: v.name, version: v.id, fps: v.fps, ...round })));
    console.log(JSON.stringify(pending, null, 2));
  } else if (cmd === 'resolve') {
    const v = versions.find(v => v.name === name && v.id === from);
    if (!v || !versions.some(v => v.name === name && v.id === to && to !== from))
      throw Error('Usage: node review.mjs resolve <shot> <from-id> <round> <to-id> <summary>');
    record(v, { type: 'resolve', revision: record(v).revision, number: +number, to, text });
    console.log('Linked', from, '→', to);
  } else {
    const server = reviewServer();
    server.listen(Number(cmd ?? 4173), '127.0.0.1', () => {
      console.log('http://127.0.0.1:' + server.address().port + '/');
    });
  }
}
