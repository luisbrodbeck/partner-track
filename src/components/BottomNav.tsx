import { motion } from 'framer-motion';
import { Award, BookOpen, ChartColumn, House, Map as MapIcon } from 'lucide-react';
import type { Tab } from '../game/nav';
import { useNav } from '../game/nav';
import { haptic } from '../lib/feedback';
import { cx } from './ui';

const TABS: { id: Tab; label: string; Icon: typeof House }[] = [
  { id: 'home', label: 'Start', Icon: House },
  { id: 'map', label: 'Skill-Map', Icon: MapIcon },
  { id: 'cheats', label: 'Spickzettel', Icon: BookOpen },
  { id: 'stats', label: 'Statistik', Icon: ChartColumn },
  { id: 'profile', label: 'Profil', Icon: Award },
];

export function BottomNav() {
  const { tab, setTab } = useNav();
  return (
    <nav className="border-t border-line bg-surface/95 pb-safe backdrop-blur">
      <div className="flex">
        {TABS.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (!active) haptic('light');
                setTab(id);
              }}
              className={cx('relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold', active ? 'text-ink' : 'text-dim')}
              aria-current={active ? 'page' : undefined}
            >
              {active && <motion.span layoutId="tab-pill" className="absolute top-1.5 h-8 w-12 rounded-full bg-white/10" transition={{ type: 'spring', stiffness: 500, damping: 35 }} />}
              <Icon size={21} className="relative" strokeWidth={active ? 2.4 : 2} />
              <span className="relative">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
