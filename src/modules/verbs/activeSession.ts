import { sessionStore } from '../../core/session/persist';
import { verbsByLemma } from './data';
import { sentenceOf, type VerbExercise } from './exercises';

const store = sessionStore<VerbExercise>('plapp.verbs.activeSession');

/** Незаконченный подход по глаголам. Если глагола или предложения уже нет в данных — подход сбрасывается. */
export const verbSession = {
  ...store,
  load() {
    const s = store.load();
    if (s && s.exercises.some((e) => !verbsByLemma.has(e.lemma) || (e.sentence && !sentenceOf(e.sentence)))) {
      store.clear();
      return null;
    }
    return s;
  },
};
