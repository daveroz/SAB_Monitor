import React, { useRef } from 'react';
import { feel } from './kit';

export interface SegOption<T> {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  title?: string;
}

/**
 * Nova's switch, after a car's mode selector: one ground with no edges, the chosen piece, a step lighter, sliding to the
 * word tapped, which turns to ink at the same weight. 44 px tall, like every switch. Tap a word or swipe across; a change ticks.
 */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  className = '',
  label,
}: {
  options: SegOption<T>[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
  label?: string;
}) {
  const at = Math.max(0, options.findIndex((o) => o.value === value));
  const down = useRef<{ x: number; y: number } | null>(null);
  const swallow = useRef(false);

  const pick = (i: number) => {
    if (i === at || !options[i]) return;
    feel('switch');
    onChange(options[i].value);
  };

  return (
    <div
      className={`nv-seg ${className}`}
      role="group"
      aria-label={label}
      style={{ '--n': options.length, '--at': at } as React.CSSProperties}
      onPointerDown={(e) => { down.current = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; }}
      onPointerUp={(e) => {
        // a swipe across moves the choice one place towards it
        const d = down.current;
        down.current = null;
        if (!d) return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (Math.abs(dx) < 24 || Math.abs(dx) < Math.abs(dy)) return;
        swallow.current = true;
        setTimeout(() => { swallow.current = false; }, 350);
        pick(Math.max(0, Math.min(options.length - 1, at + (dx > 0 ? 1 : -1))));
      }}
    >
      <i aria-hidden="true" />
      {options.map((o, i) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={o.value === value}
          title={o.title}
          onClick={() => { if (!swallow.current) pick(i); }}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}
