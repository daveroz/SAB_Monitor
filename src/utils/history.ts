import type { ReadingItem } from '../types/sab';

/** One moment of a station's history: minutes on the clock of Bogotá (counted from 1970, no time zone), and the value. */
export interface Moment {
  at: number;
  value: number;
}

export const HOURS = 6;
const HALF = 30;

/** "2026-10-17 17:12:00.0" as minutes, read as it's written. */
function minutes(when: string): number {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})/.exec(String(when).trim());
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 60000 : NaN;
}

/** The time of a moment, "17:12". */
export function clock(at: number): string {
  const day = ((at % 1440) + 1440) % 1440;
  return `${String(Math.floor(day / 60)).padStart(2, '0')}:${String(Math.floor(day % 60)).padStart(2, '0')}`;
}

/** The readings of the last six hours before the newest one, oldest first, one a minute, without what isn't a number. */
export function recent(readings: ReadingItem[]): Moment[] {
  const by = new Map<number, number>();
  for (const r of readings) {
    const at = minutes(r.FECHALECTURA);
    const value = r.VALORLECTURA == null || (r.VALORLECTURA as unknown) === '' ? NaN : Number(r.VALORLECTURA);
    if (Number.isFinite(at) && Number.isFinite(value)) by.set(at, value);
  }
  const all = [...by].map(([at, value]) => ({ at, value })).sort((a, b) => a.at - b.at);
  if (!all.length) return [];
  const from = all[all.length - 1].at - HOURS * 60;
  return all.filter((m) => m.at > from);
}

/** Rain added up by half hours of the clock: twelve of them, the last one holding the newest reading. */
export function halfHours(moments: Moment[]): Moment[] {
  if (!moments.length) return [];
  const last = Math.floor(moments[moments.length - 1].at / HALF) * HALF;
  const n = (HOURS * 60) / HALF;
  const bins = Array.from({ length: n }, (_, i) => ({ at: last - (n - 1 - i) * HALF, value: 0 }));
  for (const m of moments) {
    const i = n - 1 - (last - Math.floor(m.at / HALF) * HALF) / HALF;
    if (i >= 0) bins[i].value += Math.max(0, m.value);
  }
  return bins.map((b) => ({ at: b.at, value: Math.round(b.value * 10) / 10 }));
}
