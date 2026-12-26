import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Check, RotateCcw, Navigation, MapPin, Loader2, X } from 'lucide-react';
import {
  SABStats,
  RainCategoryKey,
  TempCategoryKey,
  HumidityCategoryKey,
  HUMIDITY_CATEGORIES,
  isCurrentlyRaining,
} from '../utils/sabLogic';
import { SensorTypeId, Station } from '../types/sab';
import { rainStatusText } from '../utils/rainStatus';
import { Motion, touchedAt } from '../nova/kit';
import { TONE } from '../nova/Chart';
import { T } from '../i18n';

interface StationLegendTableProps {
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
}

export const StationLegendTable: React.FC<StationLegendTableProps> = ({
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
}) => {
  // Minimized by default per user request
  const [isCollapsed, setIsCollapsed] = useState(true);

  // The ranges' bars light up as the legend opens, and with the page when another tab does.
  const card = useRef<HTMLDivElement>(null);
  const was = useRef(currentSensorType);
  useEffect(() => {
    const when = was.current === currentSensorType ? 'panel' : 'page';
    was.current = currentSensorType;
    const bars = card.current?.querySelectorAll('.nv-rank i');
    if (!isCollapsed && bars) Motion.at(touchedAt(), () => Motion.lightRows(bars, when));
  }, [isCollapsed, currentSensorType]);

  // Rain Categories (Sensor 5)
  const rainCategories: Array<{
    key: RainCategoryKey;
    label: string;
    sublabel: string;
    icon: string;
    count: number;
    color: string;
  }> = [
    {
      key: 'none',
      label: 'Sin lluvia',
      sublabel: '0 mm',
      icon: '/marks/stone.svg',
      count: stats.noneCount,
      color: '#6b7280',
    },
    {
      key: 'low',
      label: 'Bajos',
      sublabel: '0.1 a 10 mm',
      icon: '/marks/navy.svg',
      count: stats.lowCount,
      color: '#2563eb',
    },
    {
      key: 'moderate',
      label: 'Moderados',
      sublabel: '10.1 a 30 mm',
      icon: '/marks/moss.svg',
      count: stats.moderateCount,
      color: '#16a34a',
    },
    {
      key: 'high',
      label: 'Altos',
      sublabel: '30.1 a 50 mm',
      icon: '/marks/rust.svg',
      count: stats.highCount,
      color: '#ea580c',
    },
    {
      key: 'very_high',
      label: 'Muy altos',
      sublabel: 'Más de 50 mm',
      icon: '/marks/plum.svg',
      count: stats.veryHighCount,
      color: '#7c3aed',
    },
  ];

  // Temperature Categories (Sensor 1)
  const tempCategories: Array<{
    key: TempCategoryKey;
    label: string;
    range: string;
    icon: string;
    count: number;
    color: string;
  }> = [
    { key: 't1', label: 'Helada / Muy Frío', range: '-2°C - 2°C', icon: '/marks/heather.svg', count: stats.tempCategoryCounts?.t1 || 0, color: '#1e3a8a' },
    { key: 't2', label: 'Frío Intenso', range: '2.1°C - 6°C', icon: '/marks/navy.svg', count: stats.tempCategoryCounts?.t2 || 0, color: '#2563eb' },
    { key: 't3', label: 'Frío Moderado', range: '6.1°C - 10°C', icon: '/marks/spruce.svg', count: stats.tempCategoryCounts?.t3 || 0, color: '#0284c7' },
    { key: 't4', label: 'Templado Frío', range: '10.1°C - 14°C', icon: '/marks/moss-deep.svg', count: stats.tempCategoryCounts?.t4 || 0, color: '#0d9488' },
    { key: 't5', label: 'Templado', range: '14.1°C - 18°C', icon: '/marks/ochre.svg', count: stats.tempCategoryCounts?.t5 || 0, color: '#16a34a' },
    { key: 't6', label: 'Cálido', range: '18.1°C - 22°C', icon: '/marks/rust.svg', count: stats.tempCategoryCounts?.t6 || 0, color: '#ea580c' },
    { key: 't7', label: 'Muy Cálido', range: '22.1°C - 26°C+', icon: '/marks/chestnut.svg', count: stats.tempCategoryCounts?.t7 || 0, color: '#dc2626' },
  ];

  // Humidity Categories (Sensor 2)
  const humidityCategories: Array<{
    key: HumidityCategoryKey;
    label: string;
    range: string;
    icon: string;
    count: number;
    color: string;
  }> = [
    { key: 'h1', label: HUMIDITY_CATEGORIES.h1.label, range: HUMIDITY_CATEGORIES.h1.rangeLabel, icon: HUMIDITY_CATEGORIES.h1.iconSrc, count: stats.humidityCategoryCounts?.h1 || 0, color: '#ea580c' },
    { key: 'h2', label: HUMIDITY_CATEGORIES.h2.label, range: HUMIDITY_CATEGORIES.h2.rangeLabel, icon: HUMIDITY_CATEGORIES.h2.iconSrc, count: stats.humidityCategoryCounts?.h2 || 0, color: '#16a34a' },
    { key: 'h3', label: HUMIDITY_CATEGORIES.h3.label, range: HUMIDITY_CATEGORIES.h3.rangeLabel, icon: HUMIDITY_CATEGORIES.h3.iconSrc, count: stats.humidityCategoryCounts?.h3 || 0, color: '#2563eb' },
    { key: 'h4', label: HUMIDITY_CATEGORIES.h4.label, range: HUMIDITY_CATEGORIES.h4.rangeLabel, icon: HUMIDITY_CATEGORIES.h4.iconSrc, count: stats.humidityCategoryCounts?.h4 || 0, color: '#7c3aed' },
  ];

  const hasFilterActive = selectedCategory !== 'ALL' || (currentSensorType === 5 && onlyRaining);

  const tone = TONE[currentSensorType];
  const ranges = currentSensorType === 1 ? tempCategories : currentSensorType === 2 ? humidityCategories : rainCategories;
  const most = Math.max(1, ...ranges.map((c) => c.count));

  /** A range as a row of the list: its official symbol, its name and range, how many stations; tap to filter. Its bar is
   *  how many, against the fullest range. The chosen one sits on a lighter ground. */
  const rangeRow = (key: string, icon: string, name: string, detail: string, count: number) => {
    const chosen = selectedCategory === key;
    return (
      <button
        key={key}
        type="button"
        className={`nv-row ${chosen ? 'nv-chosen' : ''}`}
        aria-pressed={chosen}
        onClick={() => onSelectCategory(chosen ? 'ALL' : key)}
      >
        <img src={icon} alt="" className="w-[18px] h-[18px] object-contain shrink-0" />
        <span className="w-[112px] shrink-0">
          <span className="nv-name block">{T(name)}</span>
          <span className="nv-detail block">{T(detail)}</span>
        </span>
        <span className="nv-rank">{count > 0 && <i style={{ '--share': (count / most).toFixed(4) } as React.CSSProperties} />}</span>
        <span className={`nv-value w-7 !pl-0 ${count === 0 ? '!text-[var(--dim)]' : ''}`}>{count}</span>
      </button>
    );
  };

  /** A locality's name as it's written (the SAB sends them in capitals): "SAN CRISTOBAL" is "San Cristobal". */
  const named = (place: string) =>
    place.toLocaleLowerCase('es').replace(/(^|[\s-])(\p{L})/gu, (m, sep: string, c: string, at: number) =>
      at > 0 && /^(de|del|la|las|el|los|y)\b/.test(place.toLocaleLowerCase('es').slice(at + sep.length)) ? m : sep + c.toLocaleUpperCase('es'));

  /** What the nearest station says: its rain now in a word, its temperature or its humidity. */
  const near = (() => {
    if (!nearest) return null;
    if (currentSensorType === 5) {
      const word = rainStatusText(nearest).replace(/^Lluvia /, '');
      return T(word.charAt(0).toUpperCase() + word.slice(1));
    }
    const raw = currentSensorType === 1 ? nearest.VALORLECTURA : nearest.VALORLECTURA ?? nearest.HUMEDAD;
    const v = raw == null || (raw as unknown) === '' ? NaN : Number(raw);
    if (!Number.isFinite(v)) return '--';
    return currentSensorType === 1 ? `${v.toFixed(1)}°` : `${Math.round(v)}%`;
  })();
  const nearRaining = currentSensorType === 5 && !!nearest && isCurrentlyRaining(nearest);

  /** The city's figures beside it. */
  const figures: Array<[string, string]> =
    currentSensorType === 1
      ? [['Prom.', `${stats.averageTemp}°`], ['Mín.', `${stats.minTemp}°`], ['Máx.', `${stats.maxTemp}°`]]
      : currentSensorType === 2
      ? [['Prom.', `${stats.averageHumidity}%`], ['Mín.', `${stats.minHumidity}%`], ['Máx.', `${stats.maxHumidity}%`]]
      : [['Con lluvia', String(stats.activeRainingCount)], ['Máx. hoy', `${stats.maxRainfall} mm`]];

  /** Where the figures on the head were read. */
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

  const only = onlyRaining && currentSensorType === 5 ? T('Lloviendo ahora') : T(ranges.find((c) => c.key === selectedCategory)?.label ?? '');
  const Chevron = isCollapsed ? ChevronUp : ChevronDown;

  return (
    <div className={`nv-card select-none overflow-hidden nv-${tone}`} ref={card}>
      {/* The head, on the tab's light, low so the map has the room: the nearest station (tap: it on the map), then the
          city's figures (tap: the legend opens or closes) */}
      <div className="nv-lead nv-low flex">
        <button
          type="button"
          className={`nv-cell nv-mine pl-4 !flex-none ${currentSensorType === 5 ? 'w-[34%]' : 'w-[27%]'}`}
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
            {nearRaining && <span className="nv-dot nv-attention inline-block ml-1.5 align-middle" />}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="flex-1 min-w-0 flex items-center pr-3.5"
          title={isCollapsed ? T('Expandir leyenda') : T('Colapsar leyenda')}
          aria-expanded={!isCollapsed}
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

      {isCollapsed && hasFilterActive && (
        <button type="button" onClick={onResetFilters} className="w-full flex items-center gap-2 pl-4 pr-3.5 h-10 text-left" title={T('Quitar el filtro')}>
          <span className="nv-hint flex-1 truncate">{T('Solo: {what}', { what: only })}</span>
          <X className="w-[18px] h-[18px] text-[var(--soft)] shrink-0" />
        </button>
      )}

      {!isCollapsed && (
        <div className="max-h-[min(56vh,calc(100vh-300px))] overflow-y-auto pb-3 nv-page-in">
          {places && <p className="nv-hint px-4 pt-3.5">{places}</p>}
          {currentSensorType === 1 && (
            <>
              <p className="nv-section px-4 pt-5 pb-1">{T('Estaciones por rango')}</p>
              {tempCategories.map((c) => rangeRow(c.key, c.icon, c.range.replace(/°C/g, '°').replace(' - ', T(' a ')), c.label, c.count))}
            </>
          )}

          {currentSensorType === 2 && (
            <>
              <p className="nv-section px-4 pt-5 pb-1">{T('Estaciones por rango')}</p>
              {humidityCategories.map((c) => rangeRow(c.key, c.icon, c.range.replace(' - ', T(' a ')), c.label, c.count))}
            </>
          )}

          {currentSensorType === 5 && (
            <>
              <p className="nv-section px-4 pt-5 pb-1">{T('Ahora')}</p>
              <button
                type="button"
                onClick={onToggleOnlyRaining}
                className={`nv-row ${onlyRaining ? 'nv-chosen' : ''}`}
                aria-pressed={onlyRaining}
              >
                <img
                  src="/marks/navy.svg"
                  alt=""
                  className={`w-[18px] h-[18px] shrink-0 ${stats.activeRainingCount > 0 ? 'animate-blink' : ''}`}
                />
                <span className="nv-words">
                  <span className="nv-name block">{T('Lloviendo ahora')}</span>
                  <span className="nv-detail block">
                    {stats.activeRainingCount > 0
                      ? T('{n} registrando lluvia en este momento', { n: stats.activeRainingCount })
                      : T('Ninguna estación registra lluvia en este minuto')}
                  </span>
                </span>
                <span className="nv-value">{stats.activeRainingCount}</span>
                <span className={`nv-dot ${stats.activeRainingCount > 0 ? 'nv-attention' : ''}`} />
                {onlyRaining && <Check className="w-[18px] h-[18px] text-[var(--light-key)] shrink-0" />}
              </button>
              <p className="nv-section px-4 pt-8 pb-1">{T('Estaciones por lluvia de hoy')}</p>
              {rainCategories.map((c) => rangeRow(c.key, c.icon, c.label, c.sublabel, c.count))}
            </>
          )}

          {hasFilterActive && (
            <div className="px-4 pt-3">
              <button type="button" onClick={onResetFilters} className="nv-btn w-full">
                <RotateCcw className="!w-4 !h-4" />
                {T('Quitar filtros')}
              </button>
            </div>
          )}
          <p className="nv-hint px-4 pt-3">{T('Toca un rango para ver solo esas estaciones en el mapa.')}</p>
        </div>
      )}
    </div>
  );
};
