import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { SensorTypeId, Station } from '../types/sab';
import { formatReadingDateTime, isCurrentlyRaining } from '../utils/sabLogic';
import { figureOf, named, rangeOf } from '../utils/ranges';
import { fetchStationReadings } from '../services/sabApi';
import { halfHours, recent, type Moment } from '../utils/history';
import { Area, Columns, TONE } from '../nova/Chart';
import { T } from '../i18n';

interface StationDetailsProps {
  station: Station;
  currentSensorType: SensorTypeId;
  /** How far it is from you, "3.9 km", once the phone has said where you are. */
  distance?: string;
  onClose: () => void;
}

/** The station you tapped, under the bar at the foot of the map: where it is, its reading, its last six hours, and
 *  what it is. */
export const StationDetails: React.FC<StationDetailsProps> = ({ station, currentSensorType, distance, onClose }) => {
  // The last six hours, asked for as it opens. null while they're on their way, 'none' when the SAB has or gives nothing.
  const sensor = station.IDSENSOR;
  const [history, setHistory] = useState<Moment[] | 'none' | null>(null);
  useEffect(() => {
    setHistory(null);
    const gone = new AbortController();
    fetchStationReadings(sensor, gone.signal)
      .then((list) => {
        const got = recent(list);
        if (!gone.signal.aborted) setHistory(got.length > 1 ? got : 'none');
      })
      .catch(() => {
        if (!gone.signal.aborted) setHistory('none');
      });
    return () => gone.abort();
  }, [sensor]);

  const isTemp = currentSensorType === 1;
  const isRain = currentSensorType === 5;
  const raining = isRain && isCurrentlyRaining(station);
  const figure = figureOf(station, currentSensorType);
  const range = rangeOf(station, currentSensorType);
  const { date, time } = formatReadingDateTime(station.FECHALECTURA);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
  const facts: Array<[string, string]> = [
    [T('Altitud'), station.ALTITUD ? T('{n} m', { n: station.ALTITUD }) : '--'],
    [T('Reporte'), time && date === today ? time : date],
    [T('Tecnología'), station.TIPOTECNOLOGIA || '--'],
  ];

  return (
    <div className="px-[var(--page)] pt-4 pb-5">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <p className="nv-label truncate">
            {[named(station.LOCALIDAD || 'Bogotá'), distance && T('a {km}', { km: distance })].filter(Boolean).join(' · ')}
          </p>
          <h2 className="nv-title nv-sm !text-[17px] !leading-[1.15] mt-2">{station.ESTACION || T('Estación {id}', { id: station.IDESTACION || sensor })}</h2>
        </div>
        <button type="button" onClick={onClose} className="nv-btn nv-round !w-9 !h-9 !min-h-9" title={T('Cerrar')} aria-label={T('Cerrar')}>
          <X />
        </button>
      </div>
      <p className="flex items-baseline gap-2.5 mt-2.5">
        <span className="nv-fig text-[36px]">
          {figure == null ? '--' : isRain ? figure.toFixed(1) : isTemp ? `${figure.toFixed(1)}°` : `${Math.round(figure)}%`}
        </span>
        <span className="text-[14px] text-[var(--soft)]">
          {isRain ? `${T('mm hoy')} · ${raining ? T('lloviendo ahora') : T('ahora sin lluvia')}` : range ? T(range.name) : T('Sin lectura')}
          {raining && <span className="nv-dot nv-attention inline-block ml-2 align-middle" />}
        </span>
      </p>

      <div className="mt-2.5 min-h-[128px] flex flex-col justify-center" aria-live="polite">
        {history === null ? (
          <p className="nv-hint text-center">{T('Cargando las lecturas')}</p>
        ) : history === 'none' ? (
          <p className="nv-hint text-center">{T('El SAB no tiene o no entregó las lecturas de esta estación.')}</p>
        ) : !isRain ? (
          <Area points={history} tone={TONE[currentSensorType]} say={(v) => (isTemp ? `${v.toFixed(1)}°` : `${Math.round(v)}%`)} label={T('Las últimas 6 horas')} />
        ) : history.some((m) => m.value > 0) ? (
          <Columns points={halfHours(history)} tone="navy" say={(v) => `${v.toFixed(1)} mm`} label={T('Lluvia de las últimas 6 horas, cada media hora')} />
        ) : (
          <p className="nv-hint text-center">{T('Sin lluvia en las últimas 6 horas.')}</p>
        )}
      </div>

      <div className="flex gap-3 mt-3">
        {facts.map(([name, v]) => (
          <span key={name} className="flex-1 min-w-0">
            <span className="nv-label block !text-[10.5px] truncate">{name}</span>
            <span className="nv-fig block text-[15px] mt-1.5 truncate !leading-[1.2]">{v}</span>
          </span>
        ))}
      </div>
    </div>
  );
};
