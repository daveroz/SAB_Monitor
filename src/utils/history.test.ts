import test from 'node:test';
import assert from 'node:assert/strict';
import { clock, halfHours, recent } from './history.ts';

const r = (when: string, value: unknown) => ({ FECHALECTURA: when, VALORLECTURA: value as number, CANTIDAD_MINUTOS: 5, ESTADO_INTERVALO: '1' });

test('recent: oldest first, the last six hours, only numbers', () => {
  const got = recent([r('2026-10-17 17:12:00.0', 3), r('2026-10-17 11:12:00.0', 9), r('2026-10-17 11:13:00.0', 1), r('2026-10-17 15:00:00.0', null), r('mal', 4)]);
  assert.deepEqual(got.map((m) => [clock(m.at), m.value]), [['11:13', 1], ['17:12', 3]]);
  assert.deepEqual(recent([]), []);
});

test('halfHours: twelve half hours, across midnight, rain added up', () => {
  const got = halfHours(recent([r('2026-10-18 00:12:00.0', 0.2), r('2026-10-18 00:07:00.0', 0.4), r('2026-10-17 23:59:00.0', 1), r('2026-10-17 18:40:00.0', 2)]));
  assert.equal(got.length, 12);
  assert.deepEqual([clock(got[0].at), got[0].value], ['18:30', 2]);
  assert.deepEqual(got.slice(-2).map((m) => [clock(m.at), m.value]), [['23:30', 1], ['00:00', 0.6]]);
  assert.deepEqual(halfHours([]), []);
});
