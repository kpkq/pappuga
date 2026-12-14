import { describe, expect, it } from 'vitest';
import { computeStates, startOfDay } from '../../core/srs';
import type { Attempt } from '../../core/types';
import { chunks } from './data';
import {
  buildChunkExercises,
  DEFAULT_CHUNK_SETTINGS,
  hintMask,
  maxHintLevel,
  gradeTyped,
  makeExercise,
  rebuildExercises,
  produceTarget,
  selfAccept,
  undoSelfAccept,
  type ClozeExercise,
  type ProduceExercise,
} from './exercises';
import {
  attemptKey,
  chunkState,
  chunkStates,
  lastAttempts,
  nextStage,
  openVariants,
  progressCounts,
  variantChoices,
  variantCycle,
  variantResults,
} from './progress';

const DAY = 86_400_000;
const T0 = new Date(2026, 10, 1, 12).getTime();

let seq = 0;
const att = (itemId: string, mode: string, correct: boolean, ts: number, extra: Partial<Attempt> = {}): Attempt => ({
  id: `a${seq++}`,
  ts,
  module: 'chunks',
  mode,
  itemId,
  correct,
  expected: '',
  given: '',
  tags: [],
  ms: 1000,
  ...extra,
});

// детерминированный «случайный» генератор
const rng = () => {
  let x = 42;
  return () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646;
};

const chunk = chunks.find((c) => c.id === 'formalities-004')!; // wypełnić wniosek drukowanymi literami

describe('nextStage', () => {
  it('starts at cloze and climbs on correct answers', () => {
    expect(nextStage()).toBe('cloze');
    expect(nextStage({ mode: 'cloze', correct: true })).toBe('produce');
    expect(nextStage({ mode: 'produce', correct: true })).toBe('produce');
  });
  it('steps down one on a mistake, not below the first', () => {
    expect(nextStage({ mode: 'produce', correct: false })).toBe('cloze');
    expect(nextStage({ mode: 'cloze', correct: false })).toBe('cloze');
  });
  it('a removed stage (old «recognize» answers) starts from the first one', () => {
    expect(nextStage({ mode: 'recognize', correct: true })).toBe('cloze');
  });
  it('a correct answer with the hint keeps the stage', () => {
    expect(nextStage({ mode: 'cloze', correct: true, tags: ['hinted'] })).toBe('cloze');
    expect(nextStage({ mode: 'produce', correct: false, tags: ['hinted'] })).toBe('cloze');
  });
});

describe('chunk status', () => {
  it('ignores attempts of other modules', () => {
    expect(attemptKey(att('x', 'choose-form', true, T0, { module: 'cases' }))).toBeNull();
  });
  it('ignores old answers of the removed «recognize» stage', () => {
    expect(attemptKey(att('x', 'recognize', true, T0))).toBeNull();
    expect(chunkState('x', computeStates([att('x', 'recognize', false, T0)], attemptKey, T0)).status).toBe('new');
  });
  it('new → learning → error, known after 3 days of correct input', () => {
    const now = T0 + 10 * DAY;
    expect(chunkState('c1', computeStates([], attemptKey, now)).status).toBe('new');

    const learning = [att('c1', 'cloze', true, T0)];
    expect(chunkState('c1', computeStates(learning, attemptKey, now)).status).toBe('learning');

    const error = [...learning, att('c1', 'cloze', false, T0 + DAY)];
    expect(chunkState('c1', computeStates(error, attemptKey, now))).toMatchObject({ status: 'error', due: true });

    // в срок: сегодня, через 1 день, ещё через 2 (интервалы чанков 1 → 2 → 3 …)
    const known = [0, 1, 3].map((d) => att('c1', 'produce', true, T0 + d * DAY));
    const opts = { intervals: [1, 2, 3, 5, 7] };
    expect(chunkState('c1', computeStates(known, attemptKey, T0 + 3 * DAY, opts)).status).toBe('known');
    // досрочно (на 3-й день подряд) — ещё не выучено
    const early = [0, 1, 2].map((d) => att('c1', 'produce', true, T0 + d * DAY));
    expect(chunkState('c1', computeStates(early, attemptKey, T0 + 2 * DAY, opts)).status).toBe('learning');
  });
  it('counts progress for a topic', () => {
    const states = computeStates([att('a', 'cloze', true, T0), att('b', 'cloze', false, T0)], attemptKey, T0);
    expect(progressCounts(['a', 'b', 'c'], states)).toMatchObject({ total: 3, new: 1, learning: 1, errors: 1 });
  });
});

