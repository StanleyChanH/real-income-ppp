#!/usr/bin/env node
// 本地预览用的零依赖静态服务器（仅用于开发；部署到 GitHub Pages 不需要它）。
// A zero-dependency static server for local preview only — deploying to GitHub Pages does not need it.
//
// 用法 / Usage
//   node scripts/serve.mjs            默认 http://127.0.0.1:8080 / defaults to http://127.0.0.1:8080
//   PORT=9000 node scripts/serve.mjs  指定端口 / choose a port
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 8080;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = resolve(ROOT, '.' + (pathname === '/' ? '/index.html' : pathname));
  // 只提供项目目录内的文件。/ Only serve files inside the project.
  if (!file.startsWith(ROOT + sep) && file !== ROOT) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  let size;
  try {
    if (!statSync(file).isFile()) throw new Error('not a file');
    size = statSync(file).size;
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Content-Length': size, 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
}).listen(PORT, '127.0.0.1', () => {
  console.log(`预览 / preview: http://127.0.0.1:${PORT}/`);
});
