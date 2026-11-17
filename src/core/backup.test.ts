import { describe, expect, it } from 'vitest';
import { backupFileName, makeBackup, parseBackup } from './backup';
import type { Attempt } from './types';

const a: Attempt = {
  id: 'x1',
  ts: 1,
  module: 'cases',
  mode: 'choose-form',
  itemId: 's1',
  slot: 0,
  correct: true,
  expected: 'kota',
  given: 'kota',
  tags: ['case:B'],
  ms: 900,
};

describe('резервная копия', () => {
  it('в копию идут ключи plapp.*, кроме незаконченных подходов', () => {
    const b = makeBackup([a], {
      'plapp.chunks.known': '["c1"]',
      'plapp.cases.activeSession': '{}',
      other: '1',
    });
    expect(Object.keys(b.storage)).toEqual(['plapp.chunks.known']);
  });

  it('туда и обратно', () => {
    const b = makeBackup([a], { 'plapp.ui.prefs': '{}' }, 5);
    expect(parseBackup(JSON.stringify(b))).toEqual({ ok: true, backup: b });
  });

  it('ошибки формата', () => {
    expect(parseBackup('не json')).toMatchObject({ ok: false });
    expect(parseBackup('{"app":"other"}')).toMatchObject({ ok: false, error: 'Это не копия Pappuga.' });
    expect(parseBackup(JSON.stringify({ app: 'pappuga', version: 99, attempts: [] }))).toMatchObject({ ok: false });
    const broken = { app: 'pappuga', version: 1, attempts: [a, { ...a, ts: 'вчера' }] };
    expect(parseBackup(JSON.stringify(broken))).toMatchObject({ ok: false, error: 'Попытка №2 в копии повреждена.' });
  });

  it('чужие ключи в storage копии отбрасываются', () => {
    const r = parseBackup(
      JSON.stringify({ app: 'pappuga', version: 1, attempts: [], storage: { evil: 'x', 'plapp.a': 'y' } }),
    );
    expect(r.ok && r.backup.storage).toEqual({ 'plapp.a': 'y' });
  });

  it('имя файла', () => {
    expect(backupFileName(new Date(2026, 0, 5).getTime())).toBe('pappuga-2026-01-05.json');
  });
});
