import { ProgressBar } from '../../../ui/ProgressBar';
import { chunks, topics } from '../data';
import { phrases } from '../labels';
import { progressCounts, type StateMap } from '../progress';

/**
 * Сетка тем с прогрессом. С selected/onToggle — карточки выбираются (настройка подхода);
 * onTrain — кнопка «Тренировать» на каждой теме.
 */
export function TopicGrid({
  states,
  known,
  selected,
  onToggle,
  onTrain,
}: {
  states: StateMap;
  /** Отмеченные «Уже знаю» — в полоске как выученные */
  known: ReadonlySet<string>;
  selected?: string[];
  onToggle?: (topicId: string) => void;
  onTrain: (topicId: string) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {topics.map((t) => {
        const ids = chunks.filter((c) => c.topic === t.id).map((c) => c.id);
        const counts = progressCounts(ids, states, known);
        const on = selected?.includes(t.id) ?? false;
        const selectable = !!onToggle;
        return (
          <div
            key={t.id}
            className={`space-y-3 rounded-xl border p-4 transition ${
              on ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              {selectable ? (
                <button
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => onToggle(t.id)}
                  className="flex items-center gap-2 text-left"
                >
                  <span
                    className={`flex size-5 shrink-0 items-center justify-center rounded border text-xs ${
                      on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white'
                    }`}
                  >
                    {on && '✓'}
                  </span>
                  <span className="font-medium">{t.title}</span>
                </button>
              ) : (
                <span className="font-medium">{t.title}</span>
              )}
              <span className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{phrases(ids.length)}</span>
                <button
                  onClick={() => onTrain(t.id)}
                  disabled={!ids.length}
                  className="rounded-lg bg-brand-600 px-3 py-1 text-sm font-medium text-white hover:bg-brand-700 disabled:bg-slate-300"
                >
                  Тренировать
                </button>
              </span>
            </div>
            <ProgressBar counts={counts} />
          </div>
        );
      })}
    </div>
  );
}