describe('buildChunkExercises', () => {
  it('filters by topic and respects count, one exercise per chunk', () => {
    const exs = buildChunkExercises(chunks, { ...DEFAULT_CHUNK_SETTINGS, topics: ['formalities'], count: 5 }, rng());
    expect(exs).toHaveLength(5);
    expect(exs.every((e) => e.chunk.topic === 'formalities')).toBe(true);
    expect(new Set(exs.map((e) => e.chunk.id)).size).toBe(5);
  });
  it('auto stage follows the last answer; new chunks get an intro card', () => {
    const last = lastAttempts([att('formalities-004', 'cloze', true, T0)]);
    const states = computeStates([att('formalities-004', 'cloze', true, T0)], attemptKey, T0);
    const exs = buildChunkExercises(
      chunks,
      { ...DEFAULT_CHUNK_SETTINGS, topics: ['formalities'], count: 100, pool: 'all' },
      rng(),
      states,
      last,
    );
    const known = exs.find((e) => e.chunk.id === 'formalities-004')!;
    expect(known).toMatchObject({ mode: 'produce', intro: false });
    expect(exs.filter((e) => e.chunk.id !== 'formalities-004').every((e) => e.mode === 'cloze' && e.intro)).toBe(true);
  });
  it('manual stages are used when auto is off', () => {
    const exs = buildChunkExercises(chunks, { ...DEFAULT_CHUNK_SETTINGS, auto: false, stages: ['produce'], count: 100 }, rng());
    expect(exs.every((e) => e.mode === 'produce')).toBe(true);
    // запускается ровно выбранное: новые фразы на ручной ступени — без знакомства
    expect(exs.some((e) => e.intro)).toBe(false);
  });
  it('the «errors» group picks only chunks whose last answer was wrong', () => {
    const states = computeStates([att('work-001', 'cloze', false, T0)], attemptKey, T0);
    const exs = buildChunkExercises(chunks, { ...DEFAULT_CHUNK_SETTINGS, pool: 'errors', count: 10 }, rng(), states);
    expect(exs.map((e) => e.chunk.id)).toEqual(['work-001']);
  });
});

describe('chunk intervals and the smart pool', () => {
  it('smart fills the session with learned chunks that are not due yet, after the rest', () => {
    const fresh = chunks.filter((c) => c.topic === 'formalities');
    const states = chunkStates(fresh.map((c) => att(c.id, 'cloze', true, T0)), T0);
    const s = { ...DEFAULT_CHUNK_SETTINGS, topics: ['formalities'], count: 100 };
    expect(buildChunkExercises(chunks, s, rng(), states)).toHaveLength(fresh.length);
  });
  it('intervals stop growing at 7 days', () => {
    // в срок: +1, +2, +3, +5, +7 дней — дальше интервал 7 не растёт
    const list = [0, 1, 3, 6, 11, 18, 25].map((d) => att('c1', 'produce', true, T0 + d * DAY));
    const st = chunkStates(list, T0 + 25 * DAY).get('input|c1')!;
    expect(st.nextDue).toBe(startOfDay(T0 + 25 * DAY) + 7 * DAY);
  });
});

