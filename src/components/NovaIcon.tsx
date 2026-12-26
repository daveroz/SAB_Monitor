import React from 'react';

/**
 * Nova's own icons (Nova_Visuals, icons/icons.js), drawn as Nova draws them: lines (`d`) on the 24 grid, square ends,
 * mitre corners, 1.5 thick and 2 when chosen; points that are always filled (`dot`). Only the ones the app uses; for
 * another, copy its `d` and `dot` from icons.js.
 */
export const NOVA_ICONS: Record<'rain' | 'thermo' | 'drop', { d: string[]; dot?: string[] }> = {
  rain: {
    d: ['M6.5 15.5a4 4 0 0 1-.4-8A6 6 0 0 1 17.5 8a3.8 3.8 0 0 1 0 7.5z', 'M8 18.5l-1 2.5M12 18.5l-1 2.5M16 18.5l-1 2.5'],
  },
  // one outline, the tube running into the bulb, and its degrees beside it: nothing inside to clog at 22 px
  thermo: { d: ['M7 12.81V5.5a2.5 2.5 0 0 1 5 0V12.81a4.25 4.25 0 1 1-5 0z', 'M16 5.5h3.5M16 9h2M16 12.5h3.5'] },
  drop: { d: ['M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z'] },
};

export type NovaIconName = keyof typeof NOVA_ICONS;

export function NovaIcon({ name, on = false, className = '' }: { name: NovaIconName; on?: boolean; className?: string }) {
  return (
    <svg className={`nv-icon ${className}`.trim()} viewBox="0 0 24 24" aria-hidden="true">
      {NOVA_ICONS[name].d.map((d) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth={on ? 2 : 1.5}
          strokeLinecap="square"
          strokeLinejoin="miter"
          strokeMiterlimit={10}
        />
      ))}
      {(NOVA_ICONS[name].dot ?? []).map((d) => (
        <path key={d} d={d} fill="currentColor" />
      ))}
    </svg>
  );
}
