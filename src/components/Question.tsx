/** Question body + answer inputs (single choice, multi select, numeric keypad). */
import { motion } from 'framer-motion';
import { Check, Delete, X } from 'lucide-react';
import type { Response } from '../game/model';
import { haptic, play } from '../lib/feedback';
import type { MultiQuestion, NumericQuestion, Question, SingleQuestion } from '../questions/types';
import { Visual } from './Visual';
import { cx } from './ui';

const LETTERS = 'ABCDEFGH';
const STYLE_LABEL: Record<string, string> = { tell: 'Tell', sell: 'Sell', participate: 'Participate', delegate: 'Delegate' };

export function QuestionBody({ q, compact }: { q: Question; compact?: boolean }) {
  if (!compact && q.section === 'sprint' && !q.context && !q.visual && q.prompt.length < 60) {
    return <p className="mt-10 text-center text-[32px] font-black leading-tight tracking-tight tabular">{q.prompt}</p>;
  }
  return (
    <div className="space-y-3">
      {q.context && <p className={cx('whitespace-pre-line leading-relaxed text-ink/90', compact ? 'text-[14px]' : 'text-[15px]')}>{q.context}</p>}
      {q.visual && <Visual v={q.visual} />}
      <p className={cx('whitespace-pre-line font-semibold leading-snug', compact ? 'text-[15px]' : 'text-[17px]')}>{q.prompt}</p>
    </div>
  );
}

/* ---------------- single choice ---------------- */

