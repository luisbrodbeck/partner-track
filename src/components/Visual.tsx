/** Renders question exhibits: tables, grouped bar charts, lists. */
import type { Visual as V } from '../questions/types';
import { cx } from './ui';

const SERIES_COLORS = ['#a78bfa', '#38bdf8', '#fb923c', '#34d399'];

const isNumeric = (s: string | number) => typeof s === 'number' || /^[−\-+]?[€$£¥]?\s?[\d.,]+\s?%?$|^[A-Z]{3}\s[\d.,]+$|^[€$£¥][\d.,]+$/.test(String(s).trim());

export function Visual({ v }: { v: V }) {
  if (v.kind === 'table') return <Table v={v} />;
  if (v.kind === 'bars') return <Bars v={v} />;
  return <List v={v} />;
}

function Title({ children }: { children?: string }) {
  if (!children) return null;
  return <div className="mb-2 text-[13px] font-semibold text-ink/90">{children}</div>;
}

function Table({ v }: { v: Extract<V, { kind: 'table' }> }) {
  const numCol = v.columns.map((_, ci) => ci > 0 && v.rows.every((r) => isNumeric(r[ci])));
  // many columns on a 390 px screen: tighter padding, headers may wrap so nothing hides off-screen
  const dense = v.columns.length >= 4;
  return (
    <div className="rounded-2xl border border-line bg-surface-2/60 p-3">
      <Title>{v.title}</Title>
      <div className="no-scrollbar -mx-1 overflow-x-auto">
        <table className={cx('w-full border-collapse tabular', dense ? 'text-[13px]' : 'text-[14px]')}>
          <thead>
            <tr>
              {v.columns.map((c, i) => (
                <th
                  key={i}
                  className={cx('border-b border-white/15 pb-1.5 align-bottom text-[12px] font-semibold leading-tight text-muted', dense ? 'px-1.5' : 'px-2', numCol[i] ? 'text-right' : 'text-left')}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {v.rows.map((r, ri) => (
              <tr key={ri} className="border-b border-white/5 last:border-0">
                {r.map((cell, ci) => (
                  <td key={ci} className={cx('py-1.5', dense ? 'px-1.5' : 'px-2', ci === 0 ? 'font-medium' : '', numCol[ci] ? 'whitespace-nowrap text-right' : 'text-left')}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {v.note && <p className="mt-2 text-[12px] leading-snug text-muted">{v.note}</p>}
    </div>
  );
}

function niceStep(max: number): number {
  const raw = max / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}

function Bars({ v }: { v: Extract<V, { kind: 'bars' }> }) {
  const W = 340;
  const H = 200;
  const left = 30;
  const right = 4;
  const top = 16;
  const bottom = 22;
  const all = v.series.flatMap((s) => s.values);
  const maxV = Math.max(...all, 0);
  const step = niceStep(maxV || 1);
  const yMax = Math.ceil(maxV / step) * step || step;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const nCat = v.categories.length;
  const nSer = v.series.length;
  const groupW = plotW / nCat;
  const barW = Math.min(26, (groupW * 0.78) / nSer);
  const y = (val: number) => top + plotH - (val / yMax) * plotH;
  const ticks = Array.from({ length: Math.round(yMax / step) + 1 }, (_, i) => i * step);
  const labelSize = nCat * nSer > 10 ? 8.5 : 10;
  const fmt = (n: number) => (v.decimals ? n.toFixed(v.decimals) : Math.round(n).toLocaleString('en-US'));
  return (
    <div className="rounded-2xl border border-line bg-surface-2/60 p-3">
      <Title>{v.title}</Title>
      <div className="mb-1 flex flex-wrap gap-x-4 gap-y-1">
        {v.series.map((s, i) => (
          <span key={s.name} className="flex items-center gap-1.5 text-[12px] text-muted">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES_COLORS[i % 4] }} />
            {s.name}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={v.title}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={W - right} y1={y(t)} y2={y(t)} stroke="rgb(255 255 255 / 0.08)" strokeWidth={1} />
            <text x={left - 4} y={y(t) + 3} fontSize={9} textAnchor="end" fill="#7c8aa5">
              {fmt(t)}
            </text>
          </g>
        ))}
        {v.categories.map((c, ci) => {
          const gx = left + ci * groupW + (groupW - barW * nSer) / 2;
          return (
            <g key={c}>
              {v.series.map((s, si) => {
                const val = s.values[ci];
                const x = gx + si * barW;
                return (
                  <g key={s.name}>
                    <rect x={x + 1} y={y(val)} width={barW - 2} height={Math.max(0, top + plotH - y(val))} rx={2.5} fill={SERIES_COLORS[si % 4]} />
                    <text x={x + barW / 2} y={y(val) - 3} fontSize={labelSize} textAnchor="middle" fill="#dbe3f4" className="tabular">
                      {fmt(val)}
                    </text>
                  </g>
                );
              })}
              <text x={left + ci * groupW + groupW / 2} y={H - 6} fontSize={10.5} textAnchor="middle" fill="#9aa8c3">
                {c}
              </text>
            </g>
          );
        })}
      </svg>
      {v.note && <p className="mt-1 text-[12px] leading-snug text-muted">{v.note}</p>}
    </div>
  );
}

function List({ v }: { v: Extract<V, { kind: 'list' }> }) {
  const short = v.items.every((i) => i.length <= 10);
  return (
    <div className="rounded-2xl border border-line bg-surface-2/60 p-3">
      <Title>{v.title}</Title>
      {short ? (
        <div className="flex flex-wrap gap-2">
          {v.items.map((it, i) => (
            <span key={i} className="min-w-11 rounded-lg bg-surface-3 px-2.5 py-1.5 text-center text-[15px] font-semibold tabular">
              {it}
            </span>
          ))}
        </div>
      ) : (
        <ol className="space-y-1.5 text-[14px] leading-snug">
          {v.items.map((it, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[11px] font-bold text-muted">{i + 1}</span>
              <span>{it}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
