import { Link } from 'react-router-dom';
import { MODULES, type ModuleId } from '../modules/registry';
import { t } from '../core/i18n';

/** Переключатель модулей (Падежи / Чанки) над тренировкой и статистикой. */
export function ModuleTabs({ active, hrefOf }: { active: ModuleId; hrefOf: (id: ModuleId) => string }) {
  return (
    <div className="flex gap-1 border-b border-slate-200" role="tablist" aria-label={t({ ru: 'Модули', pl: 'Moduły' })}>
      {MODULES.map((m) => {
        const on = m.id === active;
        return (
          <Link
            key={m.id}
            to={hrefOf(m.id)}
            role="tab"
            aria-selected={on}
            className={`-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm transition ${
              on ? 'border-brand-600 font-medium text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <span aria-hidden>{m.emoji}</span>
            {m.title}
            {!m.ready && <span className="rounded bg-slate-100 px-1.5 text-xs text-slate-500">{t({ ru: 'скоро', pl: 'wkrótce' })}</span>}
          </Link>
        );
      })}
    </div>
  );
}
