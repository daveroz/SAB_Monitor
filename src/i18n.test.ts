import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EN, langOf, say } from './i18n.ts';
import { HUMIDITY_CATEGORIES, RAIN_CATEGORIES, TEMP_CATEGORIES } from './utils/sabLogic.ts';

const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
/** The screens the app opens. */
const SCREENS = ['App', 'components/Header', 'components/StationLegendTable', 'components/StationDetailsModal', 'components/SABMap', 'components/ErrorBoundary'].map((f) => read(`./${f}.tsx`));
const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

test('every phrase on the screens has its English, with the same blanks', () => {
  const used = SCREENS.flatMap((s) => [...s.matchAll(/\bT\('([^']+)'/g)].map((m) => m[1]));
  assert.ok(used.length > 80);
  for (const p of used) assert.ok(p in EN, `no English for "${p}"`);
  for (const [es, en] of Object.entries(EN)) assert.deepEqual(blanks(en), blanks(es), es);
});

test('the names that arrive through a list have theirs too', () => {
  const legend = SCREENS[2];
  const listed = [
    ...[...read('./types/sab.ts').matchAll(/shortName: '([^']+)'/g)].map((m) => m[1]),
    ...[...legend.matchAll(/(?:label|sublabel): '([^']+)'/g)].map((m) => m[1]).filter((s) => s !== '0 mm'),
    ...[...legend.matchAll(/\['([^']+)', [`Ss]/g)].map((m) => m[1]),
    ...[...SCREENS[3].matchAll(/row\(\w+, '([^']+)'/g)].map((m) => m[1]),
    ...[RAIN_CATEGORIES, TEMP_CATEGORIES, HUMIDITY_CATEGORIES].flatMap((c) => Object.values(c).map((x) => x.label)),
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
