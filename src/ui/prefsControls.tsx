import { useEffect, useState, type ReactNode } from 'react';
import { COUNT_CHOICES, parseIntervals, type PrefsStore } from '../core/prefs';
import { t } from '../core/i18n';

/** Элементы страницы настроек: строка, чипы, переключатель, интервалы. */

export const chip = (active: boolean) =>
  `rounded-full border px-3 py-1 text-sm transition ${
    active
      ? 'border-brand-600 bg-brand-600 text-white'
      : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
  }`;

export function PrefsSection({
  title,
  onReset,
  children,
}: {
  title: string;
  onReset?: () => void;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {onReset && (
          <button onClick={onReset} className="text-sm text-slate-500 hover:text-slate-900">
            {t({ ru: 'Сбросить к умолчаниям', pl: 'Przywróć domyślne' })}
          </button>
        )}
      </div>
      <div className="divide-y divide-slate-100">{children}</div>
    </section>
  );
}

export function PrefRow({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid gap-2 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,14rem)_1fr] sm:gap-4">
      <div>
        <div className="text-sm font-medium text-slate-800">{label}</div>
        {hint && <div className="text-xs text-slate-500">{hint}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

/** Один выбор из вариантов. */
export function Choice<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; title: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <>
      {options.map((o) => (
        <button key={String(o.id)} className={chip(value === o.id)} onClick={() => onChange(o.id)} aria-pressed={value === o.id}>
          {o.title}
        </button>
      ))}
    </>
  );
}

