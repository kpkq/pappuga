import { useHref } from 'react-router-dom';
import { CASE_LABELS } from '../labels';
import type { Case } from '../types';
import { t } from '../../../core/i18n';

/**
 * Ссылка на падеж в справочнике. Открывается в новой вкладке, чтобы не потерять текущий подход.
 * Адрес — через useHref: на GitHub Pages сайт лежит в /pappuga/, и голый «/rules» вёл бы мимо него.
 */
export function ReferenceLink({ c }: { c: Case }) {
  const href = useHref(`/rules?tab=${c}#endings`);
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      className="inline-block text-sm text-brand-700 hover:underline"
    >
      📖 {CASE_LABELS[c].pl}{' '}
      {t({ ru: 'в справочнике: окончания и исключения', pl: 'w kompendium: końcówki i wyjątki' })} ↗
    </a>
  );
}
