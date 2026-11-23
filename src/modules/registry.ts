// Реестр учебных модулей. Ядро про него не знает — это слой приложения (страницы, навигация).

export type ModuleId = 'cases' | 'chunks' | 'dialogs';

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
    title: 'Падежи',
    emoji: '🧩',
    hint: 'Склоняй, выбирай, вписывай — и смотри, в каком правиле ошибаешься',
    ready: true,
  },
  {
    id: 'chunks',
    title: 'Чанки',
    emoji: '💬',
    hint: 'Готовые фразы по темам: работа, магазин, кафе — учишь, как говорят на самом деле',
    ready: true,
  },
  {
    id: 'dialogs',
    title: 'Диалоги',
    emoji: '🗣️',
    hint: 'Собери сценку из реплик: выбери, что уместно сказать, и не попадись в ловушки',
    ready: false,
  },
];

export const DEFAULT_MODULE: ModuleId = 'cases';

export const isModuleId = (s: string | undefined | null): s is ModuleId => MODULES.some((m) => m.id === s);

export const moduleInfo = (id: ModuleId): ModuleInfo => MODULES.find((m) => m.id === id)!;

export const trainPath = (id: ModuleId) => `/train/${id}`;
export const statsPath = (id: ModuleId) => (id === DEFAULT_MODULE ? '/stats' : `/stats?module=${id}`);
