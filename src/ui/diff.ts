// Сравнение строк для обратной связи: расстояние Левенштейна и посимвольная разница.
// Общий код — модуль «Чанки» и (позже) режимы ввода у падежей.

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

export type DiffOp = 'same' | 'del' | 'ins';
export interface DiffPart {
  op: DiffOp;
  text: string;
}

/**
 * Посимвольная разница given → expected (по наибольшей общей подпоследовательности).
 * 'del' — лишнее у пользователя, 'ins' — чего не хватает, 'same' — совпало.
 */
export function diffChars(given: string, expected: string): DiffPart[] {
  const a = [...given];
  const b = [...expected];
  const n = a.length;
  const m = b.length;
  // lcs[i][j] — длина НОП суффиксов a[i..], b[j..]
  const lcs = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);

  const parts: DiffPart[] = [];
  const push = (op: DiffOp, ch: string) => {
    const last = parts[parts.length - 1];
    if (last && last.op === op) last.text += ch;
    else parts.push({ op, text: ch });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push('same', a[i]);
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) push('del', a[i++]);
    else push('ins', b[j++]);
  }
  while (i < n) push('del', a[i++]);
  while (j < m) push('ins', b[j++]);
  return parts;
}
