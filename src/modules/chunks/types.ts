// Модуль «Чанки» — модель данных (SPEC §12.2)

export type ChunkType = 'polyword' | 'collocation' | 'phrase' | 'frame';
export const CHUNK_TYPES: ChunkType[] = ['polyword', 'collocation', 'phrase', 'frame'];

export type Level = 'A1' | 'A2' | 'B1' | 'B2';
export const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2'];

/** Какую ошибку изображает дистрактор в «Узнавании». */
export type DistractorKind = 'case' | 'prep' | 'order' | 'word' | 'aspect' | 'other';
export const DISTRACTOR_KINDS: DistractorKind[] = ['case', 'prep', 'order', 'word', 'aspect', 'other'];

/** Тип ошибки при вводе — вычисляется сравнением с эталоном (SPEC §12.4). */
export type TypedErrorKind = 'diacritic' | 'typo' | 'order' | 'missing-word' | 'extra-word' | 'ending' | 'other';

export type ChunkErrorKind = DistractorKind | TypedErrorKind;

export interface Topic {
  id: string;
  title: string;
  order: number;
  /** id группы из groups.json — только для показа (SPEC §12.1) */
  group?: string;
}

/** Группа близких тем («Одежда»). Место в сетке — по первой теме группы. */
export interface TopicGroup {
  id: string;
  title: string;
}

export interface ChunkExample {
  /** Предложение, {0} — место чанка */
  text: string;
  /** Форма чанка в этом предложении (может быть изменённой) */
  answer: string;
  accept?: string[];
  /** Перевод всего предложения */
  ru: string;
}

/**
 * Вариант чанка (SPEC §12.2): та же модель с другим наполнением — «złożyć wniosek o wizę» к «…o kartę pobytu».
 * Перевод пишется целиком, без шаблонов: в обоих языках слово в слоте меняет форму.
 */
export interface ChunkVariant {
  pl: string;
  ru: string;
  accept?: string[];
}

export interface ChunkDistractor {
  text: string;
  kind: DistractorKind;
}

export interface Chunk {
  /** Не менять: на id держится история и статусы */
  id: string;
  topic: string;
  pl: string;
  ru: string;
  type: ChunkType;
  level: Level;
  accept?: string[];
  /** Другие наполнения той же модели; «Продукция» спрашивает случайный из основного и вариантов */
  variants?: ChunkVariant[];
  examples: ChunkExample[];
  distractors: ChunkDistractor[];
  /** Управление: "dziękować komuś za coś" */
  pattern?: string;
  /** id правил модуля «Падежи» */
  rules?: string[];
  /** Ловушка из русского */
  l1Trap?: string;
  note?: string;
  verified: boolean;
}

/**
 * Ступени, которые дают попытку (SPEC §12.3). «Знакомство» попыток не пишет.
 * «Узнавание» (выбор из 4) убрано — старые попытки mode:recognize в статусах не учитываются.
 */
export type ChunkMode = 'cloze' | 'produce';
export type Skill = 'input';
