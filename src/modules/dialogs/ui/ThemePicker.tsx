import { dialogsOfTheme, themesWithDialogs } from '../data';
import type { DialogStatus } from '../play';
import type { Dialog } from '../types';

const STATUS: Record<DialogStatus, { label: string; cls: string }> = {
  new: { label: 'новый', cls: 'bg-slate-100 text-slate-500' },
  started: { label: 'начат', cls: 'bg-beak-300/50 text-slate-700' },
  errors: { label: 'с ошибками', cls: 'bg-rose-50 text-rose-700' },
  done: { label: 'пройден', cls: 'bg-emerald-50 text-emerald-700' },
};

export function StatusBadge({ status }: { status: DialogStatus }) {
  const s = STATUS[status];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>{s.label}</span>;
}

const dialogsWord = (n: number) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'диалог';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'диалога';
  return 'диалогов';
};

/** Сетка главных тем, в которых есть диалоги (SPEC §13.1). */
export function ThemeGrid({
  statuses,
  onOpen,
}: {
  statuses: Map<string, DialogStatus>;
  onOpen: (themeId: string) => void;
}) {
  if (!themesWithDialogs.length) return <p className="text-slate-500">Диалогов пока нет.</p>;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {themesWithDialogs.map((t) => {
        const list = dialogsOfTheme(t.id);
        const done = list.filter((d) => statuses.get(d.id) === 'done').length;
        const errors = list.filter((d) => statuses.get(d.id) === 'errors').length;
        return (
          <button
            key={t.id}
            onClick={() => onOpen(t.id)}
            className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-brand-500 hover:shadow-sm"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-medium">{t.title}</span>
              <span className="text-sm text-slate-500">
                {list.length} {dialogsWord(list.length)}
              </span>
            </div>
            <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-slate-200">
              {done > 0 && <div className="bg-emerald-500" style={{ width: `${(done / list.length) * 100}%` }} />}
              {errors > 0 && <div className="bg-beak-500" style={{ width: `${(errors / list.length) * 100}%` }} />}
            </div>
            <div className="text-xs text-slate-500">
              пройдено без ошибок: {done} из {list.length}
              {errors > 0 && <> · с ошибками: {errors}</>}
            </div>
          </button>
        );
      })}
    </div>
  );
}

/** Список диалогов главной темы. */
export function DialogList({
  title,
  dialogs,
  statuses,
  onPlay,
  onBack,
}: {
  title: string;
  dialogs: Dialog[];
  statuses: Map<string, DialogStatus>;
  onPlay: (d: Dialog) => void;
  onBack: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="text-sm text-slate-500 hover:text-slate-900">
          ← Темы
        </button>
        <h2 className="text-xl font-semibold">{title}</h2>
      </div>
      <div className="space-y-3">
        {dialogs.map((d) => (
          <button
            key={d.id}
            onClick={() => onPlay(d)}
            className="flex w-full items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-brand-500 hover:shadow-sm"
          >
            <span className="space-y-1">
              <span className="block font-medium">{d.title}</span>
              {d.setting && <span className="block text-sm text-slate-500">{d.setting}</span>}
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <StatusBadge status={statuses.get(d.id) ?? 'new'} />
              <span className="text-xs text-slate-400">{d.level}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
