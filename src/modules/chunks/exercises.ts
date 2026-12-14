import { pickOne, shuffle, type Rng } from '../../core/random';
import type { AttemptDraft } from '../../core/session/useSession';
import { DEFAULT_SMART, hadRecentError, smartNewQuota, type SmartOptions } from '../../core/srs';
import { hardOrder, hardWordCount, NO_WORDS, recoveredPicks, type WordSets } from '../../core/hardWords';
import type { Attempt } from '../../core/types';
import { checkTyped } from './check';
import { chunkState, itemKey, LADDER, nextStage, variantChoices, type StateMap, type VariantResults } from './progress';
import { chunkTags, HINTED, SELF_ACCEPTED } from './tags';
import type { Chunk, ChunkExample, ChunkMode, ChunkType, Level } from './types';
import { localized, t } from '../../core/i18n';

export const MODE_INFO: Record<ChunkMode, { title: string; hint: string }> = {
  cloze: localized({
    title: { ru: 'Пропуск', pl: 'Luka' },
    hint: { ru: 'Впиши фразу в предложение (подсказка — первые буквы)', pl: 'Wpisz zwrot do zdania (podpowiedź — pierwsze litery)' },
  }),
  produce: localized({
    title: { ru: 'Продукция', pl: 'Tworzenie' },
    hint: { ru: 'Перевод → напиши фразу по-польски сам', pl: 'Tłumaczenie → sam napisz zwrot po polsku' },
  }),
};

const NO_MARKS: ReadonlySet<string> = new Set();

export type PoolChoice = 'smart' | 'new' | 'errors' | 'due' | 'hard' | 'all';
export const POOL_CHOICES: { id: PoolChoice; title: string; hint: string }[] = [
  { id: 'smart', get title() { return t({ ru: 'Умная', pl: 'Inteligentna' }); }, get hint() { return t({ ru: 'Ошибки и повторения, но часть мест — новым (сколько — в настройках)', pl: 'Błędy i powtórki, ale część miejsc dla nowych (ile — w ustawieniach)' }); } },
  { id: 'new', get title() { return t({ ru: 'Новые', pl: 'Nowe' }); }, get hint() { return t({ ru: 'Только фразы, которых ещё не было', pl: 'Tylko zwroty, których jeszcze nie było' }); } },
  { id: 'errors', get title() { return t({ ru: 'Ошибки', pl: 'Błędy' }); }, get hint() { return t({ ru: 'Где ошибался сегодня — даже если потом исправил, и неисправленные с прошлых дней (они первыми)', pl: 'Gdzie był błąd dzisiaj — nawet jeśli potem poprawiony — i niepoprawione z wcześniejszych dni (one najpierw)' }); } },
  { id: 'due', get title() { return t({ ru: 'Повторение', pl: 'Powtórka' }); }, get hint() { return t({ ru: 'Всё, что уже отвечал верно (сначала с подошедшим сроком)', pl: 'Wszystko, na co już odpowiedziałeś poprawnie (najpierw to, na co przyszła pora)' }); } },
  { id: 'hard', get title() { return t({ ru: 'Трудные фразы', pl: 'Trudne zwroty' }); }, get hint() { return t({ ru: 'Фразы, где ты ошибался, пока не ответишь на них верно в 3 разных дня: сначала где ошибок больше; засчитанные сегодня — в конце', pl: 'Zwroty z błędem, dopóki nie odpowiesz poprawnie w 3 różne dni: najpierw te z większą liczbą błędów; zaliczone dziś — na końcu' }); } },
  { id: 'all', get title() { return t({ ru: 'Все', pl: 'Wszystkie' }); }, get hint() { return t({ ru: 'Случайно, без учёта прогресса', pl: 'Losowo, bez względu na postępy' }); } },
];

export interface ChunkSettings {
  /** Пусто — все темы */
  topics: string[];
  /** Авто: каждый чанк на своей ступени. Иначе — случайная из stages. */
  auto: boolean;
  stages: ChunkMode[];
  /** Ступень «Знакомство»: сопоставление пар PL ↔ RU, без ответов (SPEC §12.3) */
  cards: boolean;
  count: number;
  pool: PoolChoice;
  /** Пусто — все */
  types: ChunkType[];
  levels: Level[];
}

export const DEFAULT_CHUNK_SETTINGS: ChunkSettings = {
  topics: [],
  auto: true,
  stages: [...LADDER],
  cards: false,
  count: 10,
  pool: 'smart',
  types: [],
  levels: [],
};

