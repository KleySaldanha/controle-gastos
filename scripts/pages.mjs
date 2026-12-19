import { join, sep } from 'node:path';
import { copyFileSync, readdirSync, writeFileSync } from 'node:fs';
writeFileSync('out/.nojekyll', '');
for (const [old, route] of Object.entries({
  login: 'login', register: 'cadastro', categories: 'categorias', profile: 'perfil', admin: 'admin',
})) {
  writeFileSync('out/' + old + '.html', '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><link rel="icon" href="./favicon.svg" type="image/svg+xml"><title>Controle de Gastos</title><meta http-equiv="refresh" content="0;url=./' + route + '/"><a href="./' + route + '/">Continuar</a></html>');
}

// Static hosts cannot rewrite the flattened segment URLs requested by the router.
for (const file of readdirSync('out', { recursive: true })) {
  const parts = file.split(sep);
  const index = parts.findIndex(part => part.startsWith('__next.'));
  if (index < 0 || index === parts.length - 1 || !file.endsWith('.txt')) continue;
  const alias = join('out', ...parts.slice(0, index), parts.slice(index).join('.'));
  copyFileSync(join('out', file), alias);
}
