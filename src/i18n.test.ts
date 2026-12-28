import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EN, langOf, say } from './i18n.ts';
import { RANGES, figureOf, named, rangeOf } from './utils/ranges.ts';

const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
/** The screens the app opens. */
const SCREENS = ['App', 'components/NearCard', 'components/FootPanel', 'components/StationDetails', 'components/SABMap', 'components/ErrorBoundary'].map((f) => read(`./${f}.tsx`));
const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

test('every phrase on the screens has its English, with the same blanks', () => {
  const used = SCREENS.flatMap((s) => [...s.matchAll(/\bT\('([^']+)'/g)].map((m) => m[1]));
  assert.ok(used.length > 60);
  for (const p of used) assert.ok(p in EN, `no English for "${p}"`);
  for (const [es, en] of Object.entries(EN)) assert.deepEqual(blanks(en), blanks(es), es);
});

test('the names that arrive through a list have theirs too', () => {
  const listed = [
    ...[...read('./types/sab.ts').matchAll(/shortName: '([^']+)'/g)].map((m) => m[1]),
    ...[...SCREENS.slice(1, 3).join('\n').matchAll(/\['([^']+)', [`Ss]/g)].map((m) => m[1]),
    ...Object.values(RANGES).flat().flatMap((r) => [r.range, r.name]),
    'Sin lluvia', 'Leve', 'Moderada', 'Fuerte', 'Muy fuerte', 'Oscuro', 'Claro',
  ];
  assert.ok(listed.length > 40);
  for (const p of listed) assert.ok(p in EN, `no English for "${p}"`);
});

test('no Spanish is written straight into a screen', () => {
  for (const s of SCREENS) {
    const loose = s.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').match(/>\s*[A-ZÁÉÍÓÚ][a-zá-ú]+(?: [a-zá-ú]+)+[.\s]*</g) ?? [];
    assert.deepEqual(loose, []);
    assert.deepEqual(s.match(/\b(?:title|label|aria-label|alt)="(?!Radar")[^"]+"/g) ?? [], []);
  }
});

test('Spanish of any region is Spanish, the rest English', () => {
  assert.deepEqual(['es', 'es-CO', 'es_419', 'ES-mx'].map(langOf), ['es', 'es', 'es', 'es']);
  assert.deepEqual(['en-US', 'pt-BR', 'est', ''].map(langOf), ['en', 'en', 'en', 'en']);
  assert.equal(say('en', '{n} estaciones', { n: 71 }), '71 stations');
  assert.equal(say('es', '{n} estaciones', { n: 71 }), '71 estaciones');
  assert.equal(say('en', 'KENNEDY'), 'KENNEDY');
});

test('a station is in the range its figure says, and in none when it says nothing', () => {
  const at = (v: unknown) => ({ IDSENSOR: 1, VALORLECTURA: v, ACUMULADODIA: v }) as never;
  assert.equal(rangeOf(at(16.7), 1)?.name, 'Templado');
  assert.equal(rangeOf(at(12.4), 5)?.name, 'Moderados');
  assert.equal(rangeOf(at(100), 2)?.name, 'Muy húmedo');
  assert.equal(rangeOf(at(null), 1), null);
  assert.equal(figureOf(at(null), 5), 0);
  for (const list of Object.values(RANGES)) assert.equal(new Set(list.map((r) => r.key)).size, list.length);
});

test('localities are written as names', () => {
  assert.equal(named('CIUDAD BOLIVAR'), 'Ciudad Bolivar');
  assert.equal(named('ANTONIO NARIÑO'), 'Antonio Nariño');
  assert.equal(named('LOS MARTIRES'), 'Los Martires');
  assert.equal(named('RAFAEL DE LA URIBE'), 'Rafael de la Uribe');
});
