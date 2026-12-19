'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth, db } from '@/lib/firebase/client';
import Link from 'next/link';
import { Dialog, Actions } from '@/features/ui/controls';
import { Shell, Loading, useGuard } from '@/features/ui/shell';
import { Search } from 'lucide-react';
import { useState } from 'react';

import { collection, doc, getDocs, updateDoc } from 'firebase/firestore';
import type { UserProfile } from '@/types/domain';

type ManagedUser = UserProfile & { uid: string };
async function loadUsers(): Promise<ManagedUser[]> {
  const snapshot = await getDocs(collection(db, 'users'));
  return snapshot.docs.map((item) => ({ ...(item.data() as UserProfile), uid: item.id }));
}
type Change = { uid: string } & (
  | { action: 'rename'; name: string }
  | { action: 'set-active'; active: boolean }
  | { action: 'set-admin'; admin: boolean }
);
async function changeUser(change: Change) {
  if (change.uid === auth.currentUser?.uid) throw Error('Operação não permitida.');
  const ref = doc(db, 'users', change.uid);
  switch (change.action) {
    case 'rename':
      return updateDoc(ref, { name: change.name });
    case 'set-active':
      return updateDoc(ref, { active: change.active });
    case 'set-admin':
      return updateDoc(ref, { role: change.admin ? 'admin' : 'user' });
  }
}

type Action = 'rename' | 'reset' | 'role' | 'active';
export function AdminClient() {
  const { user, profile, loading } = useGuard();
  const client = useQueryClient();
  const [target, set] = useState<{ person: ManagedUser; action: Action }>();
  const [query, search] = useState('');
  const [note, notify] = useState('');
  const key = ['admin-users', user?.uid];
  const users = useQuery({ queryKey: key, queryFn: loadUsers, enabled: profile?.role === 'admin' });
  const mutate = useMutation({
    mutationFn: async (name: string) => {
      if (!target) return;
      const { person, action } = target;
      const uid = person.uid;
      if (action === 'reset') await sendPasswordResetEmail(auth, person.email);
      if (action === 'active')
        await changeUser({ uid, action: 'set-active', active: person.active === false });
      if (action === 'role')
        await changeUser({ uid, action: 'set-admin', admin: person.role !== 'admin' });
      if (action === 'rename') {
        if (!name.trim()) throw Error();
        await changeUser({ uid, action: 'rename', name: name.trim() });
      }
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: key });
      notify(target?.action === 'reset' ? 'E-mail de redefinição solicitado.' : 'Perfil atualizado.');
      set(undefined);
    },
  });
  if (loading || !user) return <Loading />;
  if (profile?.role !== 'admin')
    return (
      <main className="loading">
        Acesso restrito. <Link href="/dashboard">Voltar ao painel</Link>
      </main>
    );
  function close() {
    set(undefined);
    mutate.reset();
  }
  const list = users.data?.filter((p) =>
    (p.name + ' ' + p.email).toLowerCase().includes(query.toLowerCase()),
  );
  const labels = (p: ManagedUser) => ({
    rename: 'Renomear',
    reset: 'Redefinir senha',
    role: p.role === 'admin' ? 'Remover admin' : 'Tornar admin',
    active: p.active === false ? 'Ativar' : 'Desativar',
  });
  const consequences = target && {
    rename: 'Altera o nome exibido no perfil.',
    reset: 'Envia um link de redefinição para o e-mail desta conta.',
    role:
      target.person.role === 'admin'
        ? 'Esta conta perderá o acesso à gestão de usuários.'
        : 'Esta conta poderá administrar os perfis de outras pessoas.',
    active:
      target.person.active === false
        ? 'Restaura o acesso aos dados da conta.'
        : 'Bloqueia o acesso aos dados e encerra a sessão no aplicativo.',
  };
  return (
    <Shell active="admin" title="Controle de usuários">
      <section className="card">
        <label className="search">
          <Search />
          <input
            type="search"
            aria-label="Buscar usuário"
            placeholder="Buscar por nome ou e-mail"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {note && <p role="status">{note}</p>}
        {users.isError ? (
          <p role="alert">
            Falha ao consultar usuários.{' '}
            <button onClick={() => users.refetch()}>Tentar novamente</button>
          </p>
        ) : users.isPending ? (
          <p role="status">Carregando usuários…</p>
        ) : !list?.length ? (
          <p>Nenhum usuário encontrado.</p>
        ) : (
          <table className="people">
            <thead>
              <tr>
                <th>Usuário</th>
                <th>Perfil</th>
                <th>Situação</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.uid}>
                  <td>
                    <b>{p.name}</b>
                    <small>{p.email}</small>
                  </td>
                  <td>{p.role === 'admin' ? 'Administrador' : 'Usuário'}</td>
                  <td>
                    <span className={'badge ' + (p.active === false ? 'off' : '')}>
                      {p.active === false ? 'Inativo' : 'Ativo'}
                    </span>
                  </td>
                  <td>
                    {p.uid === user.uid ? (
                      'Sua conta'
                    ) : (
                      <div className="row">
                        {(['rename', 'reset', 'role', 'active'] as const).map((a) => (
                          <button
                            key={a}
                            className={a === 'active' || a === 'role' ? 'sensitive' : ''}
                            onClick={() => {
                              notify('');
                              set({ person: p, action: a });
                            }}
                          >
                            {labels(p)[a]}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {target && (
        <Dialog title={labels(target.person)[target.action]} close={close} busy={mutate.isPending}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!mutate.isPending)
                mutate.mutate(String(new FormData(e.currentTarget).get('name') ?? ''));
            }}
          >
            <div className="fields">
              <p>
                <b>{target.person.name}</b>
                <br />
                {target.person.email}
              </p>
              <p>{consequences?.[target.action]}</p>
              {target.action === 'rename' && (
                <label>
                  Novo nome
                  <input required name="name" defaultValue={target.person.name} />
                </label>
              )}
              {mutate.isError && (
                <p role="alert">Não foi possível concluir. Confira os dados e sua conexão.</p>
              )}
            </div>
            <Actions
              danger={
                (target.action === 'active' && target.person.active !== false) ||
                target.action === 'role'
              }
              close={close}
              busy={mutate.isPending}
              label="Confirmar"
            />
          </form>
        </Dialog>
      )}
    </Shell>
  );
}
