import { useCallback, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { Attempt } from '../../../core/types';
import { verbSession } from '../activeSession';
import { verbs, verbsByLemma } from '../data';
import { buildVerbExercises, rebuildExercises, type VerbExercise, type VerbSettings } from '../exercises';
import { loadVerbSettings, saveVerbSettings } from '../settings';
import { useVerbProgress } from '../useVerbProgress';
import { VerbSession } from './VerbSession';
import { VerbSetupForm } from './VerbSetupForm';
import { VerbSummary } from './VerbSummary';
import { VerbHardNote } from './VerbHardNote';

type Phase =
  | { name: 'setup' }
  | {
      name: 'session';
      exercises: VerbExercise[];
      run: number;
      startedAt: number;
      initialAttempts: Attempt[];
    }
  | { name: 'summary'; exercises: VerbExercise[]; attempts: Attempt[] };

/** /train/verbs — модуль «Глаголы» (SPEC §16). */
export default function VerbsTrain() {
  // переход из статистики («Тренировать трудные слова») — с готовыми настройками
  const preset = (useLocation().state as { preset?: Partial<VerbSettings> } | null)?.preset;
  const [settings, setSettings] = useState<VerbSettings>(() => ({ ...loadVerbSettings(), ...preset }));
  // незаконченный подход продолжается сразу («Завершить» в подходе — сбросить)
  const [phase, setPhase] = useState<Phase>(() => {
    const saved = verbSession.load();
    return saved && !preset
      ? {
          name: 'session',
          exercises: saved.exercises,
          run: Date.now(),
          startedAt: saved.startedAt,
          initialAttempts: saved.attempts,
        }
      : { name: 'setup' };
  });
  const { states, dayStart, words, reload } = useVerbProgress();

  const startWith = useCallback((exercises: VerbExercise[]) => {
    const startedAt = Date.now();
    verbSession.save({ exercises, attempts: [], startedAt });
    setPhase({
      name: 'session',
      exercises,
      run: startedAt,
      startedAt,
      initialAttempts: [],
    });
  }, []);

  const start = useCallback(() => {
    saveVerbSettings(settings);
    const exs = buildVerbExercises(verbs, settings, Math.random, states, { words });
    if (exs.length) startWith(exs);
  }, [settings, states, words, startWith]);

  const finish = useCallback(
    (attempts: Attempt[]) => {
      verbSession.clear();
      setPhase((p) => (p.name === 'session' ? { name: 'summary', exercises: p.exercises, attempts } : p));
      reload();
    },
    [reload],
  );

  if (phase.name === 'session') {
    const { exercises, startedAt } = phase;
    return (
      <VerbSession
        key={phase.run}
        exercises={exercises}
        initialAttempts={phase.initialAttempts}
        onProgress={(attempts) => verbSession.save({ exercises, attempts, startedAt })}
        onFinish={finish}
        onQuit={() => {
          verbSession.clear();
          reload();
          setPhase({ name: 'setup' });
        }}
      />
    );
  }

  if (phase.name === 'summary')
    return (
      <VerbSummary
        exercises={phase.exercises}
        attempts={phase.attempts}
        onRepeatMistakes={(exs) => startWith(rebuildExercises(exs, verbsByLemma))}
        onAgain={start}
        onSetup={() => setPhase({ name: 'setup' })}
        // подход «Трудные слова» прорешал последние на сегодня — сказать, что дальше второй круг (SPEC §8)
        notice={settings.pool === 'hard' && <VerbHardNote settings={settings} states={states} words={words} />}
      />
    );

  return <VerbSetupForm settings={settings} states={states} dayStart={dayStart} words={words} onChange={setSettings} onStart={start} />;
}