/** Несколько вариантов; хотя бы один должен остаться. */
export function MultiChoice<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T[];
  options: { id: T; title: string }[];
  onChange: (v: T[]) => void;
}) {
  const toggle = (id: T) => {
    const next = value.includes(id) ? value.filter((x) => x !== id) : [...value, id];
    if (next.length) onChange(options.map((o) => o.id).filter((x) => next.includes(x)));
  };
  return (
    <>
      {options.map((o) => (
        <button
          key={String(o.id)}
          className={chip(value.includes(o.id))}
          onClick={() => toggle(o.id)}
          role="checkbox"
          aria-checked={value.includes(o.id)}
        >
          {o.title}
        </button>
      ))}
    </>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={value}
      aria-label={label}
      onClick={() => onChange(!value)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${value ? 'bg-brand-600' : 'bg-slate-300'}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition ${value ? 'translate-x-5' : ''}`}
      />
    </button>
  );
}

/** Интервалы: готовые наборы или вручную («1, 3, 7, 14»). */
export function IntervalsField({
  value,
  presets,
  onChange,
}: {
  value: number[];
  presets: { id: string; title: string; days: number[] }[];
  onChange: (v: number[]) => void;
}) {
  const preset = presets.find((p) => p.days.join() === value.join());
  const [manual, setManual] = useState(!preset);
  const [text, setText] = useState(value.join(', '));
  const [error, setError] = useState(false);
  useEffect(() => setText(value.join(', ')), [value]);

  const commit = () => {
    const parsed = parseIntervals(text);
    if (!parsed) return setError(true);
    setError(false);
    onChange(parsed);
  };

  return (
    <div className="w-full space-y-2">
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => (
          <button
            key={p.id}
            className={chip(!manual && preset?.id === p.id)}
            onClick={() => {
              setManual(false);
              setError(false);
              onChange(p.days);
            }}
            title={p.days.join(' → ') + t({ ru: ' дн.', pl: ' dni' })}
          >
            {p.title}
          </button>
        ))}
        <button className={chip(manual || !preset)} onClick={() => setManual(true)}>
          {t({ ru: 'Вручную', pl: 'Ręcznie' })}
        </button>
      </div>
      {manual || !preset ? (
        <div className="space-y-1">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && commit()}
            inputMode="numeric"
            className={`w-full max-w-xs rounded-lg border px-3 py-1.5 text-sm outline-none ${
              error ? 'border-rose-500 bg-rose-50' : 'border-slate-300 focus:border-slate-500'
            }`}
            aria-label={t({ ru: 'Интервалы в днях через запятую', pl: 'Odstępy w dniach, po przecinku' })}
          />
          <p className={`text-xs ${error ? 'text-rose-600' : 'text-slate-500'}`}>
            {error
              ? t({
                  ru: 'Нужны целые числа дней от 1 до 365 по возрастанию, не больше 10 — например: 1, 3, 7, 14',
                  pl: 'Potrzebne liczby całkowite dni od 1 do 365, rosnąco, najwyżej 10 — na przykład: 1, 3, 7, 14',
                })
              : t({
                  ru: 'Дни через запятую, по возрастанию. Enter или клик мимо — сохранить.',
                  pl: 'Dni po przecinku, rosnąco. Enter albo kliknięcie obok — zapisz.',
                })}
          </p>
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          {value.join(' → ')} {t({ ru: 'дн.', pl: 'dni' })}
        </p>
      )}
    </div>
  );
}

/** Настройки из хранилища: каждое изменение сразу сохраняется. */
export function usePrefs<T extends object>(store: PrefsStore<T>) {
  const [value, setValue] = useState<T>(() => store.load());
  const set = (patch: Partial<T>) =>
    setValue((prev) => {
      const next = { ...prev, ...patch };
      store.save(next);
      return next;
    });
  const reset = () => setValue(store.reset());
  return { value, set, reset };
}

/** Общие для модулей поля подбора и повторения (SPEC §10, этап 13a). */
export interface SelectionPrefs {
  newQuota: number;
  newPerDay: number;
  counts: number[];
  intervals: number[];
  knownAfterDays: number;
}

const NEW_PER_DAY = [0, 5, 10, 20, 30, 50];

export function SelectionRows<T extends SelectionPrefs>({
  value,
  set,
  presets,
  itemWord,
}: {
  value: T;
  set: (patch: Partial<SelectionPrefs>) => void;
  presets: { id: string; title: string; days: number[] }[];
  /** «заданий» / «фраз» */
  itemWord: string;
}) {
  return (
    <>
      <PrefRow
        label={t({ ru: 'Новые в «Умной»', pl: 'Nowe w „Inteligentnej”' })}
        hint={t({
          ru: 'Сколько мест в подходе отдать новым (не больше половины подхода)',
          pl: 'Ile miejsc w serii oddać nowym (nie więcej niż połowę serii)',
        })}
      >
        <span className="inline-flex items-center gap-2">
          <button
            className="size-8 rounded-full border border-slate-300 hover:border-slate-500 disabled:opacity-40"
            onClick={() => set({ newQuota: value.newQuota - 1 })}
            disabled={value.newQuota <= 0}
            aria-label={t({ ru: 'Меньше', pl: 'Mniej' })}
          >
            −
          </button>
          <span className="w-6 text-center font-medium tabular-nums">{value.newQuota}</span>
          <button
            className="size-8 rounded-full border border-slate-300 hover:border-slate-500 disabled:opacity-40"
            onClick={() => set({ newQuota: value.newQuota + 1 })}
            disabled={value.newQuota >= 10}
            aria-label={t({ ru: 'Больше', pl: 'Więcej' })}
          >
            +
          </button>
        </span>
      </PrefRow>
      <PrefRow
        label={t({ ru: 'Новых в день', pl: 'Nowych dziennie' })}
        hint={t({
          ru: `Сколько новых ${itemWord} «Умная» даёт за день. Группу «Новые» не ограничивает`,
          pl: `Ile nowych ${itemWord} „Inteligentna” daje dziennie. Nie ogranicza grupy „Nowe”`,
        })}
      >
        <Choice
          value={value.newPerDay}
          options={NEW_PER_DAY.map((n) => ({ id: n, title: n ? String(n) : t({ ru: 'Без лимита', pl: 'Bez limitu' }) }))}
          onChange={(n) => set({ newPerDay: n })}
        />
      </PrefRow>
      <PrefRow
        label={t({ ru: 'Длина подхода', pl: 'Długość serii' })}
        hint={t({ ru: 'Какие варианты показывать в настройке подхода', pl: 'Jakie warianty pokazywać przy ustawianiu serii' })}
      >
        <MultiChoice
          value={value.counts}
          options={COUNT_CHOICES.map((n) => ({ id: n, title: String(n) }))}
          onChange={(counts) => set({ counts })}
        />
      </PrefRow>
      <PrefRow
        label={t({ ru: 'Интервалы повторения', pl: 'Odstępy powtórek' })}
        hint={t({
          ru: 'Через сколько дней повторять после 1-го, 2-го, … засчитанного ответа. Ответ раньше срока не засчитывается',
          pl: 'Po ilu dniach powtarzać po 1., 2., … zaliczonej odpowiedzi. Odpowiedź przed terminem się nie liczy',
        })}
      >
        <IntervalsField value={value.intervals} presets={presets} onChange={(intervals) => set({ intervals })} />
      </PrefRow>
      <PrefRow
        label={t({ ru: '«Выучено» после', pl: '„Opanowane” po' })}
        hint={t({
          ru: 'Столько верных ответов в срок подряд, без ошибок. Статусы пересчитаются по всей истории',
          pl: 'Tyle poprawnych odpowiedzi w terminie z rzędu, bez błędów. Statusy przeliczą się dla całej historii',
        })}
      >
        <Choice
          value={value.knownAfterDays}
          options={[2, 3, 4, 5].map((n) => ({ id: n, title: t({ ru: `${n} ${n < 5 ? 'раза' : 'раз'}`, pl: `${n} razy` }) }))}
          onChange={(n) => set({ knownAfterDays: n })}
        />
      </PrefRow>
    </>
  );
}
