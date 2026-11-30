import { Injectable, computed, signal } from '@angular/core';

export type TextSizeLevel = 'normal' | 'large' | 'xlarge';

const LEVELS: TextSizeLevel[] = ['normal', 'large', 'xlarge'];

const LEVEL_LABELS: Record<TextSizeLevel, string> = {
  normal: 'normaal',
  large: 'groot',
  xlarge: 'extra groot',
};

/**
 * Class applied to <html> per level (null = browser default 16px).
 * Defined in styles.scss; all app typography is rem-based, so scaling
 * the root font-size scales the entire app, including Material's
 * rem-based M3 typography tokens.
 */
const LEVEL_CLASSES: Record<TextSizeLevel, string | null> = {
  normal: null,
  large: 'text-size-lg',
  xlarge: 'text-size-xl',
};

/**
 * Cycles the app-wide text size (normal → large → extra large) by setting a
 * class on <html>. Mirrors ThemeService: the preference is persisted in
 * localStorage and restored on load.
 */
@Injectable({
  providedIn: 'root',
})
export class TextSizeService {
  private readonly TEXT_SIZE_STORAGE_KEY = 'tovedem-text-size';

  readonly level = signal<TextSizeLevel>('normal');
  readonly label = computed(() => LEVEL_LABELS[this.level()]);

  constructor() {
    const saved = localStorage.getItem(this.TEXT_SIZE_STORAGE_KEY);
    this.applyLevel(saved === 'large' || saved === 'xlarge' ? saved : 'normal');
  }

  cycleTextSize(): void {
    const next = LEVELS[(LEVELS.indexOf(this.level()) + 1) % LEVELS.length];
    this.applyLevel(next);
    localStorage.setItem(this.TEXT_SIZE_STORAGE_KEY, next);
  }

  private applyLevel(level: TextSizeLevel): void {
    this.level.set(level);
    const htmlElement = document.documentElement;
    for (const cls of Object.values(LEVEL_CLASSES)) {
      if (cls) htmlElement.classList.remove(cls);
    }
    const cls = LEVEL_CLASSES[level];
    if (cls) htmlElement.classList.add(cls);
  }
}
