import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Check, RotateCcw } from 'lucide-react';
import {
  SABStats,
  RainCategoryKey,
  TempCategoryKey,
  HumidityCategoryKey,
  HUMIDITY_CATEGORIES,
} from '../utils/sabLogic';
import { SensorTypeId } from '../types/sab';
import { Motion, touchedAt } from '../nova/kit';
import { TONE } from '../nova/Chart';

interface StationLegendTableProps {
  currentSensorType: SensorTypeId;
  stats: SABStats;
  selectedCategory: string;
  onSelectCategory: (categoryKey: string) => void;
  onlyRaining: boolean;
  onToggleOnlyRaining: () => void;
  onResetFilters: () => void;
}

export const StationLegendTable: React.FC<StationLegendTableProps> = ({
  currentSensorType,
  stats,
  selectedCategory,
  onSelectCategory,
  onlyRaining,
  onToggleOnlyRaining,
  onResetFilters,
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
      icon: '/sab-assets/TrianguloGris.png',
      count: stats.noneCount,
      color: '#6b7280',
    },
    {
      key: 'low',
      label: 'Bajos',
      sublabel: '0.1 a 10 mm',
      icon: '/sab-assets/TrianguloAzul.png',
      count: stats.lowCount,
      color: '#2563eb',
    },
    {
      key: 'moderate',
      label: 'Moderados',
      sublabel: '10.1 a 30 mm',
      icon: '/sab-assets/TrianguloVerde.png',
      count: stats.moderateCount,
      color: '#16a34a',
    },
    {
      key: 'high',
      label: 'Altos',
      sublabel: '30.1 a 50 mm',
      icon: '/sab-assets/TrianguloNaranja.png',
      count: stats.highCount,
      color: '#ea580c',
    },
    {
      key: 'very_high',
      label: 'Muy altos',
      sublabel: 'Más de 50 mm',
      icon: '/sab-assets/TrainguloMorado.png',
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
    { key: 't1', label: 'Helada / Muy Frío', range: '-2°C - 2°C', icon: '/sab-assets/11.png', count: stats.tempCategoryCounts?.t1 || 0, color: '#1e3a8a' },
    { key: 't2', label: 'Frío Intenso', range: '2.1°C - 6°C', icon: '/sab-assets/12.png', count: stats.tempCategoryCounts?.t2 || 0, color: '#2563eb' },
    { key: 't3', label: 'Frío Moderado', range: '6.1°C - 10°C', icon: '/sab-assets/13.png', count: stats.tempCategoryCounts?.t3 || 0, color: '#0284c7' },
    { key: 't4', label: 'Templado Frío', range: '10.1°C - 14°C', icon: '/sab-assets/14.png', count: stats.tempCategoryCounts?.t4 || 0, color: '#0d9488' },
    { key: 't5', label: 'Templado', range: '14.1°C - 18°C', icon: '/sab-assets/15.png', count: stats.tempCategoryCounts?.t5 || 0, color: '#16a34a' },
    { key: 't6', label: 'Cálido', range: '18.1°C - 22°C', icon: '/sab-assets/16.png', count: stats.tempCategoryCounts?.t6 || 0, color: '#ea580c' },
    { key: 't7', label: 'Muy Cálido', range: '22.1°C - 26°C+', icon: '/sab-assets/17.png', count: stats.tempCategoryCounts?.t7 || 0, color: '#dc2626' },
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
          <span className="nv-name block">{name}</span>
          <span className="nv-detail block">{detail}</span>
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

  /** The figure on the light: today's most rain and where, or the city's average. */
  const [label, value, unit, detail] =
    currentSensorType === 1
      ? ['Promedio en Bogotá', String(stats.averageTemp), '°C', `${stats.totalStations} estaciones`]
      : currentSensorType === 2
      ? ['Promedio en Bogotá', String(stats.averageHumidity), '%', `${stats.totalStations} estaciones`]
      : ['Donde más ha llovido hoy', String(stats.maxRainfall), 'mm', stats.maxRainStation ? named(stats.maxRainStation.LOCALIDAD || 'Bogotá') : `${stats.totalStations} estaciones`];

  /** Lowest and highest, side by side under the average, each with where. */
  const extremes = (u: string, min: React.ReactNode, max: React.ReactNode, minAt?: string, maxAt?: string) => (
    <div className="grid grid-cols-2 border-b border-[var(--div)]">
      {[
        ['Mínima', min, minAt || 'Bogotá'],
        ['Máxima', max, maxAt || 'Bogotá'],
      ].map(([name, v, where], i) => (
        <div key={i} className={`min-w-0 px-4 py-3.5 ${i ? 'border-l border-[var(--div)]' : ''}`}>
          <div className="nv-label">{name}</div>
          <div className="nv-fig text-[20px] mt-2.5">
            {v}
            <span className="text-[14px] text-[var(--soft)] ml-0.5">{u}</span>
          </div>
          <div className="nv-hint truncate mt-1.5">{named(String(where))}</div>
        </div>
      ))}
    </div>
  );

  return (
    <div className={`nv-card select-none overflow-hidden nv-${tone}`} ref={card}>
      {/* The head, on the tab's light: tap to open or close the legend */}
      <button
        type="button"
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="nv-lead w-full flex items-end gap-3 px-4 pt-3.5 pb-3.5 text-left"
        title={isCollapsed ? 'Expandir leyenda' : 'Colapsar leyenda'}
        aria-expanded={!isCollapsed}
      >
        <span className="flex-1 min-w-0">
          <span className="nv-label block">{label}</span>
          <span className="flex items-baseline gap-2 mt-2.5">
            <span className="nv-fig text-[30px]">{value}</span>
            <span className="nv-unit text-[15px]">{unit}</span>
            <span className="nv-detail text-[14px] truncate ml-1">{detail}</span>
          </span>
        </span>
        {hasFilterActive && <span className="nv-tag">Filtro</span>}
        {isCollapsed ? <ChevronUp className="w-5 h-5 shrink-0" /> : <ChevronDown className="w-5 h-5 shrink-0" />}
      </button>

      {!isCollapsed && (
        <div className="max-h-[min(52vh,calc(100vh-378px))] overflow-y-auto pb-3 nv-page-in">
          {currentSensorType === 1 && (
            <>
              {extremes('°', stats.minTemp, stats.maxTemp, stats.minTempStation?.LOCALIDAD, stats.maxTempStation?.LOCALIDAD)}
              <p className="nv-section px-4 pt-6 pb-1">Estaciones por rango</p>
              {tempCategories.map((c) => rangeRow(c.key, c.icon, c.range.replace(/°C/g, '°').replace(' - ', ' a '), c.label, c.count))}
            </>
          )}

          {currentSensorType === 2 && (
            <>
              {extremes('%', stats.minHumidity, stats.maxHumidity, stats.minHumidityStation?.LOCALIDAD, stats.maxHumidityStation?.LOCALIDAD)}
              <p className="nv-section px-4 pt-6 pb-1">Estaciones por rango</p>
              {humidityCategories.map((c) => rangeRow(c.key, c.icon, c.range.replace(' - ', ' a '), c.label, c.count))}
            </>
          )}

          {currentSensorType === 5 && (
            <>
              <p className="nv-section px-4 pt-5 pb-1">Ahora</p>
              <button
                type="button"
                onClick={onToggleOnlyRaining}
                className={`nv-row ${onlyRaining ? 'nv-chosen' : ''}`}
                aria-pressed={onlyRaining}
              >
                <img
                  src="/sab-assets/TrianguloAzul.png"
                  alt=""
                  className={`w-[18px] h-[18px] shrink-0 ${stats.activeRainingCount > 0 ? 'animate-blink' : ''}`}
                />
                <span className="nv-words">
                  <span className="nv-name block">Lloviendo ahora</span>
                  <span className="nv-detail block">
                    {stats.activeRainingCount > 0
                      ? `${stats.activeRainingCount} registrando lluvia en este momento`
                      : 'Ninguna estación registra lluvia en este minuto'}
                  </span>
                </span>
                <span className="nv-value">{stats.activeRainingCount}</span>
                <span className={`nv-dot ${stats.activeRainingCount > 0 ? 'nv-attention' : ''}`} />
                {onlyRaining && <Check className="w-[18px] h-[18px] text-[var(--light-key)] shrink-0" />}
              </button>
              <p className="nv-section px-4 pt-8 pb-1">Estaciones por lluvia de hoy</p>
              {rainCategories.map((c) => rangeRow(c.key, c.icon, c.label, c.sublabel, c.count))}
            </>
          )}

          {hasFilterActive && (
            <div className="px-4 pt-3">
              <button type="button" onClick={onResetFilters} className="nv-btn w-full">
                <RotateCcw className="!w-4 !h-4" />
                Quitar filtros
              </button>
            </div>
          )}
          <p className="nv-hint px-4 pt-3">Toca un rango para ver solo esas estaciones en el mapa.</p>
        </div>
      )}
    </div>
  );
};
