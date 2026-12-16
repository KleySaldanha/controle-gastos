'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { useAuth } from '@/features/auth/auth-provider';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';

export function ProfileClient() {
  const router = useRouter(); const { user, profile, loading, logout } = useAuth(); const [message, setMessage] = useState(''); const [error, setError] = useState('');
  useEffect(() => { if (!loading && !user) router.replace('/login'); }, [loading, router, user]);
  if (loading || !user) return <main className="grid min-h-screen place-items-center">Carregando...</main>;
  async function saveName(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const name = String(new FormData(event.currentTarget).get('name') ?? ''); setError(''); try { if (!user || !name.trim()) throw Error('Informe um nome.');
    await updateDoc(doc(db, 'users', user.uid), { name: name.trim() }); setMessage('Nome atualizado.'); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Erro ao salvar.'); } }
  async function savePassword(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const form = new FormData(event.currentTarget); if (!user) return; const formElement = event.currentTarget; const current = String(form.get('current')); const password = String(form.get('password')); const confirmation = String(form.get('confirmation')); setError(''); if (password.length < 6 || password !== confirmation) { setError('A nova senha precisa ter ao menos 6 caracteres e coincidir com a confirmação.'); return; } try { await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email ?? '', current)); await updatePassword(user, password); formElement.reset(); setMessage('Senha alterada.'); } catch { setError('Não foi possível alterar a senha. Confira sua senha atual.'); } }
  return <main className="mx-auto max-w-lg p-6"><Link href="/dashboard" className="text-sm text-[var(--muted)]">← Voltar ao painel</Link><h1 className="mt-3 text-2xl font-bold">Minha conta</h1><p className="mt-1 text-sm text-[var(--muted)]">{user.email} · {profile?.role === 'admin' ? 'Administrador' : 'Usuário'}</p>{message && <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}{error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}<Form title="Alterar nome" onSubmit={saveName}><label>Nome<input name="name" defaultValue={profile?.name ?? ''} required /></label></Form><Form title="Alterar senha" onSubmit={savePassword}><label>Senha atual<input name="current" type="password" required /></label><label>Nova senha<input name="password" type="password" required /></label><label>Confirmar nova senha<input name="confirmation" type="password" required /></label></Form><button onClick={() => void logout().then(() => router.replace('/login'))} className="mt-6 rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700">Sair da conta</button></main>;
}
function Form({ title, children, onSubmit }: { title: string; children: React.ReactNode; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) { return <form onSubmit={onSubmit} className="mt-6 rounded-xl border border-[var(--border)] bg-white p-5"><h2 className="font-semibold">{title}</h2><div className="mt-3 space-y-3 [&_label]:block [&_label]:text-sm [&_label]:font-medium [&_input]:mt-1 [&_input]:block [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-[var(--border)] [&_input]:p-2">{children}</div><button className="mt-4 rounded-lg bg-[var(--brand)] px-3 py-2 text-sm font-semibold text-white">Salvar</button></form>; }
