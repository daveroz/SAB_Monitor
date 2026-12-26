import React, { useEffect, useState } from 'react';
import { X, Clock, Mountain, Cpu, Droplet, MapPin, Activity, Gauge } from 'lucide-react';
import { Station, SensorTypeId } from '../types/sab';
import {
  formatReadingDateTime,
  classifyRainfall,
  classifyTemperature,
  classifyHumidity,
  isCurrentlyRaining,
} from '../utils/sabLogic';
import { fetchStationReadings } from '../services/sabApi';
import { halfHours, recent, type Moment } from '../utils/history';
import { Area, Columns, TONE } from '../nova/Chart';
import { T } from '../i18n';

interface StationDetailsModalProps {
  station: Station | null;
  currentSensorType?: SensorTypeId;
  onClose: () => void;
}

export const StationDetailsModal: React.FC<StationDetailsModalProps> = ({
  station,
  currentSensorType = 5,
  onClose,
}) => {
  // The last six hours, asked for as the card opens. null while it's on its way, 'none' when the SAB has or gives nothing.
  const sensor = station?.IDSENSOR;
  const [history, setHistory] = useState<Moment[] | 'none' | null>(null);
  useEffect(() => {
    setHistory(null);
    if (sensor == null) return;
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

  if (!station) return null;

  const { date, time } = formatReadingDateTime(station.FECHALECTURA);

  const isTemp = currentSensorType === 1;
  const isHum = currentSensorType === 2;
  const isRain = !isTemp && !isHum;

  const rainingNow = isCurrentlyRaining(station);
  const rainCategory = classifyRainfall(station.ACUMULADODIA);
  const tempCategory = classifyTemperature(Number(station.VALORLECTURA));
  const humCategory = classifyHumidity(Number(station.VALORLECTURA ?? station.HUMEDAD));

  const stationId = station.IDESTACION || station.IDSENSOR;
  const stationName = station.ESTACION || T('Estación {id}', { id: stationId });
  const localidad = station.LOCALIDAD || 'Bogotá D.C.';
  const lat = station.LATITUD != null ? Number(station.LATITUD).toFixed(5) : '--';
  const lng = station.LONGITUD != null ? Number(station.LONGITUD).toFixed(5) : '--';
  const altitud = station.ALTITUD || '2600';
  const tecnologia = station.TIPOTECNOLOGIA || 'Campbell Scientific';
  const tipoSensor = station.TIPOSENSOR || 'IDIGER';

  const num = (v: unknown) => (v == null || v === '' ? null : Number(v));
  const figure = num(isRain ? station.ACUMULADODIA ?? 0 : isTemp ? station.VALORLECTURA : station.VALORLECTURA ?? station.HUMEDAD);
  const unit = isRain ? 'mm' : isTemp ? '°C' : '%';
  const category = isRain ? rainCategory : isTemp ? tempCategory : humCategory;
  /** A reading with its unit, or "--" when there is none. */
  const reading = (v: number | null, places: number, unit: string) => (v == null || !isFinite(v) ? '--' : `${v.toFixed(places)} ${unit}`);
  /** The station's state: a square dot (clay while it rains, sage otherwise) and its word. */
  const state = (word: string, attention: boolean) => (
    <span className="inline-flex items-center gap-2">
      <span className={`nv-dot ${attention ? 'nv-attention' : ''}`} />
      {word}
    </span>
  );

  const row = (Icon: React.ComponentType<{ className?: string }>, name: string, value: React.ReactNode, detail?: string) => (
    <div className="nv-row">
      <Icon />
      <span className="nv-words">
        <span className="nv-name block">{T(name)}</span>
        {detail && <span className="nv-detail block truncate">{detail}</span>}
      </span>
      <span className="nv-value">{value}</span>
    </div>
  );

  return (
    <div className="nv-layer animate-fade-in" onClick={onClose}>
      <div className="nv-dialog !p-0" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={stationName}>
        {/* The head on the tab's light: where the station is, its name, its reading and what that means */}
        <div className={`nv-lead nv-${TONE[currentSensorType]} px-4 pt-3.5 pb-3.5`}>
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <p className="nv-label truncate">
                {localidad} · IDIGER {stationId}
              </p>
              <h2 className="nv-title nv-sm !text-[16px] !leading-[1.2] mt-2">{stationName}</h2>
            </div>
            <button type="button" onClick={onClose} className="nv-btn nv-round !w-9 !h-9 !min-h-9" title={T('Cerrar ventana')} aria-label={T('Cerrar')}>
              <X />
            </button>
          </div>
          <p className="flex items-baseline gap-2 mt-3.5">
            <span className="nv-fig text-[30px]">{figure == null || !isFinite(figure) ? '--' : figure.toFixed(isHum ? 0 : 1)}</span>
            <span className="nv-unit text-[15px]">{unit}</span>
            <span className="nv-detail text-[14px] truncate ml-1">{isRain ? T('de lluvia hoy') : isTemp ? T('de temperatura') : T('de humedad')}</span>
          </p>
        </div>

        <div className="px-4 pb-4">
        <p className="nv-section pt-6 pb-1">{T('Últimas 6 horas')}</p>
        <p className="nv-hint">{isRain ? T('Lluvia cada media hora') : T('Cada lectura de la estación')}</p>
        <div className="mt-4 min-h-[84px]">
          {history === null ? (
            <p className="nv-hint pt-8 text-center">{T('Cargando las lecturas')}</p>
          ) : history === 'none' ? (
            <p className="nv-hint pt-8 text-center">{T('El SAB no tiene o no entregó las lecturas de esta estación.')}</p>
          ) : !isRain ? (
            <Area points={history} tone={TONE[currentSensorType]} say={(v) => (isTemp ? `${v.toFixed(1)}°` : `${Math.round(v)}%`)} label={T('Las últimas 6 horas')} />
          ) : history.some((m) => m.value > 0) ? (
            <Columns points={halfHours(history)} tone="navy" say={(v) => `${v.toFixed(1)} mm`} label={T('Lluvia de las últimas 6 horas, cada media hora')} />
          ) : (
            <p className="nv-hint pt-8 text-center">{T('Sin lluvia en las últimas 6 horas.')}</p>
          )}
        </div>

        <p className="nv-section pt-7 pb-3">{T('Estación')}</p>
        <div className="nv-inset">
          {isRain && row(Droplet, 'Ahora', reading(num(station.VALORLECTURA ?? 0), 1, 'mm'), T('La última lectura'))}
          {row(Activity, 'Estado', isRain ? state(rainingNow ? T('Lloviendo') : T('Sin lluvia'), rainingNow) : state(T('En línea'), false))}
          {row(Gauge, 'Categoría', T(category.label), category.rangeLabel)}
          {row(Mountain, 'Altitud', T('{n} msnm', { n: altitud }), T('Sabana de Bogotá'))}
          {row(MapPin, 'Coordenadas', `${lat}, ${lng}`, 'WGS84')}
          {row(Cpu, 'Tecnología', <span className="block max-w-[150px] truncate">{tecnologia}</span>, T('Sensor {kind}', { kind: T(tipoSensor) }))}
          {row(Clock, 'Último reporte', time, date)}
        </div>
        <p className="nv-hint px-0.5 pt-3">
          {T('Estación telemétrica oficial del SAB, el Sistema de Alerta de Bogotá (IDIGER).')}
        </p>
        </div>
      </div>
    </div>
  );
};