export function OptionList(props: {
  q: SingleQuestion;
  chosen: number | null;
  reveal: boolean;
  onPick?: (i: number) => void;
  dense?: boolean;
}) {
  const { q, chosen, reveal } = props;
  const styles = (q.meta?.styles as string[] | undefined) ?? null;
  const short = q.options.every((o) => o.text.length <= 14);
  return (
    <div className={cx(short && q.options.length === 4 ? 'grid grid-cols-2 gap-2.5' : 'flex flex-col gap-2.5')}>
      {q.options.map((o, i) => {
        const isAnswer = i === q.answer;
        const isChosen = i === chosen;
        const state = !reveal ? (isChosen ? 'chosen' : 'idle') : isAnswer ? 'right' : isChosen ? 'wrong' : 'dim';
        return (
          <motion.button
            key={i}
            type="button"
            disabled={reveal || !props.onPick}
            whileTap={reveal ? undefined : { scale: 0.97 }}
            animate={state === 'wrong' ? { x: [0, -6, 6, -4, 4, 0] } : state === 'right' && reveal ? { scale: [1, 1.03, 1] } : {}}
            transition={{ duration: 0.4 }}
            onClick={() => props.onPick?.(i)}
            className={cx(
              'flex min-h-14 w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors',
              state === 'idle' && 'border-line bg-surface-2 active:bg-surface-3',
              state === 'chosen' && 'border-brand bg-brand/20',
              state === 'right' && 'border-good bg-good/15',
              state === 'wrong' && 'border-bad bg-bad/15',
              state === 'dim' && 'border-line bg-surface-2/50 opacity-55',
              short && 'justify-center',
            )}
          >
            {!short && (
              <span
                className={cx(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[13px] font-bold',
                  state === 'right' ? 'bg-good text-white' : state === 'wrong' ? 'bg-bad text-white' : 'bg-surface-3 text-muted',
                )}
              >
                {state === 'right' ? <Check size={16} strokeWidth={3} /> : state === 'wrong' ? <X size={16} strokeWidth={3} /> : LETTERS[i]}
              </span>
            )}
            <span className={cx('flex-1 leading-snug', short ? 'text-center text-[17px] font-semibold tabular' : 'text-[15px]')}>
              {o.text}
              {reveal && styles && (
                <span className={cx('ml-2 inline-block rounded-md px-1.5 py-0.5 align-middle text-[11px] font-bold', isAnswer ? 'bg-good/25 text-green-300' : 'bg-white/10 text-muted')}>
                  {STYLE_LABEL[styles[i]] ?? styles[i]}
                </span>
              )}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

/* ---------------- multi select ---------------- */

export function MultiList(props: { q: MultiQuestion; picked: number[]; reveal: boolean; onToggle?: (i: number) => void }) {
  const { q, picked, reveal } = props;
  return (
    <div className="flex flex-col gap-2.5">
      {q.options.map((o, i) => {
        const on = picked.includes(i);
        const truth = q.answers.includes(i);
        const state = !reveal ? (on ? 'on' : 'off') : truth && on ? 'hit' : truth && !on ? 'missed' : !truth && on ? 'false-pick' : 'ok-off';
        return (
          <motion.button
            key={i}
            type="button"
            disabled={reveal || !props.onToggle}
            whileTap={reveal ? undefined : { scale: 0.98 }}
            onClick={() => props.onToggle?.(i)}
            className={cx(
              'flex w-full items-start gap-3 rounded-2xl border px-3.5 py-3 text-left transition-colors',
              state === 'off' && 'border-line bg-surface-2',
              state === 'on' && 'border-brand bg-brand/20',
              state === 'hit' && 'border-good bg-good/15',
              state === 'missed' && 'border-dashed border-good/70 bg-good/5',
              state === 'false-pick' && 'border-bad bg-bad/15',
              state === 'ok-off' && 'border-line bg-surface-2/50 opacity-60',
            )}
          >
            <span
              className={cx(
                'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2',
                state === 'on' && 'border-brand bg-brand text-white',
                state === 'off' && 'border-white/25',
                state === 'hit' && 'border-good bg-good text-white',
                state === 'missed' && 'border-good text-good',
                state === 'false-pick' && 'border-bad bg-bad text-white',
                state === 'ok-off' && 'border-white/20',
              )}
            >
              {(state === 'on' || state === 'hit' || state === 'missed') && <Check size={15} strokeWidth={3} />}
              {state === 'false-pick' && <X size={15} strokeWidth={3} />}
            </span>
            <span className="flex-1 text-[15px] leading-snug">
              <span className="mr-1 font-bold text-muted">{LETTERS[i]}</span> {o.text}
              {state === 'missed' && <span className="mt-1 block text-[12px] font-semibold text-green-300">übersehen – diese Aussage stimmt</span>}
              {state === 'false-pick' && <span className="mt-1 block text-[12px] font-semibold text-rose-300">nicht durch die Daten gedeckt</span>}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

/* ---------------- numeric keypad ---------------- */

export function NumericDisplay(props: { q: NumericQuestion; raw: string; reveal: boolean; correct?: boolean }) {
  const { q, raw, reveal, correct } = props;
  return (
    <div
      className={cx(
        'flex h-16 items-center justify-between rounded-2xl border px-4',
        !reveal && 'border-brand/60 bg-surface-2',
        reveal && correct && 'border-good bg-good/15',
        reveal && !correct && 'border-bad bg-bad/15',
      )}
    >
      <span className={cx('text-3xl font-bold tabular', !raw && 'text-white/25')}>{raw || '0'}</span>
      {q.unit && <span className="text-sm font-medium text-muted">{q.unit}</span>}
    </div>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'];

export function NumPad(props: { raw: string; onChange: (raw: string) => void; disabled?: boolean }) {
  const press = (k: string) => {
    if (props.disabled) return;
    haptic('light');
    play('tap');
    let r = props.raw;
    if (k === 'del') r = r.slice(0, -1);
    else if (k === '.') r = r.includes('.') ? r : (r || '0') + '.';
    else if (r.replace('.', '').length < 9) r = r === '0' ? k : r + k;
    props.onChange(r);
  };
  return (
    <div className="grid grid-cols-3 gap-2">
      {KEYS.map((k) => (
        <motion.button
          key={k}
          type="button"
          whileTap={{ scale: 0.94 }}
          disabled={props.disabled}
          onClick={() => press(k)}
          className="flex h-13 items-center justify-center rounded-xl bg-surface-2 text-2xl font-semibold tabular active:bg-surface-3 disabled:opacity-40"
          aria-label={k === 'del' ? 'Löschen' : k}
        >
          {k === 'del' ? <Delete size={24} /> : k}
        </motion.button>
      ))}
    </div>
  );
}

export function parseRaw(raw: string): number {
  return raw === '' || raw === '.' ? NaN : parseFloat(raw);
}

/** human-readable version of a response (for result review) */
export function responseText(q: Question, r: Response | null): string {
  if (!r) return '— (keine Antwort)';
  if (r.kind === 'single' && q.type === 'single') return q.options[r.index]?.text ?? '?';
  if (r.kind === 'multi' && q.type === 'multi') return r.indices.length ? r.indices.map((i) => LETTERS[i]).join(', ') : '—';
  if (r.kind === 'numeric') return `${r.raw}${q.type === 'numeric' && q.unit ? ` ${q.unit}` : ''}`;
  return '?';
}

export function correctText(q: Question): string {
  if (q.type === 'single') return q.options[q.answer].text;
  if (q.type === 'multi') return q.answers.map((i) => LETTERS[i]).join(', ');
  const v = Number.isInteger(q.answer) ? String(q.answer) : String(Math.round(q.answer * 100) / 100);
  return `${v}${q.unit ? ` ${q.unit}` : ''}`;
}
