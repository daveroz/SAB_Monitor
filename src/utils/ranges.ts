import type { SensorTypeId, Station } from '../types/sab.ts';
import { classifyHumidity, classifyRainfall, classifyTemperature } from './sabLogic.ts';

/** A range of the legend, short enough for one line: its triangle, its figures and its name (both go through T). */
export interface Range {
  key: string;
  icon: string;
  range: string;
  name: string;
}

export const RANGES: Record<SensorTypeId, Range[]> = {
  5: [
    { key: 'none', icon: 'stone', range: '0 mm', name: 'Sin lluvia' },
    { key: 'low', icon: 'navy', range: '0.1 a 10 mm', name: 'Bajos' },
    { key: 'moderate', icon: 'moss', range: '10.1 a 30 mm', name: 'Moderados' },
    { key: 'high', icon: 'rust', range: '30.1 a 50 mm', name: 'Altos' },
    { key: 'very_high', icon: 'plum', range: 'Más de 50 mm', name: 'Muy altos' },
  ],
  1: [
    { key: 't1', icon: 'heather', range: '-2° a 2°', name: 'Muy frío' },
    { key: 't2', icon: 'navy', range: '2.1° a 6°', name: 'Frío intenso' },
    { key: 't3', icon: 'spruce', range: '6.1° a 10°', name: 'Frío' },
    { key: 't4', icon: 'moss-deep', range: '10.1° a 14°', name: 'Templado frío' },
    { key: 't5', icon: 'ochre', range: '14.1° a 18°', name: 'Templado' },
    { key: 't6', icon: 'rust', range: '18.1° a 22°', name: 'Cálido' },
    { key: 't7', icon: 'chestnut', range: '22.1° o más', name: 'Muy cálido' },
  ],
  2: [
    { key: 'h1', icon: 'rust', range: 'Hasta 40%', name: 'Aire seco' },
    { key: 'h2', icon: 'moss', range: '41% a 60%', name: 'Confortable' },
    { key: 'h3', icon: 'spruce-deep', range: '61% a 80%', name: 'Húmedo' },
    { key: 'h4', icon: 'navy', range: 'Más de 80%', name: 'Muy húmedo' },
  ],
};

const filled = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

/** What a station says on a tab: today's rain, its temperature or its humidity; null when it says nothing. */
export function figureOf(station: Station, type: SensorTypeId): number | null {
  if (type === 5) return filled(station.ACUMULADODIA) ?? 0;
  return filled(type === 1 ? station.VALORLECTURA : station.VALORLECTURA ?? station.HUMEDAD);
}

/** A tab's figure as it's said: "16.7°", "74%", "8.1 mm". */
export const said = (v: number | null, type: SensorTypeId) =>
  v == null ? '--' : type === 1 ? `${v.toFixed(1)}°` : type === 2 ? `${Math.round(v)}%` : `${v.toFixed(1)} mm`;

/** The range a station's figure is in, or null when it says nothing. */
export function rangeOf(station: Station, type: SensorTypeId): Range | null {
  const v = figureOf(station, type);
  if (v == null) return null;
  const key = (type === 5 ? classifyRainfall(v) : type === 1 ? classifyTemperature(v) : classifyHumidity(v)).key;
  return RANGES[type].find((r) => r.key === key) ?? null;
}

/** A locality's name as it's written (the SAB sends them in capitals): "CIUDAD BOLIVAR" is "Ciudad Bolivar". */
export function named(place: string): string {
  const low = place.toLocaleLowerCase('es');
  return low.replace(/(^|[\s-])(\p{L})/gu, (m, sep: string, c: string, at: number) =>
    at > 0 && /^(de|del|la|las|el|los|y)(?=\s)/.test(low.slice(at + sep.length)) ? m : sep + c.toLocaleUpperCase('es'));
}
