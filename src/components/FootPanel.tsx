import React, { useEffect, useRef } from 'react';
import { ChevronDown, ChevronUp, Navigation, MapPin, Loader2, X } from 'lucide-react';
import { SABStats, isCurrentlyRaining } from '../utils/sabLogic';
import { SensorTypeId, Station } from '../types/sab';
import { rainStatusText } from '../utils/rainStatus';
import { RANGES, figureOf, named, rangeOf } from '../utils/ranges';
import { Motion, touchedAt } from '../nova/kit';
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
  onResetFilters: () => void;
  /** The station nearest to you, once the phone has said where you are. */
  nearest: Station | null;
  nearestDistance?: string;
  isLocatingGps: boolean;
  onTriggerGps: () => void;
  onSelectStation: (station: Station) => void;
  /** The station you tapped: it takes the legend's place under the bar. */
  station: Station | null;
  stationDistance?: string;
  onCloseStation: () => void;
  /** Whether what's under the bar shows: the legend, or the station you tapped. */
  open: boolean;
  onToggle: () => void;
}

/** A tab's figure as it's said: "16.7°", "74%", "8.1 mm". */
const said = (v: number | null, type: SensorTypeId) =>
  v == null ? '--' : type === 1 ? `${v.toFixed(1)}°` : type === 2 ? `${Math.round(v)}%` : `${v.toFixed(1)} mm`;

/**
 * The foot of the map: a bar with what matters now (the nearest station, then the city's figures), and under it the
 * legend, or the station you tapped. Tap the bar to show or hide it; a hidden station, or a chosen range, stays as a line.
 */
