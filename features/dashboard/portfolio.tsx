import { useState, type ReactNode } from 'react';
import type { Category, Entry, Movement } from '@/types/domain';
import { annualRate, assetKey, portfolioTimeline, type PortfolioMonth } from '../finance/finance-changes';
import { currency, percentLabel } from '../finance/calculations';
import { MONTHS } from '../finance/constants';
import { Plot } from '../charts/finance-charts';
import { movements, type Editor } from './editors';

const money = (cents: number) => currency(cents / 100);
const rate = (value: number | null) =>
  value === null
    ? '—'
    : value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
const date = (p: number) => MONTHS[p % 12].slice(0, 3).toLowerCase() + '/' + Math.floor(p / 12);

function Coverage({ row }: { row: PortfolioMonth }) {
  if (!row.assetCount) return <small>Sem posição em aberto</small>;
  const status = !row.closed ? 'Pendente' : row.missing.length ? 'Parcial' : 'Completo';
  return (
    <span className={'coverage ' + (row.missing.length ? 'pending' : '')}>
      {status} · {row.closedCount} de {row.assetCount}
    </span>
  );
}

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
  const start = year * 12;
  const now = new Date();
  const today = now.getFullYear() * 12 + now.getMonth();
  const lastEntry = list.find((e) => e.year === year);
  const through = Math.min(start + 11, Math.max(today, lastEntry ? start + lastEntry.month : start - 1));
  const months = portfolioTimeline(list, through);
  const rows = [...months].filter(([p]) => p >= start);
  const latest = rows.at(-1)?.[1];
  const total = (field: 'gain' | 'deposit' | 'withdraw') =>
    money(rows.reduce((s, [, row]) => s + row[field], 0));
  const reported = rows.filter(([, row]) => row.closed);
  const rateEnd = rows
    .slice()
    .reverse()
    .find(([, row]) => row.rate !== null)?.[0];
  const yearly = rateEnd === undefined ? null : annualRate(months, year, rateEnd % 12);
  const annualLabel = yearly === null ? 'Rentabilidade no ano' : 'Rentabilidade no ano até ' + date(rateEnd!);
  const positions = !asset && latest ? latest.holdings.slice().sort((a, b) => b.balance - a.balance) : [];
  function add(movement: Movement, name = asset, month?: number) {
    const cat =
      (name &&
        history
          .slice()
          .reverse()
          .find((e) => assetKey(e.asset!) === assetKey(name))?.catId) ||
      categories.find((c) => c.id === 'invest' && c.subcats.length)?.id;
    open({ kind: 'add', movement, asset: name, cat, month });
  }
  const series = (field: 'balance' | 'capital' | 'gain') =>
    MONTHS.map((_, i) => {
      const row = months.get(start + i);
      return !row || (field === 'gain' && !row.closed) ? null : row[field] / 100;
    });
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
        {!latest ? (
          <p className="hint">
            Sem posição em {year}. Comece pelo saldo inicial ou pela primeira aplicação. Para aproveitar um
            lançamento antigo, edite o tipo no Painel.
          </p>
        ) : (
          <>
            <div className="wallet-values">
              {[
                ['Saldo em ' + date(through), money(latest.balance)],
                ['Aplicações em ' + year, total('deposit')],
                ['Resgates em ' + year, total('withdraw')],
                ['Rendimento apurado em ' + year, reported.length ? total('gain') : '—'],
                ['Capital líquido', money(latest.capital)],
                [
                  'Rendimento acumulado',
                  [...months.values()].some((r) => r.closed) ? money(latest.cumulativeGain) : '—',
                ],
                ['Rentabilidade de ' + date(through), rate(latest.rate)],
                [annualLabel, rate(yearly)],
              ].map(([label, value]) => (
                <div key={label}>
                  <small>{label}</small>
                  <h2 className={value.startsWith('-') ? 'negative' : ''}>{value}</h2>
                </div>
              ))}
            </div>
            <div className="close-status">
              <strong>Fechamento de {MONTHS[through % 12].toLowerCase()}</strong>
              <Coverage row={latest} />
            </div>
            {latest.missing.length > 0 && (
              <p className="hint">
                Saldo estimado. {latest.closed ? 'Rendimento parcial.' : 'Rendimento do mês pendente.'} Falta
                atualizar {latest.missing.join(', ')}.
              </p>
            )}
            {rows.some(([p, r]) => r.from < p) && (
              <p className="notice">
                Há rendimentos de vários meses registrados no fechamento. Confira os períodos no histórico.
              </p>
            )}
            <details className="wallet-help">
              <summary>
                Como interpretar os valores <span aria-hidden="true">⌄</span>
              </summary>
              <p>
                Capital líquido soma saldos iniciais e aplicações e desconta resgates desde o início. Pode
                ficar negativo se você retirar também os ganhos. Somado ao rendimento acumulado, ele
                corresponde ao saldo.
              </p>
              <p>
                O rendimento em reais entra no ano do fechamento. Sem extrato, o saldo considera apenas
                movimentações. Cada investimento precisa de um fechamento por mês enquanto houver saldo ou
                movimentos.
              </p>
              <p>
                A rentabilidade é estimada pelo método Dietz modificado. Sem datas diárias, aplicações e
                resgates têm peso de meio mês. O percentual anual compõe os meses consecutivos desde janeiro
                ou o início da posição até o mês indicado. O traço indica dados insuficientes, período sem
                fechamento completo ou base não positiva.
              </p>
            </details>
          </>
        )}
      </section>
      {positions.length > 0 && (
        <section className="card">
          <h2>Distribuição da carteira</h2>
          <p className="hint">Selecione um investimento para ver seu histórico e sua rentabilidade.</p>
          {positions.map((x) => (
            <button key={x.key} className="asset-share" onClick={() => setFilter(x.key)}>
              <strong>{x.name}</strong>
              <span>
                {money(x.balance)} · {percentLabel(x.balance, latest!.balance)}
              </span>
              <progress aria-label={'Participação de ' + x.name} value={x.balance} max={latest!.balance} />
            </button>
          ))}
        </section>
      )}
      {latest && (
        <Plot
          title={'Patrimônio e capital líquido em ' + year}
          lines={[
            { name: 'Saldo', data: series('balance'), color: '#149979' },
            { name: 'Capital líquido', data: series('capital'), color: '#8a69d5' },
            { name: 'Rendimento apurado', data: series('gain'), bar: true, color: '#5182cb' },
          ]}
        />
      )}
      <section className="card">
        <h2>Fechamentos e movimentações de {year}</h2>
        {!rows.length && <p className="hint">Nenhuma movimentação neste ano.</p>}
        {rows
          .slice()
          .reverse()
          .map(([period, row]) => (
            <div className="month-close" key={period}>
              <div className="close-status">
                <h3>{MONTHS[period % 12]}</h3>
                <Coverage row={row} />
              </div>
              <p>
                Saldo {money(row.balance)} · Rendimento {row.closed ? money(row.gain) : '—'} · Rentabilidade{' '}
                {rate(row.rate)}
              </p>
              {row.from < period && (
                <p className="hint">
                  Inclui rendimento acumulado desde {date(row.from)} até {date(period)}. Selecione o
                  investimento para ver o período individual.
                </p>
              )}
              {row.missing.length > 0 && (
                <div className="pending-list">
                  <small>Falta atualizar</small>
                  {row.missing.map((name) => (
                    <button
                      className="subtle"
                      key={name}
                      aria-label={'Fechar ' + name + ' em ' + MONTHS[period % 12]}
                      onClick={() => add('closing', name, period % 12)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
              {list.filter((e) => e.year * 12 + e.month === period).map(renderEntry)}
            </div>
          ))}
      </section>
    </div>
  );
}
