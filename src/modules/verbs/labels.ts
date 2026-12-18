import { localized, t } from '../../core/i18n';
import type { Kind, VerbMode } from './exercises';
import type { Aspect, CondCell, CopulaRule, ImpCell, Mood, PresCell } from './types';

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
  table: localized({
    title: { ru: 'Заполни таблицу', pl: 'Uzupełnij tabelę' },
    hint: { ru: 'Все лица сразу: повелительное или условное', pl: 'Wszystkie osoby naraz: rozkazujący albo przypuszczający' },
  }),
  sentence: localized({
    title: { ru: 'В предложении', pl: 'W zdaniu' },
    hint: { ru: 'Пропуск в предложении: Kasiu, ___ okno! (zamknąć)', pl: 'Luka w zdaniu: Kasiu, ___ okno! (zamknąć)' },
  }),
  copula: localized({
    title: { ru: 'jest / są', pl: 'jest / są' },
    hint: {
      ru: 'Drzwi ___ otwarte · W pokoju ___ pięć krzeseł · Mamy ___ w domu',
      pl: 'Drzwi ___ otwarte · W pokoju ___ pięć krzeseł · Mamy ___ w domu',
    },
  }),
};

/** Правила «jest / są» (SPEC §16.2): название и объяснение для обратной связи. */
export const COPULA_RULE_INFO: Record<CopulaRule, { short: string; title: string; explanation: string }> = {
  plurale: localized({
    short: { ru: 'только мн. ч.', pl: 'tylko lm.' },
    title: { ru: 'Только мн. ч. по-польски', pl: 'Tylko liczba mnoga' },
    explanation: {
      ru: 'Это слово по-польски бывает только во множественном числе, хотя по-русски — в единственном: drzwi (дверь), urodziny (день рождения), skrzypce (скрипка), plecy (спина), organy (орган), Włochy, Węgry, Niemcy, Czechy, Katowice. Поэтому — są.',
      pl: 'To słowo ma tylko liczbę mnogą, choć po rosyjsku jest w pojedynczej: drzwi, urodziny, skrzypce, plecy, organy, Włochy, Węgry, Niemcy, Czechy, Katowice. Dlatego — są.',
    },
  }),
  'ru-plural': localized({
    short: { ru: 'часы, ворота…', pl: 'zegarek, brama…' },
    title: { ru: 'По-русски мн. ч., по-польски ед.', pl: 'Po rosyjsku mnoga, po polsku pojedyncza' },
    explanation: {
      ru: 'По-русски это слово во множественном числе, а по-польски — в единственном: zegarek (часы), brama (ворота), waga (весы), doba (сутки), rodzeństwo (братья и сёстры), pogrzeb (похороны), żłobek (ясли), śmietanka (сливки), tapeta (обои), kurs (курсы), weekend (выходные). Поэтому — jest.',
      pl: 'Po rosyjsku to słowo jest w liczbie mnogiej, a po polsku — w pojedynczej: zegarek, brama, waga, doba, rodzeństwo, pogrzeb, żłobek, śmietanka, tapeta, kurs, weekend. Dlatego — jest.',
    },
  }),
  'num-5': localized({
    short: { ru: '5+, kilka, dużo', pl: '5+, kilka, dużo' },
    title: { ru: '5 и больше, kilka, dużo, ile → jest', pl: '5 i więcej, kilka, dużo, ile → jest' },
    explanation: {
      ru: 'После числительных от 5 (pięć, sześć, dwadzieścia pięć…) и слов kilka, kilkanaście, dużo, wiele, mało, trochę, ile существительное стоит в Dopełniacz мн. ч. (pięć krzeseł), а глагол — в 3 лице ед. ч.: jest (в прошедшем — było).',
      pl: 'Po liczebnikach od 5 (pięć, sześć, dwadzieścia pięć…) i słowach kilka, kilkanaście, dużo, wiele, mało, trochę, ile rzeczownik jest w dopełniaczu l. mn. (pięć krzeseł), a czasownik — w 3. os. l. poj.: jest (w przeszłym — było).',
    },
  }),
  'num-2-4': localized({
    short: { ru: '2–4 и 12–14', pl: '2–4 i 12–14' },
    title: { ru: '2, 3, 4 → są, но 12–14 → jest', pl: '2, 3, 4 → są, ale 12–14 → jest' },
    explanation: {
      ru: 'С dwa / dwie, trzy, cztery существительное в Mianownik мн. ч. (dwa talerze), и глагол во мн. ч.: są. Так же с составными, которые кончаются на 2–4: dwadzieścia trzy samochody są. Но 12, 13, 14 (dwanaście, trzynaście, czternaście) — как 5 и больше: Dopełniacz и jest.',
      pl: 'Z dwa / dwie, trzy, cztery rzeczownik jest w mianowniku l. mn. (dwa talerze), a czasownik w l. mn.: są. Tak samo z liczebnikami złożonymi zakończonymi na 2–4: dwadzieścia trzy samochody są. Ale 12, 13, 14 — jak 5 i więcej: dopełniacz i jest.',
    },
  }),
  'm-pers': localized({
    short: { ru: 'dwaj / dwóch', pl: 'dwaj / dwóch' },
    title: { ru: 'Мужчины: dwaj → są, dwóch → jest', pl: 'Mężczyźni: dwaj → są, dwóch → jest' },
    explanation: {
      ru: 'О мужчинах можно сказать двумя способами. dwaj / trzej / czterej / obaj + Mianownik (dwaj bracia) — глагол во мн. ч.: są. dwóch / trzech / czterech / pięciu… + Dopełniacz (dwóch studentów) — глагол в ед. ч.: jest. Смотри на форму числительного.',
      pl: 'O mężczyznach można powiedzieć na dwa sposoby. dwaj / trzej / czterej / obaj + mianownik (dwaj bracia) — czasownik w l. mn.: są. dwóch / trzech / czterech / pięciu… + dopełniacz (dwóch studentów) — czasownik w l. poj.: jest. Patrz na formę liczebnika.',
    },
  }),
  polite: localized({
    short: { ru: 'pan / Państwo', pl: 'pan / Państwo' },
    title: { ru: 'pan / pani → jest, Państwo → są', pl: 'pan / pani → jest, Państwo → są' },
    explanation: {
      ru: 'Вежливое «вы» одному человеку — pan / pani с глаголом в 3 лице ед. ч.: Czy pan jest…? (а не «są», как подсказывает русское «вы»). Нескольким людям — Państwo с глаголом во мн. ч.: Państwo są.',
      pl: 'Grzeczne „wy” do jednej osoby — pan / pani z czasownikiem w 3. os. l. poj.: Czy pan jest…? Do kilku osób — Państwo z czasownikiem w l. mn.: Państwo są.',
    },
  }),
  'nie-ma': localized({
    short: { ru: 'nie ma / nie jest', pl: 'nie ma / nie jest' },
    title: { ru: 'Нет — nie ma', pl: 'Brak — nie ma' },
    explanation: {
      ru: '«Нет» (кого-то или чего-то нет где-то) — nie ma + Dopełniacz, в любом числе: Mamy nie ma w domu, nie ma kluczy. «Не такой / это не» — nie jest (ед. ч.) или nie są (мн. ч.): Ten film nie jest ciekawy, Te buty nie są wygodne.',
      pl: 'Brak (kogoś lub czegoś gdzieś) — nie ma + dopełniacz, w każdej liczbie: Mamy nie ma w domu, nie ma kluczy. Cecha / „to nie” — nie jest (l. poj.) albo nie są (l. mn.): Ten film nie jest ciekawy, Te buty nie są wygodne.',
    },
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
