import React, { useEffect, useRef } from 'react';
import { RefreshCw } from 'lucide-react';
import { SENSOR_TYPES, SensorTypeId, Station } from '../types/sab';
import { SABStats, formatTime24 } from '../utils/sabLogic';
import { assembleHead, touchedAt } from '../nova/kit';
import { T } from '../i18n';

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
  /** Given the place beside the title, where the map puts the radar's switch on rain. */
  besideRef: (place: HTMLDivElement | null) => void;
}

/**
 * The head of the page, over the map, which fades to black under it: what it is (a kicker), the page's name and a line saying what's there,
 * the refresh button opposite. What
 * matters right now is on the card at the foot of the map (FootPanel), so the map has the room. When a tab opens,
 * the head puts itself together, timed from the touch.
 */
export const Header: React.FC<HeaderProps> = ({
  currentSensorType,
  stats,
  lastUpdated,
  dataSource,
  isLoading,
  onRefresh,
  besideRef,
}) => {
  const type = SENSOR_TYPES.find((t) => t.id === currentSensorType) ?? SENSOR_TYPES[0];
  const head = useRef<HTMLElement>(null);
  useEffect(() => assembleHead(head.current, touchedAt()), [currentSensorType]);
  const when = lastUpdated ? formatTime24(lastUpdated) : '';
  const line = [
    T('{n} estaciones', { n: stats.totalStations }),
    isLoading ? T('actualizando') : when ? (dataSource === 'cache' ? T('guardado {time}', { time: when }) : T('en vivo {time}', { time: when })) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <header className="absolute top-0 left-0 right-0 z-30 select-none pointer-events-none" ref={head}>
      <div className="nv-head pb-4">
        <div className="flex-1 min-w-0">
          <p className="nv-kicker">SAB · Bogotá</p>
          <div className="nv-titled">
            <h1 className="nv-title">{T(type.shortName)}</h1>
            <div className="nv-beside" ref={besideRef} />
          </div>
          <p className="nv-sub truncate">{line}</p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="nv-btn nv-round pointer-events-auto"
          title={T('Actualizar los datos del SAB')}
          aria-label={T('Actualizar')}
        >
          <RefreshCw className={isLoading ? 'animate-spin' : ''} />
        </button>
      </div>
    </header>
  );
};
