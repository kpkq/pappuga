import { localized, t } from '../../core/i18n';
import type { Kind, VerbMode } from './exercises';
import type { Aspect, CondCell, ImpCell, Mood, PresCell } from './types';

// Подписи — на языке интерфейса (SPEC §14).

export const MOOD_LABELS: Record<Mood, string> = localized({
  imp: { ru: 'Повелительное', pl: 'Tryb rozkazujący' },
  cond: { ru: 'Условное', pl: 'Tryb przypuszczający' },
});

/** Вид задания — в подсказке: «→ Запрет, ty». */
export const KIND_LABELS: Record<Kind, string> = localized({
  imp: { ru: 'Повелительное', pl: 'Tryb rozkazujący' },
  pol: { ru: 'Вежливая просьба', pl: 'Grzeczna prośba' },
  neg: { ru: 'Запрет', pl: 'Zakaz' },
  cond: { ru: 'Условное', pl: 'Tryb przypuszczający' },
  gdyby: { ru: '«Если бы…»', pl: '„Gdyby…”' },
});

export const ASPECT_LABELS: Record<Aspect, string> = localized({
  pf: { ru: 'сов.', pl: 'dk.' },
  impf: { ru: 'несов.', pl: 'ndk.' },
});

export const ASPECT_FULL: Record<Aspect, string> = localized({
  pf: { ru: 'совершенный вид', pl: 'aspekt dokonany' },
  impf: { ru: 'несовершенный вид', pl: 'aspekt niedokonany' },
});

const male = () => t({ ru: 'м.', pl: 'm.' });
const female = () => t({ ru: 'ж.', pl: 'ż.' });
const men = () => t({ ru: 'мужчины', pl: 'mężczyźni' });
const women = () => t({ ru: 'женщины', pl: 'kobiety' });

/** Кто: польское местоимение + пометка рода там, где местоимение его не показывает. */
export function condWho(cell: CondCell): { pron: string; hint?: string } {
  switch (cell) {
    case '1sg:m':
      return { pron: 'ja', hint: male() };
    case '1sg:f':
      return { pron: 'ja', hint: female() };
    case '2sg:m':
      return { pron: 'ty', hint: male() };
    case '2sg:f':
      return { pron: 'ty', hint: female() };
    case '3sg:m':
      return { pron: 'on' };
    case '3sg:f':
      return { pron: 'ona' };
    case '3sg:n':
      return { pron: 'ono' };
    case '1pl:m-pers':
      return { pron: 'my', hint: men() };
    case '1pl:other':
      return { pron: 'my', hint: women() };
    case '2pl:m-pers':
      return { pron: 'wy', hint: men() };
    case '2pl:other':
      return { pron: 'wy', hint: women() };
    case '3pl:m-pers':
      return { pron: 'oni' };
    case '3pl:other':
      return { pron: 'one' };
  }
}

export function impWho(cell: ImpCell): { pron: string; hint?: string } {
  switch (cell) {
    case '2sg':
      return { pron: 'ty' };
    case '1pl':
      return { pron: 'my' };
    case '2pl':
      return { pron: 'wy' };
    case '3sg':
      return { pron: 'on / ona', hint: 'niech…' };
    case '3pl':
      return { pron: 'oni / one', hint: 'niech…' };
  }
}

export const PRES_WHO: Record<PresCell, string> = {
  '1sg': 'ja',
  '2sg': 'ty',
  '3sg': 'on',
  '1pl': 'my',
  '2pl': 'wy',
  '3pl': 'oni',
};

/** «ja (ж.)» одной строкой. */
export const whoText = (w: { pron: string; hint?: string }) => (w.hint ? `${w.pron} (${w.hint})` : w.pron);

export const MODE_INFO: Record<VerbMode, { title: string; hint: string }> = {
  conjugate: localized({
    title: { ru: 'Проспрягай', pl: 'Odmień' },
    hint: {
      ru: 'Впиши форму: zrobić → повелит., wy → zróbcie',
      pl: 'Wpisz formę: zrobić → rozkazujący, wy → zróbcie',
    },
  }),
  'choose-form': localized({
    title: { ru: 'Выбери форму', pl: 'Wybierz formę' },
    hint: {
      ru: 'Из 4 форм того же глагола',
      pl: 'Spośród 4 form tego samego czasownika',
    },
  }),
  identify: localized({
    title: { ru: 'Определи форму', pl: 'Rozpoznaj formę' },
    hint: {
      ru: 'zróbcie — что это за форма? (повелит. и условное)',
      pl: 'zróbcie — co to za forma? (rozkazujący i przypuszczający)',
    },
  }),
  table: localized({
    title: { ru: 'Заполни таблицу', pl: 'Uzupełnij tabelę' },
    hint: { ru: 'Все лица сразу: повелительное или условное', pl: 'Wszystkie osoby naraz: rozkazujący albo przypuszczający' },
  }),
  sentence: localized({
    title: { ru: 'В предложении', pl: 'W zdaniu' },
    hint: { ru: 'Пропуск в предложении: Kasiu, ___ okno! (zamknąć)', pl: 'Luka w zdaniu: Kasiu, ___ okno! (zamknąć)' },
  }),
};

