import { sessionStore } from '../../core/session/persist';
import { verbsByLemma } from './data';
import { copulaOf, isVerbMode, sentenceOf, type VerbExercise } from './exercises';

const store = sessionStore<VerbExercise>('plapp.verbs.activeSession');

/**
 * Незаконченный подход по глаголам. Если глагола или предложения уже нет в данных или режим убран
 * («Выбери форму», «Определи форму») — подход сбрасывается.
 */
export const verbSession = {
  ...store,
  load() {
    const s = store.load();
    if (
      s &&
      s.exercises.some(
        (e) =>
          !isVerbMode(e.mode) ||
          !verbsByLemma.has(e.lemma) ||
          (e.sentence && !sentenceOf(e.sentence)) ||
          (e.copula && !copulaOf(e.copula)),
      )
    ) {
      store.clear();
      return null;
    }
    return s;
  },
};
