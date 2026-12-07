/** Small UI kit: buttons, cards, bars, rings, sheets, toggles, toasts. */
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { create } from 'zustand';
import { haptic, play } from '../lib/feedback';

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(' ');
}

/* ---------------- Button ---------------- */

type Variant = 'primary' | 'secondary' | 'ghost' | 'good' | 'danger' | 'gold';
type Size = 'xl' | 'lg' | 'md' | 'sm';

const VARIANTS: Record<Variant, string> = {
  primary: 'grad-brand text-white shadow-lg shadow-fuchsia-900/30',
  secondary: 'bg-surface-2 text-ink border border-line',
  ghost: 'bg-transparent text-muted',
  good: 'bg-good text-white shadow-lg shadow-green-900/30',
  danger: 'bg-bad/15 text-bad border border-bad/30',
  gold: 'grad-gold text-slate-900 shadow-lg shadow-amber-900/30',
};
const SIZES: Record<Size, string> = {
  xl: 'h-16 px-6 text-lg rounded-2xl',
  lg: 'h-14 px-5 text-base rounded-2xl',
  md: 'h-11 px-4 text-sm rounded-xl',
  sm: 'h-9 px-3 text-sm rounded-lg',
};

export function Button(props: {
  children: ReactNode;
  onClick?: () => void;
  variant?: Variant;
  size?: Size;
  className?: string;
  disabled?: boolean;
  full?: boolean;
  quiet?: boolean;
}) {
  const { variant = 'primary', size = 'lg', full, quiet } = props;
  return (
    <motion.button
      type="button"
      whileTap={props.disabled ? undefined : { scale: 0.97 }}
      disabled={props.disabled}
      onClick={() => {
        if (props.disabled) return;
        if (!quiet) {
          haptic('light');
          play('tap');
        }
        props.onClick?.();
      }}
      className={cx(
        'inline-flex items-center justify-center gap-2 font-semibold transition-opacity select-none',
        VARIANTS[variant],
        SIZES[size],
        full && 'w-full',
        props.disabled && 'opacity-40',
        props.className,
      )}
    >
      {props.children}
    </motion.button>
  );
}

/* ---------------- Card ---------------- */

export function Card(props: { children: ReactNode; className?: string; onClick?: () => void; style?: CSSProperties }) {
  const cls = cx('rounded-2xl bg-surface border border-line p-4', props.onClick && 'text-left w-full', props.className);
  if (props.onClick)
    return (
      <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={props.onClick} className={cls} style={props.style}>
        {props.children}
      </motion.button>
    );
  return (
    <div className={cls} style={props.style}>
      {props.children}
    </div>
  );
}

/* ---------------- progress ---------------- */

