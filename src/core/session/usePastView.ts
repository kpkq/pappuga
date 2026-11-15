import { useCallback, useEffect, useState } from 'react';

/**
 * Просмотр прошлых заданий подхода (только смотреть, менять нельзя).
 * attempts[i] — ответ на items[i]: по одной попытке на задание, по порядку.
 *
 * @param answered сколько попыток уже есть (attempts.length)
 * @param index    индекс текущего задания в подходе
 */
export function usePastView(answered: number, index: number) {
  // индекс просматриваемого задания или null — идёт текущее
  const [viewIdx, setViewIdx] = useState<number | null>(null);
  // последнее «прошлое» задание: текущее, даже уже отвеченное, сюда не входит
  const lastPast = Math.min(answered, index) - 1;
  const canBack = (viewIdx ?? lastPast + 1) > 0;

  const back = useCallback(() => {
    setViewIdx((v) => {
      const from = v ?? lastPast + 1;
      return from > 0 ? from - 1 : v;
    });
  }, [lastPast]);
  const forward = useCallback(() => {
    setViewIdx((v) => (v === null || v + 1 > lastPast ? null : v + 1));
  }, [lastPast]);
  const toCurrent = useCallback(() => setViewIdx(null), []);

  const reviewing = viewIdx !== null;
  useEffect(() => {
    if (!reviewing) return;
    const since = performance.now();
    const onKey = (e: KeyboardEvent) => {
      if (e.timeStamp < since) return;
      if (e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        forward();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        back();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        toCurrent();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reviewing, forward, back, toCurrent]);

  return {
    viewIdx,
    reviewing,
    canBack,
    /** просматривается самое свежее прошлое задание — «вперёд» вернёт к текущему */
    atLast: viewIdx !== null && viewIdx >= lastPast,
    back,
    forward,
    toCurrent,
  };
}
