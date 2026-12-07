/** Spickzettel as swipeable cards. */
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import { ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ScreenHeader, cx } from '../components/ui';
import { CHEATS, type CheatBlock } from '../content/cheatsheet';
import { haptic } from '../lib/feedback';
import { nb } from '../lib/format';

export function CheatsScreen() {
  const [[idx, dir], setState] = useState<[number, number]>([0, 0]);
  const chipsRef = useRef<HTMLDivElement>(null);
  const card = CHEATS[idx];

  const go = (next: number) => {
    const n = (next + CHEATS.length) % CHEATS.length;
    haptic('light');
    setState([n, next > idx ? 1 : -1]);
  };

  useEffect(() => {
    const el = chipsRef.current?.children[idx] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [idx]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -60 || info.velocity.x < -400) go(idx + 1);
    else if (info.offset.x > 60 || info.velocity.x > 400) go(idx - 1);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col pt-safe">
      <div className="px-4">
        <ScreenHeader title="Spickzettel" subtitle="Wischen für die nächste Karte" />
      </div>
      <div ref={chipsRef} className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3 pt-1">
        {CHEATS.map((c, i) => (
          <button
            key={c.id}
            type="button"
            onClick={() => go(i)}
            className={cx('shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors', i === idx ? 'bg-ink text-bg' : 'bg-surface-2 text-muted')}
          >
            {c.emoji} {c.title}
          </button>
        ))}
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden px-4">
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={card.id}
            custom={dir}
            variants={{
              enter: (d: number) => ({ x: d >= 0 ? 320 : -320, opacity: 0, rotate: d >= 0 ? 4 : -4 }),
              center: { x: 0, opacity: 1, rotate: 0 },
              exit: (d: number) => ({ x: d >= 0 ? -320 : 320, opacity: 0, rotate: d >= 0 ? -4 : 4 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', damping: 26, stiffness: 260 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.7}
            onDragEnd={onDragEnd}
            className="absolute inset-x-4 top-0 bottom-2 flex flex-col overflow-hidden rounded-3xl border border-line bg-surface"
            style={{ backgroundImage: `radial-gradient(100% 50% at 50% 0%, ${card.color}24, transparent 70%)` }}
          >
            <div className="px-5 pt-5">
              <div className="text-4xl">{card.emoji}</div>
              <h2 className="mt-2 text-2xl font-black tracking-tight">{card.title}</h2>
              <div className="mt-1 text-[12px] font-semibold text-muted tabular">
                Karte {idx + 1} von {CHEATS.length}
              </div>
            </div>
            <div className="no-scrollbar mt-3 flex-1 space-y-3 overflow-y-auto px-5 pb-5">
              {card.blocks.map((b, i) => (
                <Block key={i} b={b} color={card.color} />
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex items-center justify-between px-4 pb-3 pt-1">
        <button type="button" onClick={() => go(idx - 1)} className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-2" aria-label="Vorherige Karte">
          <ChevronLeft />
        </button>
        <div className="flex gap-1.5">
          {CHEATS.map((c, i) => (
            <span key={c.id} className={cx('h-1.5 rounded-full transition-all', i === idx ? 'w-5 bg-ink' : 'w-1.5 bg-white/20')} />
          ))}
        </div>
        <button type="button" onClick={() => go(idx + 1)} className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-2" aria-label="Nächste Karte">
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}

function Block({ b, color }: { b: CheatBlock; color: string }) {
  switch (b.t) {
    case 'text':
      return <p className="text-[15px] leading-relaxed text-ink/90">{nb(b.v)}</p>;
    case 'formula':
      return (
        <div className="rounded-xl border px-3.5 py-2.5 font-mono text-[14px] font-semibold" style={{ borderColor: `${color}55`, background: `${color}14` }}>
          {b.v}
        </div>
      );
    case 'example':
      return (
        <p className="rounded-xl bg-surface-2 px-3.5 py-2.5 text-[14px] leading-snug">
          <span className="mr-1.5 text-[11px] font-bold uppercase tracking-wider text-muted">Beispiel</span>
          {nb(b.v)}
        </p>
      );
    case 'trap':
      return (
        <p className="flex gap-2 rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-[14px] leading-snug text-amber-200">
          <Lightbulb size={17} className="mt-0.5 shrink-0" />
          <span>
            <b>Falle: </b>
            {nb(b.v)}
          </span>
        </p>
      );
    case 'list':
      return (
        <ul className="space-y-1.5">
          {b.v.map((x, i) => (
            <li key={i} className="flex gap-2 text-[14px] leading-snug">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
              <span>{nb(x)}</span>
            </li>
          ))}
        </ul>
      );
    case 'table':
      return (
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-surface-2 text-muted">
              <tr>
                {b.head.map((h) => (
                  <th key={h} className="px-2.5 py-2 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i} className="border-t border-line align-top">
                  {r.map((c, j) => (
                    <td key={j} className={cx('px-2.5 py-2 leading-snug', j === 0 && 'font-bold', j === 2 && 'font-semibold')} style={j === 2 ? { color } : undefined}>
                      {nb(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}
