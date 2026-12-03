import { commonPrefixLength, ENDING_ZONE, isTypo } from '../../core/typo';

const DIACRITICS: Record<string, string> = {
  ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z',
};

export function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function stripDiacritics(s: string): string {
  return s.replace(/[ąćęłńóśźż]/g, (ch) => DIACRITICS[ch]);
}

/**
 * Формы слова для разбора опечатки: stem — формы, по общему началу которых видно,
 * где у слова начинается изменяемая часть (одно число существительного, один столбец
 * прилагательного); other — все настоящие формы и дистракторы.
 */
export interface FormContext {
  stem: string[];
  other: string[];
}

/**
 * Проверка введённого ответа: регистр и пробелы не важны, диакритика — важна.
 * typo — неверный ввод похож на опечатку (§6): одна правка не в окончании и не там, где слово
 * меняется при склонении (общее начало форм stem), и ввод — не другая настоящая форма.
 * Без ctx опечатки не ищем (местоимения: в них каждая буква — грамматика).
 */
export function checkTyped(
  accepted: string[],
  given: string,
  ctx?: FormContext,
): { correct: boolean; diacriticOnly: boolean; typo: boolean } {
  const g = normalize(given);
  const acc = accepted.map(normalize);
  if (acc.includes(g)) return { correct: true, diacriticOnly: false, typo: false };
  const gs = stripDiacritics(g);
  const diacriticOnly = g.length > 0 && acc.some((a) => stripDiacritics(a) === gs);
  if (!ctx) return { correct: false, diacriticOnly, typo: false };
  const stemLen = ctx.stem.length ? commonPrefixLength(ctx.stem) : Infinity;
  const protectFrom = (w: string) => Math.min([...w].length - ENDING_ZONE, stemLen);
  const typo = acc.some((a) => isTypo(g, a, { protectFrom, otherForms: ctx.other }));
  return { correct: false, diacriticOnly, typo };
}

export const asList = (v: string | string[]): string[] => (Array.isArray(v) ? v : [v]);
