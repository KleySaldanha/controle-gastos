'use client';
import { useState, type FormEvent } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { db } from '@/lib/firebase/client';
import { Shell, Loading, useGuard } from '@/features/ui/shell';
import { Password } from '@/features/ui/controls';

export function ProfileClient() {
  const { user, profile, loading, logout } = useGuard();
  if (loading || !user) return <Loading />;
  const account = user;
  async function saveName(form: HTMLFormElement) {
    const name = String(new FormData(form).get('name')).trim();
    if (!name) return 'Informe um nome.';
    await updateDoc(doc(db, 'users', account.uid), { name });
  }
  async function savePassword(form: HTMLFormElement) {
    const values = new FormData(form),
      password = String(values.get('password'));
    if (password.length < 6 || password !== values.get('confirmation'))
      return 'Use pelo menos 6 caracteres e confirme a mesma senha.';
    await reauthenticateWithCredential(
      account,
      EmailAuthProvider.credential(account.email ?? '', String(values.get('current'))),
    );
    await updatePassword(account, password);
    form.reset();
  }
  return (
    <Shell active="perfil" title="Minha conta">
      <div key={user.uid} className="profile-grid">
        <section className="card">
          <h2>Dados pessoais</h2>
          <p className="hint">
            {user.email} · {profile?.role === 'admin' ? 'Administrador' : 'Usuário'}
          </p>
          <AccountForm save={saveName} success="Nome atualizado." label="Salvar nome">
            <label>
              Nome
              <input name="name" required defaultValue={profile?.name} />
            </label>
          </AccountForm>
          <button className="outline-danger" onClick={() => void logout()}>
            Sair da conta
          </button>
        </section>
        <section className="card">
          <h2>Alterar senha</h2>
          <p className="hint">Use pelo menos 6 caracteres.</p>
          <AccountForm save={savePassword} success="Senha alterada." label="Alterar senha">
            <Password label="Senha atual" name="current" autoComplete="current-password" />
            <Password label="Nova senha" name="password" autoComplete="new-password" minLength={6} />
            <Password
              label="Confirmar nova senha"
              name="confirmation"
              autoComplete="new-password"
              minLength={6}
            />
          </AccountForm>
        </section>
      </div>
    </Shell>
  );
}
function AccountForm({
  save,
  label,
  success,
  children,
}: {
  save: (form: HTMLFormElement) => Promise<string | undefined>;
  label: string;
  success: string;
  children: React.ReactNode;
}) {
  const [message, set] = useState('');
  const [busy, pending] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    pending(true);
    set('');
    try {
      set((await save(e.currentTarget)) || success);
    } catch {
      set('Não foi possível salvar. Confira os dados e sua conexão.');
    } finally {
      pending(false);
    }
  }
  return (
    <form className="fields" onSubmit={submit} onInput={() => set('')}>
      {children}
      {message && <p role={message === success ? 'status' : 'alert'}>{message}</p>}
      <button disabled={busy} className="primary">
        {busy ? 'Salvando…' : label}
      </button>
    </form>
  );
}
