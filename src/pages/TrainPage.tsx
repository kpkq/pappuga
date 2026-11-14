import { useCallback, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { Attempt } from '../core/types';
import { bank } from '../modules/cases/data';
import {
  ALL_MODES,
  buildExercises,
  DEFAULT_SETTINGS,
  isSentenceMode,
  rebuildExercises,
  type CasesExercise,
  type SessionSettings,
} from '../modules/cases/exercises';
import { Session } from '../modules/cases/ui/Session';
import { SetupForm } from '../modules/cases/ui/SetupForm';
import { Summary } from '../modules/cases/ui/Summary';
import { useProgress } from '../modules/cases/useProgress';

const SETTINGS_KEY = 'plapp.cases.settings'; // ключ от рабочего названия PLapp — не менять

function loadSettings(): SessionSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<SessionSettings> & { mode?: string };
      // старый формат: один режим (или «Микс» из двух режимов выбора)
      if (!saved.modes?.length && saved.mode)
        saved.modes =
          saved.mode === 'mixed' ? ['choose-form', 'choose-case'] : ([saved.mode] as SessionSettings['modes']);
      delete saved.mode;
      return { ...DEFAULT_SETTINGS, ...saved, modes: saved.modes?.filter((m) => ALL_MODES.includes(m)) || DEFAULT_SETTINGS.modes };
    }
  } catch {
    /* хранилище недоступно — берём настройки по умолчанию */
  }
  return DEFAULT_SETTINGS;
}

function saveSettings(s: SessionSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* не критично */
  }
}

type Phase =
  | { name: 'setup' }
  | { name: 'session'; exercises: CasesExercise[]; run: number }
  | { name: 'summary'; exercises: CasesExercise[]; attempts: Attempt[] };

export default function TrainPage() {
  const location = useLocation();
  // Пресет из статистики («Тренировать это») заменяет фильтры, режим и количество — из прошлых настроек
  const [settings, setSettings] = useState<SessionSettings>(() => {
    const loaded = loadSettings();
    const preset = (location.state as { preset?: Partial<SessionSettings> } | null)?.preset;
    if (!preset) return loaded;
    // правила работают только в режимах с предложениями — если таких не выбрано, берём «Выбери форму»
    const modes = preset.rules?.length && !loaded.modes.some(isSentenceMode) ? ['choose-form' as const] : loaded.modes;
    return { ...loaded, modes, cases: [], rules: [], onlyExceptions: false, onlyPronouns: false, ...preset };
  });
  const [phase, setPhase] = useState<Phase>({ name: 'setup' });
  const { states, reload } = useProgress();

  const startWith = useCallback((exercises: CasesExercise[]) => {
    setPhase({ name: 'session', exercises, run: Date.now() });
  }, []);

  const start = () => {
    saveSettings(settings);
    startWith(buildExercises(bank, settings, Math.random, states));
  };

  const finish = useCallback(
    (attempts: Attempt[]) => {
      setPhase((p) => (p.name === 'session' ? { name: 'summary', exercises: p.exercises, attempts } : p));
      reload(); // статусы изменились — пересчитать для следующего подхода
    },
    [reload],
  );

  if (phase.name === 'session') {
    return (
      <Session
        key={phase.run}
        exercises={phase.exercises}
        onFinish={finish}
        onQuit={() => {
          reload();
          setPhase({ name: 'setup' });
        }}
      />
    );
  }

  if (phase.name === 'summary') {
    return (
      <Summary
        exercises={phase.exercises}
        attempts={phase.attempts}
        onRepeatMistakes={(exs) => startWith(rebuildExercises(exs))}
        onAgain={start}
        onSetup={() => setPhase({ name: 'setup' })}
      />
    );
  }

  return <SetupForm settings={settings} states={states} onChange={setSettings} onStart={start} />;
}
