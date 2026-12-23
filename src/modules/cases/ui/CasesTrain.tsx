import { useCallback, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { Attempt } from '../../../core/types';
import {
  clearActiveSession,
  loadActiveSession,
  saveActiveSession,
  type ActiveSession,
} from '../activeSession';
import { confusionOf, focusOf } from '../confusions';
import { bank } from '../data';
import {
  ALL_MODES,
  buildExercises,
  buildTwoPhase,
  DEFAULT_SETTINGS,
  fallbackMode,
  isSentenceExercise,
  isSentenceMode,
  normalizePos,
  rebuildExercises,
  type CasesExercise,
  type SessionSettings,
} from '../exercises';
import { casesPrefs, casesSmart, nearestCount } from '../prefs';
import { Session } from './Session';
import { SetupForm } from './SetupForm';
import { Summary } from './Summary';
import { CasesHardNote } from './CasesHardNote';
import { useProgress } from '../useProgress';
import { t } from '../../../core/i18n';

const SETTINGS_KEY = 'plapp.cases.settings'; // ключ от рабочего названия PLapp — не менять

/**
 * Сохранённый выбор, приведённый к настройкам: только видимые режимы, разрешённые длины подхода;
 * части речи при открытии формы — всегда из настроек («части речи по умолчанию»).
 */
function fitPrefs(s: SessionSettings): SessionSettings {
  const prefs = casesPrefs.load();
  const modes = s.modes.filter((m) => prefs.visibleModes.includes(m));
  // в «Частой путанице» части речи не сужаем: там есть и местоимения, и числительные
  const confusion = focusOf({ ...s, pos: [], pairsOnly: false }) === 'confusion';
  return {
    ...s,
    pos: confusion ? [] : normalizePos(prefs.defaultPos),
    pairsOnly: !confusion && prefs.defaultPairsOnly,
    modes: modes.length ? modes : [fallbackMode(prefs.visibleModes)],
    count: prefs.counts.includes(s.count) ? s.count : nearestCount(s.count, prefs.counts),
  };
}

function loadSettings(): SessionSettings {
  return fitPrefs(loadSavedSettings());
}

function loadSavedSettings(): SessionSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<SessionSettings> & { mode?: string; onlyPronouns?: boolean };
      // старый флажок «Только местоимения» заменён фильтром частей речи (он всё равно берётся из настроек)
      delete saved.onlyPronouns;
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
  | {
      name: 'session';
      exercises: CasesExercise[];
      run: number;
      startedAt: number;
      initialAttempts: Attempt[];
      phaseSize?: number;
    }
  | { name: 'summary'; exercises: CasesExercise[]; attempts: Attempt[]; phaseSize?: number };

export default function CasesTrain() {
  const location = useLocation();
  const preset = (location.state as { preset?: Partial<SessionSettings> } | null)?.preset;
  // Пресет из статистики («Тренировать это») заменяет фильтры, режим и количество — из прошлых настроек
  const [settings, setSettings] = useState<SessionSettings>(() => {
    const loaded = loadSettings();
    if (!preset) return loaded;
    // правила работают только в режимах с предложениями — если таких не выбрано, берём «Впиши форму»
    const modes = preset.rules?.length && !loaded.modes.some(isSentenceMode) ? ['type-form' as const] : loaded.modes;
    // пресет «Тренировать это» сбрасывает фильтры; «Две фазы» остаётся, только если пресет её не отключает
    return { ...loaded, modes, cases: [], rules: [], onlyExceptions: false, pos: [], pairsOnly: false, ...preset };
  });
  // Незаконченный подход продолжаем сразу, если не пришли с пресетом (тогда — предложим на экране настройки)
  const [saved, setSaved] = useState<ActiveSession | null>(() => loadActiveSession());
  const [phase, setPhase] = useState<Phase>(() =>
    saved && !preset ? resumePhase(saved) : { name: 'setup' },
  );
  const { states, dayStart, words, reload } = useProgress();

  const startWith = useCallback((exercises: CasesExercise[], phaseSize?: number) => {
    const startedAt = Date.now();
    saveActiveSession({ exercises, attempts: [], phaseSize, startedAt });
    setSaved(null);
    setPhase({ name: 'session', exercises, run: startedAt, startedAt, initialAttempts: [], phaseSize });
  }, []);

  const start = () => {
    saveSettings(settings);
    if (settings.twoPhase) {
      const { exercises, phaseSize } = buildTwoPhase(bank, settings, Math.random, states, casesSmart(states), words);
      startWith(exercises, phaseSize);
    } else startWith(buildExercises(bank, settings, Math.random, states, casesSmart(states), words));
  };

  const progress = useCallback(
    (attempts: Attempt[]) => {
      if (phase.name !== 'session') return;
      saveActiveSession({
        exercises: phase.exercises,
        attempts,
        phaseSize: phase.phaseSize,
        startedAt: phase.startedAt,
      });
    },
    [phase],
  );

  const finish = useCallback(
    (attempts: Attempt[]) => {
      clearActiveSession();
      setPhase((p) =>
        p.name === 'session' ? { name: 'summary', exercises: p.exercises, attempts, phaseSize: p.phaseSize } : p,
      );
      reload(); // статусы изменились — пересчитать для следующего подхода
    },
    [reload],
  );

  if (phase.name === 'session') {
    return (
      <Session
        key={phase.run}
        exercises={phase.exercises}
        initialAttempts={phase.initialAttempts}
        phaseSize={phase.phaseSize}
        onProgress={progress}
        onFinish={finish}
        onQuit={() => {
          clearActiveSession();
          reload();
          setPhase({ name: 'setup' });
        }}
      />
    );
  }

  if (phase.name === 'summary') {
    // продолженный подход мог быть собран по другим настройкам — сверяем с самими заданиями
    const set = confusionOf(settings.rules);
    const inSet = phase.exercises.every((e) => isSentenceExercise(e) && set?.rules.includes(e.slot.rule));
    return (
      <Summary
        exercises={phase.exercises}
        attempts={phase.attempts}
        phaseSize={phase.phaseSize}
        onRepeatMistakes={(exs) => startWith(rebuildExercises(exs))}
        onAgain={start}
        onSetup={() => setPhase({ name: 'setup' })}
        confusion={inSet ? set : undefined}
        // подход «Трудные слова» прорешал последние на сегодня — сказать, что дальше второй круг (SPEC §8)
        notice={
          settings.pool === 'hard' && (
            <CasesHardNote settings={settings} words={words} visible={casesPrefs.load().visibleModes} />
          )
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {saved && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm">
          <span>
            {t({
              ru: `Есть незаконченный подход: отвечено ${saved.attempts.length} из ${saved.exercises.length}.`,
              pl: `Masz niedokończoną serię: odpowiedzi ${saved.attempts.length} z ${saved.exercises.length}.`,
            })}
          </span>
          <span className="flex gap-2">
            <button
              onClick={() => {
                setPhase(resumePhase(saved));
                setSaved(null);
              }}
              className="rounded-lg bg-brand-600 px-4 py-1.5 font-medium text-white hover:bg-brand-700"
            >
              {t({ ru: 'Продолжить', pl: 'Kontynuuj' })}
            </button>
            <button
              onClick={() => {
                clearActiveSession();
                setSaved(null);
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 hover:border-slate-400"
            >
              {t({ ru: 'Сбросить', pl: 'Odrzuć' })}
            </button>
          </span>
        </div>
      )}
      <SetupForm settings={settings} states={states} dayStart={dayStart} words={words} onChange={setSettings} onStart={start} />
    </div>
  );
}

function resumePhase(s: ActiveSession): Phase {
  return {
    name: 'session',
    exercises: s.exercises,
    run: Date.now(),
    startedAt: s.startedAt,
    initialAttempts: s.attempts,
    phaseSize: s.phaseSize,
  };
}