interface Base {
  key: string;
  chunk: Chunk;
  /** Перед заданием показать карточку знакомства (чанк новый) */
  intro: boolean;
}
export interface ClozeExercise extends Base {
  mode: 'cloze';
  example: ChunkExample;
}
export interface ProduceExercise extends Base {
  mode: 'produce';
  /** Номер варианта в chunk.variants (с 1); нет — основная фраза */
  variant?: number;
}
export type ChunkExercise = ClozeExercise | ProduceExercise;

/**
 * open — из каких вариантов выбирать (0 — основная фраза, SPEC §12.2; progress.ts → variantChoices):
 * спрашивается случайный из них; пусто или не задано — любой поровну. variant — спросить ровно этот («Повторить ошибки»).
 */
export function makeExercise(
  chunk: Chunk,
  mode: ChunkMode,
  rng: Rng = Math.random,
  intro = false,
  open: number[] = [],
  variant?: number,
): ChunkExercise {
  const base = { key: `${mode}:${chunk.id}`, chunk, intro };
  if (mode === 'cloze') return { ...base, mode, example: pickOne(chunk.examples, rng) };
  const count = chunk.variants?.length ?? 0;
  const pool = open.filter((i) => i >= 0 && i <= count);
  const n = !count ? 0 : variant !== undefined ? variant : pool.length ? pickOne(pool, rng) : Math.floor(rng() * (count + 1));
  return n > 0 && n <= count ? { ...base, key: `${base.key}:${n}`, mode, variant: n } : { ...base, mode };
}

/** Чанки под фильтры настройки. Отмеченные «Уже знаю» не участвуют никогда. */
export function candidates(chunks: Chunk[], s: ChunkSettings, known: ReadonlySet<string> = NO_MARKS): Chunk[] {
  return chunks.filter(
    (c) =>
      !known.has(c.id) &&
      (!s.topics.length || s.topics.includes(c.topic)) &&
      (!s.types.length || s.types.includes(c.type)) &&
      (!s.levels.length || s.levels.includes(c.level)),
  );
}

type Group = 'errors' | 'due' | 'new' | 'rest';
const groupOf = (c: Chunk, states: StateMap): Group => {
  const st = chunkState(c.id, states);
  if (st.status === 'new') return 'new';
  if (st.status === 'error') return 'errors';
  return st.due ? 'due' : 'rest';
};

/** Группа «Ошибки»: ошибался за последние дни или последний ответ неверный (SPEC §8). */
const recentError = (c: Chunk, states: StateMap, now: number) => hadRecentError(states.get(itemKey('input', c.id)), now);

function inPool(choice: PoolChoice, g: Group): boolean {
  if (choice === 'smart' || choice === 'all') return true;
  if (choice === 'due') return g === 'due' || g === 'rest';
  return g === choice;
}

export function countAvailable(
  chunks: Chunk[],
  s: ChunkSettings,
  states: StateMap,
  known: ReadonlySet<string> = NO_MARKS,
  now: number = Date.now(),
  words: WordSets = NO_WORDS,
): number {
  return candidates(chunks, s, known).filter((c) =>
    s.pool === 'hard'
      ? words.hard.has(c.id)
      : s.pool === 'errors'
        ? recentError(c, states, now)
        : inPool(s.pool, groupOf(c, states)),
  ).length;
}

/** Трудные фразы под фильтры: всего и не засчитанных сегодня — для плашки «второй круг». */
export const hardPhrasesAvailable = (chunks: Chunk[], s: ChunkSettings, known: ReadonlySet<string>, words: WordSets) =>
  hardWordCount(candidates(chunks, s, known), (c) => [c.id], words.hard);

/** Поведение подбора из настроек модуля (prefs.ts). */
export interface BuildOptions {
  smart?: SmartOptions;
  /** Ошибка опускает ступень (по умолчанию да) */
  errorDropsStage?: boolean;
  /** Карточка знакомства перед новым чанком (по умолчанию да) */
  autoIntro?: boolean;
  /** Последние ответы по вариантам — «Продукция» спрашивает незакрытые, потом по кругу ошибок */
  variants?: VariantResults;
  /** Текущее время — для группы «Ошибки» (недавние ошибки) */
  now?: number;
  /** Трудные и недавно трудные фразы (SPEC §8) */
  words?: WordSets;
}

