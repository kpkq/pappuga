import { useEffect, useRef, useState } from 'react';

const LETTERS = ['ą', 'ć', 'ę', 'ł', 'ń', 'ó', 'ś', 'ź', 'ż'];

/** Поле ввода ответа с кнопками польских букв. Enter — проверить. */
export function TypeAnswer({
  disabled,
  state,
  onSubmit,
}: {
  disabled: boolean;
  state?: 'correct' | 'wrong';
  onSubmit: (value: string) => void;
}) {
  const [value, setValue] = useState('');
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!disabled) ref.current?.focus();
  }, [disabled]);

  const insert = (ch: string) => {
    const el = ref.current;
    if (!el || disabled) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = value.slice(0, start) + ch + value.slice(end);
    setValue(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + ch.length, start + ch.length);
    });
  };

  const submit = () => {
    if (!disabled && value.trim()) onSubmit(value);
  };

  const border =
    state === 'correct'
      ? 'border-emerald-500 bg-emerald-50'
      : state === 'wrong'
        ? 'border-rose-500 bg-rose-50'
        : 'border-slate-300 bg-white focus:border-slate-500';

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          ref={ref}
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              submit();
            }
          }}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          lang="pl"
          placeholder="Введи форму…"
          className={`min-w-0 flex-1 rounded-lg border-2 px-4 py-2.5 text-lg outline-none transition ${border}`}
        />
        <button
          onClick={submit}
          disabled={disabled || !value.trim()}
          className="rounded-lg bg-slate-900 px-4 font-medium text-white hover:bg-slate-700 disabled:bg-slate-300"
        >
          Проверить
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {LETTERS.map((l) => (
          <button
            key={l}
            type="button"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()} // не отнимать фокус у поля
            onClick={() => insert(l)}
            className="h-9 w-9 rounded-md border border-slate-300 bg-white text-lg hover:border-slate-500 disabled:opacity-40"
          >
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}
