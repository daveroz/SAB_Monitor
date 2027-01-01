import React, { useEffect, useRef, useState } from 'react';
import { SensorTypeId, Station } from '../types/sab';
import { formatReadingDateTime, isCurrentlyRaining } from '../utils/sabLogic';
import { figureOf, rangeOf } from '../utils/ranges';
import { fetchStationReadings } from '../services/sabApi';
import { halfHours, recent, type Moment } from '../utils/history';
import { Area, Columns, TONE } from '../nova/Chart';
import { Motion, rollIn, touchedAt } from '../nova/kit';
import { Figure } from '../nova/Figure';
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

  // its reading rolls in as it opens, beside its chart
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => Motion.at(touchedAt(), () => rollIn(box.current, 160, 740)), [sensor]);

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
    <div className="nv-block p-4" ref={box}>
      <h2 className="text-[16px] leading-[1.25] text-[var(--ink)]">{station.ESTACION || T('Estación {id}', { id: station.IDESTACION || sensor })}</h2>
      <p className="flex items-baseline gap-2 mt-1">
        <Figure className="text-[34px] !tracking-[-0.02em]">
          {figure == null ? '--' : isRain ? figure.toFixed(1) : isTemp ? `${figure.toFixed(1)}°` : `${Math.round(figure)}%`}
        </Figure>
        <span className="nv-sub">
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
          <span key={name} className="flex-auto min-w-0">
            <span className="nv-label block truncate">{name}</span>
            <span className="nv-fig nv-read block text-[16px] mt-1 truncate !leading-[1.2]">{v}</span>
          </span>
        ))}
      </div>
    </div>
  );
};
