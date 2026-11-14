const DIACRITICS: Record<string, string> = {
  ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z',
};

export function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function stripDiacritics(s: string): string {
  return s.replace(/[ąćęłńóśźż]/g, (ch) => DIACRITICS[ch]);
}

/** Проверка введённого ответа: регистр и пробелы не важны, диакритика — важна. */
export function checkTyped(accepted: string[], given: string): { correct: boolean; diacriticOnly: boolean } {
  const g = normalize(given);
  const acc = accepted.map(normalize);
  if (acc.includes(g)) return { correct: true, diacriticOnly: false };
  const gs = stripDiacritics(g);
  return { correct: false, diacriticOnly: g.length > 0 && acc.some((a) => stripDiacritics(a) === gs) };
}

export const asList = (v: string | string[]): string[] => (Array.isArray(v) ? v : [v]);