describe('«Уже знаю» (manual known marks)', () => {
  const known = new Set(['formalities-001', 'formalities-002']);
  it('marked chunks never get into a session, in any group', () => {
    for (const pool of ['smart', 'new', 'all'] as const) {
      const exs = buildChunkExercises(
        chunks,
        { ...DEFAULT_CHUNK_SETTINGS, topics: ['formalities'], count: 100, pool },
        rng(),
        new Map(),
        new Map(),
        known,
      );
      expect(exs.some((e) => known.has(e.chunk.id))).toBe(false);
      expect(exs.length).toBe(chunks.filter((c) => c.topic === 'formalities').length - 2);
    }
  });
  it('even if the last answer was wrong', () => {
    const states = computeStates([att('formalities-001', 'cloze', false, T0)], attemptKey, T0);
    const exs = buildChunkExercises(chunks, { ...DEFAULT_CHUNK_SETTINGS, pool: 'errors' }, rng(), states, new Map(), known);
    expect(exs).toEqual([]);
  });
  it('counts as known in topic progress and is never due', () => {
    const states = computeStates([att('formalities-001', 'cloze', false, T0)], attemptKey, T0);
    expect(chunkState('formalities-001', states, known)).toMatchObject({ status: 'known', due: false });
    expect(progressCounts(['formalities-001', 'formalities-002', 'formalities-003'], states, known)).toMatchObject({ known: 2, new: 1, errors: 0 });
  });
  it('repeat-mistakes drops chunks marked during the session', () => {
    const exs = [makeExercise(chunks[0], 'produce', rng()), makeExercise(chunks[1], 'produce', rng())];
    expect(rebuildExercises(exs, rng(), new Set([chunks[0].id])).map((e) => e.chunk.id)).toEqual([chunks[1].id]);
  });
});

describe('grading', () => {
  it('cloze: checks against the example answer and its accepted variants', () => {
    const ex: ClozeExercise = { ...(makeExercise(chunk, 'cloze', rng()) as ClozeExercise), example: chunk.examples[1] };
    expect(gradeTyped(ex, 'wypełniłem wniosek drukowanymi literami').correct).toBe(true);
    const wrong = gradeTyped(ex, 'Wypełniłem wniosek drukowane litery');
    expect(wrong).toMatchObject({ correct: false, givenCategory: 'ending' });
    expect(wrong.tags).toContain('error-kind:ending');
  });
  it('self-accept flips the same attempt to correct and keeps what was typed', () => {
    const a = att('formalities-004', 'produce', false, T0, { given: 'wypelnic wniosek drukowanymi literami', tags: ['error-kind:diacritic'] });
    const ok = selfAccept(a);
    expect(ok).toMatchObject({ id: a.id, correct: true, given: 'wypelnic wniosek drukowanymi literami' });
    expect(ok.tags).toEqual(['error-kind:diacritic', 'self-accepted']);
    expect(undoSelfAccept(ok)).toMatchObject({ correct: false, tags: ['error-kind:diacritic'] });
  });
  it('hint mask opens one more letter per word each level', () => {
    expect(hintMask('Chodzi o to, że', 0)).toBe('');
    expect(hintMask('Chodzi o to, że', 1)).toBe('C_____ o t_, ż_');
    expect(hintMask('płacę kartą', 2)).toBe('pł___ ka___');
    expect(maxHintLevel('Chodzi o to, że')).toBe(6);
    expect(hintMask('Chodzi o to, że', 6)).toBe('Chodzi o to, że');
  });
  it('hinted answer is tagged', () => {
    const ex = makeExercise(chunks[0], 'produce') as ProduceExercise;
    expect(gradeTyped(ex, chunks[0].pl, true).tags).toContain('hinted');
    expect(gradeTyped(ex, chunks[0].pl).tags).not.toContain('hinted');
  });
});

