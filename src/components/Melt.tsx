import React, { useLayoutEffect, useRef, useState } from 'react';

/** The blurs: how wide (px), and where each starts to thin out and is gone, down the strip. */
const BLURS = [[0.7, 0.4, 1], [1.6, 0.25, 0.86], [3.5, 0.1, 0.72], [7, 0, 0.58], [14, 0, 0.42]];

/** From all to none, flat at both ends, so no line shows where a blur starts. */
const eased = (from: number, to: number) =>
  `linear-gradient(180deg, ${Array.from({ length: 9 }, (_, i) => i / 8)
    .map((t) => `rgb(0 0 0 / ${(1 - t * t * (3 - 2 * t)).toFixed(3)}) ${((from + (to - from) * t) * 100).toFixed(1)}%`)
    .join(', ')})`;

/**
 * The map melts under the phone's clock (Nova's melt): in a strip that ends 22 px under the status bar, each line is drawn from further
 * down the nearer it is to the edge, so streets stretch up, and they run together; the shade over it (.nv-shade) takes them into the dark.
 * The map always runs under the clock, so it is always there. A map of its own tells the filter how far, by its green. Where the
 * filter isn't known there is only the shade.
 */
export const Melt: React.FC = () => {
  const strip = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0, map: '' });
  useLayoutEffect(() => {
    const el = strip.current;
    if (!el || !window.CSS?.supports?.('backdrop-filter', 'url(#sab-melt)')) return;
    const measure = () => {
      const w = el.offsetWidth, h = el.offsetHeight;
      const map = Object.assign(document.createElement('canvas'), { width: 1, height: h * 2 });
      const g = map.getContext('2d');
      if (!w || !h || !g) return;
      for (let y = 0; y < h * 2; y++) {
        g.fillStyle = `rgb(128 ${Math.round((Math.pow(1 - (y + 0.5) / (h * 2), 2) / 2 + 0.5) * 255)} 128)`;
        g.fillRect(0, y, 1, 1);
      }
      setSize({ w, h, map: map.toDataURL() });
    };
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  const box = { x: 0, y: 0, width: size.w, height: size.h };
  return (
    <div className="nv-melt" ref={strip} aria-hidden="true">
      {size.map && (
        <>
          <svg width="0" height="0" style={{ position: 'absolute' }}>
            <filter id="sab-melt" filterUnits="userSpaceOnUse" {...box} colorInterpolationFilters="sRGB">
              <feImage href={size.map} {...box} preserveAspectRatio="none" result="map" />
              <feDisplacementMap in="SourceGraphic" in2="map" scale={size.h} xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </svg>
          <i style={{ backdropFilter: 'url(#sab-melt)' }} />
          {BLURS.map(([px, from, to]) => (
            <i key={px} style={{ backdropFilter: `blur(${px}px)`, WebkitMaskImage: eased(from, to), maskImage: eased(from, to) }} />
          ))}
        </>
      )}
    </div>
  );
};
