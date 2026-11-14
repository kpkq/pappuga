import Dexie, { type Table } from 'dexie';
import type { Attempt } from '../types';

/** Хранилище попыток. Интерфейс отделён от реализации, чтобы её можно было заменить. */
export interface AttemptStore {
  add(attempt: Attempt): Promise<void>;
  all(): Promise<Attempt[]>;
  count(): Promise<number>;
  clear(): Promise<void>;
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
  all: () => getDb().attempts.orderBy('ts').toArray(),
  count: () => getDb().attempts.count(),
  async clear() {
    await getDb().attempts.clear();
  },
};
