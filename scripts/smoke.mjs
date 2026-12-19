import { start } from './serve.mjs';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { existsSync } from 'node:fs';

const server = start(0);
await once(server, 'listening');
const host = 'http://127.0.0.1:' + server.address().port;
const base = '/controle-gastos/';
try {
  assert.ok(existsSync('out/.nojekyll'));
  const assets = new Set();
  for (const route of ['', 'login/', 'dashboard/', 'admin/', 'perfil/', 'categorias/', 'cadastro/', 'login.html', 'register.html', 'profile.html', 'categories.html', 'admin.html']) {
    const res = await fetch(host + base + route);
    assert.equal(res.status, 200, route);
    const html = await res.text();
    const icon = html.match(/<link\b[^>]*\brel="icon"[^>]*>/i)?.[0].match(/href="([^"]+)"/)?.[1];
    assert.ok(icon, 'Ícone ausente em ' + res.url);
    const url = new URL(icon, res.url);
    assert.equal(url.href, host + base + 'favicon.svg');
    assets.add(url.pathname);
    if (route.endsWith('.html')) assert.match(html, /http-equiv="refresh"/);
    else assert.ok(html.includes(base + '_next/'), route);
    for (const [,path] of html.matchAll(/(?:src|href)="([^"]*?_next\/[^"]+)"/g)) {
      assert.ok(path.startsWith(base), path);
      assets.add(path);
    }
  }
  for (const path of assets) assert.equal((await fetch(host + path)).status, 200, path);
  assert.equal((await fetch(host + base + '.env')).status, 404);
  console.log('12 rotas e ' + assets.size + ' recursos validados.');
} finally { server.close(); }
