import { t } from '../../core/i18n';
import type { SessionSettings } from './exercises';
import type { Slot } from './types';

/**
 * «Частая путаница» (SPEC §6): наборы правил, которые русскоязычные путают между собой.
 * Стороны набора в подходе идут поровну — иначе ответ угадывается по самому частому падежу.
 */
export interface Confusion {
  id: string;
  title: string;
  /** Польский пример-пара для карточки */
  example: string;
  rules: string[];
  /** Сторона задания (номер): внутри подхода стороны смешиваются поровну */
  sideOf: (slot: Pick<Slot, 'rule' | 'gender'>) => number;
}

type Def = { id: string; ru: string; pl: string; example: string; sides: string[][]; byGender?: true };

const DEFS: Def[] = [
  {
    id: 'where',
    ru: 'Куда или где?',
    pl: 'Dokąd czy gdzie?',
    example: 'na pocztę / na poczcie',
    sides: [['motion_acc', 'motion_place_acc'], ['location_loc', 'prep_place_instr']],
  },
  {
    id: 'negation',
    ru: 'Есть или нет',
    pl: 'Jest czy nie ma',
    example: 'mam czas / nie mam czasu',
    sides: [['direct_object_acc'], ['neg_genitive', 'nie_ma_gen']],
  },
  {
    id: 'verbs',
    ru: 'Глаголы не как в русском',
    pl: 'Rekcja czasowników',
    example: 'słuchać muzyki, czekać na autobus',
    sides: [
      ['verb_gen', 'verb_z_gen'],
      ['verb_dat'],
      ['boli_acc', 'verb_na_acc'],
      ['verb_instr', 'verb_za_instr'],
      ['verb_na_loc', 'verb_w_loc'],
    ],
  },
  {
    id: 'virile',
    ru: 'Męskoosobowy или нет',
    pl: 'Męskoosobowy czy nie',
    example: 'ci panowie / te panie',
    // стороны — мужчины и все остальные: обе есть внутри одних и тех же правил
    byGender: true,
    sides: [['nom_pl_virile', 'nom_pl_other', 'adj_pl_gender', 'det_pl_gender', 'num_pl_gender', 'acc_pl_virile']],
  },
  {
    id: 'when',
    ru: 'Когда?',
    pl: 'Kiedy?',
    example: 'w piątek / w maju',
    sides: [
      ['time_w_acc', 'time_za_acc', 'time_acc'],
      ['time_w_loc', 'time_o_loc'],
      ['time_gen', 'date_gen'],
      ['time_przed_instr'],
    ],
  },
  {
    id: 'o-po-na',
    ru: 'o, po, na: какой падеж?',
    pl: 'o, po, na: jaki przypadek?',
    example: 'prosić o pomoc / mówić o pomocy',
    sides: [['prep_o_acc', 'prep_po_acc', 'verb_na_acc'], ['prep_o_loc', 'prep_po_loc', 'verb_na_loc']],
  },
  {
    id: 'numbers',
    ru: 'Числа',
    pl: 'Liczby',
    example: 'dwa koty / pięć kotów',
    sides: [['numeral_2_4_nom', 'num_pl_gender'], ['numeral_gen', 'numeral_collective_gen', 'quantity_gen']],
  },
  {
    id: 'acc-endings',
    ru: 'Biernik: особые окончания',
    pl: 'Biernik: nietypowe końcówki',
    example: 'kupić Opla, znać panią',
    sides: [['direct_object_acc'], ['acc_inanimate_a'], ['acc_sg_special']],
  },
  {
    id: 'to-jest',
    ru: 'Кто он / что это',
    pl: 'Kim jest / kto to jest',
    example: 'jest lekarzem / to jest lekarz',
    sides: [['byc_instr'], ['to_jest_nom']],
  },
];

export const CONFUSIONS: Confusion[] = DEFS.map((d) => ({
  id: d.id,
  get title() {
    return t({ ru: d.ru, pl: d.pl });
  },
  example: d.example,
  rules: d.sides.flat(),
  sideOf: d.byGender
    ? (slot) => (slot.gender === 'm-pers' ? 0 : 1)
    : (slot) => d.sides.findIndex((side) => side.includes(slot.rule)),
}));

/** Набор, у которого ровно эти правила (порядок не важен); выбранные правила другие — undefined. */
export const confusionOf = (rules: readonly string[]): Confusion | undefined =>
  CONFUSIONS.find((c) => c.rules.length === rules.length && c.rules.every((r) => rules.includes(r)));

/** Поля настроек, которыми управляет блок «Что тренировать». */
export type FocusFilters = Pick<SessionSettings, 'cases' | 'rules' | 'pos' | 'pairsOnly' | 'onlyExceptions' | 'number'>;
export const NO_FILTERS: FocusFilters = {
  cases: [],
  rules: [],
  pos: [],
  pairsOnly: false,
  onlyExceptions: false,
  number: 'all',
};
export const filtersOf = (s: SessionSettings): FocusFilters => ({
  cases: s.cases,
  rules: s.rules,
  pos: s.pos,
  pairsOnly: s.pairsOnly,
  onlyExceptions: s.onlyExceptions,
  number: s.number,
});

/** Вкладка «Что тренировать»: всё подряд, частая путаница или свои фильтры. */
export type Focus = 'all' | 'confusion' | 'custom';
export function focusOf(s: SessionSettings): Focus {
  const narrowed = s.cases.length > 0 || s.pos.length > 0 || !!s.pairsOnly || s.onlyExceptions || s.number !== 'all';
  if (!narrowed && confusionOf(s.rules)) return 'confusion';
  return narrowed || s.rules.length > 0 ? 'custom' : 'all';
}
