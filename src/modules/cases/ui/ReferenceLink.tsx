import { CASE_LABELS } from '../labels';
import type { Case } from '../types';

/** Ссылка на падеж в справочнике. Открывается в новой вкладке, чтобы не потерять текущий подход. */
export function ReferenceLink({ c }: { c: Case }) {
  return (
    <a
      href={`/rules?tab=${c}`}
      target="_blank"
      rel="noopener"
      className="inline-block text-sm text-brand-700 hover:underline"
    >
      📖 {CASE_LABELS[c].pl} в справочнике: окончания и исключения ↗
    </a>
  );
}
