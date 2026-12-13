// Реестр учебных модулей. Ядро про него не знает — это слой приложения (страницы, навигация).
import { t } from '../core/i18n';

export type ModuleId = 'cases' | 'chunks' | 'dialogs' | 'verbs';

export interface ModuleInfo {
  id: ModuleId;
  title: string;
  emoji: string;
  hint: string;
  /** false — модуль в разработке: показываем заглушку */
  ready: boolean;
}

export const MODULES: ModuleInfo[] = [
  {
    id: 'cases',
    get title() {
      return t({ ru: 'Падежи', pl: 'Przypadki' });
    },
    emoji: '🧩',
    get hint() {
      return t({
        ru: 'Склоняй, выбирай, вписывай — и смотри, в каком правиле ошибаешься',
        pl: 'Odmieniaj, wybieraj, wpisuj — i sprawdzaj, z którą regułą masz kłopot',
      });
    },
    ready: true,
  },
  {
    id: 'chunks',
    get title() {
      return t({ ru: 'Чанки', pl: 'Zwroty' });
    },
    emoji: '💬',
    get hint() {
      return t({
        ru: 'Готовые фразы по темам: работа, магазин, кафе — учишь, как говорят на самом деле',
        pl: 'Gotowe zwroty według tematów: praca, sklep, kawiarnia — uczysz się, jak naprawdę się mówi',
      });
    },
    ready: true,
  },
  {
    id: 'verbs',
    get title() {
      return t({ ru: 'Глаголы', pl: 'Czasowniki' });
    },
    emoji: '🔁',
    get hint() {
      return t({
        ru: 'Повелительное и условное наклонение: zrób, zróbcie, zrobiłabym — формы из таблиц Викисловаря',
        pl: 'Tryb rozkazujący i przypuszczający: zrób, zróbcie, zrobiłabym — formy z tabel Wikisłownika',
      });
    },
    ready: true,
  },
  {
    id: 'dialogs',
    get title() {
      return t({ ru: 'Диалоги', pl: 'Dialogi' });
    },
    emoji: '🗣️',
    get hint() {
      return t({
        ru: 'Собери сценку из реплик: выбери, что уместно сказать, и не попадись в ловушки',
        pl: 'Złóż scenkę z kwestii: wybierz, co wypada powiedzieć, i nie daj się złapać w pułapki',
      });
    },
    ready: true,
  },
];

export const DEFAULT_MODULE: ModuleId = 'cases';

export const isModuleId = (s: string | undefined | null): s is ModuleId => MODULES.some((m) => m.id === s);

export const moduleInfo = (id: ModuleId): ModuleInfo => MODULES.find((m) => m.id === id)!;

export const trainPath = (id: ModuleId) => `/train/${id}`;
export const statsPath = (id: ModuleId) => (id === DEFAULT_MODULE ? '/stats' : `/stats?module=${id}`);