export const POOL_INFO: Record<'smart' | 'new' | 'errors' | 'due' | 'hard' | 'all', { title: string; hint: string }> = {
  smart: localized({
    title: { ru: 'Умная', pl: 'Inteligentna' },
    hint: {
      ru: 'Немного новых, ошибки, повторение',
      pl: 'Trochę nowych, błędy, powtórki',
    },
  }),
  new: localized({
    title: { ru: 'Новые', pl: 'Nowe' },
    hint: {
      ru: 'Формы, которые ещё не встречались',
      pl: 'Formy, których jeszcze nie było',
    },
  }),
  errors: localized({
    title: { ru: 'Ошибки', pl: 'Błędy' },
    hint: { ru: 'Ошибался сегодня (даже если исправил) и неисправленные с прошлых дней', pl: 'Błąd dzisiaj (nawet poprawiony) i niepoprawione z wcześniejszych dni' },
  }),
  hard: localized({
    title: { ru: 'Трудные слова', pl: 'Trudne słowa' },
    hint: {
      ru: 'Глаголы, где ты ошибался, пока не ответишь на них верно в 3 разных дня: сначала где ошибок больше; засчитанные сегодня — в конце',
      pl: 'Czasowniki z błędem, dopóki nie odpowiesz poprawnie w 3 różne dni: najpierw te z większą liczbą błędów; zaliczone dziś — na końcu',
    },
  }),
  due: localized({
    title: { ru: 'Повторение', pl: 'Powtórka' },
    hint: {
      ru: 'Уже решённое: сначала с подошедшим сроком',
      pl: 'Już rozwiązane: najpierw te z terminem powtórki',
    },
  }),
  all: localized({
    title: { ru: 'Все', pl: 'Wszystkie' },
    hint: {
      ru: 'Случайно, без учёта прогресса',
      pl: 'Losowo, bez względu na postępy',
    },
  }),
};

const MOOD_SHORT: Record<string, string> = localized({
  pres: { ru: 'наст. вр.', pl: 'cz. teraź.' },
  // у совершенного вида в клетках «настоящего» — простое будущее (zrobię)
  fut: { ru: 'буд. вр.', pl: 'cz. przysz.' },
  imp: { ru: 'повелит.', pl: 'rozkaz.' },
  cond: { ru: 'условн.', pl: 'przypusz.' },
  pol: { ru: 'вежливо', pl: 'grzecznie' },
  neg: { ru: 'запрет', pl: 'zakaz' },
  negpf: { ru: 'nie + сов. вид', pl: 'nie + dk.' },
  gdyby: { ru: 'gdyby', pl: 'gdyby' },
  gdybyx: { ru: 'gdyby + условн.', pl: 'gdyby + przypusz.' },
});

/** Кто — для любой клетки: «ja (ж.)», «pan», «on / ona (niech…)». */
export function cellWho(cell: string): { pron: string; hint?: string } {
  const i = cell.indexOf(':');
  const kind = cell.slice(0, i);
  const rest = cell.slice(i + 1);
  if (kind === 'pres') return { pron: PRES_WHO[rest as PresCell] };
  if (kind === 'pol') return { pron: rest };
  if (kind === 'imp' || kind === 'neg' || kind === 'negpf') return impWho(rest as ImpCell);
  return condWho(rest as CondCell);
}

/** «повелит. · wy», «условн. · ja (ж.)» — подпись любой клетки (для «ты выбрал…»). */
export function cellLabel(cell: string, aspect?: Aspect): string {
  const kind = cell.slice(0, cell.indexOf(':'));
  const name = kind === 'pres' && aspect === 'pf' ? MOOD_SHORT.fut : MOOD_SHORT[kind];
  return `${name ?? kind} · ${whoText(cellWho(cell))}`;
}