export const FootPanel: React.FC<FootPanelProps> = ({
  currentSensorType,
  stats,
  selectedCategory,
  onSelectCategory,
  onlyRaining,
  onToggleOnlyRaining,
  onResetFilters,
  nearest,
  nearestDistance,
  isLocatingGps,
  onTriggerGps,
  onSelectStation,
  station,
  stationDistance,
  onCloseStation,
  open,
  onToggle,
}) => {
  const isRain = currentSensorType === 5;
  const legend = open && !station;

  // The ranges' bars light up as the legend opens, and with the page when another tab does.
  const card = useRef<HTMLDivElement>(null);
  const was = useRef(currentSensorType);
  useEffect(() => {
    const when = was.current === currentSensorType ? 'panel' : 'page';
    was.current = currentSensorType;
    const bars = card.current?.querySelectorAll('.nv-rank i');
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

  /** What the nearest station says: its rain now in a word, its temperature or its humidity. */
  const near = (() => {
    if (!nearest) return null;
    if (!isRain) return said(figureOf(nearest, currentSensorType), currentSensorType);
    const word = rainStatusText(nearest).replace(/^Lluvia /, '');
    return T(word.charAt(0).toUpperCase() + word.slice(1));
  })();

  /** The city's figures beside it. */
  const figures: Array<[string, string]> =
    currentSensorType === 1
      ? [['Prom.', `${stats.averageTemp}°`], ['Mín.', `${stats.minTemp}°`], ['Máx.', `${stats.maxTemp}°`]]
      : currentSensorType === 2
      ? [['Prom.', `${stats.averageHumidity}%`], ['Mín.', `${stats.minHumidity}%`], ['Máx.', `${stats.maxHumidity}%`]]
      : [['Con lluvia', String(stats.activeRainingCount)], ['Máx. hoy', `${stats.maxRainfall} mm`]];

  /** Where they were read. */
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

  const chosen = ranges.find((r) => r.key === selectedCategory);
  const only = [isRain && onlyRaining && T('Lloviendo ahora'), chosen && T(chosen.name)].filter(Boolean).join(' · ');
  const mark = station && rangeOf(station, currentSensorType);
  const Chevron = open ? ChevronDown : ChevronUp;

  return (
    <div className={`nv-card nv-foot select-none nv-${TONE[currentSensorType]}`} ref={card}>
      <div className="nv-lead nv-low flex">
        <button
          type="button"
          className={`nv-cell nv-mine pl-[var(--page)] !flex-none ${isRain ? 'w-[34%]' : 'w-[28%]'}`}
          disabled={isLocatingGps && !nearest}
          onClick={() => (nearest ? onSelectStation(nearest) : onTriggerGps())}
          title={nearest ? T('Estación más cercana: {name} ({distance})', { name: nearest.ESTACION || T('Estación'), distance: nearestDistance ?? '' }) : T('Detectar la estación más cercana por GPS')}
        >
          <span className="nv-label">
            {nearest ? <Navigation /> : isLocatingGps ? <Loader2 className="animate-spin" /> : <MapPin />}
            {T('Cerca')}
          </span>
          <span className="nv-fig">
            {near ?? (isLocatingGps ? T('Ubicando') : T('Ubicar'))}
            {isRain && nearest && isCurrentlyRaining(nearest) && <span className="nv-dot nv-attention inline-block ml-1.5 align-middle" />}
          </span>
        </button>
        <button
          type="button"
          onClick={onToggle}
          className="flex-1 min-w-0 flex items-center pr-4"
          title={open ? T('Ocultar') : station ? T('Ver la estación') : T('Ver la leyenda')}
          aria-expanded={open}
        >
          {figures.map(([name, v]) => (
            <span key={name} className="nv-cell">
              <span className="nv-label">{T(name)}</span>
              <span className="nv-fig">{v}</span>
            </span>
          ))}
          <Chevron className="w-5 h-5 shrink-0" />
        </button>
      </div>

      {!open && only && (
        <button type="button" onClick={onResetFilters} className="nv-line" title={T('Quitar el filtro')}>
          <span className="nv-hint flex-1 truncate">{T('Solo: {what}', { what: only })}</span>
          <X className="w-[18px] h-[18px] text-[var(--soft)] shrink-0" />
        </button>
      )}

      {!open && station && (
        <div className="nv-line !pr-0">
          <button type="button" onClick={onToggle} className="flex-1 min-w-0 h-full flex items-center gap-3 text-left" title={T('Ver la estación')}>
            {mark && <img src={`/marks/${mark.icon}.svg`} alt="" className="w-[17px] h-[17px] shrink-0" />}
            <span className="flex-1 truncate text-[15px]">{station.ESTACION}</span>
            <span className="nv-fig text-[16px]">{said(figureOf(station, currentSensorType), currentSensorType)}</span>
          </button>
          <button type="button" onClick={onCloseStation} className="h-full pl-1 pr-4 shrink-0" title={T('Cerrar')} aria-label={T('Cerrar')}>
            <X className="w-[18px] h-[18px] text-[var(--soft)]" />
          </button>
        </div>
      )}

      {open && (
        <div className="nv-under nv-page-in" key={station ? station.IDSENSOR : 'legend'}>
          {station ? (
            <StationDetails station={station} currentSensorType={currentSensorType} distance={stationDistance} onClose={onCloseStation} />
          ) : (
            <div className="pb-1.5">
              <p className="nv-hint px-[var(--page)] pt-3 pb-1 min-h-[36px] truncate">{places}</p>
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
                  <button key={r.key} type="button" className={`nv-row nv-thin ${on ? 'nv-chosen' : ''}`} aria-pressed={on} onClick={() => onSelectCategory(on ? 'ALL' : r.key)}>
                    <img src={`/marks/${r.icon}.svg`} alt="" />
                    <span className="nv-name w-[94px] shrink-0">{T(r.range)}</span>
                    <span className="nv-detail w-[92px] shrink-0">{T(r.name)}</span>
                    <span className="nv-rank">{count > 0 && <i style={{ '--share': (count / most).toFixed(4) } as React.CSSProperties} />}</span>
                    <span className={`nv-value ${count ? '' : '!text-[var(--dim)]'}`}>{count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
