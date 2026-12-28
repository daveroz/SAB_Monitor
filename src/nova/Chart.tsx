import React, { useEffect, useId, useRef, useState } from 'react';
import { Motion, touchedAt } from './kit';
import { clock, type Moment } from '../utils/history';

/** What each tab measures has one colour, in its charts and its ranges' bars: rain navy, temperature sand, humidity spruce. */
export type Tone = 'navy' | 'sand' | 'spruce';
export const TONE: Record<number, Tone> = { 5: 'navy', 1: 'sand', 2: 'spruce' };

/** From near black to the family's lit tone (Nova's tokens/charts.js). */
const STEPS: Record<Tone, [string, string, string]> = {
  navy: ['#1D293B', '#45566D', '#718096'],
  sand: ['#322A1E', '#6F5D44', '#8D7A61'],
  spruce: ['#1D2F2F', '#476767', '#618584'],
};
const W = 330;
const H = 92;
const LEFT = 30;

interface ChartProps {
  points: Moment[];
  tone: Tone;
  /** A value as it's said over the chart: "1.2 mm". */
  say: (v: number) => string;
  label: string;
}

/** Which point is under the finger: the nearest in x. */
function usePick(n: number, xOf: (i: number) => number, first: number) {
  const [chosen, choose] = useState(first);
  useEffect(() => choose(first), [first, n]);
  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.type === 'pointermove' && !e.buttons) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    let near = 0;
    for (let i = 1; i < n; i++) if (Math.abs(xOf(i) - x) < Math.abs(xOf(near) - x)) near = i;
    choose(near);
  };
  return { chosen: Math.min(chosen, n - 1), on: { onPointerDown: pick, onPointerMove: pick } };
}

/** Where a value's words go, kept inside the chart. */
const anchor = (x: number) => (x > W - 46 ? 'end' : x < LEFT + 30 ? 'start' : 'middle');
const f = (v: number) => v.toFixed(1);

/**
 * Rain, a column every half hour in one colour. The light belongs to the axis: one gradient up the whole height, each
 * column showing its own stretch, ended by a thin line of its colour. The chosen column has its value over it.
 */
export const Columns: React.FC<ChartProps> = ({ points, tone, say, label }) => {
  const id = useId();
  const box = useRef<SVGSVGElement>(null);
  const n = points.length;
  const slot = W / n;
  const w = slot - 5;
  const X = (i: number) => slot * (i + 0.5);
  const top = Math.max(1, ...points.map((p) => p.value)) * 1.18; // drizzle stays low: the scale is never under 1 mm
  const most = points.reduce((k, p, i) => (p.value > points[k].value ? i : k), 0);
  const { chosen, on } = usePick(n, X, most);
  const at = points[n - 1].at;
  useEffect(() => {
    const cols = box.current?.querySelectorAll('.nv-col');
    if (cols) Motion.at(touchedAt(), () => Motion.grow(cols, 160, 26, (i) => 740 - i * 26));
  }, [at, n]);
  const [deep, mid, key] = STEPS[tone];
  return (
    <svg ref={box} className="nv-plot" viewBox={`0 -16 ${W} ${H + 36}`} role="img" aria-label={label} {...on}>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={H} y2="0">
          <stop offset="0" stopColor={tone === 'navy' ? '#5D6E84' : key} />
          <stop offset="0.15" stopColor={mid} />
          <stop offset="0.78" stopColor={deep} />
          <stop offset="1" stopColor="#1A212C" />
        </linearGradient>
      </defs>
      {points.map((p, i) => {
        const h = (p.value / top) * H;
        return h > 0 ? (
          <g key={p.at} className="nv-col">
            <rect x={X(i) - w / 2} y={H - h} width={w} height={h} fill={`url(#${id})`} />
            <rect x={X(i) - w / 2} y={H - h} width={w} height={1.5} fill={key} />
          </g>
        ) : null;
      })}
      <path className="nv-axis" d={`M0 ${H}H${W}`} />
      <text className="nv-plot-value" x={X(chosen)} y={H - (points[chosen].value / top) * H - 6} textAnchor={anchor(X(chosen))}>
        {say(points[chosen].value)}
      </text>
      {points.map((p, i) =>
        i === chosen || (i % 3 === 0 && Math.abs(i - chosen) > 1) ? (
          <text key={p.at} className={i === chosen ? 'nv-on' : ''} x={X(i)} y={H + 15} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} dx={i === 0 ? -slot / 2 : i === n - 1 ? slot / 2 : 0}>
            {clock(p.at)}
          </text>
        ) : null,
      )}
    </svg>
  );
};

