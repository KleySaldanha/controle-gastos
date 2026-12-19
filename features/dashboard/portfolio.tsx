import { useState, type ReactNode } from 'react';
import type { Category, Entry, Movement } from '@/types/domain';
import { assetKey, portfolio } from '../finance/finance-changes';
import { currency } from '../finance/calculations';
import { MONTHS } from '../finance/constants';
import { Plot } from '../charts/finance-charts';
import { movements, type Editor } from './editors';

export function Portfolio({
  entries,
  year,
  categories,
  open,
  renderEntry,
}: {
  entries: Entry[];
  year: number;
  categories: Category[];
  open: (e: Editor) => void;
  renderEntry: (e: Entry) => ReactNode;
}) {
  const [filter, setFilter] = useState('');
  const history = entries.filter((e) => e.movement);
  const names = new Map(history.map((e) => [assetKey(e.asset!), e.asset!]));
  const asset = names.get(filter) ?? '';
  const list = history
    .filter((e) => !asset || assetKey(e.asset!) === filter)
    .sort((a, b) => b.year - a.year || b.month - a.month);
  const months = portfolio(list);
  const rows = [...months].filter(([period]) => Math.floor(period / 12) === year);
  const total = (field: 'gain' | 'deposit' | 'withdraw') =>
    currency(rows.reduce((s, [, row]) => s + row[field], 0) / 100);
  const previous = [...months].filter(([period]) => period < year * 12).at(-1);
  const latest = rows.at(-1) ?? previous;
  const now = new Date();
  const last = Math.max(latest?.[0] ?? -1, now.getFullYear() * 12 + now.getMonth());

  const series = MONTHS.map((_, i) => {
    const period = year * 12 + i;
    const balance = rows.filter(([key]) => key <= period).at(-1)?.[1].balance ?? previous?.[1].balance;
    return balance === undefined || period > last ? null : balance / 100;
  });
  function add(movement: Movement) {
    const cat = asset ? list[0]?.catId : categories.find((c) => c.id === 'invest' && c.subcats.length)?.id;
    open({ kind: 'add', movement, asset, cat });
  }
  return (
    <div className="portfolio">
      <section className="card">
        <div className="wallet-actions">
          <label>
            Carteira
            <select value={asset ? filter : ''} onChange={(e) => setFilter(e.target.value)}>
              <option value="">Todos os investimentos</option>
              {[...names].map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          {(Object.keys(movements) as Movement[]).map((m) => (
            <button
              key={m}
              className={m === (latest ? 'deposit' : 'opening') ? 'primary' : 'subtle'}
              onClick={() => add(m)}
            >
              {movements[m]}
            </button>
          ))}
        </div>
        <p className="hint">
          Comece pelo saldo inicial ou pela primeira aplicação. Use o mesmo nome em cada movimentação do
          investimento. Para aproveitar um lançamento antigo, edite o tipo no Painel.
        </p>
        <div className="wallet-values">
          {[
            ['Saldo em ' + year, currency((latest?.[1].balance ?? 0) / 100)],
            ['Aplicações', total('deposit')],
            ['Resgates', total('withdraw')],
            ['Rendimento apurado', rows.some(([, row]) => row.closed) ? total('gain') : '—'],
          ].map(([label, value]) => (
            <div key={label}>
              <small>{label}</small>
              <h2>{value}</h2>
            </div>
          ))}
        </div>
        <p className="hint">
          O saldo é estimado entre fechamentos. O rendimento é a diferença entre o saldo informado e o
          esperado após aplicações e resgates. Sem fechamento, a variação fica para a próxima atualização.
        </p>
      </section>
      {latest && (
        <Plot
          title={'Evolução em ' + year}
          lines={[
            { name: 'Saldo', data: series, color: '#149979' },
            {
              name: 'Rendimento apurado',
              data: MONTHS.map((_, i) =>
                months.get(year * 12 + i)?.closed ? months.get(year * 12 + i)!.gain / 100 : null,
              ),
              bar: true,
              color: '#5182cb',
            },
          ]}
        />
      )}
      <section className="card recent">
        <h2>Movimentações de {year}</h2>
        {!rows.length && <p className="hint">Nenhuma movimentação neste ano.</p>}
        {rows
          .slice()
          .reverse()
          .map(([period, row]) => (
            <div key={period}>
              <p className="notice">
                {MONTHS[period % 12]} · Saldo {currency(row.balance / 100)} · Rendimento apurado{' '}
                {row.closed ? currency(row.gain / 100) : '—'}
              </p>
              {list.filter((e) => e.year * 12 + e.month === period).map(renderEntry)}
            </div>
          ))}
      </section>
    </div>
  );
}
