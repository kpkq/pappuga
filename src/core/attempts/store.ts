import Dexie, { type Table } from 'dexie';
import type { Attempt } from '../types';

/** Хранилище попыток. Интерфейс отделён от реализации, чтобы её можно было заменить. */
export interface AttemptStore {
  add(attempt: Attempt): Promise<void>;
  /** Записать попытку поверх существующей с тем же id (например, «Засчитать» после ответа). */
  put(attempt: Attempt): Promise<void>;
  all(): Promise<Attempt[]>;
  count(): Promise<number>;
  /** Записать много попыток сразу (поверх существующих с тем же id) — для восстановления копии. */
  bulkPut(attempts: Attempt[]): Promise<void>;
  /** Удалить попытки одного модуля (или все, если модуль не указан). */
  clear(module?: string): Promise<void>;
}

class PlappDB extends Dexie {
  attempts!: Table<Attempt, string>;

  constructor() {
    // Имя базы осталось от рабочего названия PLapp — не менять, иначе пропадёт статистика
    super('plapp');
    this.version(1).stores({
      attempts: 'id, ts, module, mode, itemId',
    });
  }
}

let db: PlappDB | null = null;
const getDb = () => (db ??= new PlappDB());

export const attemptStore: AttemptStore = {
  async add(attempt) {
    await getDb().attempts.add(attempt);
  },
  async put(attempt) {
    await getDb().attempts.put(attempt);
  },
  all: () => getDb().attempts.orderBy('ts').toArray(),
  count: () => getDb().attempts.count(),
  async bulkPut(list) {
    await getDb().attempts.bulkPut(list);
  },
  async clear(module) {
    const attempts = getDb().attempts;
    if (module === undefined) await attempts.clear();
    else await attempts.where('module').equals(module).delete();
  },
};
