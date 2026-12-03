import { getLang, localized } from '../../core/i18n';
import type { AdjColumn, Case, FormVariant, Gender, GNumber, Pos, TriggerType } from './types';

// Подписи — на языке интерфейса (SPEC §14): геттеры отдают строку на текущем языке.

export const VARIANT_LABELS: Record<FormVariant, string> = localized({
  short: { ru: 'краткая форма', pl: 'forma krótka' },
  long: { ru: 'полная форма', pl: 'forma pełna' },
  'n-form': { ru: 'форма с n- (только после предлога)', pl: 'forma z n- (tylko po przyimku)' },
  'no-n': { ru: 'форма без n- (без предлога)', pl: 'forma bez n- (bez przyimka)' },
});

export const CASE_LABELS: Record<Case, { pl: string; ru: string; question: string }> = {
  M: { pl: 'Mianownik', ru: 'Именительный', question: 'kto? co?' },
  D: { pl: 'Dopełniacz', ru: 'Родительный', question: 'kogo? czego?' },
  C: { pl: 'Celownik', ru: 'Дательный', question: 'komu? czemu?' },
  B: { pl: 'Biernik', ru: 'Винительный', question: 'kogo? co?' },
  N: { pl: 'Narzędnik', ru: 'Творительный', question: 'z kim? z czym?' },
  Ms: { pl: 'Miejscownik', ru: 'Предложный', question: 'o kim? o czym?' },
  W: { pl: 'Wołacz', ru: 'Звательный', question: 'o!' },
};

/** «Dopełniacz (родительный)»; в польском интерфейсе — просто «Dopełniacz». */
export const caseName = (c: Case) =>
  getLang() === 'pl' ? CASE_LABELS[c].pl : `${CASE_LABELS[c].pl} (${CASE_LABELS[c].ru.toLowerCase()})`;

/** Подсказка к названию падежа: русское название или, в польском интерфейсе, вопросы. */
export const caseHint = (c: Case) => (getLang() === 'pl' ? CASE_LABELS[c].question : CASE_LABELS[c].ru);

export const GENDER_LABELS: Record<Gender, string> = localized({
  'm-pers': { ru: 'м. р. лично-мужской', pl: 'r. m. męskoosobowy' },
  'm-anim': { ru: 'м. р. одушевлённый', pl: 'r. m. żywotny' },
  'm-inan': { ru: 'м. р. неодушевлённый', pl: 'r. m. nieżywotny' },
  f: { ru: 'ж. р.', pl: 'r. ż.' },
  n: { ru: 'ср. р.', pl: 'r. n.' },
});

export const NUMBER_LABELS: Record<GNumber, string> = localized({
  sg: { ru: 'ед. ч.', pl: 'l. poj.' },
  pl: { ru: 'мн. ч.', pl: 'l. mn.' },
});

export const POS_LABELS: Record<Pos, string> = localized({
  noun: { ru: 'существительное', pl: 'rzeczownik' },
  adj: { ru: 'прилагательное', pl: 'przymiotnik' },
  pron: { ru: 'местоимение', pl: 'zaimek' },
  num: { ru: 'числительное', pl: 'liczebnik' },
});

export const TRIGGER_LABELS: Record<TriggerType, string> = localized({
  prep: { ru: 'предлог', pl: 'przyimek' },
  verb: { ru: 'глагол', pl: 'czasownik' },
  negation: { ru: 'отрицание', pl: 'przeczenie' },
  numeral: { ru: 'числительное', pl: 'liczebnik' },
  quantity: { ru: 'слово количества', pl: 'wyraz oznaczający ilość' },
  construction: { ru: 'конструкция', pl: 'konstrukcja' },
  none: { ru: 'без триггера', pl: 'bez wyzwalacza' },
});

const col = (short: { ru: string; pl: string }, full: { ru: string; pl: string }) => localized({ short, full });

/** Столбцы таблицы прилагательного: короткая подпись (шапка) и полная (подсказка). */
export const ADJ_COLUMN_LABELS: Record<AdjColumn, { short: string; full: string }> = {
  'sg:m-anim': col(
    { ru: 'м. одуш.', pl: 'm. żyw.' },
    { ru: 'ед. ч., м. р. одушевлённый (и лично-мужской)', pl: 'l. poj., r. m. żywotny (i męskoosobowy)' },
  ),
  'sg:m-inan': col({ ru: 'м. неодуш.', pl: 'm. nżyw.' }, { ru: 'ед. ч., м. р. неодушевлённый', pl: 'l. poj., r. m. nieżywotny' }),
  'sg:f': col({ ru: 'ж.', pl: 'ż.' }, { ru: 'ед. ч., ж. р.', pl: 'l. poj., r. ż.' }),
  'sg:n': col({ ru: 'ср.', pl: 'n.' }, { ru: 'ед. ч., ср. р.', pl: 'l. poj., r. n.' }),
  'pl:m-pers': col(
    { ru: 'м.-личн.', pl: 'mos.' },
    { ru: 'мн. ч., лично-мужской (о мужчинах и смешанных группах)', pl: 'l. mn., męskoosobowy (o mężczyznach i grupach mieszanych)' },
  ),
  'pl:other': col(
    { ru: 'прочие', pl: 'nmos.' },
    { ru: 'мн. ч., все остальные (женщины, животные, вещи)', pl: 'l. mn., niemęskoosobowy (kobiety, zwierzęta, rzeczy)' },
  ),
};
