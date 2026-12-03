import { CASE_LABELS } from '../labels';
import type { Case } from '../types';
import { t } from '../../../core/i18n';

/** Ссылка на падеж в справочнике. Открывается в новой вкладке, чтобы не потерять текущий подход. */
export function ReferenceLink({ c }: { c: Case }) {
  return (
    <a
      href={`/rules?tab=${c}#endings`}
      target="_blank"
      rel="noopener"
      className="inline-block text-sm text-brand-700 hover:underline"
    >
      📖 {CASE_LABELS[c].pl}{' '}
      {t({ ru: 'в справочнике: окончания и исключения', pl: 'w kompendium: końcówki i wyjątki' })} ↗
    </a>
  );
}