describe('«Повторение»: порядок', () => {
  it('давно не виденная фраза идёт раньше только что решённой, даже если у той срок ближе', () => {
    const [a, b] = chunks.filter((c) => c.topic === 'formalities');
    const list = [
      // b — выучена давно (3 дня подряд, срок через неделю), a — решена только что (срок завтра)
      att(b.id, 'cloze', true, T0 - 3 * DAY),
      att(b.id, 'cloze', true, T0 - 2 * DAY),
      att(b.id, 'cloze', true, T0 - DAY),
      att(a.id, 'cloze', true, T0),
    ];
    const states = chunkStates(list, T0);
    const s = { ...DEFAULT_CHUNK_SETTINGS, topics: ['formalities'], pool: 'due' as const, count: 1 };
    expect(buildChunkExercises(chunks, s, rng(), states).map((e) => e.chunk.id)).toEqual([b.id]);
  });
});

describe('«Умная»: квота новых', () => {
  it('ошибок больше, чем мест, — 5 мест всё равно новым', () => {
    const formalities = chunks.filter((c) => c.topic === 'formalities');
    const errs = formalities.slice(0, 10); // в теме 15 фраз: 10 ошибок + 5 новых
    const states = chunkStates(errs.map((c) => att(c.id, 'cloze', false, T0)), T0);
    const errIds = new Set(errs.map((c) => c.id));
    const s = { ...DEFAULT_CHUNK_SETTINGS, topics: ['formalities'], count: 10 };
    const exs = buildChunkExercises(chunks, s, rng(), states);
    expect(exs).toHaveLength(10);
    expect(exs.filter((e) => !errIds.has(e.chunk.id))).toHaveLength(5);
  });
});

