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
  tags: Tag[]; // снимок тегов на момент ответа
  ms: number; // время ответа
}
