import { rulesById } from './data';
import type { SessionSettings } from './exercises';
import { CASE_LABELS, GENDER_LABELS, NUMBER_LABELS, POS_LABELS, TRIGGER_LABELS } from './labels';
import type { Case, Gender, GNumber, Pos, TriggerType } from './types';
import { t } from '../../core/i18n';

/** Человекочитаемое название тега модуля «Падежи». */
export function tagLabel(tag: string): string {
  const [prefix, ...rest] = tag.split(':');
  const v = rest.join(':');
  switch (prefix) {
    case 'case':
      return CASE_LABELS[v as Case]?.pl ?? v;
    case 'rule':
      return rulesById.get(v)?.title ?? v;
    case 'trigger':
      return `${t({ ru: 'Триггер', pl: 'Wyzwalacz' })}: ${TRIGGER_LABELS[v as TriggerType] ?? v}`;
    case 'gender':
      return GENDER_LABELS[v as Gender] ?? v;
    case 'number':
      return NUMBER_LABELS[v as GNumber] ?? v;
    case 'pos':
      return POS_LABELS[v as Pos] ?? v;
    case 'exception':
      return t({ ru: 'Исключения', pl: 'Wyjątki' });
    case 'alternation':
      return t({ ru: 'Чередования в основе', pl: 'Oboczności w temacie' });
    default:
      return tag;
  }
}

/** Настройки подхода для тренировки конкретного тега, если фильтры это позволяют. */
export function presetFromTag(tag: string): Partial<SessionSettings> | null {
  const [prefix, v] = tag.split(':');
  if (prefix === 'case') return { cases: [v as Case] };
  if (prefix === 'rule') return { rules: [v] };
  if (tag === 'exception') return { onlyExceptions: true };
  return null;
}
