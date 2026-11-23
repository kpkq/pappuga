import { useCallback, useEffect, useState } from 'react';
import type { Attempt } from '../../../core/types';
import { dialogSession } from '../activeSession';
import { dialogs, dialogsById, dialogsOfTheme, themesById } from '../data';
import { buildGapExercises, nextDialog, type GapExercise } from '../play';
import type { Dialog } from '../types';
import { useDialogStatuses } from '../useDialogStatuses';
import { DialogPlay } from './DialogPlay';
import { DialogSummary } from './DialogSummary';
import { DialogList, ThemeGrid } from './ThemePicker';

type Phase =
  | { name: 'themes' }
  | { name: 'list'; theme: string }
  | { name: 'play'; dialog: Dialog; exercises: GapExercise[]; startedAt: number; initialAttempts: Attempt[]; run: number }
  | { name: 'summary'; dialog: Dialog; attempts: Attempt[] };

/** Тренировка модуля «Диалоги» (SPEC §13): темы → диалоги темы → прохождение → итог. */
export default function DialogsTrain() {
  const { statuses, reload } = useDialogStatuses();
  const [saved, setSaved] = useState(() => dialogSession.load());
  const [phase, setPhase] = useState<Phase>({ name: 'themes' });
  // смена экрана (темы ↔ список) — с начала страницы; лента диалога и итог прокручиваются сами
  const screen = phase.name === 'list' ? `list:${phase.theme}` : phase.name;
  useEffect(() => {
    if (screen === 'themes' || screen.startsWith('list:')) window.scrollTo({ top: 0 });
  }, [screen]);

  const play = useCallback((dialog: Dialog) => {
    const exercises = buildGapExercises(dialog);
    const startedAt = Date.now();
    dialogSession.save({ exercises, attempts: [], startedAt });
    setSaved(null);
    setPhase({ name: 'play', dialog, exercises, startedAt, initialAttempts: [], run: startedAt });
  }, []);

  const resume = () => {
    if (!saved) return;
    const dialog = dialogsById.get(saved.exercises[0].dialogId)!;
    setPhase({
      name: 'play',
      dialog,
      exercises: saved.exercises,
      startedAt: saved.startedAt,
      initialAttempts: saved.attempts,
      run: Date.now(),
    });
    setSaved(null);
  };

  const progress = useCallback(
    (attempts: Attempt[]) => {
      if (phase.name !== 'play') return;
      dialogSession.save({ exercises: phase.exercises, attempts, startedAt: phase.startedAt });
    },
    [phase],
  );

  const finish = useCallback(
    (attempts: Attempt[]) => {
      dialogSession.clear();
      reload();
      setPhase((p) => (p.name === 'play' ? { name: 'summary', dialog: p.dialog, attempts } : p));
    },
    [reload],
  );

  if (phase.name === 'play')
    return (
      <DialogPlay
        key={phase.run}
        dialog={phase.dialog}
        exercises={phase.exercises}
        initialAttempts={phase.initialAttempts}
        onProgress={progress}
        onFinish={finish}
        onQuit={() => {
          dialogSession.clear();
          reload();
          setPhase({ name: 'list', theme: phase.dialog.theme });
        }}
      />
    );

  if (phase.name === 'summary') {
    const nxt = nextDialog(dialogs, phase.dialog.id);
    return (
      <DialogSummary
        dialog={phase.dialog}
        attempts={phase.attempts}
        hasNext={!!nxt}
        onNext={() => nxt && play(nxt)}
        onAgain={() => play(phase.dialog)}
        onThemes={() => setPhase({ name: 'themes' })}
      />
    );
  }

  if (phase.name === 'list')
    return (
      <DialogList
        title={themesById.get(phase.theme)?.title ?? phase.theme}
        dialogs={dialogsOfTheme(phase.theme)}
        statuses={statuses}
        onPlay={play}
        onBack={() => setPhase({ name: 'themes' })}
      />
    );

  const savedDialog = saved ? dialogsById.get(saved.exercises[0].dialogId) : undefined;
  return (
    <div className="space-y-6">
      {saved && savedDialog && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm">
          <span>
            Незаконченный диалог «{savedDialog.title}»: пройдено {saved.attempts.length} из {saved.exercises.length} пропусков.
          </span>
          <span className="flex gap-2">
            <button onClick={resume} className="rounded-lg bg-brand-600 px-4 py-1.5 font-medium text-white hover:bg-brand-700">
              Продолжить
            </button>
            <button
              onClick={() => {
                dialogSession.clear();
                setSaved(null);
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 hover:border-slate-400"
            >
              Сбросить
            </button>
          </span>
        </div>
      )}
      <p className="text-slate-600">
        Выбери тему и диалог. На месте пропуска — три реплики: одна уместна, две — ловушки (падеж, калька с русского,
        не то обращение…). Собери диалог без ошибок.
      </p>
      <ThemeGrid statuses={statuses} onOpen={(theme) => setPhase({ name: 'list', theme })} />
    </div>
  );
}
