import React, { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { SABStats } from '../utils/sabLogic';
import { SensorTypeId, Station } from '../types/sab';
import { RANGES, named } from '../utils/ranges';
import { Motion, feel, touchedAt } from '../nova/kit';
import { TONE } from '../nova/Chart';
import { StationDetails } from './StationDetails';
import { T } from '../i18n';

interface FootPanelProps {
  currentSensorType: SensorTypeId;
  stats: SABStats;
  selectedCategory: string;
  onSelectCategory: (categoryKey: string) => void;
  onlyRaining: boolean;
  onToggleOnlyRaining: () => void;
  /** The station you tapped: it takes the legend's place. */
  station: Station | null;
  stationDistance?: string;
  onCloseStation: () => void;
  /** Whether what's under the switch shows: the legend, or the station you tapped. */
  open: boolean;
  onToggle: () => void;
}

/**
 * The solid foot of the page, which rises over the map halfway behind a switch: the ranges, each its triangle and how many
 * stations are in it (tap one to see only those). The button beside it opens the legend under it, where each has its figures, its
 * name and its bar; a station you tap opens in the same place. Then the switch's line says what's open.
 */
export const FootPanel: React.FC<FootPanelProps> = ({
  currentSensorType,
  stats,
  selectedCategory,
  onSelectCategory,
  onlyRaining,
  onToggleOnlyRaining,
  station,
  stationDistance,
  onCloseStation,
  open,
  onToggle,
}) => {
  const isRain = currentSensorType === 5;
  const legend = open && !station;

  // The ranges' bars light up as the legend opens, and with the page when another tab does.
  const foot = useRef<HTMLDivElement>(null);
  const was = useRef(currentSensorType);
  useEffect(() => {
    const when = was.current === currentSensorType ? 'panel' : 'page';
    was.current = currentSensorType;
    const bars = foot.current?.querySelectorAll('.nv-rank i');
    if (legend && bars) Motion.at(touchedAt(), () => Motion.lightRows(bars, when));
  }, [legend, currentSensorType]);

  const rain: Record<string, number> = {
    none: stats.noneCount,
    low: stats.lowCount,
    moderate: stats.moderateCount,
    high: stats.highCount,
    very_high: stats.veryHighCount,
  };
  const counts = (isRain ? rain : currentSensorType === 1 ? stats.tempCategoryCounts : stats.humidityCategoryCounts) as Record<string, number>;
  const ranges = RANGES[currentSensorType];
  const most = Math.max(1, ...ranges.map((r) => counts[r.key] ?? 0));

  /** Where the card's lowest and highest were read. */
  const where =
    currentSensorType === 1
      ? [['Mínima', stats.minTempStation], ['Máxima', stats.maxTempStation]]
      : currentSensorType === 2
      ? [['Mínima', stats.minHumidityStation], ['Máxima', stats.maxHumidityStation]]
      : [['Donde más ha llovido', stats.maxRainStation]];
  const places = (where as Array<[string, Station | null]>)
    .filter(([, s]) => s)
    .map(([what, s]) => `${T(what)}: ${named(s!.LOCALIDAD || 'Bogotá')}`)
    .join(' · ');

  const pick = (key: string) => {
    feel('switch');
    onSelectCategory(selectedCategory === key ? 'ALL' : key);
  };
  const closes = open && station;
  const says = closes ? T('Cerrar') : open ? T('Ocultar') : T('Ver la leyenda');

  return (
    <div className={`nv-sheet select-none nv-${TONE[currentSensorType]}`} ref={foot}>
      <div className="nv-seam">
        {open ? (
          <div className="nv-named">
            <span className="nv-label">{station ? named(station.LOCALIDAD || 'Bogotá') : T('Rangos')}</span>
            <span className="nv-aside">
              {station ? stationDistance && T('a {km}', { km: stationDistance }) : T('{n} estaciones', { n: stats.totalStations })}
            </span>
          </div>
        ) : (
          <div className="nv-strip" role="group" aria-label={T('Rangos')}>
            {ranges.map((r) => {
              const count = counts[r.key] ?? 0;
              const on = selectedCategory === r.key;
              return (
                <button key={r.key} type="button" aria-pressed={on} className={count ? '' : 'nv-none'} onClick={() => pick(r.key)} title={`${T(r.name)}: ${T(r.range)}`} aria-label={`${T(r.name)}, ${T(r.range)}: ${count}`}>
                  <img src={`/marks/${r.icon}.svg`} alt="" />
                  {on ? `${T(r.name)} · ${count}` : count}
                </button>
              );
            })}
          </div>
        )}
        <button type="button" className="nv-btn nv-round" onClick={closes ? onCloseStation : onToggle} title={says} aria-label={says} aria-expanded={open}>
          {closes ? <X /> : open ? <ChevronDown /> : <ChevronUp />}
        </button>
      </div>

      <div className={`nv-under ${open ? 'nv-open nv-page-in' : ''}`} key={open ? (station ? station.IDSENSOR : 'legend') : 'shut'}>
        {!open && isRain && onlyRaining && (
          <button type="button" onClick={onToggleOnlyRaining} className="nv-line" title={T('Quitar el filtro')}>
            <span className="nv-hint flex-1 truncate">{T('Solo: {what}', { what: T('Lloviendo ahora') })}</span>
            <X className="w-[18px] h-[18px] text-[var(--soft)] shrink-0 mr-[13px]" />
          </button>
        )}
        {open && station && <StationDetails station={station} currentSensorType={currentSensorType} />}
        {legend && (
          <>
            <div className="nv-block">
              {isRain && (
                <button type="button" onClick={onToggleOnlyRaining} className={`nv-row nv-thin ${onlyRaining ? 'nv-chosen' : ''}`} aria-pressed={onlyRaining}>
                  <img src="/marks/navy.svg" alt="" className={stats.activeRainingCount > 0 ? 'animate-blink' : ''} />
                  <span className="nv-name flex-1">{T('Lloviendo ahora')}</span>
                  {stats.activeRainingCount > 0 && <span className="nv-dot nv-attention" />}
                  <span className={`nv-value ${stats.activeRainingCount ? '' : '!text-[var(--dim)]'}`}>{stats.activeRainingCount}</span>
                </button>
              )}
              {/* A range as a row: its triangle, its figures and name, how many stations against the fullest; tap to see only those */}
              {ranges.map((r) => {
                const count = counts[r.key] ?? 0;
                const on = selectedCategory === r.key;
                return (
                  <button key={r.key} type="button" className={`nv-row nv-thin ${on ? 'nv-chosen' : ''}`} aria-pressed={on} onClick={() => pick(r.key)}>
                    <img src={`/marks/${r.icon}.svg`} alt="" />
                    <span className="nv-name w-[88px] shrink-0">{T(r.range)}</span>
                    <span className="nv-detail w-[84px] shrink-0">{T(r.name)}</span>
                    <span className="nv-rank">{count > 0 && <i style={{ '--share': (count / most).toFixed(4) } as React.CSSProperties} />}</span>
                    <span className={`nv-value ${count ? '' : '!text-[var(--dim)]'}`}>{count}</span>
                  </button>
                );
              })}
            </div>
            {places && <p className="nv-hint px-[calc(var(--page)+16px)] pt-3 truncate">{places}</p>}
          </>
        )}
      </div>
    </div>
  );
};
