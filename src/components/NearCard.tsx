import React, { useEffect } from 'react';
import { Loader2, MapPin, Navigation } from 'lucide-react';
import { SensorTypeId, Station } from '../types/sab';
import { SABStats, formatTime24, isCurrentlyRaining } from '../utils/sabLogic';
import { rainStatusText } from '../utils/rainStatus';
import { figureOf, named, rangeOf, said } from '../utils/ranges';
import { assembleHead, touchedAt } from '../nova/kit';
import { T } from '../i18n';

interface NearCardProps {
  currentSensorType: SensorTypeId;
  stats: SABStats;
  lastUpdated: Date | null;
  dataSource: 'live' | 'cache';
  isLoading: boolean;
  /** The station nearest to you, once the phone has said where you are, and how far it is. */
  nearest: Station | null;
  nearestDistance?: string;
  isLocatingGps: boolean;
  onTriggerGps: () => void;
  onSelectStation: (station: Station) => void;
  cardRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * The card on the map, right under the phone's clock (no page has a title): what the station nearest to you says now,
 * and under it the city's figures. Tap it to open that station; without your location, to find it. When a tab opens
 * it puts itself together, timed from the touch.
 */
export const NearCard: React.FC<NearCardProps> = ({
  currentSensorType,
  stats,
  lastUpdated,
  dataSource,
  isLoading,
  nearest,
  nearestDistance,
  isLocatingGps,
  onTriggerGps,
  onSelectStation,
  cardRef,
}) => {
  const isRain = currentSensorType === 5;
  useEffect(() => assembleHead(cardRef.current, touchedAt()), [currentSensorType, cardRef]);

  const time = lastUpdated ? formatTime24(lastUpdated) : '';
  const when = isLoading ? T('actualizando') : !time ? '' : dataSource === 'cache' ? T('guardado {time}', { time }) : T('en vivo {time}', { time });

  /** What the nearest station says: its rain now in a word, its temperature or its humidity. */
  const near = (() => {
    if (!nearest) return null;
    if (!isRain) return said(figureOf(nearest, currentSensorType), currentSensorType);
    const word = rainStatusText(nearest).replace(/^Lluvia /, '');
    return T(word.charAt(0).toUpperCase() + word.slice(1));
  })();
  const range = nearest && !isRain ? rangeOf(nearest, currentSensorType) : null;
  const beside = [range && T(range.name), nearest && nearestDistance && T('a {km}', { km: nearestDistance })].filter(Boolean).join(' · ');

  /** The city's figures. */
  const figures: Array<[string, string]> =
    currentSensorType === 1
      ? [['Prom.', `${stats.averageTemp}°`], ['Mín.', `${stats.minTemp}°`], ['Máx.', `${stats.maxTemp}°`]]
      : currentSensorType === 2
      ? [['Prom.', `${stats.averageHumidity}%`], ['Mín.', `${stats.minHumidity}%`], ['Máx.', `${stats.maxHumidity}%`]]
      : [['Con lluvia', String(stats.activeRainingCount)], ['Máx. hoy', `${stats.maxRainfall} mm`]];

  return (
    <div className="nv-card nv-top z-30 select-none" ref={cardRef}>
      <button
        type="button"
        className="nv-near"
        disabled={isLocatingGps && !nearest}
        onClick={() => (nearest ? onSelectStation(nearest) : onTriggerGps())}
        title={nearest ? T('Estación más cercana: {name} ({distance})', { name: nearest.ESTACION || T('Estación'), distance: nearestDistance ?? '' }) : T('Detectar la estación más cercana por GPS')}
      >
        <span>
          <span className="nv-label truncate">
            {nearest ? <Navigation /> : isLocatingGps ? <Loader2 className="animate-spin" /> : <MapPin />}
            {[T('Cerca'), nearest && named(nearest.LOCALIDAD || 'Bogotá')].filter(Boolean).join(' · ')}
          </span>
          <span className="nv-aside nv-when">{when}</span>
        </span>
        <span>
          <span className="nv-fig">
            {near ?? (isLocatingGps ? T('Ubicando') : T('Ubicar'))}
            {isRain && nearest && isCurrentlyRaining(nearest) && <span className="nv-dot nv-attention inline-block ml-2.5 align-middle" />}
          </span>
          <span className="nv-aside">{beside}</span>
        </span>
      </button>
      <div className="nv-cells">
        {figures.map(([name, v]) => (
          <span key={name}>
            <span className="nv-label">{T(name)}</span>
            <span className="nv-fig">{v}</span>
          </span>
        ))}
      </div>
    </div>
  );
};
