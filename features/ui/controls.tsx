'use client';
import {
  useEffect,
  useRef,
  useId,
  useState,
  type ReactNode,
  type InputHTMLAttributes,
  useSyncExternalStore,
} from 'react';
import {
  Eye,
  EyeOff,
  X,
  Moon,
  Sun,
  Wallet,
  House,
  Target,
  ChartNoAxesCombined,
  ShoppingBag,
  PiggyBank,
  Shapes,
} from 'lucide-react';

export function Dialog({
  title,
  children,
  close,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const el = ref.current!;
    const origin = document.activeElement;
    el.showModal();
    (
      el.querySelector<HTMLElement>('[data-initial],input:not([type=hidden]),select') ??
      el.querySelector('button')
    )?.focus();
    return () => {
      el.close();
      if (origin instanceof HTMLElement && origin.isConnected) origin.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Tab') return;
        const nodes = [
          ...e.currentTarget.querySelectorAll<HTMLElement>(
            'a[href], input, button, select, textarea, [tabindex="0"]',
          ),
        ].filter((n) => !n.matches(':disabled') && n.getClientRects().length);
        const first = nodes[0],
          last = nodes.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        }
        if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }}
    >
      <header className="line">
        <h2 id={id}>{title}</h2>
        <button className="icon" type="button" aria-label="Fechar" disabled={busy} onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Actions({
  close,
  busy,
  label = 'Salvar',
  danger = false,
  disabled = false,
}: {
  close: () => void;
  busy: boolean;
  label?: string;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <footer className="actions">
      <button type="button" disabled={busy} onClick={close}>
        Cancelar
      </button>
      <button type="submit" className={danger ? 'danger' : 'primary'} disabled={busy || disabled}>
        {busy ? 'Aguarde…' : label}
      </button>
    </footer>
  );
}
export function Password({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const [visible, set] = useState(false);
  return (
    <div>
      <label htmlFor={props.name}>{label}</label>
      <div className="password">
        <input {...props} id={props.name} required type={visible ? 'text' : 'password'} />
        <button
          className="icon"
          type="button"
          aria-label={(visible ? 'Ocultar ' : 'Mostrar ') + label.toLowerCase()}
          onClick={() => set(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}
function subscribe(fn: () => void) {
  window.addEventListener('storage', fn);
  window.addEventListener('preferences', fn);
  return () => {
    window.removeEventListener('storage', fn);
    window.removeEventListener('preferences', fn);
  };
}
export function usePreference(key: string) {
  const value = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem('cg-' + key) === '1',
    () => false,
  );
  return [
    value,
    () => {
      localStorage.setItem('cg-' + key, value ? '0' : '1');
      window.dispatchEvent(new Event('preferences'));
    },
  ] as const;
}
export function Theme() {
  const [dark, toggle] = usePreference('dark');
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  return (
    <button
      className="icon"
      aria-label={dark ? 'Usar tema claro' : 'Usar tema escuro'}
      title={dark ? 'Tema claro' : 'Tema escuro'}
      onClick={toggle}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
export function Brand() {
  return (
    <span className="brand">
      <span>
        <Wallet size={23} />
      </span>
      <span>
        Controle <em>de Gastos</em>
      </span>
    </span>
  );
}
export function CategoryIcon({ id, color }: { id: string; color: string }) {
  if (id === 'invest') color = 'var(--blue)';
  const Icon =
    (
      {
        fixed: House,
        variable: ShoppingBag,
        reserve: PiggyBank,
        goals: Target,
        invest: ChartNoAxesCombined,
      } as Record<string, typeof House>
    )[id] ?? Shapes;
  return (
    <span
      aria-hidden
      className="cat-icon"
      style={{
        background: 'color-mix(in srgb,' + color + ' 13%,var(--surface))',
        color: 'color-mix(in srgb,' + color + ' 72%,var(--ink))',
      }}
    >
      <Icon />
    </span>
  );
}
