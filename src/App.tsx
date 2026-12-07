import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { BottomNav } from './components/BottomNav';
import { ToastHost } from './components/ui';
import { useNav } from './game/nav';
import { useGame } from './game/store';
import { setFeedbackPrefs, unlockAudio } from './lib/feedback';
import { CheatsScreen } from './screens/Cheats';
import { HomeScreen } from './screens/Home';
import { Onboarding } from './screens/Onboarding';
import { ProfileScreen } from './screens/Profile';
import { ResultScreen } from './screens/Result';
import { RoundScreen } from './screens/Round';
import { SkillMapScreen } from './screens/SkillMap';
import { StatsScreen } from './screens/Stats';

export default function App() {
  const view = useNav((s) => s.view);
  const tab = useNav((s) => s.tab);
  const sound = useGame((s) => s.settings.sound);
  const haptics = useGame((s) => s.settings.haptics);
  const onboarded = useGame((s) => s.settings.onboarded);
  const refresh = useGame((s) => s.refresh);

  useEffect(() => setFeedbackPrefs({ sound, haptics }), [sound, haptics]);

  useEffect(() => {
    refresh();
    const onVis = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVis);
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointerdown', unlock);
    };
  }, [refresh]);

  const key = view.name === 'tabs' ? `tab-${tab}` : `${view.name}-${view.run.id}`;

  return (
    <div className="relative mx-auto flex h-dvh max-w-[480px] flex-col overflow-hidden bg-bg">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={key} className="flex min-h-0 flex-1 flex-col" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
          {view.name === 'tabs' && tab === 'home' && <HomeScreen />}
          {view.name === 'tabs' && tab === 'map' && <SkillMapScreen />}
          {view.name === 'tabs' && tab === 'cheats' && <CheatsScreen />}
          {view.name === 'tabs' && tab === 'stats' && <StatsScreen />}
          {view.name === 'tabs' && tab === 'profile' && <ProfileScreen />}
          {view.name === 'run' && <RoundScreen run={view.run} initial={view.prog} />}
          {view.name === 'result' && <ResultScreen run={view.run} prog={view.prog} outcome={view.outcome} />}
        </motion.div>
      </AnimatePresence>
      {view.name === 'tabs' && <BottomNav />}
      {!onboarded && <Onboarding />}
      <ToastHost />
    </div>
  );
}
