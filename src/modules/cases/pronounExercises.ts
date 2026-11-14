import type { AttemptDraft } from '../../core/session/useSession';
import { checkTyped, normalize } from './answer';
import type { PronounContext, PronounExercise, SessionSettings } from './exercises';
import { CASES, type Case, type Pronoun } from './types';

/** Рамка-предложение для подстановки. «Mama» в 3-м лице, чтобы подходили все лица. */
export function pronounFrame(c: Case, context: PronounContext, lemma: string): string {
  if (context === 'plain') {
    switch (c) {
      case 'D':
        return 'Nie ma ___ w domu.';
      case 'C':
        return 'Mama kupiła ___ prezent.';
      case 'B':
        return 'Mama dobrze ___ zna.';
      case 'N':
        return 'Mama opiekuje się ___.';
      default:
        return '___';
    }
  }
  switch (c) {
    case 'D':
      return 'Mama idzie do ___.';
    case 'C':
      return 'Mama zdała egzamin dzięki ___.';
    case 'B':
      return 'Mama czeka na ___.';
    case 'N':
      return lemma === 'ja' ? 'Mama rozmawia ze ___.' : 'Mama rozmawia z ___.';
    case 'Ms':
      return 'Mama myśli o ___.';
    default:
      return '___';
  }
}

export interface PronounPrompt {
  pronoun: Pronoun;
  case: Case;
  context: PronounContext;
}

export function acceptedPronounForms(p: Pronoun, c: Case, context: PronounContext): string[] {
  const cell = p.forms[c];
  if (!cell) return [];
  return context === 'prep' ? (cell.prep ?? []) : [...(cell.short ?? []), ...(cell.plain ?? [])];
}

/** Все задания: падеж × контекст (без предлога / после предлога). Mianownik не спрашиваем. */
export function candidatePronounPrompts(
  pronouns: Pronoun[],
  s: Pick<SessionSettings, 'cases'> & { number?: SessionSettings['number'] },
): PronounPrompt[] {
  const out: PronounPrompt[] = [];
  for (const pronoun of pronouns)
    for (const c of CASES) {
      if (s.number && s.number !== 'all' && pronoun.number !== s.number) continue;
      if (c === 'M' || c === 'W') continue;
      if (s.cases.length && !s.cases.includes(c)) continue;
      for (const context of ['plain', 'prep'] as const)
        if (acceptedPronounForms(pronoun, c, context).length) out.push({ pronoun, case: c, context });
    }
  return out;
}

export function makePronounExercise(p: PronounPrompt, key: string): PronounExercise {
  const { pronoun } = p;
  const cell = pronoun.forms[p.case];
  const tags = [
    'module:cases',
    `case:${p.case}`,
    `number:${pronoun.number}`,
    'pos:pron',
    `lemma:${pronoun.lemma}`,
    `pron-context:${p.context}`,
    'mode:pronouns',
  ];
  if (pronoun.gender) tags.push(`gender:${pronoun.gender}`);
  if (p.context === 'prep') tags.push('rule:pron_after_prep', 'trigger:prep');
  else if (cell?.short?.length) tags.push('rule:pron_short_long');
  return {
    mode: 'pronouns',
    key,
    itemId: `pronoun:${pronoun.lemma}:${p.case}:${p.context}`,
    pronoun,
    case: p.case,
    context: p.context,
    frame: pronounFrame(p.case, p.context, pronoun.lemma),
    accepted: acceptedPronounForms(pronoun, p.case, p.context),
    tags,
  };
}

/** Падеж введённой формы: сначала тот же падеж в другом контексте (go вместо niego), потом другие падежи. */
export function findPronounCase(p: Pronoun, form: string, expected: Case): Case | undefined {
  const g = normalize(form);
  const has = (c: Case) => {
    const cell = p.forms[c];
    return [...(cell?.plain ?? []), ...(cell?.short ?? []), ...(cell?.prep ?? [])].some((f) => normalize(f) === g);
  };
  if (has(expected)) return expected;
  return CASES.find((c) => c !== expected && has(c));
}

export function gradePronoun(ex: PronounExercise, given: string): AttemptDraft {
  const { correct, diacriticOnly } = checkTyped(ex.accepted, given);
  return {
    module: 'cases',
    mode: 'pronouns',
    itemId: ex.itemId,
    tags: ex.tags,
    correct,
    expected: ex.accepted.join(' / '),
    given: given.trim(),
    givenCategory: correct ? ex.case : findPronounCase(ex.pronoun, given, ex.case),
    diacriticOnly: diacriticOnly || undefined,
  };
}
