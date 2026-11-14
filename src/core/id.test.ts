import { afterEach, describe, expect, it, vi } from 'vitest';
import { newId } from './id';

describe('newId', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('работает без crypto.randomUUID (http по IP с телефона)', () => {
    vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array) => a.map(() => Math.floor(Math.random() * 256)) });
    const a = newId();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(newId()).not.toBe(a);
  });

  it('работает совсем без crypto', () => {
    vi.stubGlobal('crypto', undefined);
    expect(newId()).not.toBe(newId());
  });
});
