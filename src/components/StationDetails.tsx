import React, { useEffect, useState } from 'react';
import { SensorTypeId, Station } from '../types/sab';
import { formatReadingDateTime, isCurrentlyRaining } from '../utils/sabLogic';
import { figureOf, rangeOf } from '../utils/ranges';
import { fetchStationReadings } from '../services/sabApi';
import { halfHours, recent, type Moment } from '../utils/history';
import { Area, Columns, TONE } from '../nova/Chart';
import { T } from '../i18n';

interface StationDetailsProps {
  station: Station;
  currentSensorType: SensorTypeId;
}

/** The station you tapped, on a card in the foot: its name, its reading, its last six hours, and what it is. Where it is, is said
 *  on the line over it (FootPanel). */
export const StationDetails: React.FC<StationDetailsProps> = ({ station, currentSensorType }) => {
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
    <div className="nv-block px-4 pt-3.5 pb-4">
      <h2 className="text-[16px] leading-[1.2] text-[var(--ink)]">{station.ESTACION || T('Estación {id}', { id: station.IDESTACION || sensor })}</h2>
      <p className="flex items-baseline gap-2.5 mt-2.5">
        <span className="nv-fig text-[34px]">
          {figure == null ? '--' : isRain ? figure.toFixed(1) : isTemp ? `${figure.toFixed(1)}°` : `${Math.round(figure)}%`}
        </span>
        <span className="text-[14px] text-[var(--soft)]">
          {isRain ? `${T('mm hoy')} · ${raining ? T('lloviendo ahora') : T('ahora sin lluvia')}` : range ? T(range.name) : T('Sin lectura')}
          {raining && <span className="nv-dot nv-attention inline-block ml-2 align-middle" />}
        </span>
      </p>

      <div className="mt-3 min-h-[128px] flex flex-col justify-center" aria-live="polite">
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
            <span className="nv-label block !text-[11px] truncate">{name}</span>
            <span className="nv-fig block text-[16px] mt-1.5 truncate !leading-[1.2]">{v}</span>
          </span>
        ))}
      </div>
    </div>
  );
};
