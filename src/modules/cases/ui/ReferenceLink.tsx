import { useHref } from 'react-router-dom';
import { guide } from '../data';
import { guideItemFor, situationAnchor } from '../guideLink';
import { CASE_LABELS } from '../labels';
import type { Case, Slot } from '../types';
import { t } from '../../../core/i18n';

const linkClass = 'text-sm text-brand-700 hover:underline';

/**
 * Ссылка в справочник из обратной связи (SPEC §10, этап 9a). Открывается в новой вкладке, чтобы не потерять подход.
 * С `slot` и без ошибки в форме — на ситуацию «Когда ставить», которая объясняет падеж; иначе — на окончания.
 * Адреса — через useHref: на GitHub Pages сайт лежит в /pappuga/, и голый «/rules» вёл бы мимо него.
 */
export function ReferenceLink({ c, slot, formError = false }: { c: Case; slot?: Slot; formError?: boolean }) {
  const item = slot && !formError ? guideItemFor(guide, slot.rule, slot.case, slot.trigger.word) : undefined;
  const endingsHref = useHref(`/rules?tab=${c}#endings`);
  const situationHref = useHref(`/rules?tab=${c}#${item ? situationAnchor(item.id) : 'when'}`);

  if (!item)
    return (
      <a href={endingsHref} target="_blank" rel="noopener" className={`inline-block ${linkClass}`}>
        📖 {CASE_LABELS[c].pl}{' '}
        {t({ ru: 'в справочнике: окончания и исключения', pl: 'w kompendium: końcówki i wyjątki' })} ↗
      </a>
    );

  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <a href={situationHref} target="_blank" rel="noopener" className={linkClass}>
        📖 {t({ ru: `Почему ${CASE_LABELS[c].pl}:`, pl: `Dlaczego ${CASE_LABELS[c].pl}:` })} {item.signal} ↗
      </a>
      <a href={endingsHref} target="_blank" rel="noopener" className="text-xs text-slate-500 hover:underline">
        {t({ ru: 'окончания', pl: 'końcówki' })} ↗
      </a>
    </div>
  );
}
