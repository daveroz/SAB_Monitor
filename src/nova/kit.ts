/*
 * Nova for SAB Monitor's React code: the tick under the finger, the time of the touch that every animation is timed
 * from, the light that runs (round a round button's edge, along the tab bar) and the head assembling itself when a tab
 * opens. The animations are motion.js's (window.Motion), the same as Nova_Visuals' web kit.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import './motion.js';

export type Feel = 'tap' | 'switch' | 'step';

type Els = Element | Iterable<Element> | null | undefined;
interface MotionApi {
  at(t: number | undefined, fn: () => void): void;
  countUp(el: Element, format: (n: number) => string, delay?: number, duration?: number, was?: number): void;
  ring(el: Element): void;
  navigate(sweep: Element | null, glide: Element | null, from: number, to: number, count: number, origin?: number): void;
  wipe(el: Els, delay?: number, duration?: number): void;
  light(els: Els, delay?: number, step?: number): void;
  focus(els: Els, delay?: number, duration?: number): void;
  cascade(els: Els, delay?: number, step?: number, duration?: number): void;
  /** Bars light up from the left, columns grow from the ground, a line is drawn: each with the flash every chart starts with. */
  lightRows(bars: Els, when: 'page' | 'panel' | 'seen'): void;
  grow(els: Els, delay?: number, step?: number, duration?: number | ((i: number) => number)): void;
  reveal(els: Els, delay?: number, duration?: number): void;
  still(): boolean;
  SETTLED: number;
}
export const Motion = (window as unknown as { Motion: MotionApi }).Motion;

/* A line's start, which Nova's motion.js leaves to each app: drawn from the left, with the same flash as the bars. */
Motion.reveal = (els, delay = 0, duration = 740) => {
  if (!els || Motion.still()) return;
  for (const el of els instanceof Element ? [els] : Array.from(els)) {
    el.animate(
      [
        { clipPath: 'inset(-20px 100% -20px 0)', filter: 'brightness(2.05)' },
        { clipPath: 'inset(-20px 0 -20px 0)', filter: 'brightness(1.75)', offset: 0.55 },
        { clipPath: 'inset(-20px 0 -20px 0)', filter: 'brightness(1)' },
      ],
      { duration, delay, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'backwards' },
    );
  }
};

/* The phone's own touch feedback, through the app's FeelPlugin (assets/android-native/FeelPlugin.java). */
const FeelNative = registerPlugin<{ feel(o: { kind: Feel }): Promise<void> }>('Feel');

/** A light tick: a button or a tab ('tap'), a switch's choice moving ('switch'), a held stepper's repeat ('step'). */
export function feel(kind: Feel = 'tap') {
  try {
    if (Capacitor.isNativePlatform()) {
      FeelNative.feel({ kind }).catch(() => {});
    } else if (navigator.vibrate && (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive) {
      navigator.vibrate(kind === 'tap' ? 8 : 5);
    }
  } catch {
    /* nothing to vibrate with */
  }
}

/*
 * The moment the finger last touched the screen. What a tap starts is timed from it (Motion.at), so the time the page
 * takes to redraw comes out of the animation instead of being added to it, and everything has settled 1.2 s after
 * the touch.
 */
let touch = 0;
addEventListener('pointerdown', (e) => { touch = e.timeStamp; }, true);
/** The touch that started what's happening now, if it was just now. */
export function touchedAt(): number | undefined {
  const gap = performance.now() - touch;
  return touch && gap >= 0 && gap < 600 ? touch : undefined;
}

/* Round buttons: a light runs once round the edge when pressed, and a tick. */
addEventListener('click', (e) => {
  const b = (e.target as Element | null)?.closest?.('.nv-btn.nv-round');
  if (!b || (b as HTMLButtonElement).disabled) return;
  feel('tap');
  Motion.ring(b);
}, true);

/**
 * The head puts itself together when a tab opens, timed from the touch on the tab, beside the light along the tab bar:
 * the title wipes in, the kicker and the line under the title light up, the readings arrive one after another. All
 * settled within 1.2 s of the touch.
 */
export function assembleHead(head: Element | null, t?: number) {
  if (!head) return;
  Motion.at(t, () => {
    Motion.wipe(head.querySelector('.nv-title'), 60, 640);
    Motion.light(head.querySelectorAll('.nv-kicker, .nv-sub'), 140, 90);
    const chips = head.querySelectorAll('.nv-chip');
    Motion.cascade(chips, 300, Math.min(70, 320 / Math.max(1, chips.length - 1)), 420);
  });
}
