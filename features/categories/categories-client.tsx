'use client';
import { useState, type FormEvent } from 'react';
import { ArrowUp, ArrowDown, Plus, ChevronDown, Trash2, Pencil, Search } from 'lucide-react';
import { useFinance } from '@/features/finance/use-finance';
import { DEFAULT_CATEGORIES, defaultsToDeposit } from '@/features/finance/constants';
import type { Category } from '@/types/domain';
import { Shell, Loading, useGuard } from '@/features/ui/shell';
import { CategoryIcon, Dialog, Actions } from '@/features/ui/controls';
import { FinanceConflict } from '@/features/finance/finance-changes';

type Task = { type: 'category' | 'sub' | 'remove'; cat?: Category; sub?: string };
function moved<T>(items: T[], i: number, delta: number) {
  const result = [...items];
  const [item] = result.splice(i, 1);
  result.splice(i + delta, 0, item);
  return result;
}
export function CategoriesClient() {
  const { user, loading } = useGuard();
  return !user || loading ? <Loading /> : <Manager key={user.uid} uid={user.uid} />;
}
function Manager({ uid }: { uid: string }) {
  const f = useFinance(uid);
  const { data, persist } = f;
  const [task, setTask] = useState<Task>();
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState<string[]>([]);
  const [name, setName] = useState('');
  if (f.failed)
    return (
      <main role="alert">
        Falha ao carregar categorias. <button onClick={f.retry}>Tentar novamente</button>
      </main>
    );
  if (!data) return <Loading />;
  const cats = data.categories ?? DEFAULT_CATEGORIES;
  const count = (cat: Category, sub?: string) =>
    data.entries.filter((e) => e.catId === cat.id && (!sub || e.subcat === sub)).length;
  const query = filter.trim().toLocaleLowerCase('pt-BR');
  const matches = (c: Category) =>
    [c.name, ...c.subcats].some((s) => s.toLocaleLowerCase('pt-BR').includes(query));
  const busy = persist.isPending;
  function start(t: Task) {
    f.begin();
    setError('');
    setName(t.type === 'category' ? (t.cat?.name ?? '') : (t.sub ?? ''));
    setTask(t);
  }
  function close() {
    f.end();
    persist.reset();
    setTask(undefined);
  }
  function save(categories: Category[], rename?: { catId: string; from: string; to: string }) {
    if (!busy)
      persist.mutate(
        { kind: 'categories', before: cats, categories, rename },
        {
          onSuccess: () => {
            if (task) close();
          },
        },
      );
  }
  const replace = (cat: Category) => cats.map((c) => (c.id === cat.id ? cat : c));
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!task || busy) return;
    const { cat, sub, type } = task;
    if (type === 'remove' && cat) {
      if (count(cat, sub)) return setError('Mova ou exclua os lançamentos vinculados primeiro.');
      return save(
        sub
          ? replace({ ...cat, subcats: cat.subcats.filter((s) => s !== sub) })
          : cats.filter((c) => c.id !== cat.id),
      );
    }
    const next = name.trim();
    if (!next) return setError('Informe um nome.');
    if (type === 'sub' && cat) {
      if (cat.subcats.some((s) => s !== sub && s.toLocaleLowerCase() === next.toLocaleLowerCase()))
        return setError('Já existe uma subcategoria com esse nome.');
      return save(
        replace({
          ...cat,
          subcats: sub ? cat.subcats.map((s) => (s === sub ? next : s)) : [...cat.subcats, next],
        }),
        sub ? { catId: cat.id, from: sub, to: next } : undefined,
      );
    }
    if (cats.some((c) => c.id !== cat?.id && c.name.toLocaleLowerCase() === next.toLocaleLowerCase()))
      return setError('Já existe uma categoria com esse nome.');
    const form = new FormData(e.currentTarget);
    const color = String(form.get('color'));
    const bg =
      '#' +
      [1, 3, 5]
        .map((i) =>
          Math.round(parseInt(color.slice(i, i + 2), 16) * 0.18 + 255 * 0.82)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('');
    const result = {
      id: cat?.id ?? 'cat_' + crypto.randomUUID(),
      name: next,
      color,
      bg,
      isExpense: form.has('expense'),
      defaultDeposit: form.has('defaultDeposit'),
      subcats: cat?.subcats ?? [],
    };
    save(cat ? replace(result) : [...cats, result]);
  }
  function controls(c: Category, i: number, sub?: string) {
    const n = count(c, sub);
    const label = sub ?? c.name;
    const move = (delta: number) =>
      save(sub ? replace({ ...c, subcats: moved(c.subcats, i, delta) }) : moved(cats, i, delta));
    return (
      <div className="row controls">
        <button
          className="icon"
          disabled={busy || i === 0 || !!query}
          onClick={() => move(-1)}
          aria-label={'Mover ' + label + ' para cima'}
        >
          <ArrowUp />
        </button>
        <button
          className="icon"
          disabled={busy || i === (sub ? c.subcats : cats).length - 1 || !!query}
          onClick={() => move(1)}
          aria-label={'Mover ' + label + ' para baixo'}
        >
          <ArrowDown />
        </button>
        <button
          className="icon"
          disabled={busy}
          title={sub ? 'Renomear' : 'Editar'}
          aria-label={'Editar ' + label}
          onClick={() => start({ type: sub ? 'sub' : 'category', cat: c, sub })}
        >
          <Pencil />
        </button>
        <button
          className="icon remove"
          disabled={busy || n > 0}
          title={n ? 'Existem lançamentos vinculados' : 'Excluir'}
          aria-label={'Excluir ' + label}
          onClick={() => start({ type: 'remove', cat: c, sub })}
        >
          <Trash2 />
        </button>
      </div>
    );
  }
  const removing = task?.type === 'remove';
  return (
    <Shell
      active="categorias"
      title="Categorias"
      tools={
        <button className="primary" disabled={busy} onClick={() => start({ type: 'category' })}>
          <Plus />
          Nova categoria
        </button>
      }
    >
      <section className="card manager">
        <label className="search">
          <Search />
          <input
            type="search"
            aria-label="Pesquisar categorias"
            placeholder="Buscar categoria ou item"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
        <p className="hint">
          Para excluir um item, mova ou exclua seus lançamentos primeiro.{' '}
          {query && 'Limpe a busca para reordenar.'}
        </p>
        {!task && persist.isError && <p role="alert">{f.message}</p>}
        {!cats.some(matches) && <p>Nenhuma categoria encontrada.</p>}
        {cats.map((c, i) => {
          const show = expanded.includes(c.id) || !!query;
          return (
            matches(c) && (
              <article className="manage-row" key={c.id}>
                <div className="manage-head">
                  <button
                    className="expand"
                    aria-expanded={show}
                    onClick={() => {
                      if (query) setFilter('');
                      setExpanded(show ? expanded.filter((id) => id !== c.id) : [...expanded, c.id]);
                    }}
                  >
                    <CategoryIcon {...c} />
                    <span className="grow">
                      {c.name}
                      <small>
                        {c.isExpense ? 'Despesa' : 'Fora das despesas'}
                        {defaultsToDeposit(c) && ' · Aplicação por padrão'} · {count(c)} lanç. ·{' '}
                        {c.subcats.length} subcategorias
                      </small>
                    </span>
                    <ChevronDown />
                  </button>
                  {controls(c, i)}
                </div>
                {show && (
                  <div className="subcats">
                    {c.subcats.map((s, j) => (
                      <div className="line" key={s}>
                        <span className="grow">
                          {s}
                          <small>{count(c, s)} lanç.</small>
                        </span>
                        {controls(c, j, s)}
                      </div>
                    ))}
                    <button
                      className="text-link"
                      disabled={busy}
                      onClick={() => start({ type: 'sub', cat: c })}
                    >
                      <Plus />
                      Adicionar subcategoria
                    </button>
                  </div>
                )}
              </article>
            )
          );
        })}
      </section>
      {task && (
        <Dialog
          title={
            removing
              ? 'Confirmar exclusão'
              : task.type === 'category'
                ? task.cat
                  ? 'Editar categoria'
                  : 'Nova categoria'
                : task.sub
                  ? 'Renomear subcategoria'
                  : 'Nova subcategoria'
          }
          busy={busy}
          close={close}
        >
          <form onSubmit={submit}>
            <div className="fields">
              {removing ? (
                <p>Excluir “{task.sub ?? task.cat?.name}”? A alteração vale para todos os anos.</p>
              ) : (
                <>
                  <label>
                    Nome
                    <input
                      required
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        setError('');
                      }}
                    />
                  </label>
                  {task.type === 'category' ? (
                    <>
                      <label>
                        Cor
                        <input type="color" name="color" defaultValue={task.cat?.color ?? '#157f66'} />
                      </label>
                      <label className="row">
                        <input type="checkbox" name="expense" defaultChecked={task.cat?.isExpense ?? true} />
                        Incluir no total de despesas
                      </label>
                      <label className="row">
                        <input
                          type="checkbox"
                          name="defaultDeposit"
                          defaultChecked={defaultsToDeposit(task.cat)}
                        />
                        Considerar como aplicação por padrão
                      </label>
                      <p className="hint">
                        Novos lançamentos começam como aplicação. Você pode alterar o tipo antes de salvar.
                      </p>
                      {!task.cat && (
                        <p className="hint">
                          Após salvar, adicione uma subcategoria para registrar lançamentos.
                        </p>
                      )}
                    </>
                  ) : (
                    task.sub && (
                      <p>
                        O novo nome será aplicado a {count(task.cat!, task.sub)} lançamentos em todo o
                        histórico.
                      </p>
                    )
                  )}
                </>
              )}
              {(error || persist.isError) && <p role="alert">{error || f.message}</p>}
            </div>
            <Actions
              close={close}
              busy={busy}
              danger={removing}
              disabled={persist.error instanceof FinanceConflict}
              label={removing ? 'Excluir' : 'Salvar'}
            />
          </form>
        </Dialog>
      )}
    </Shell>
  );
}
