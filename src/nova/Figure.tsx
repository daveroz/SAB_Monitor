import React, { useLayoutEffect, useRef } from 'react';
import { Motion } from './kit';

interface FigureProps {
  /** What it says: a figure with its unit ("18.4°", "3.2 mm"). */
  children: string;
  className?: string;
}

/** The number in a figure, to know whether it rose or fell. */
const size = (s: string) => Math.abs(parseFloat(s.replace(/[^\d.-]/g, '')));

/**
 * A figure whose digits roll, as a car's speed does (motion.js): from what it showed when it changes where it stands, and in from
 * nothing with what it stands on (`rollIn` in kit.ts). Its text is Motion's, not React's, which only says what it is.
 */
export const Figure: React.FC<FigureProps> = ({ children: to, className = '' }) => {
  const el = useRef<HTMLSpanElement>(null);
  const was = useRef<string | null>(null);
  useLayoutEffect(() => {
    const had = was.current;
    was.current = to;
    if (!el.current || had === to) return;
    if (had == null) el.current.textContent = to;
    else Motion.digits(el.current, to, had, 0, 600, !(size(to) < size(had)));
    el.current.dataset.says = to;
  }, [to]);
  return <span className={`nv-fig ${className}`} ref={el} />;
};
