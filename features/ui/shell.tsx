'use client';
import { useEffect, useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  Banknote,
  ChartColumn,
  CalendarDays,
  Shapes,
  UserRound,
  Users,
  PanelLeftClose,
  PanelLeftOpen,
  Eye,
  EyeOff,
  LogOut,
  MoreHorizontal,
  Plus,
  Settings2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/auth-provider';
import { Brand, Dialog, Theme, usePreference } from './controls';

const links = [
  ['painel', 'Painel', LayoutDashboard],
  ['anual', 'Anual', CalendarDays],
  ['graficos', 'Gráficos', ChartColumn],
  ['recebimentos', 'Recebimentos', Banknote],
  ['investimentos', 'Investimentos', TrendingUp],
  ['categorias', 'Categorias', Shapes],
  ['perfil', 'Perfil', UserRound],
  ['admin', 'Usuários', Users],
] as const;
export type Screen = (typeof links)[number][0];
export function Shell({
  active,
  title,
  children,
  tools,
  create,
}: {
  active: Screen;
  title: string;
  children: ReactNode;
  tools?: ReactNode;
  create?: () => void;
}) {
  const { user, profile, logout } = useAuth();
  const router = useRouter();
  const [compact, toggle] = usePreference('compact');
  const [hidden, hide] = usePreference('private');
  const [more, setMore] = useState(false);
  const name = profile?.name || user?.email || 'Minha conta';
  const nav = links
    .filter(([key]) => key !== 'admin' || profile?.role === 'admin')
    .map(([key, label, Icon]) => {
      const dashboard = ['painel', 'anual', 'graficos', 'investimentos', 'recebimentos'].includes(key);
      const href = dashboard ? '/dashboard/#' + key : '/' + key;
      const content = (
        <>
          <Icon />
          <span>{label}</span>
        </>
      );
      const current = active === key ? 'page' : undefined;
      return dashboard ? (
        <a
          key={key}
          href={create ? '#' + key : '/controle-gastos' + href}
          title={label}
          aria-label={label}
          aria-current={current}
          onClick={() => {
            setMore(false);
            window.scrollTo(0, 0);
          }}
        >
          {content}
        </a>
      ) : (
        <Link
          key={key}
          aria-label={label}
          title={label}
          aria-current={current}
          onClick={() => setMore(false)}
          href={href}
        >
          {content}
        </Link>
      );
    });
  const exit = (
    <button onClick={() => void logout().then(() => router.replace('/login'))} aria-label="Sair" title="Sair">
      <LogOut />
      <span>Sair</span>
    </button>
  );
  const add = create ? (
    <button className="primary new" onClick={create} aria-label="Novo lançamento">
      <Plus />
      <span>Novo lançamento</span>
    </button>
  ) : (
    <a className="primary new" href="/controle-gastos/dashboard/#novo" aria-label="Novo lançamento">
      <Plus />
    </a>
  );
  return (
    <div className={'shell ' + (compact ? 'compact' : '')}>
      <a href="#conteudo" className="skip">
        Pular para o conteúdo
      </a>
      <aside>
        <Brand />
        <nav aria-label="Principal">
          <small>Finanças</small>
          {nav.slice(0, 6)}
          <small>Conta</small>
          {nav.slice(6)}
        </nav>
        <div className="side-end">
          <Link href="/perfil" className="identity" title={name}>
            <b>{name.slice(0, 1).toUpperCase()}</b>
            <span>{name}</span>
          </Link>
          {exit}
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button
            className="icon desktop"
            onClick={toggle}
            aria-label={compact ? 'Expandir menu' : 'Recolher menu'}
          >
            {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
          <span className="topname desktop">Olá, {name.split(' ')[0]}</span>
          <div className="mobile">
            <Brand />
          </div>
          <div className="row end">
            <button
              className="icon"
              aria-label={hidden ? 'Mostrar valores' : 'Ocultar valores'}
              title={hidden ? 'Mostrar valores' : 'Ocultar valores'}
              onClick={hide}
            >
              {hidden ? <EyeOff /> : <Eye />}
            </button>
            <Theme />
            <Link href="/perfil" aria-label="Minha conta" className="avatar desktop">
              {name.slice(0, 1).toUpperCase()}
            </Link>
          </div>
        </header>
        <main id="conteudo" tabIndex={-1}>
          <div className="page-heading">
            <h1>{title}</h1>
            <div className="tools">
              {tools}
              {create && <div className="desktop">{add}</div>}
            </div>
          </div>
          {children}
        </main>
      </div>
      <nav className="bottom" aria-label="Navegação móvel">
        {nav[0]}
        {nav[1]}
        {add}
        {nav[2]}
        <button
          aria-expanded={more}
          onClick={() => setMore(true)}
          aria-current={nav.slice(3).some((n) => n.key === active) ? 'page' : undefined}
        >
          {create ? <MoreHorizontal /> : <Settings2 />}Mais
        </button>
      </nav>
      {more && (
        <Dialog title="Mais opções" close={() => setMore(false)}>
          <nav className="menu-list">
            {nav.slice(3)}
            {exit}
          </nav>
        </Dialog>
      )}
    </div>
  );
}
export function useGuard() {
  const auth = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!auth.loading && !auth.user) router.replace('/login');
  }, [auth.loading, auth.user, router]);
  return auth;
}
export function Loading() {
  return (
    <main className="loading" role="status">
      <Brand />
      <p>Carregando…</p>
    </main>
  );
}