/** «Авто»: каждая фраза на своей ступени (и пустой выбор ступеней считается авто). */
const isAuto = (s: ChunkSettings) => s.auto || !s.stages.length;

/** Ступень для чанка: авто — по последнему ответу; вручную — случайная из выбранных. */
function modeFor(c: Chunk, s: ChunkSettings, last: Map<string, Attempt>, rng: Rng, dropOnError: boolean): ChunkMode {
  if (isAuto(s)) return nextStage(last.get(c.id), dropOnError);
  return pickOne(s.stages, rng);
}

/**
 * Подбор как у падежей: «Умная» — до smart.newQuota новых (квота), остальные места — ошибки → повторение →
 * новые → остальные (давно не виденные раньше), потом перемешать. Новых не больше smart.newLeft (лимит в день).
 */
export function buildChunkExercises(
  chunks: Chunk[],
  s: ChunkSettings,
  rng: Rng = Math.random,
  states: StateMap = new Map(),
  last: Map<string, Attempt> = new Map(),
  known: ReadonlySet<string> = NO_MARKS,
  opts: BuildOptions = {},
): ChunkExercise[] {
  const smart = opts.smart ?? DEFAULT_SMART;
  const cands = candidates(chunks, s, known);
  let picked: Chunk[];
  const words = opts.words ?? NO_WORDS;
  const ids = (c: Chunk) => [c.id];
  if (s.pool === 'all') picked = shuffle(cands, rng);
  // «Трудные фразы»: от самых трудных, засчитанные сегодня — в конце (SPEC §8)
  else if (s.pool === 'hard') picked = hardOrder(cands, ids, words.hard, rng);
  else {
    const g: Record<Group, Chunk[]> = { errors: [], due: [], new: [], rest: [] };
    for (const c of cands) g[groupOf(c, states)].push(c);
    // от давно не виденных к недавним (не по сроку: только что решённое иначе шло бы первым)
    const rest = [...g.rest].sort((a, b) => chunkState(a.id, states).lastTs - chunkState(b.id, states).lastTs);
    if (s.pool === 'smart') {
      const fresh = shuffle(g.new, rng).slice(0, smart.newLeft);
      const reserved = fresh.slice(0, smartNewQuota(s.count, smart.newQuota));
      const extra = fresh.slice(reserved.length);
      const due = shuffle(g.due, rng);
      // недавно вышедшие из трудных фразы — до RECOVERED_SLOTS мест сразу после ошибок
      const boost = recoveredPicks([...due, ...rest], ids, words.recovered);
      const boosted = new Set(boost);
      const without = (list: Chunk[]) => list.filter((c) => !boosted.has(c));
      picked = [...reserved, ...shuffle(g.errors, rng), ...boost, ...without(due), ...extra, ...without(rest)];
    }
    else if (s.pool === 'due') picked = [...shuffle(g.due, rng), ...rest];
    // «Ошибки»: сначала неисправленные, потом исправленные за последние дни
    else if (s.pool === 'errors')
      picked = [
        ...shuffle(g.errors, rng),
        ...shuffle(
          cands.filter((c) => groupOf(c, states) !== 'errors' && recentError(c, states, opts.now ?? Date.now())),
          rng,
        ),
      ];
    else picked = shuffle(g[s.pool], rng);
  }
  return shuffle(picked.slice(0, s.count), rng).map((c) =>
    makeExercise(
      c,
      modeFor(c, s, last, rng, opts.errorDropsStage ?? true),
      rng,
      // знакомство само — только в «Авто»; вручную запускается ровно выбранное (SPEC §12.3)
      isAuto(s) && (opts.autoIntro ?? true) && chunkState(c.id, states).status === 'new',
      opts.variants ? variantChoices(c, opts.variants) : [],
    ),
  );
}

/** «Повторить ошибки»: те же чанки, ступени и варианты, без карточек знакомства (кроме отмеченных «Уже знаю»). */
export const rebuildExercises = (exs: ChunkExercise[], rng: Rng = Math.random, known: ReadonlySet<string> = NO_MARKS) =>
  shuffle(
    exs.filter((e) => !known.has(e.chunk.id)),
    rng,
  ).map((e) => makeExercise(e.chunk, e.mode, rng, false, [], e.mode === 'produce' ? (e.variant ?? 0) : undefined));

