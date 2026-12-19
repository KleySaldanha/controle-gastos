import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve('out');
const base = '/controle-gastos/';
const types = { '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.txt': 'text/plain', '.json': 'application/json', '.woff2': 'font/woff2' };
export function start(port = 3000) {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/' || url.pathname === base.slice(0,-1)) {
        res.writeHead(302, { Location: base }).end();
        return;
      }
      if (!url.pathname.startsWith(base)) throw Error();
      const path = decodeURIComponent(url.pathname.slice(base.length));
      const file = resolve(root, path + (!path || path.endsWith('/') ? 'index.html' : ''));
      if (!file.startsWith(root + sep)) throw Error();
      const data = await readFile(file);
      res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(data);
    } catch { res.writeHead(404).end(); }
  }).listen(port, '127.0.0.1');
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  start();
  console.log('http://127.0.0.1:3000' + base);
}
