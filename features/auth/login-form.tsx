'use client';

import Link from 'next/link';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { auth, db } from '@/lib/firebase/client';

export function LoginForm({ register = false }: { register?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true); setError('');
    try {
      const email = String(form.get('email')).trim();
      const password = String(form.get('password'));
      const name = String(form.get('name') ?? '').trim();
      if (register && (!name || password !== form.get('confirmation'))) {
        setError('Preencha o nome e confirme a senha corretamente.');
        return;
      }
      const login = register ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
      const { user } = await login(auth, email, password);
      const ref = doc(db, 'users', user.uid);
      const snapshot = await getDoc(ref);
      if (!snapshot.exists()) {
        await setDoc(ref, { name: name || email.split('@')[0], email: user.email, role: 'user', active: true, createdAt: new Date().toISOString() });
      } else if (snapshot.get('active') === false) {
        await auth.signOut();
        setError('Conta desativada.');
        return;
      }
      router.replace('/dashboard');
    } catch {
      setError(register ? 'Cadastro não concluído. Se já criou a conta, tente entrar.' : 'Falha ao entrar. Verifique os dados e a conexão.');
    } finally { setPending(false); }
  }

  return <main className="grid min-h-screen place-items-center p-6"><form onSubmit={handleSubmit} className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-white p-8 shadow-sm">
    <h1 className="text-xl font-bold">Controle de Gastos</h1><p className="mt-1 text-sm text-[var(--muted)]">{register ? 'Crie sua conta' : 'Entre na sua conta'}</p>
    {register && <label className="mt-4 block">Nome<input required name="name" className="block w-full rounded-lg border p-2" /></label>}
    <label className="mt-6 block text-sm font-medium">E-mail<input required name="email" type="email" className="mt-1 w-full rounded-lg border border-[var(--border)] p-2" /></label>
    <label className="mt-4 block text-sm font-medium">Senha<input required name="password" type="password" className="mt-1 w-full rounded-lg border border-[var(--border)] p-2" /></label>
    {register && <label className="mt-4 block">Confirme a senha<input required minLength={6} type="password" name="confirmation" className="block w-full rounded-lg border p-2" /></label>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    <button disabled={pending} className="mt-6 w-full rounded-lg bg-[var(--brand)] p-2 font-semibold text-white disabled:opacity-60">{pending ? 'Aguarde...' : register ? 'Cadastrar' : 'Entrar'}</button>
    <Link className="mt-4 block text-center underline" href={register ? '/login' : '/cadastro'}>{register ? 'Já tenho conta' : 'Criar conta'}</Link>
  </form></main>;
}
