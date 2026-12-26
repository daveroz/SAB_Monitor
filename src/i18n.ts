/**
 * The app's words in Spanish and English. The language follows the phone: the Android app passes on its own language
 * (which can be set apart from the phone's on Android 13 and later, Lang.java), a browser its first one. Spanish of any
 * region gets Spanish, everything else English. There is no switch.
 *
 *   T('Actualizar')                  the phrase in the current language (the Spanish is the key)
 *   T('{n} estaciones', { n: 71 })   with its blanks filled in
 *
 * What the SAB sends (stations, localities, technologies) stays as it comes. src/i18n.test.ts checks that every
 * phrase has its English, with the same blanks.
 */
export const EN: Record<string, string> = {
  // the tabs and the head
  'Lluvias': 'Rain',
  'Temperatura': 'Temperature',
  'Humedad': 'Humidity',
  'Variables': 'Readings',
  '{n} estaciones': '{n} stations',
  'actualizando': 'updating',
  'guardado {time}': 'saved {time}',
  'en vivo {time}': 'live {time}',
  'Actualizar': 'Refresh',
  'Actualizar los datos del SAB': 'Refresh the SAB data',

  // the card at the foot of the map
  'Cerca': 'Nearby',
  'Ubicar': 'Locate',
  'Ubicando': 'Locating',
  'Prom.': 'Avg.',
  'Mín.': 'Min.',
  'Máx.': 'Max.',
  'Con lluvia': 'Raining',
  'Máx. hoy': 'Max. today',
  'Mínima': 'Lowest',
  'Máxima': 'Highest',
  'Donde más ha llovido': 'Most rain today',
  'Estación más cercana: {name} ({distance})': 'Nearest station: {name} ({distance})',
  'Detectar la estación más cercana por GPS': 'Find the nearest station by GPS',
  'Expandir leyenda': 'Open the legend',
  'Colapsar leyenda': 'Close the legend',
  'Quitar el filtro': 'Clear the filter',
  'Quitar filtros': 'Clear filters',
  'Solo: {what}': 'Only: {what}',
  'Ahora': 'Now',
  'Lloviendo ahora': 'Raining now',
  '{n} registrando lluvia en este momento': '{n} recording rain right now',
  'Ninguna estación registra lluvia en este minuto': 'No station is recording rain right now',
  'Estaciones por lluvia de hoy': "Stations by today's rain",
  'Estaciones por rango': 'Stations by range',
  'Toca un rango para ver solo esas estaciones en el mapa.': 'Tap a range to see only those stations on the map.',

  // the nearest station's rain, in a word
  'Sin lluvia': 'No rain',
  'Leve': 'Light',
  'Moderada': 'Moderate',
  'Fuerte': 'Heavy',
  'Muy fuerte': 'Very heavy',

  // the ranges
  ' a ': ' to ',
  'Bajos': 'Low',
  'Moderados': 'Moderate',
  'Altos': 'High',
  'Muy altos': 'Very high',
  '0.1 a 10 mm': '0.1 to 10 mm',
  '10.1 a 30 mm': '10.1 to 30 mm',
  '30.1 a 50 mm': '30.1 to 50 mm',
  'Más de 50 mm': 'Over 50 mm',
  'Sin Lluvias': 'No rain',
  'Acumulados Bajos': 'Low total',
  'Acumulados Moderados': 'Moderate total',
  'Acumulados Altos': 'High total',
  'Acumulados Muy Altos': 'Very high total',
  'Helada / Muy Frío': 'Frost / Very cold',
  'Frío Intenso': 'Cold',
  'Frío Moderado': 'Chilly',
  'Templado Frío': 'Cool',
  'Templado': 'Mild',
  'Cálido': 'Warm',
  'Muy Cálido': 'Very warm',
  'Baja / Aire Seco': 'Low / Dry air',
  'Óptima / Confort': 'Comfortable',
  'Húmedo': 'Humid',
  'Muy Húmedo / Saturado': 'Very humid / Saturated',

  // a station's card
  'Estación': 'Station',
  'Estación {id}': 'Station {id}',
  'Cerrar': 'Close',
  'Cerrar ventana': 'Close',
  'de lluvia hoy': 'of rain today',
  'de temperatura': 'temperature',
  'de humedad': 'humidity',
  'Últimas 6 horas': 'Last 6 hours',
  'Las últimas 6 horas': 'The last 6 hours',
  'Lluvia de las últimas 6 horas, cada media hora': 'Rain over the last 6 hours, by the half hour',
  'Lluvia cada media hora': 'Rain by the half hour',
  'Cada lectura de la estación': 'Every reading of the station',
  'Cargando las lecturas': 'Loading the readings',
  'El SAB no tiene o no entregó las lecturas de esta estación.': "The SAB doesn't have or didn't send this station's readings.",
  'Sin lluvia en las últimas 6 horas.': 'No rain in the last 6 hours.',
  'La última lectura': 'The latest reading',
  'Estado': 'Status',
  'Lloviendo': 'Raining',
  'En línea': 'Online',
  'Categoría': 'Category',
  'Altitud': 'Altitude',
  '{n} msnm': '{n} m',
  'Sabana de Bogotá': 'Above sea level',
  'Coordenadas': 'Coordinates',
  'Tecnología': 'Technology',
  'Sensor {kind}': 'Sensor: {kind}',
  'Pluviometro': 'Rain gauge', // what the SAB calls its rain sensors; the other two are above
  'Último reporte': 'Last report',
  'Estación telemétrica oficial del SAB, el Sistema de Alerta de Bogotá (IDIGER).':
    "An official telemetry station of the SAB, Bogotá's alert system (IDIGER).",

  // the map
  'Mapa de Bogotá': 'Map of Bogotá',
  'Cambiar mapa base': 'Change the base map',
  'Mi ubicación GPS actual': 'My current GPS location',
  'Obtener mi ubicación GPS': 'Get my GPS location',
  'Centrar en Bogotá': 'Center on Bogotá',
  'Ajustes de Radar Meteorológico': 'Weather radar settings',
  'Ajustes del radar': 'Radar settings',
  'Mapa': 'Map',
  'Mapa base': 'Base map',
  'Oscuro': 'Dark',
  'Claro': 'Light',
  'Satélite': 'Satellite',
  'Oscuro deja ver mejor las estaciones y el radar.': 'Dark shows the stations and the radar best.',
  'Radar IDIGER': 'IDIGER radar',
  'Reflectividad': 'Reflectivity',
  'Reflectividad del radar': 'Radar reflectivity',
  'No': 'Off',
  'Sí': 'On',
  'Opacidad de la nube': 'Cloud opacity',
  'Localidades': 'Localities',
  'Polígonos de localidades': 'Outlines of the localities',
  'En vivo, cada 45 s': 'Live, every 45 s',
  'Último escaneo {time}': 'Last scan {time}',
  'Refrescar capa de radar ahora': 'Refresh the radar now',
  'Actualizar el radar': 'Refresh the radar',
  'Escala de reflectividad (dBZ)': 'Reflectivity scale (dBZ)',
  'Escala de reflectividad radar IDIGER (dBZ)': 'IDIGER radar reflectivity scale (dBZ)',
  'En vivo': 'Live',
  'Animado (2×)': 'Animated (2×)',
  'Acumulado: {n} mm': 'Total: {n} mm',
  'Tu ubicación': 'Your location',
  'Precisión': 'Accuracy',
  'Tu posición entre las estaciones del SAB.': 'Where you are among the SAB stations.',
  'Tu dispositivo o navegador no soporta geolocalización GPS.': "Your device or browser doesn't support GPS location.",
  'No se pudieron leer coordenadas GPS válidas.': "Couldn't read valid GPS coordinates.",
  'Tu GPS está a {km} km de Bogotá. Mostrando las estaciones del SAB en Bogotá.':
    "Your GPS is {km} km from Bogotá. Showing the SAB's stations in Bogotá.",
  'Error al procesar coordenadas GPS.': "Couldn't process the GPS coordinates.",
  'No se pudo obtener tu ubicación GPS.': "Couldn't get your GPS location.",
  'Permiso denegado. Habilita el permiso de ubicación en tu navegador.': 'Permission denied. Allow location for this app.',
  'Se agotó el tiempo de espera al buscar tu señal GPS.': 'Timed out looking for your GPS signal.',

  // when the app stops
  'Algo falló': 'Something went wrong',
  'La app se detuvo al cargar los datos.': 'The app stopped while loading the data.',
  'Recárgala para volver a los datos en vivo.': 'Reload it to get back to the live data.',
  'Recargar': 'Reload',
};

export type Lang = 'es' | 'en';

/** 'es' for es, es-CO, es_419; 'en' for anything else. */
export const langOf = (tag: string): Lang => (/^es(?![a-z])/i.test(tag.trim()) ? 'es' : 'en');

/** The language the phone (or the browser) asks for now. */
export function detect(): Lang {
  try {
    const app = (globalThis as { SabLang?: { tag?: () => string } }).SabLang?.tag?.();
    return langOf(String(app || navigator.languages?.[0] || navigator.language || ''));
  } catch {
    return 'en';
  }
}

export const lang: Lang = detect();

export function say(to: Lang, phrase: string, blanks?: Record<string, string | number>): string {
  const out = to === 'en' && Object.hasOwn(EN, phrase) ? EN[phrase] : phrase;
  return blanks ? out.replace(/\{(\w+)\}/g, (m, k: string) => (k in blanks ? String(blanks[k]) : m)) : out;
}

export const T = (phrase: string, blanks?: Record<string, string | number>) => say(lang, phrase, blanks);
