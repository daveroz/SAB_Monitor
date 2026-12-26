import { Station, ReadingItem } from '../types/sab';
import { SENSOR_FALLBACK_MAP } from '../data/fallbackSensors';
import { LOCALIDADES_BOGOTA_GEOJSON } from '../data/localidadesBogota';

/**
 * Fetch stations for a given sensor type with guaranteed bundled fallback
 */
export async function fetchStations(sensorTypeId: number = 5): Promise<{
  stations: Station[];
  source: 'live' | 'cache';
  timestamp: Date;
}> {
  // Candidate endpoints: First try local Vite proxy (immune to CORS), then direct government URL
  const candidateUrls = [
    `https://app.sab.gov.co/sab/ServletTipoSensores?idtiposensor=${sensorTypeId}`,
  ];

  for (const url of candidateUrls) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data?.TipoSensores) && data.TipoSensores.length > 0) {
          return {
            stations: data.TipoSensores,
            source: 'live',
            timestamp: new Date(),
          };
        }
      }
    } catch {
      // Continue to next candidate or fallback
    }
  }

  // Bundled fallback data: immediate, deterministic, and immune to fetch errors
  const fallbackList = SENSOR_FALLBACK_MAP[sensorTypeId] || SENSOR_FALLBACK_MAP[5] || [];
  return {
    stations: fallbackList,
    source: 'cache',
    timestamp: new Date(),
  };
}

/**
 * A station's readings of the last hours, as the SAB has them. Empty when it has none; throws when it doesn't answer:
 * a chart only ever shows real readings.
 */
export async function fetchStationReadings(idsensor: number, signal?: AbortSignal): Promise<ReadingItem[]> {
  const controller = new AbortController();
  const stop = () => controller.abort();
  const timer = setTimeout(stop, 9000);
  signal?.addEventListener('abort', stop);
  try {
    const response = await fetch('https://app.sab.gov.co/sab/ServletLecturas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({ idsensor: String(idsensor) }).toString(),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    return Array.isArray(data?.Lecturas) ? data.Lecturas : [];
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

/**
 * Fetch Bogotá Localidades GeoJSON polygon data
 */
export async function fetchLocalidadesGeoJson(): Promise<any> {
  return LOCALIDADES_BOGOTA_GEOJSON;
}