/** Whole numbers for the axis: a low, a middle and a high that hold every value. */
function scale(values: number[]): [number, number, number] {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  for (const half of [1, 2, 5, 10, 20, 50, 100]) {
    const base = Math.floor(lo / half) * half;
    if (base + 2 * half >= hi) return [base, base + half, base + 2 * half];
  }
  return [lo, (lo + hi) / 2, hi];
}

/** Temperature or humidity: a smooth line, dark under it, lit only where the chosen moment is. */
export const Area: React.FC<ChartProps> = ({ points, say, label }) => {
  const id = useId();
  const box = useRef<SVGSVGElement>(null);
  const n = points.length;
  const from = points[0].at;
  const span = points[n - 1].at - from || 1;
  const [lo, half, hi] = scale(points.map((p) => p.value));
  const X = (i: number) => LEFT + ((points[i].at - from) / span) * (W - LEFT - 5);
  const Y = (v: number) => H - ((v - lo) / (hi - lo || 1)) * H;
  const { chosen, on } = usePick(n, X, n - 1);
  const at = points[n - 1].at;
  useEffect(() => {
    const g = box.current?.querySelectorAll('.nv-draw');
    if (g) Motion.at(touchedAt(), () => Motion.reveal(g, 160, 740));
  }, [at, n]);
  const mid = '#795652', key = '#B9908C'; // the app's own accent, whatever is measured
  const p = points.map((q, i) => [X(i), Y(q.value)] as const);
  const slope = p.map((_, i) => {
    const a = p[Math.max(0, i - 1)];
    const b = p[Math.min(n - 1, i + 1)];
    return (b[1] - a[1]) / (b[0] - a[0] || 1);
  });
  let line = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 1; i < n; i++) {
    const d = (p[i][0] - p[i - 1][0]) / 3;
    line += `C${f(p[i - 1][0] + d)} ${f(p[i - 1][1] + slope[i - 1] * d)} ${f(p[i][0] - d)} ${f(p[i][1] - slope[i] * d)} ${f(p[i][0])} ${f(p[i][1])}`;
  }
  const under = `${line}V${H}H${LEFT}Z`;
  const [cx, cy] = p[chosen];
  // the words stand clear of the line: over its highest point along their width
  const side = anchor(cx);
  const [wa, wb] = side === 'end' ? [cx - 40, cx] : side === 'start' ? [cx, cx + 40] : [cx - 20, cx + 20];
  const wordsY = Math.min(cy, ...p.filter(([x]) => x >= wa && x <= wb).map(([, y]) => y)) - 10;
  return (
    <svg ref={box} className="nv-plot" viewBox={`0 -16 ${W} ${H + 36}`} role="img" aria-label={label} {...on}>
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={mid} stopOpacity="0.42" />
          <stop offset="1" stopColor={mid} stopOpacity="0.04" />
        </linearGradient>
        <radialGradient id={`${id}b`} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r="78">
          <stop stopColor="#9E6F6B" />
          <stop offset="0.2" stopColor="#795652" stopOpacity="0.92" />
          <stop offset="0.48" stopColor={mid} stopOpacity="0.5" />
          <stop offset="0.76" stopColor={mid} stopOpacity="0.13" />
          <stop offset="1" stopColor={mid} stopOpacity="0" />
        </radialGradient>
      </defs>
      {[lo, half, hi].map((v) => (
        <React.Fragment key={v}>
          <path className={v === lo ? 'nv-axis' : 'nv-gridline'} d={`M${LEFT} ${f(Y(v))}H${W}`} />
          <text x="0" y={Y(v) + 3.5}>{v}</text>
        </React.Fragment>
      ))}
      <g className="nv-draw">
        <path d={under} fill={`url(#${id}a)`} />
        <path d={under} fill={`url(#${id}b)`} />
        <path d={line} fill="none" stroke={key} strokeWidth="2" />
      </g>
      <circle cx={cx} cy={cy} r="4.5" fill="#C6D9D7" stroke="var(--card)" strokeWidth="2" />
      <text className="nv-plot-value" x={cx} y={wordsY} textAnchor={side}>{say(points[chosen].value)}</text>
      {[0, 1, 2, 3].map((k) => {
        const x = LEFT + (k / 3) * (W - LEFT - 5);
        return Math.abs(x - cx) < 44 ? null : (
          <text key={k} x={x} y={H + 15} textAnchor={k === 0 ? 'start' : k === 3 ? 'end' : 'middle'}>{clock(from + (span * k) / 3)}</text>
        );
      })}
      <text className="nv-on" x={cx} y={H + 15} textAnchor={anchor(cx)}>{clock(points[chosen].at)}</text>
    </svg>
  );
};
