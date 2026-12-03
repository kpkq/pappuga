import { dialogsOfTheme, themesWithDialogs } from '../data';
import type { DialogStatus } from '../play';
import type { Dialog } from '../types';
import { t, tp } from '../../../core/i18n';

const STATUS: Record<DialogStatus, { label: string; cls: string }> = {
  new: { get label() { return t({ ru: 'новый', pl: 'nowy' }); }, cls: 'bg-slate-100 text-slate-500' },
  started: { get label() { return t({ ru: 'начат', pl: 'rozpoczęty' }); }, cls: 'bg-beak-300/50 text-slate-700' },
  errors: { get label() { return t({ ru: 'с ошибками', pl: 'z błędami' }); }, cls: 'bg-rose-50 text-rose-700' },
  done: { get label() { return t({ ru: 'пройден', pl: 'ukończony' }); }, cls: 'bg-emerald-50 text-emerald-700' },
};

export function StatusBadge({ status }: { status: DialogStatus }) {
  const s = STATUS[status];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>{s.label}</span>;
}

const dialogsWord = (n: number) => tp(n, { ru: ['диалог', 'диалога', 'диалогов'], pl: ['dialog', 'dialogi', 'dialogów'] });

/** Сетка главных тем, в которых есть диалоги (SPEC §13.1). */
export function ThemeGrid({
  statuses,
  onOpen,
}: {
  statuses: Map<string, DialogStatus>;
  onOpen: (themeId: string) => void;
}) {
  if (!themesWithDialogs.length) return <p className="text-slate-500">{t({ ru: 'Диалогов пока нет.', pl: 'Na razie nie ma dialogów.' })}</p>;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {themesWithDialogs.map((theme) => {
        const list = dialogsOfTheme(theme.id);
        const done = list.filter((d) => statuses.get(d.id) === 'done').length;
        const errors = list.filter((d) => statuses.get(d.id) === 'errors').length;
        return (
          <button
            key={theme.id}
            onClick={() => onOpen(theme.id)}
            className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-left transition hover:border-brand-500 hover:shadow-sm"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-medium">{theme.title}</span>
              <span className="text-sm text-slate-500">
                {list.length} {dialogsWord(list.length)}
              </span>
            </div>
            <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-slate-200">
              {done > 0 && <div className="bg-emerald-500" style={{ width: `${(done / list.length) * 100}%` }} />}
              {errors > 0 && <div className="bg-beak-500" style={{ width: `${(errors / list.length) * 100}%` }} />}
            </div>
            <div className="text-xs text-slate-500">
              {t({ ru: `пройдено без ошибок: ${done} из ${list.length}`, pl: `ukończone bez błędów: ${done} z ${list.length}` })}
              {errors > 0 && <> · {t({ ru: 'с ошибками', pl: 'z błędami' })}: {errors}</>}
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
          ← {t({ ru: 'Темы', pl: 'Tematy' })}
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
