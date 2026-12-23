import { t } from '../../core/i18n';
import type { SessionSettings } from './exercises';
import type { Case, Slot } from './types';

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
  sides: ConfusionSide[];
  /** Что здесь путают: падеж другой стороны, род (мужчины / остальные) или окончание внутри одного падежа */
  kind: 'case' | 'gender' | 'ending';
  /** «Где спотыкаешься» в статистике: слово, которое требует падежа, или само склоняемое слово */
  trapBy: 'trigger-word' | 'lemma';
}

export interface ConfusionSide {
  title: string;
  /** Падежи ответов этой стороны — по ним в статистике видно, что взята форма другой стороны */
  cases: Case[];
}

type SideDef = { ru: string; pl?: string; cases: Case[]; rules: string[] };
type Def = {
  id: string;
  ru: string;
  pl: string;
  example: string;
  sides: SideDef[];
  kind?: Confusion['kind'];
  trapBy?: Confusion['trapBy'];
};

const DEFS: Def[] = [
  {
    id: 'where',
    ru: 'Куда или где?',
    pl: 'Dokąd czy gdzie?',
    example: 'na pocztę / na poczcie',
    sides: [
      { ru: 'Куда?', pl: 'Dokąd?', cases: ['B'], rules: ['motion_acc', 'motion_place_acc'] },
      { ru: 'Где?', pl: 'Gdzie?', cases: ['Ms', 'N'], rules: ['location_loc', 'prep_place_instr'] },
    ],
  },
  {
    id: 'negation',
    ru: 'Есть или нет',
    pl: 'Jest czy nie ma',
    example: 'mam czas / nie mam czasu',
    sides: [
      { ru: 'Без отрицания', pl: 'Bez przeczenia', cases: ['B'], rules: ['direct_object_acc'] },
      { ru: 'С отрицанием', pl: 'Z przeczeniem', cases: ['D'], rules: ['neg_genitive', 'nie_ma_gen'] },
    ],
  },
  {
    id: 'verbs',
    ru: 'Глаголы не как в русском',
    pl: 'Rekcja czasowników',
    example: 'słuchać muzyki, czekać na autobus',
    sides: [
      { ru: 'Dopełniacz', cases: ['D'], rules: ['verb_gen', 'verb_z_gen'] },
      { ru: 'Celownik', cases: ['C'], rules: ['verb_dat'] },
      { ru: 'Biernik', cases: ['B'], rules: ['boli_acc', 'verb_na_acc'] },
      { ru: 'Narzędnik', cases: ['N'], rules: ['verb_instr', 'verb_za_instr'] },
      { ru: 'Miejscownik', cases: ['Ms'], rules: ['verb_na_loc', 'verb_w_loc'] },
    ],
  },
  {
    id: 'virile',
    ru: 'Męskoosobowy или нет',
    pl: 'Męskoosobowy czy nie',
    example: 'ci panowie / te panie',
    // стороны — мужчины и все остальные: обе есть внутри одних и тех же правил, сторону решает род
    kind: 'gender',
    trapBy: 'lemma',
    sides: [
      {
        ru: 'Мужчины',
        pl: 'Męskoosobowy',
        cases: ['M', 'B'],
        rules: ['nom_pl_virile', 'nom_pl_other', 'adj_pl_gender', 'det_pl_gender', 'num_pl_gender', 'acc_pl_virile'],
      },
      { ru: 'Все остальные', pl: 'Niemęskoosobowy', cases: ['M', 'B'], rules: [] },
    ],
  },
  {
    id: 'when',
    ru: 'Когда?',
    pl: 'Kiedy?',
    example: 'w piątek / w maju',
    trapBy: 'lemma',
    sides: [
      { ru: 'w piątek, za rok', cases: ['B'], rules: ['time_w_acc', 'time_za_acc', 'time_acc'] },
      { ru: 'w maju, o piątej', cases: ['Ms'], rules: ['time_w_loc', 'time_o_loc'] },
      { ru: 'każdego dnia', cases: ['D'], rules: ['time_gen', 'date_gen'] },
      { ru: 'przed obiadem', cases: ['N'], rules: ['time_przed_instr'] },
    ],
  },
  {
    id: 'o-po-na',
    ru: 'o, po, na: какой падеж?',
    pl: 'o, po, na: jaki przypadek?',
    example: 'prosić o pomoc / mówić o pomocy',
    sides: [
      { ru: 'prosić o, iść po', cases: ['B'], rules: ['prep_o_acc', 'prep_po_acc', 'verb_na_acc'] },
      { ru: 'mówić o, po pracy', cases: ['Ms'], rules: ['prep_o_loc', 'prep_po_loc', 'verb_na_loc'] },
    ],
  },
  {
    id: 'numbers',
    ru: 'Числа',
    pl: 'Liczby',
    example: 'dwa koty / pięć kotów',
    sides: [
      { ru: '2, 3, 4', cases: ['M', 'B'], rules: ['numeral_2_4_nom', 'num_pl_gender'] },
      { ru: '5+, dużo, dwoje', cases: ['D'], rules: ['numeral_gen', 'numeral_collective_gen', 'quantity_gen'] },
    ],
  },
  {
    id: 'acc-endings',
    ru: 'Biernik: особые окончания',
    pl: 'Biernik: nietypowe końcówki',
    example: 'kupić Opla, znać panią',
    kind: 'ending',
    trapBy: 'lemma',
    sides: [
      { ru: 'Обычные', pl: 'Zwykłe', cases: ['B'], rules: ['direct_object_acc'] },
      { ru: 'Opla, dolara', cases: ['B'], rules: ['acc_inanimate_a'] },
      { ru: 'panią, noc, kolegę', cases: ['B'], rules: ['acc_sg_special'] },
    ],
  },
  {
    id: 'to-jest',
    ru: 'Кто он / что это',
    pl: 'Kim jest / kto to jest',
    example: 'jest lekarzem / to jest lekarz',
    trapBy: 'lemma',
    sides: [
      { ru: 'jest, został', cases: ['N'], rules: ['byc_instr'] },
      { ru: 'to jest, to są', cases: ['M'], rules: ['to_jest_nom'] },
    ],
  },
];

export const CONFUSIONS: Confusion[] = DEFS.map((d) => ({
  id: d.id,
  get title() {
    return t({ ru: d.ru, pl: d.pl });
  },
  example: d.example,
  rules: d.sides.flatMap((x) => x.rules),
  sideOf:
    d.kind === 'gender'
      ? (slot) => (slot.gender === 'm-pers' ? 0 : 1)
      : (slot) => d.sides.findIndex((side) => side.rules.includes(slot.rule)),
  sides: d.sides.map((x) => ({
    get title() {
      return t({ ru: x.ru, pl: x.pl ?? x.ru });
    },
    cases: x.cases,
  })),
  kind: d.kind ?? 'case',
  trapBy: d.trapBy ?? 'trigger-word',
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
