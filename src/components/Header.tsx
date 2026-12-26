import React, { useEffect, useRef } from 'react';
import { CloudRain, RefreshCw, MapPin, Navigation, Loader2 } from 'lucide-react';
import { SENSOR_TYPES, SensorTypeId, Station } from '../types/sab';
import { SABStats, formatTime24, isCurrentlyRaining } from '../utils/sabLogic';
import { rainStatusText } from '../utils/rainStatus';
import { assembleHead, touchedAt } from '../nova/kit';

export interface ClosestStationInfo {
  station: Station;
  distanceMeters: number;
  distanceFormatted: string;
  readingFormatted: string;
}

interface HeaderProps {
  currentSensorType: SensorTypeId;
  stats: SABStats;
  lastUpdated: Date | null;
  dataSource: 'live' | 'cache';
  isLoading: boolean;
  onRefresh: () => void;
  closestStationInfo: ClosestStationInfo | null;
  isLocatingGps: boolean;
  onTriggerGps: () => void;
  onSelectStation: (station: Station) => void;
}

/**
 * The head of the page, black over the map: what it is (a kicker), the page's name and a line saying what's there,
 * the refresh button opposite; then what matters right now, as readings on the ground (pills, no frames), the nearest
 * station's a button. When a tab opens, the head puts itself together, timed from the touch.
 */
export const Header: React.FC<HeaderProps> = ({
  currentSensorType,
  stats,
  lastUpdated,
  dataSource,
  isLoading,
  onRefresh,
  closestStationInfo,
  isLocatingGps,
  onTriggerGps,
  onSelectStation,
}) => {
  const type = SENSOR_TYPES.find((t) => t.id === currentSensorType) ?? SENSOR_TYPES[0];
  const head = useRef<HTMLElement>(null);
  useEffect(() => assembleHead(head.current, touchedAt()), [currentSensorType]);
  const raining = stats.activeRainingCount > 0;
  const nearest = closestStationInfo?.station ?? null;
  const nearestRaining = nearest ? isCurrentlyRaining(nearest) : false;

  const when = lastUpdated ? formatTime24(lastUpdated) : '';
  const line = [
    `${stats.totalStations} estaciones`,
    isLoading ? 'actualizando' : when ? (dataSource === 'cache' ? `guardado ${when}` : `en vivo ${when}`) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const nearestChip = (text: React.ReactNode, attention = false) =>
    nearest && (
      <button
        type="button"
        className="nv-chip"
        onClick={() => onSelectStation(nearest)}
        title={`Estación más cercana: ${nearest.ESTACION || 'Estación'} (${closestStationInfo!.distanceFormatted})`}
      >
        <Navigation />
        <span>{text}</span>
        {attention && <span className="nv-dot nv-attention" />}
      </button>
    );

  const locateChip = isLocatingGps ? (
    <span className="nv-chip" aria-live="polite">
      <Loader2 className="animate-spin" />
      <span>Ubicando</span>
    </span>
  ) : (
    <button type="button" className="nv-chip" onClick={onTriggerGps} title="Detectar la estación más cercana por GPS">
      <MapPin />
      <span>Cerca de mí</span>
    </button>
  );

  return (
    <header className="nv-bar nv-top relative z-30 select-none" ref={head}>
      <div className="nv-head">
        <div className="flex-1 min-w-0">
          <p className="nv-kicker">SAB · Bogotá</p>
          <h1 className="nv-title">{type.shortName}</h1>
          <p className="nv-sub truncate">{line}</p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="nv-btn nv-round"
          title="Actualizar los datos del SAB"
          aria-label="Actualizar"
        >
          <RefreshCw className={isLoading ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="flex items-center gap-2 px-[var(--page)] pt-4 pb-4 overflow-x-auto [scrollbar-width:none]">
        {currentSensorType === 5 && (
          <>
            <span
              className="nv-chip"
              title={`${stats.activeRainingCount} de ${stats.totalStations} estaciones reportando lluvia`}
            >
              <CloudRain />
              <span>
                <b>{stats.activeRainingCount}</b> con lluvia ahora
              </span>
              <span className={`nv-dot ${raining ? 'nv-attention' : ''}`} />
            </span>
            {nearest ? nearestChip(rainStatusText(nearest), nearestRaining) : locateChip}
          </>
        )}

        {currentSensorType === 1 && (
          <>
            {nearest
              ? nearestChip(<b>{Number(nearest.VALORLECTURA ?? 0).toFixed(1)} °C</b>)
              : locateChip}
            <span className="nv-chip">
              <span>
                Mín <b>{stats.minTemp}°</b> · Prom <b>{stats.averageTemp}°</b> · Máx <b>{stats.maxTemp}°</b>
              </span>
            </span>
          </>
        )}

        {currentSensorType === 2 && (
          <>
            {nearest
              ? nearestChip(<b>{Math.round(Number(nearest.VALORLECTURA ?? nearest.HUMEDAD ?? 0))}%</b>)
              : locateChip}
            <span className="nv-chip">
              <span>
                Mín <b>{stats.minHumidity}%</b> · Prom <b>{stats.averageHumidity}%</b> · Máx <b>{stats.maxHumidity}%</b>
              </span>
            </span>
          </>
        )}
      </div>
    </header>
  );
};