export function Bar(props: { value: number; color?: string; className?: string; height?: number; animate?: boolean; track?: string }) {
  const v = Math.max(0, Math.min(1, props.value || 0));
  return (
    <div className={cx('w-full overflow-hidden rounded-full', props.className)} style={{ height: props.height ?? 8, background: props.track ?? 'rgb(255 255 255 / 0.08)' }}>
      <motion.div
        className="h-full rounded-full"
        style={{ background: props.color ?? 'linear-gradient(90deg,#8b5cf6,#f97316)' }}
        initial={props.animate === false ? false : { width: 0 }}
        animate={{ width: `${v * 100}%` }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
      />
    </div>
  );
}

export function Ring(props: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode; className?: string }) {
  const size = props.size ?? 56;
  const stroke = props.stroke ?? 6;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, props.value || 0));
  return (
    <div className={cx('relative inline-flex items-center justify-center', props.className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={props.track ?? 'rgb(255 255 255 / 0.1)'} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={props.color ?? '#a78bfa'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          style={{ transition: 'stroke-dashoffset 0.4s linear, stroke 0.3s' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{props.children}</div>
    </div>
  );
}

/* ---------------- count-up ---------------- */

export function CountUp(props: { from?: number; to: number; duration?: number; delay?: number; className?: string; prefix?: string; onTick?: () => void }) {
  const from = props.from ?? 0;
  const [val, setVal] = useState(from);
  const last = useRef(from);
  useEffect(() => {
    let raf = 0;
    let start = 0;
    const dur = props.duration ?? 1100;
    const timer = setTimeout(() => {
      const step = (t: number) => {
        if (!start) start = t;
        const k = Math.min(1, (t - start) / dur);
        const eased = 1 - Math.pow(1 - k, 3);
        const v = Math.round(from + (props.to - from) * eased);
        if (v !== last.current) {
          last.current = v;
          props.onTick?.();
        }
        setVal(v);
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, props.delay ?? 0);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, props.to]);
  return (
    <span className={cx('tabular', props.className)}>
      {props.prefix}
      {val.toLocaleString('de-DE')}
    </span>
  );
}

/* ---------------- sheet & modal ---------------- */

export function Sheet(props: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  return (
    <AnimatePresence>
      {props.open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/60" onClick={props.onClose} />
          <motion.div
            className="relative max-h-[85dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl border-t border-line bg-surface px-5 pt-3 pb-safe"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/15" />
            {props.title && <h2 className="mb-3 text-lg font-bold">{props.title}</h2>}
            {props.children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Modal(props: { open: boolean; children: ReactNode; onClose?: () => void }) {
  return (
    <AnimatePresence>
      {props.open && (
        <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={props.onClose} />
          <motion.div
            className="relative w-full max-w-[360px] rounded-3xl border border-line bg-surface p-6 text-center"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', damping: 16, stiffness: 260 }}
          >
            {props.children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- form controls ---------------- */

export function Toggle(props: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        haptic('light');
        props.onChange(!props.on);
      }}
      className="flex w-full items-center justify-between gap-3 py-3 text-left"
      role="switch"
      aria-checked={props.on}
    >
      <span>
        <span className="block font-medium">{props.label}</span>
        {props.hint && <span className="block text-xs text-muted">{props.hint}</span>}
      </span>
      <span className={cx('relative h-7 w-12 shrink-0 rounded-full transition-colors', props.on ? 'bg-good' : 'bg-white/15')}>
        <motion.span className="absolute top-0.5 h-6 w-6 rounded-full bg-white shadow" animate={{ left: props.on ? 22 : 2 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }} />
      </span>
    </button>
  );
}

export function Segmented<T extends string>(props: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-xl bg-surface-2 p-1">
      {props.options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => {
            haptic('light');
            props.onChange(o.value);
          }}
          className={cx('relative h-10 flex-1 rounded-lg text-sm font-semibold transition-colors', props.value === o.value ? 'text-white' : 'text-muted')}
        >
          {props.value === o.value && <motion.span layoutId={`seg-${props.options.map((x) => x.value).join('')}`} className="absolute inset-0 rounded-lg bg-surface-3" />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Stepper(props: { value: number; min: number; max: number; onChange: (v: number) => void; suffix?: string }) {
  const btn = 'h-10 w-10 rounded-xl bg-surface-2 text-xl font-bold disabled:opacity-30';
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={btn} disabled={props.value <= props.min} onClick={() => props.onChange(props.value - 1)}>
        −
      </button>
      <span className="min-w-16 text-center font-semibold tabular">
        {props.value}
        {props.suffix}
      </span>
      <button type="button" className={btn} disabled={props.value >= props.max} onClick={() => props.onChange(props.value + 1)}>
        +
      </button>
    </div>
  );
}

/* ---------------- toast ---------------- */

interface ToastState {
  msg: string | null;
  id: number;
  show(msg: string): void;
}
export const useToast = create<ToastState>()((set, get) => ({
  msg: null,
  id: 0,
  show(msg) {
    const id = get().id + 1;
    set({ msg, id });
    setTimeout(() => {
      if (get().id === id) set({ msg: null });
    }, 2400);
  },
}));
export const toast = (msg: string) => useToast.getState().show(msg);

export function ToastHost() {
  const { msg, id } = useToast();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center pt-safe">
      <AnimatePresence>
        {msg && (
          <motion.div
            key={id}
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: 8, opacity: 1 }}
            exit={{ y: -30, opacity: 0 }}
            className="mx-4 max-w-[440px] rounded-2xl border border-line bg-surface-3/95 px-4 py-3 text-sm font-medium shadow-xl backdrop-blur"
          >
            {msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- misc ---------------- */

export function SectionTitle(props: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between px-1">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">{props.children}</h3>
      {props.right}
    </div>
  );
}

export function ScreenHeader(props: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 px-1 pb-2 pt-2">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold tracking-tight">{props.title}</h1>
        {props.subtitle && <p className="text-sm text-muted">{props.subtitle}</p>}
      </div>
      {props.right}
    </header>
  );
}
