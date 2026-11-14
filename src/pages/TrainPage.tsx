import { useCallback, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { Attempt } from '../core/types';
import { bank } from '../modules/cases/data';
import {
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

const SETTINGS_KEY = 'plapp.cases.settings'; // ключ от рабочего названия PLapp — не менять

function loadSettings(): SessionSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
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
    // правила фильтруются только в режимах с предложениями
    const mode = preset.rules?.length && !isSentenceMode(loaded.mode) ? 'choose-form' : loaded.mode;
    return { ...loaded, mode, cases: [], rules: [], onlyExceptions: false, onlyPronouns: false, ...preset };
  });
  const [phase, setPhase] = useState<Phase>({ name: 'setup' });

  const startWith = useCallback((exercises: CasesExercise[]) => {
    setPhase({ name: 'session', exercises, run: Date.now() });
  }, []);

  const start = () => {
    saveSettings(settings);
    startWith(buildExercises(bank, settings));
  };

  const finish = useCallback((attempts: Attempt[]) => {
    setPhase((p) => (p.name === 'session' ? { name: 'summary', exercises: p.exercises, attempts } : p));
  }, []);

  if (phase.name === 'session') {
    return (
      <Session
        key={phase.run}
        exercises={phase.exercises}
        onFinish={finish}
        onQuit={() => setPhase({ name: 'setup' })}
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

  return <SetupForm settings={settings} onChange={setSettings} onStart={start} />;
}
