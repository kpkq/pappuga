import { LANGS, setLang, t, useLang, type Lang } from '../core/i18n';

/** Флаги рисуем сами: эмодзи-флаги в Windows показываются буквами. */
function Flag({ lang }: { lang: Lang }) {
  return (
    <svg viewBox="0 0 3 2" className="h-3.5 w-5 rounded-[2px] ring-1 ring-slate-300" aria-hidden>
      {lang === 'pl' ? (
        <>
          <rect width="3" height="1" fill="#fff" />
          <rect y="1" width="3" height="1" fill="#dc143c" />
        </>
      ) : (
        <>
          <rect width="3" height="0.667" fill="#fff" />
          <rect y="0.667" width="3" height="0.667" fill="#0039a6" />
          <rect y="1.333" width="3" height="0.667" fill="#d52b1e" />
        </>
      )}
    </svg>
  );
}

const NAMES: Record<Lang, string> = { ru: 'Русский', pl: 'Polski' };

/** Переключатель языка интерфейса (SPEC §14). */
export function LangSwitch() {
  const lang = useLang();
  return (
    <div className="flex items-center gap-0.5" role="group" aria-label={t({ ru: 'Язык интерфейса', pl: 'Język interfejsu' })}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={l === lang}
          title={NAMES[l]}
          aria-label={NAMES[l]}
          className={`rounded p-1 transition ${l === lang ? 'bg-slate-100' : 'opacity-50 hover:opacity-100'}`}
        >
          <Flag lang={l} />
        </button>
      ))}
    </div>
  );
}
