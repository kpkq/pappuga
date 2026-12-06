import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { uiPrefs } from './prefs';
import { t } from '../core/i18n';

const LETTERS = ['ą', 'ć', 'ę', 'ł', 'ń', 'ó', 'ś', 'ź', 'ż'];

/** Не отдавать фокус полю при нажатии на кнопку: иначе на телефоне прячется клавиатура,
 *  страница сдвигается и касание «промахивается» мимо кнопки. */
const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault();

/** Поле ввода ответа с кнопками польских букв. Enter (и «Ввод» на клавиатуре телефона) — проверить. */
export function TypeAnswer({
  disabled,
  state,
  onSubmit,
  placeholder = t({ ru: 'Введи форму…', pl: 'Wpisz formę…' }),
}: {
  disabled: boolean;
  state?: 'correct' | 'wrong';
  onSubmit: (value: string) => void;
  placeholder?: string;
}) {
  const [value, setValue] = useState('');
  const [showKeys] = useState(() => uiPrefs.load().polishKeys);
  const ref = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  /** Телефон: клавиатура закрывает поле, если оно в нижней половине экрана. Докручиваем страницу так,
   *  чтобы поле и буквы были над клавиатурой, но верх поля не уезжал за край экрана. */
  const reveal = useCallback(() => {
    const vv = window.visualViewport;
    const input = ref.current;
    const form = formRef.current;
    if (!vv || !input || !form || document.activeElement !== input) return;
    const top = vv.offsetTop + 8;
    const bottom = vv.offsetTop + vv.height - 8;
    const delta = Math.min(form.getBoundingClientRect().bottom - bottom, input.getBoundingClientRect().top - top);
    if (delta > 0) window.scrollBy({ top: delta, behavior: 'smooth' });
  }, []);

  // клавиатура открылась (видимая область сжалась) — показать поле
  useEffect(() => {
    const vv = window.visualViewport;
    vv?.addEventListener('resize', reveal);
    return () => vv?.removeEventListener('resize', reveal);
  }, [reveal]);

  useEffect(() => {
    if (!disabled) ref.current?.focus();
  }, [disabled]);

  const insert = (ch: string) => {
    const el = ref.current;
    if (!el || disabled) return;
    const current = el.value;
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const next = current.slice(0, start) + ch + current.slice(end);
    setValue(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + ch.length, start + ch.length);
    });
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    // берём текст прямо из поля: на телефоне с подсказками клавиатуры состояние может запаздывать
    const v = ref.current?.value ?? value;
    if (!disabled && v.trim()) onSubmit(v);
  };

  const border =
    state === 'correct'
      ? 'border-emerald-500 bg-emerald-50'
      : state === 'wrong'
        ? 'border-rose-500 bg-rose-50'
        : 'border-slate-300 bg-white focus:border-slate-500';

  return (
    <form ref={formRef} className="space-y-2" onSubmit={submit}>
      <div className="flex gap-2">
        <input
          ref={ref}
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => setTimeout(reveal, 300)}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="go"
          lang="pl"
          placeholder={placeholder}
          className={`min-w-0 flex-1 rounded-lg border-2 px-4 py-2.5 text-lg outline-none transition ${border}`}
        />
        <button
          type="submit"
          disabled={disabled}
          onMouseDown={keepFocus}
          className="touch-manipulation rounded-lg bg-slate-900 px-4 font-medium text-white hover:bg-slate-700 active:bg-slate-700 disabled:bg-slate-300"
        >
          {t({ ru: 'Проверить', pl: 'Sprawdź' })}
        </button>
      </div>
      {showKeys && (
        <div className="flex flex-wrap gap-1.5">
          {LETTERS.map((l) => (
            <button
              key={l}
              type="button"
              disabled={disabled}
              onMouseDown={keepFocus}
              onClick={() => insert(l)}
              className="h-9 w-9 touch-manipulation rounded-md border border-slate-300 bg-white text-lg hover:border-slate-500 disabled:opacity-40"
            >
              {l}
            </button>
          ))}
        </div>
      )}
    </form>
  );
}
