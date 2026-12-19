'use client';

import { Brand, Password, Theme } from '@/features/ui/controls';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import {
  sendPasswordResetEmail,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { auth, db } from '@/lib/firebase/client';

export function LoginForm({ register = false }: { register?: boolean }) {
  const [reset, setReset] = useState(false);
  const [sent, setSent] = useState(false);
  function switchMode() {
    setReset(!reset);
    setError('');
    setSent(false);
  }
  const router = useRouter();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError('');
    try {
      const email = String(form.get('email')).trim();
      if (reset) {
        await sendPasswordResetEmail(auth, email);
        setSent(true);
        return;
      }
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
        await setDoc(ref, {
          name: name || email.split('@')[0],
          email: user.email,
          role: 'user',
          active: true,
          createdAt: new Date().toISOString(),
        });
      } else if (snapshot.get('active') === false) {
        await auth.signOut();
        setError('Conta desativada.');
        return;
      }
      router.replace('/dashboard');
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      if (code === 'auth/network-request-failed')
        setError('Sem conexão. Verifique a rede e tente novamente.');
      else if (code === 'auth/too-many-requests')
        setError('Muitas tentativas. Aguarde um pouco e tente novamente.');
      else if (reset && code === 'auth/user-not-found') setSent(true);
      else
        setError(
          register
            ? 'Cadastro não concluído. Se já tem conta, tente entrar.'
            : reset
              ? 'Não foi possível enviar o e-mail. Tente novamente.'
              : 'Confira seu e-mail e sua senha e tente novamente.',
        );
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="auth-page">
      <section className="auth-art">
        <Brand />
        <div>
          <p>Finanças pessoais</p>
          <h1>
            Seu dinheiro,
            <br />
            mês a mês.
          </h1>
          <p>Acompanhe suas despesas, seu saldo e seus investimentos em um só lugar.</p>
        </div>
        <svg viewBox="0 0 600 265" aria-hidden="true">
          {Array.from({ length: 21 }, (_, i) => (
            <path
              key={i}
              d={
                'M-30 ' +
                (186 + i * 7) +
                ' C170 ' +
                (187 - i * 8) +
                ' 240 ' +
                (350 + i * 4) +
                ' 640 ' +
                (22 + i * 9)
              }
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            />
          ))}
        </svg>
      </section>
      <div className="auth-body">
        <div className="auth-tools">
          <div className="mobile">
            <Brand />
          </div>
          <Theme />
        </div>
        <form className="auth-form fields" onSubmit={handleSubmit}>
          <div>
            <h2>{register ? 'Crie sua conta' : reset ? 'Recuperar senha' : 'Entre na sua conta'}</h2>
            <p className="hint">
              {register
                ? 'Cadastre-se para organizar suas finanças.'
                : reset
                  ? 'Informe o e-mail usado no cadastro.'
                  : 'Use seu e-mail e sua senha para continuar.'}
            </p>
          </div>
          {register && (
            <label>
              Nome
              <input name="name" autoComplete="name" placeholder="Seu nome" required />
            </label>
          )}
          <label>
            E-mail
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="voce@exemplo.com"
            />
          </label>
          {!reset && (
            <Password
              name="password"
              label="Senha"
              minLength={register ? 6 : undefined}
              autoComplete={register ? 'new-password' : 'current-password'}
            />
          )}
          {register && (
            <>
              <small>Use pelo menos 6 caracteres.</small>
              <Password
                label="Confirme a senha"
                minLength={6}
                name="confirmation"
                autoComplete="new-password"
              />
            </>
          )}
          {!register && !reset && (
            <button className="text-link forgot" type="button" disabled={pending} onClick={switchMode}>
              Esqueci a senha
            </button>
          )}
          {error && <p role="alert">{error}</p>}
          {sent && (
            <p role="status">
              Se o e-mail estiver cadastrado, você receberá as instruções de recuperação.
            </p>
          )}
          {!sent && (
            <button className="primary" disabled={pending}>
              {pending ? 'Aguarde…' : reset ? 'Enviar instruções' : register ? 'Cadastrar' : 'Entrar'}
              <ArrowRight />
            </button>
          )}
          {reset ? (
            <button type="button" onClick={switchMode} disabled={pending}>
              Voltar ao login
            </button>
          ) : (
            <p className="center">
              {register ? 'Já tem uma conta? ' : 'Primeiro acesso? '}
              <Link className="text-link" href={register ? '/login' : '/cadastro'}>
                {register ? 'Entrar' : 'Criar conta'}
              </Link>
            </p>
          )}
        </form>
      </div>
    </main>
  );
}
