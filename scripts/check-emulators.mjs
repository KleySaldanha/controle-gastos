import assert from 'node:assert/strict';

const auth = 'http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key';
const db = 'http://127.0.0.1:18080/v1/projects/demo-controle-gastos/databases/(default)/documents/';
async function request(token, path, values, expected = 200) {
  const fields = {};
  for (const [key, value] of Object.entries(values ?? {})) {
    fields[key] = typeof value === 'boolean' ? {booleanValue:value} : {stringValue:value};
  }
  const mask = new URLSearchParams();
  for (const key of Object.keys(fields)) mask.append('updateMask.fieldPaths',key);
  const res = await fetch(db + path + '?' + mask, {
    method: values ? 'PATCH' : 'GET',
    headers: { Authorization:'Bearer ' + token, 'Content-Type':'application/json' },
    body: values ? JSON.stringify({fields}) : undefined,
  });
  assert.equal(res.status, expected, path);
  return res.json();
}
async function account(name) {
  const email = name.toLowerCase() + Date.now() + '@example.test';
  const res = await fetch(auth, {method:'POST',headers:{'Content-Type':'application/json'},
    body: JSON.stringify({email,password:'Emulador123',returnSecureToken:true})});
  assert.equal(res.status,200);
  const {localId, idToken} = await res.json();
  const path = 'users/' + localId;
  await request(idToken,path,{name,email,active:true,role:'user'});
  return {path,token:idToken,data:'data/'+localId,email};
}
const manager = await account('Gestor');
const person = await account('Cliente');
await request('owner',manager.path,{role:'admin'});
await request(person.token,person.path,{role:'admin'},403);
await request(person.token,'users',null,403);
await request(person.token,person.data,{example:'teste'});
await request(manager.token,person.data,null,403);
await request(manager.token,'users',null);
await request(manager.token,person.path,{role:'admin'});
await request(person.token,'users',null);
await request(manager.token,person.path,{role:'user',active:false});
await request(person.token,person.data,null,403);
await request(person.token,person.data,{example:'bloqueado'},403);
await request(manager.token,person.path,{active:true});
await request(person.token,person.data,null);
console.log('OK: isolamento financeiro, perfis, promoção, desativação e reativação.');
export async function adminUI(page,base) {
  await page.goto(base+'login/');
  await page.locator('[name=email]').fill(manager.email);
  await page.locator('[name=password]').fill('Emulador123');
  await page.getByRole('button',{name:'Entrar'}).click();
  await page.getByText('Usuários',{exact:true}).click();
  const row=page.getByRole('row').filter({hasText:person.email});
  await row.getByText('Desativar',{exact:true}).click();
  await row.getByText('Ativar',{exact:true}).click();
  await row.getByText('Desativar',{exact:true}).waitFor();
  console.log('OK: painel administrativo no navegador.');
}
