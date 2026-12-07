import { motion } from 'framer-motion';
import { Star } from 'lucide-react';
import { useEffect } from 'react';
import { play } from '../lib/feedback';

/** 3 stars; `animate` lets them pop in one after another */
export function Stars(props: { value: number; size?: number; animate?: boolean; delay?: number; gap?: number }) {
  const size = props.size ?? 16;
  const delay = props.delay ?? 0.3;
  useEffect(() => {
    if (!props.animate) return;
    const timers = Array.from({ length: props.value }, (_, i) => setTimeout(() => play('star'), (delay + i * 0.35) * 1000));
    return () => timers.forEach(clearTimeout);
  }, [props.animate, props.value, delay]);
  return (
    <div className="flex items-center" style={{ gap: props.gap ?? 2 }}>
      {[0, 1, 2].map((i) => {
        const on = i < props.value;
        const star = (
          <Star
            size={size}
            strokeWidth={on ? 0 : 1.8}
            className={on ? 'fill-gold text-gold drop-shadow-[0_0_6px_rgba(251,191,36,0.5)]' : 'text-white/20'}
          />
        );
        if (!props.animate || !on) return <span key={i}>{star}</span>;
        return (
          <motion.span
            key={i}
            initial={{ scale: 0, rotate: -40, opacity: 0 }}
            animate={{ scale: [0, 1.35, 1], rotate: 0, opacity: 1 }}
            transition={{ delay: delay + i * 0.35, duration: 0.5 }}
          >
            {star}
          </motion.span>
        );
      })}
    </div>
  );
}