/** Что спрашивает «Продукция»: основная фраза или выбранный вариант. */
export function produceTarget(ex: ProduceExercise): { pl: string; ru: string; accept: string[] } {
  const v = ex.variant ? ex.chunk.variants?.[ex.variant - 1] : undefined;
  return v
    ? { pl: v.pl, ru: v.ru, accept: v.accept ?? [] }
    : { pl: ex.chunk.pl, ru: ex.chunk.ru, accept: ex.chunk.accept ?? [] };
}

/** Верные ответы для ввода: основной + допустимые. */
export function acceptedFor(ex: ClozeExercise | ProduceExercise): string[] {
  if (ex.mode === 'cloze') return [ex.example.answer, ...(ex.example.accept ?? [])];
  const t = produceTarget(ex);
  return [t.pl, ...t.accept];
}

/** Заведомо неверные фразы — дистракторы: совпадение с ними не считается опечаткой. */
export const wrongFor = (ex: ClozeExercise | ProduceExercise): string[] => ex.chunk.distractors.map((d) => d.text);

/**
 * Подсказка-лампочка (SPEC §12.4a): в каждом слове открыты первые `level` букв, остальные — «_».
 * Знаки препинания показываются как есть. level 0 — пусто.
 */
export function hintMask(answer: string, level: number): string {
  if (level <= 0) return '';
  return answer
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      let n = 0;
      return [...w].map((ch) => (/\p{L}/u.test(ch) ? (n++ < level ? ch : '_') : ch)).join('');
    })
    .join(' ');
}

/** Уровень, на котором открыты все буквы (длина самого длинного слова). */
export const maxHintLevel = (answer: string) =>
  Math.max(0, ...answer.split(/\s+/).map((w) => [...w].filter((ch) => /\p{L}/u.test(ch)).length));

/** Текст для подсказки: в «Пропуске» — ответ примера, в «Продукции» — сама фраза. */
export const hintSource = (ex: ClozeExercise | ProduceExercise) =>
  ex.mode === 'cloze' ? ex.example.answer : produceTarget(ex).pl;

/** Бесплатный уровень подсказки: в «Пропуске» первые буквы видны сразу (если не отключено в настройках). */
export const freeHintLevel = (ex: ClozeExercise | ProduceExercise, freeFirstLetters = true) =>
  ex.mode === 'cloze' && freeFirstLetters ? 1 : 0;

/**
 * hinted — нажимал лампочку (тег `hinted`: верный ответ не поднимает ступень).
 * lenient — нестрогая диакритика (настройка): отличие только в диакритике засчитывается, без тега error-kind.
 */
export function gradeTyped(
  ex: ClozeExercise | ProduceExercise,
  given: string,
  hinted = false,
  lenient = false,
): AttemptDraft {
  const checked = checkTyped(acceptedFor(ex), given, wrongFor(ex));
  const r =
    lenient && checked.errorKind === 'diacritic'
      ? { ...checked, correct: true, errorKind: undefined, diacriticOnly: true, typo: false }
      : checked;
  const tags = [
    ...chunkTags(ex.chunk, ex.mode),
    ...(ex.mode === 'produce' && ex.variant ? [`variant:${ex.variant}`] : []),
    ...(hinted ? [HINTED] : []),
  ];
  return {
    module: 'chunks',
    mode: ex.mode,
    itemId: ex.chunk.id,
    correct: r.correct,
    expected: r.expected,
    given: given.trim(),
    givenCategory: r.errorKind,
    diacriticOnly: r.diacriticOnly || undefined,
    typo: r.typo || undefined,
    tags: r.errorKind ? [...tags, `error-kind:${r.errorKind}`] : tags,
  };
}

/** «Я прав — засчитать»: та же попытка становится верной; что введено и тип ошибки сохраняются. */
export const selfAccept = (a: Attempt): Attempt =>
  a.tags.includes(SELF_ACCEPTED) ? { ...a, correct: true } : { ...a, correct: true, tags: [...a.tags, SELF_ACCEPTED] };

export const undoSelfAccept = (a: Attempt): Attempt => ({
  ...a,
  correct: false,
  tags: a.tags.filter((t) => t !== SELF_ACCEPTED),
});

export const isSelfAccepted = (a: Attempt) => a.tags.includes(SELF_ACCEPTED);

export const isHinted = (a: Pick<Attempt, 'tags'>) => a.tags.includes(HINTED);