describe('варианты чанка', () => {
  const base = chunks.find((c) => c.id === 'formalities-001')!;
  const withVariants = {
    ...base,
    variants: [
      { pl: 'złożyć wniosek o wizę', ru: 'подать на визу' },
      { pl: 'złożyć wniosek o zasiłek', ru: 'подать на пособие', accept: ['złożyć podanie o zasiłek'] },
    ],
  };
  it('«Продукция» спрашивает основную фразу или любой вариант', () => {
    const r = rng();
    const seen = new Set(Array.from({ length: 30 }, () => (makeExercise(withVariants, 'produce', r) as ProduceExercise).variant ?? 0));
    expect(seen).toEqual(new Set([0, 1, 2]));
  });
  it('проверка и подсказка — по выбранному варианту, в тегах номер варианта', () => {
    const ex: ProduceExercise = { key: 'k', chunk: withVariants, intro: false, mode: 'produce', variant: 2 };
    expect(produceTarget(ex)).toMatchObject({ pl: 'złożyć wniosek o zasiłek', ru: 'подать на пособие' });
    expect(gradeTyped(ex, 'złożyć podanie o zasiłek').correct).toBe(true);
    const wrong = gradeTyped(ex, 'złożyć wniosek o kartę pobytu');
    expect(wrong.correct).toBe(false);
    expect(wrong.tags).toContain('variant:2');
    expect(hintMask(produceTarget(ex).pl, 1)).toBe('z_____ w______ o z______');
  });
  const prod = (n: number, correct: boolean, ts: number, tags: string[] = []) =>
    att(withVariants.id, 'produce', correct, ts, { tags: [...(n ? [`variant:${n}`] : []), ...tags] });

  it('закрытый вариант (последний ответ верный, без подсказки) больше не спрашивается', () => {
    const res = variantResults([prod(0, true, T0), prod(2, true, T0 + 1, ['hinted']), prod(1, false, T0 + 2)]);
    expect(openVariants(withVariants, res)).toEqual([1, 2]);
    const r = rng();
    const seen = new Set(
      Array.from({ length: 30 }, () => (makeExercise(withVariants, 'produce', r, false, [1, 2]) as ProduceExercise).variant ?? 0),
    );
    expect(seen).toEqual(new Set([1, 2]));
  });
  it('ошибка открывает вариант заново, исправление — закрывает', () => {
    expect(openVariants(withVariants, variantResults([prod(1, true, T0), prod(1, false, T0 + 1)]))).toEqual([0, 1, 2]);
    expect(openVariants(withVariants, variantResults([prod(1, false, T0), prod(1, true, T0 + 1)]))).toEqual([0, 2]);
  });
  it('закрыты все — по кругу: больше ошибок раньше, потом следующий', () => {
    // ошибки: вариант 2 — дважды, основная — раз, вариант 1 — ни разу; все потом исправлены
    const hist = [
      prod(2, false, T0), prod(2, false, T0 + 1), prod(0, false, T0 + 2),
      prod(0, true, T0 + 3), prod(1, true, T0 + 4), prod(2, true, T0 + 5),
    ];
    let res = variantResults(hist);
    expect(variantCycle(withVariants, res)).toEqual([2, 0, 1]);
    // последним спрашивали 2 → дальше 0, потом 1, потом снова 2
    expect(variantChoices(withVariants, res)).toEqual([0]);
    res = variantResults([...hist, prod(0, true, T0 + 6)]);
    expect(variantChoices(withVariants, res)).toEqual([1]);
    res = variantResults([...hist, prod(0, true, T0 + 6), prod(1, true, T0 + 7)]);
    expect(variantChoices(withVariants, res)).toEqual([2]);
    // без ошибок — по порядку в чанке
    expect(variantChoices(withVariants, variantResults([prod(0, true, T0), prod(1, true, T0 + 1), prod(2, true, T0 + 2)]))).toEqual([0]);
    // пока есть незакрытый — спрашивается он
    expect(variantChoices(withVariants, variantResults([...hist, prod(1, false, T0 + 6)]))).toEqual([1]);
  });
  it('подбор подхода спрашивает только незакрытый вариант', () => {
    const res = variantResults([prod(0, true, T0), prod(1, true, T0)]);
    const last = new Map([[withVariants.id, prod(1, true, T0)]]);
    const s = { ...DEFAULT_CHUNK_SETTINGS, auto: true, pool: 'all' as const, count: 1 };
    for (let i = 0; i < 10; i++) {
      const [ex] = buildChunkExercises([withVariants], s, rng(), new Map(), last, undefined, { variants: res });
      expect((ex as ProduceExercise).variant).toBe(2);
    }
  });
  it('«выучено» — только когда закрыты все варианты', () => {
    // верно в срок 3 раза, но вариант 2 ни разу не спрошен
    const list = [prod(0, true, T0), prod(1, true, T0 + DAY), prod(0, true, T0 + 3 * DAY)];
    const now = T0 + 3 * DAY + 1000;
    expect(chunkStates(list, now).get(`input|${withVariants.id}`)!.status).toBe('known');
    expect(chunkStates(list, now, undefined, [withVariants]).get(`input|${withVariants.id}`)!.status).toBe('learning');
    const all = [...list, prod(2, true, T0 + 3 * DAY + 500)];
    expect(chunkStates(all, now, undefined, [withVariants]).get(`input|${withVariants.id}`)!.status).toBe('known');
  });
  it('«Повторить ошибки» спрашивает тот же вариант', () => {
    const ex: ProduceExercise = { key: 'k', chunk: withVariants, intro: false, mode: 'produce', variant: 2 };
    const main: ProduceExercise = { key: 'k0', chunk: withVariants, intro: false, mode: 'produce' };
    for (let i = 0; i < 5; i++) {
      const [a, b] = rebuildExercises([ex, main], rng()).sort((x, y) => ((x as ProduceExercise).variant ?? 0) - ((y as ProduceExercise).variant ?? 0));
      expect((a as ProduceExercise).variant).toBeUndefined();
      expect((b as ProduceExercise).variant).toBe(2);
    }
  });
  it('без вариантов — как раньше, без тега', () => {
    const ex = makeExercise(base, 'produce', rng()) as ProduceExercise;
    expect(ex.variant).toBeUndefined();
    expect(gradeTyped(ex, base.pl).tags.some((t) => t.startsWith('variant:'))).toBe(false);
  });
});
