import { t } from '../core/i18n';
import { useEffect } from 'react';
import { prefsStore } from '../core/prefs';

/** Настройки интерфейса (SPEC §10, этап 13c), общие для всех модулей. */
export interface UiPrefs {
  /** Автопереход после верного ответа, секунды; 0 — выкл */
  autoAdvance: number;
  /** Кнопки польских букв под полем ввода */
  polishKeys: boolean;
  fontSize: FontSize;
}

export type FontSize = 'normal' | 'large' | 'xlarge';
export const FONT_SIZES: { id: FontSize; title: string; px: number }[] = [
  { id: 'normal', get title() { return t({ ru: 'Обычный', pl: 'Zwykły' }); }, px: 16 },
  { id: 'large', get title() { return t({ ru: 'Крупный', pl: 'Duży' }); }, px: 18 },
  { id: 'xlarge', get title() { return t({ ru: 'Очень крупный', pl: 'Bardzo duży' }); }, px: 20 },
];
export const AUTO_ADVANCE_CHOICES = [0, 1, 2];

export const DEFAULT_UI_PREFS: UiPrefs = { autoAdvance: 0, polishKeys: true, fontSize: 'normal' };

export const uiPrefs = prefsStore<UiPrefs>('plapp.ui.prefs', DEFAULT_UI_PREFS, (p) => ({
  autoAdvance: AUTO_ADVANCE_CHOICES.includes(p.autoAdvance) ? p.autoAdvance : 0,
  polishKeys: p.polishKeys,
  fontSize: FONT_SIZES.some((f) => f.id === p.fontSize) ? p.fontSize : 'normal',
}));

/** Размер текста — через font-size корня: все размеры Tailwind в rem масштабируются вместе. */
export function applyFontSize(size: FontSize = uiPrefs.load().fontSize) {
  const px = FONT_SIZES.find((f) => f.id === size)?.px ?? 16;
  document.documentElement.style.fontSize = px === 16 ? '' : `${px}px`;
}

/**
 * Автопереход: после верного ответа через N секунд — next(). Срабатывает один раз на ответ;
 * любой ответ, переход или просмотр прошлого (active = false) отменяет таймер.
 */
export function useAutoAdvance(active: boolean, next: () => void) {
  useEffect(() => {
    const sec = uiPrefs.load().autoAdvance;
    if (!active || !sec) return;
    const t = window.setTimeout(next, sec * 1000);
    return () => window.clearTimeout(t);
  }, [active, next]);
}
