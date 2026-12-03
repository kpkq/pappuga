// Ядро не знает про падежи: всё, что ему нужно, — теги.
// Тег = строка с пространством имён: "case:D", "rule:neg_genitive", "exception".
export type Tag = string;

export interface Attempt {
  id: string;
  ts: number;
  module: string; // "cases"
  mode: string; // "choose-form" | "choose-case" | ...
  itemId: string; // id предложения или лексемы
  slot?: number;
  correct: boolean;
  expected: string;
  given: string;
  /** Какую категорию фактически выбрал пользователь (для падежей — падеж). Для матрицы путаницы. */
  givenCategory?: string;
  /** Ответ отличается только диакритикой */
  diacriticOnly?: boolean;
  /** Неверный ввод похож на опечатку (src/core/typo.ts) — можно «Засчитать опечатку» */
  typo?: boolean;
  tags: Tag[]; // снимок тегов на момент ответа
  ms: number; // время ответа
  /**
   * Часть составного ответа: id основной попытки того же задания (два слова в одном задании —
   * две попытки). В хранилище — отдельная запись; в подходе лежит внутри основной (`parts`).
   */
  partOf?: string;
  /** Только в подходе (не в хранилище): остальные части составного ответа. */
  parts?: Attempt[];
}

/** Задание решено верно: основная попытка и все её части. */
export const attemptOk = (a: Attempt): boolean => a.correct && (a.parts ?? []).every((p) => p.correct);

/** Все попытки подхода с частями составных ответов — для счётчиков «верно» по словам. */
export const flatAttempts = (list: Attempt[]): Attempt[] => list.flatMap((a) => [a, ...(a.parts ?? [])]);
