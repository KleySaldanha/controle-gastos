'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth, db } from '@/lib/firebase/client';
import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/auth-provider';
import { collection, doc, getDocs, updateDoc } from 'firebase/firestore';
import type { UserProfile } from '@/types/domain';

type ManagedUser = UserProfile & { uid: string };
async function loadUsers(): Promise<ManagedUser[]> {
  const snapshot = await getDocs(collection(db, 'users'));
  return snapshot.docs.map(item => ({ ...item.data() as UserProfile, uid: item.id }));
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
    case 'rename': return updateDoc(ref, { name: change.name });
    case 'set-active': return updateDoc(ref, { active: change.active });
    case 'set-admin': return updateDoc(ref, { role: change.admin ? 'admin' : 'user' });
  }
}

export function AdminClient() {
  const router = useRouter(); const client = useQueryClient(); const { user, profile, loading } = useAuth();
  const users = useQuery({ queryKey: ['admin-users', user?.uid], queryFn: loadUsers, enabled: profile?.role === 'admin' });
  const mutate = useMutation({ mutationFn: changeUser, onSuccess: () => client.invalidateQueries({ queryKey: ['admin-users', user?.uid] }) });
  useEffect(() => { if (!loading && !user) router.replace('/login'); }, [loading, router, user]);
  if (loading || !user) return <main className="grid min-h-screen place-items-center">Carregando...</main>;
  if (profile?.role !== 'admin') return <main>Acesso restrito. <Link href="/dashboard">Voltar ao painel</Link></main>;
  return <main className="mx-auto max-w-5xl p-4 sm:p-6"><Link href="/dashboard" className="text-sm text-[var(--muted)]">← Voltar ao painel</Link><h1 className="mt-3 text-2xl font-bold">Controle de usuários</h1><p className="mt-1 text-sm text-[var(--muted)]">Gerencie os perfis e o acesso ao aplicativo.</p>{users.isError && <p className="mt-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{users.error instanceof Error ? users.error.message : 'Sem permissão administrativa.'}</p>}{mutate.isError && <p role="alert">Não foi possível atualizar o usuário.</p>}<section className="mt-6 overflow-x-auto rounded-xl border border-[var(--border)] bg-white"><table className="min-w-[720px] w-full"><thead className="bg-slate-50 text-left text-xs uppercase text-[var(--muted)]"><tr><th className="p-3">Usuário</th><th className="p-3">Perfil</th><th className="p-3">Status</th><th className="p-3">Ações</th></tr></thead><tbody>{users.data?.map((item) => <tr key={item.uid} className="border-t border-[var(--border)]"><td className="p-3 text-sm"><strong>{item.name}</strong><br /><span className="text-[var(--muted)]">{item.email}</span></td><td className="p-3 text-sm">{item.role === 'admin' ? 'Admin' : 'Usuário'}</td><td className="p-3 text-sm">{item.active === false ? 'Inativo' : 'Ativo'}</td><td className="p-3">{item.uid === user.uid ? "Sua conta" : <div className="flex gap-2"><Action onClick={() => {
  const name = window.prompt('Nome do usuário', item.name)?.trim();
  if (name && name !== item.name) mutate.mutate({ uid: item.uid, action: 'rename', name });
}}>Renomear</Action>
<Action onClick={() => {
  if (window.confirm('Enviar redefinição de senha para ' + item.email + '?')) {
    void sendPasswordResetEmail(auth, item.email).then(() => window.alert('E-mail enviado.')).catch(() => window.alert('Falha ao enviar.'));
  }
}}>Redefinir senha</Action><Action onClick={() => mutate.mutate({ uid: item.uid, action: 'set-admin', admin: item.role !== 'admin' })}>{item.role === 'admin' ? 'Remover admin' : 'Tornar admin'}</Action><Action onClick={() => mutate.mutate({ uid: item.uid, action: 'set-active', active: item.active === false })}>{item.active === false ? 'Ativar' : 'Desativar'}</Action></div>}</td></tr>)}</tbody></table></section></main>;
}
function Action({ children, onClick }: { children: React.ReactNode; onClick: () => void }) { return <button onClick={onClick} className="rounded border border-[var(--border)] px-2 py-1 text-xs">{children}</button>; }
