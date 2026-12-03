import type { Case, Guide, GuideItem } from './types';

// Ссылка из обратной связи на ситуацию гайда (SPEC §10, этап 9a).

/** Слово-триггер слота без пояснения в скобках: «z (откуда)» → «z». */
export const triggerKey = (word: string) => word.replace(/\(.*?\)/g, '').trim().toLowerCase();

/**
 * Ситуация «Когда ставить», которая объясняет правило слота. Если у правила одна ситуация — она;
 * если несколько — та, в чьих triggers есть слово-триггер слота, иначе первая.
 */
export function guideItemFor(guide: Guide, rule: string, c: Case, triggerWord: string): GuideItem | undefined {
  const items = guide.cases.find((gc) => gc.case === c)?.items.filter((it) => it.rule === rule) ?? [];
  if (items.length <= 1) return items[0];
  const key = triggerKey(triggerWord);
  return items.find((it) => it.triggers?.some((w) => w.toLowerCase() === key)) ?? items[0];
}

/** Якорь карточки ситуации на странице падежа: /rules?tab=D#s-d-negation */
export const situationAnchor = (id: string) => `s-${id}`;
