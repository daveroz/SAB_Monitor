import { Melt } from './Melt';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import {
  Layers,
  Compass,
  Sliders,
  Info,
  Locate,
  LocateFixed,
  Loader2,
  X,
  RefreshCw,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Sparkles,
  ChevronUp,
  ChevronDown,
  Check,
  Radio,
} from 'lucide-react';
import { Segmented } from '../nova/Segmented';
import { Station, SensorTypeId } from '../types/sab';
import { ensureNotificationPermission } from '../services/notifications';
import { fetchRadarFrames, BUNDLED_RADAR_URL, type RadarFrame } from '../services/radarApi';
import {
  classifyRainfall,
  classifyTemperature,
  classifyHumidity,
  isCurrentlyRaining,
  formatReadingDateTime,
} from '../utils/sabLogic';
import { T } from '../i18n';

interface SABMapProps {
  stations: Station[];
  allStations: Station[];
  currentSensorType: SensorTypeId;
  /** The station you tapped, and which tap it was: a new one brings it into view. */
  picked: { station: Station; tap: number } | null;
  onOpenStation: (station: Station) => void;
  /** The panel over the foot of the map, and whether it's open: what the map shows is centred in what it leaves. */
  footRef: React.RefObject<HTMLDivElement | null>;
  footOpen: boolean;
  /** The card over its top, for the same. */
  topRef: React.RefObject<HTMLDivElement | null>;
  /** Refreshes the SAB's data. */
  onRefresh: () => void;
  isLoading: boolean;
  localidadesGeoJson: any;
  showRadar: boolean;
  onToggleRadar: (show: boolean) => void;
  radarOpacity: number;
  onChangeRadarOpacity: (opacity: number) => void;
  radarNonce?: number;
  onRefreshRadar?: () => void;
  onLocationChange?: (coords: { lat: number; lng: number } | null) => void;
  onLocatingStateChange?: (isLocating: boolean) => void;
  triggerGpsKey?: number;
  radarMode?: 'animated' | 'live';
  onChangeRadarMode?: (mode: 'animated' | 'live') => void;
}

/**
 * Esri's dark tiles let down to a ground for the stations, as one curve from their grey to a colour (feComponentTransfer):
 * what's darkest is water; the land outside the city is #47, the city #4D, both a deep grey, lighter than the cards on them; the streets over them, #54 to
 * #69, are a grey that shows where things are and never reads before a station. What's lighter is the
 * streets' names, which the tiles write up close.
 */
const NIGHT: Array<[grey: number, colour: string]> = [
  [0, '#080909'], [56, '#0F1111'], [71, '#171A1A'], [77, '#202424'], [83, '#242929'], [88, '#2C3231'], [98, '#394140'], [108, '#434C4B'], [150, '#6B7775'], [255, '#94A3A1'],
];
/** From this close the map also says its places' and streets' names; farther out they only stand in the stations' way. */
const NAMES_FROM = 14;
const nightTable = (channel: number) =>
  Array.from({ length: 256 }, (_, v) => {
    const i = Math.max(1, NIGHT.findIndex(([g]) => g >= v));
    const [[a, from], [b, to]] = [NIGHT[i - 1], NIGHT[i]];
    const at = (hex: string) => parseInt(hex.slice(1 + channel * 2, 3 + channel * 2), 16);
    return ((at(from) + ((at(to) - at(from)) * (v - a)) / (b - a)) / 255).toFixed(3);
  }).join(' ');

/**
 * Where a station's 18 px triangle sits on its coordinates: its centroid, two thirds of the way down (the triangle
 * images fill their boxes), so the shape's visual centre is the station's point.
 */
const TRIANGLE_ANCHOR: [number, number] = [9, 12];

const BASEMAP_TILES: Record<
  string,
  {
    name: string;
    url: string;
    labelsUrl?: string;
    attribution: string;
    subdomains: string;
    className: string;
    /** The closest it has pictures for; closer, those are drawn larger. */
    lastZoom?: number;
  }
> = {
  dark: {
    name: 'Oscuro',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    labelsUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; <a href="https://www.esri.com/" target="_blank" rel="noreferrer">Esri</a> &mdash; Esri, DeLorme, NAVTEQ',
    subdomains: 'abc',
    className: 'dark-tiles',
    lastZoom: 16,
  },
  light: {
    name: 'Claro',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    subdomains: 'abc',
    className: '',
  },
  satellite: {
    name: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri &copy; Earthstar Geographics',
    subdomains: 'abc',
    className: '',
  },
};

/**
 * Smooths and anti-aliases the raw 120x120 IDIGER radar reflectivity PNG
 * using multi-pass bicubic upsampling and soft Gaussian filtering to eliminate blocky pixelation
 * while preserving Doppler reflectivity dBZ colors and transparency.
 *
 * Uses same-origin fetch with session credentials to work seamlessly behind Google Cloud authentication proxies.
 */
async function treatRadarImage(rawUrl: string): Promise<string> {
  try {
    const res = await fetch(rawUrl, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);

    return await new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const srcW = img.naturalWidth || 120;
          const srcH = img.naturalHeight || 120;

          // Pass 1: Upsample 2x to smooth out nearest-neighbor grid
          const c1 = document.createElement('canvas');
          c1.width = srcW * 2;
          c1.height = srcH * 2;
          const ctx1 = c1.getContext('2d');
          if (!ctx1) {
            URL.revokeObjectURL(blobUrl);
            resolve(blobUrl);
            return;
          }
          ctx1.imageSmoothingEnabled = true;
          ctx1.imageSmoothingQuality = 'high';
          ctx1.drawImage(img, 0, 0, c1.width, c1.height);

          // Pass 2: Upsample to 480x480 with soft Gaussian anti-aliasing
          const targetSize = 480;
          const c2 = document.createElement('canvas');
          c2.width = targetSize;
          c2.height = targetSize;
          const ctx2 = c2.getContext('2d');
          if (!ctx2) {
            URL.revokeObjectURL(blobUrl);
            resolve(blobUrl);
            return;
          }
          ctx2.imageSmoothingEnabled = true;
          ctx2.imageSmoothingQuality = 'high';
          ctx2.filter = 'blur(1.6px)';
          ctx2.drawImage(c1, 0, 0, targetSize, targetSize);
          ctx2.filter = 'none';

          URL.revokeObjectURL(blobUrl);
          resolve(c2.toDataURL('image/png'));
        } catch {
          URL.revokeObjectURL(blobUrl);
          resolve(blobUrl);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(blobUrl);
        resolve(rawUrl);
      };
      img.src = blobUrl;
    });
  } catch (err) {
    console.warn('Could not treat radar image via canvas:', err);
    return rawUrl;
  }
}

export const SABMap: React.FC<SABMapProps> = ({
  stations,
  allStations,
  currentSensorType,
  picked,
  onOpenStation,
  footRef,
  footOpen,
  topRef,
  onRefresh,
  isLoading,
  localidadesGeoJson,
  showRadar,
  onToggleRadar,
  radarOpacity,
  onChangeRadarOpacity,
  radarNonce,
  onRefreshRadar,
  onLocationChange,
  onLocatingStateChange,
  triggerGpsKey,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const labelsTileLayerRef = useRef<L.TileLayer | null>(null);
  const markersGroupRef = useRef<L.LayerGroup | null>(null);
  const localidadesLayerRef = useRef<L.GeoJSON | null>(null);
  // the radar's two layers, one in front and one behind (see the overlay's effect), and its pictures, kept so they stay loaded
  const radarOverlaysRef = useRef<{ layers: L.ImageOverlay[]; front: number; shown: string; wanted: string; opacity: number; busy: boolean } | null>(null);
  const radarPicturesRef = useRef<HTMLImageElement[]>([]);
  const markerByStationIdRef = useRef<Map<number, L.Marker>>(new Map());
  const userMarkerRef = useRef<L.Marker | null>(null);
  const userCircleRef = useRef<L.Circle | null>(null);

  const [currentBasemap, setCurrentBasemap] = useState<keyof typeof BASEMAP_TILES>('dark');
  const [showBasemapMenu, setShowBasemapMenu] = useState(false);
  const [showRadarControls, setShowRadarControls] = useState(false);
  const [showLocalidades, setShowLocalidades] = useState(true);
  const [showRadarScale, setShowRadarScale] = useState(false);
  const [radarScanTime, setRadarScanTime] = useState<string>('');
  const [isRadarRefreshing, setIsRadarRefreshing] = useState(false);

  // IDIGER Radar Animation States (from inicio.html)
  const [radarFrames, setRadarFrames] = useState<RadarFrame[]>([]);
  const [activeFrameIndex, setActiveFrameIndex] = useState<number>(0);
  const [isPlayingRadar, setIsPlayingRadar] = useState<boolean>(false);
  const [isLiveMode, setIsLiveMode] = useState<boolean>(true);
  const [playbackSpeed] = useState<number>(2); // Default to 2x playback speed

  // GPS Location state
  const [isLocating, setIsLocating] = useState(false);
  const [hasLocation, setHasLocation] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  /** The map's centre that puts a place in the middle of what shows between the card and the foot. */
  const centreFor = useCallback((map: L.Map, lat: number, lng: number, zoom = map.getZoom()) => {
    const foot = footRef.current?.offsetHeight ?? 0;
    const card = topRef.current;
    const off = (foot - (card ? card.offsetTop + card.offsetHeight : 0)) / 2;
    return map.unproject(map.project([lat, lng], zoom).add([0, off]), zoom);
  }, [footRef, topRef]);

  const onLocationChangeRef = useRef(onLocationChange);
  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  const onLocatingStateChangeRef = useRef(onLocatingStateChange);
  useEffect(() => {
    onLocatingStateChangeRef.current = onLocatingStateChange;
  }, [onLocatingStateChange]);

  // Update parent about locating state
  const setLocatingState = useCallback((locating: boolean) => {
    setIsLocating(locating);
    onLocatingStateChangeRef.current?.(locating);
  }, []);

  // Get current user GPS location and pinpoint on map
  const handleGetLocation = useCallback((shouldCenterAndZoom: boolean = false, silent: boolean = false) => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setLocationError(T('Tu dispositivo o navegador no soporta geolocalización GPS.'));
      setTimeout(() => setLocationError(null), 5000);
      return;
    }

    const map = mapInstanceRef.current;
    if (!map) return;

    if (!silent) {
      setLocatingState(true);
      setLocationError(null);
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        try {
          const rawLat = pos?.coords?.latitude;
          const rawLng = pos?.coords?.longitude;
          const rawAccuracy = pos?.coords?.accuracy;

          const latitude = typeof rawLat === 'number' && !isNaN(rawLat) ? rawLat : null;
          const longitude = typeof rawLng === 'number' && !isNaN(rawLng) ? rawLng : null;

          if (latitude === null || longitude === null) {
            setLocatingState(false);
            setLocationError(T('No se pudieron leer coordenadas GPS válidas.'));
            setTimeout(() => setLocationError(null), 5000);
            return;
          }

          const accuracy =
            typeof rawAccuracy === 'number' && !isNaN(rawAccuracy) && rawAccuracy > 0
              ? Math.max(rawAccuracy, 25)
              : 30;

          setLocatingState(false);
          setHasLocation(true);
          onLocationChangeRef.current?.({ lat: latitude, lng: longitude });

          // Silent background refresh: just move the existing marker (keeps popups open)
          if (silent && userMarkerRef.current && userCircleRef.current) {
            userMarkerRef.current.setLatLng([latitude, longitude]);
            userCircleRef.current.setLatLng([latitude, longitude]);
            userCircleRef.current.setRadius(accuracy);
            return;
          }

          // Safe clean up of previous user location layers
          try {
            if (userMarkerRef.current && mapInstanceRef.current) {
              mapInstanceRef.current.removeLayer(userMarkerRef.current);
            }
          } catch {}
          userMarkerRef.current = null;

          try {
            if (userCircleRef.current && mapInstanceRef.current) {
              mapInstanceRef.current.removeLayer(userCircleRef.current);
            }
          } catch {}
          userCircleRef.current = null;

          // Add accuracy buffer circle safely
          const circle = L.circle([latitude, longitude], {
            radius: accuracy,
            color: '#B9908C',
            weight: 1,
            opacity: 0.6,
            fillColor: '#B9908C',
            fillOpacity: 0.08,
          }).addTo(map);
          userCircleRef.current = circle;

          // You: a hot white core in a ring of the light, breathing
          const userIcon = L.divIcon({
            className: 'sab-user-gps-marker',
            html: `<div class="sab-you pointer-events-auto cursor-pointer"><span></span></div>`,
            iconSize: [32, 32],
            iconAnchor: [16, 16],
            popupAnchor: [0, -14],
          });

          const marker = L.marker([latitude, longitude], {
            icon: userIcon,
            zIndexOffset: 1500,
          }).addTo(map);

          marker.bindPopup(`
            <div class="px-4 pt-3.5 pb-3 min-w-[220px]">
              <div class="nv-section">${T('Tu ubicación')}</div>
              <div class="mt-3 flex justify-between gap-4 text-[14px]">
                <span class="text-[var(--muted)]">${T('Coordenadas')}</span>
                <span class="text-[var(--text)]">${latitude.toFixed(5)}, ${longitude.toFixed(5)}</span>
              </div>
              <div class="mt-2 flex justify-between gap-4 text-[14px]">
                <span class="text-[var(--muted)]">${T('Precisión')}</span>
                <span class="text-[var(--text)]">±${Math.round(accuracy)} m</span>
              </div>
              <div class="nv-hint mt-2.5">${T('Tu posición entre las estaciones del SAB.')}</div>
            </div>
          `);

          userMarkerRef.current = marker;

          // Calculate distance to Bogotá center (Plaza de Bolívar: 4.62685, -74.0683)
          const R = 6371e3;
          const toRad = (deg: number) => (deg * Math.PI) / 180;
          const dLat = toRad(4.62685 - latitude);
          const dLon = toRad(-74.0683 - longitude);
          const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(toRad(latitude)) * Math.cos(toRad(4.62685)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          const distToBogota = R * c;

          // If the user requested centering
          if (shouldCenterAndZoom) {
            // Check if user is in Bogotá or nearby metropolitan region (within 70 km)
            if (distToBogota <= 70000) {
              // Smoothly pan to location keeping current zoom level intact (no zoom in)
              map.panTo(centreFor(map, latitude, longitude), {
                duration: 1.0,
              });

              setTimeout(() => {
                try {
                  if (
                    userMarkerRef.current === marker &&
                    mapInstanceRef.current &&
                    mapInstanceRef.current.hasLayer(marker)
                  ) {
                    marker.openPopup();
                  }
                } catch {}
              }, 1100);
            } else {
              // User is outside Bogotá (e.g. testing from another city or abroad)
              const km = Math.round(distToBogota / 1000);
              setLocationError(
                T('Tu GPS está a {km} km de Bogotá. Mostrando las estaciones del SAB en Bogotá.', { km })
              );
              setTimeout(() => setLocationError(null), 6000);
            }
          }
        } catch (err) {
          console.error('Error handling GPS position:', err);
          setLocatingState(false);
          setLocationError(T('Error al procesar coordenadas GPS.'));
          setTimeout(() => setLocationError(null), 5000);
        }
      },
      (err) => {
        setLocatingState(false);
        if (silent) return;
        let msg = T('No se pudo obtener tu ubicación GPS.');
        if (err.code === err.PERMISSION_DENIED) {
          msg = T('Permiso denegado. Habilita el permiso de ubicación en tu navegador.');
        } else if (err.code === err.TIMEOUT) {
          msg = T('Se agotó el tiempo de espera al buscar tu señal GPS.');
        }
        setLocationError(msg);
        setTimeout(() => setLocationError(null), 5000);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 20000,
      }
    );
  }, [setLocatingState, onLocationChange, centreFor]);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Initial Center matching https://evp.sire.gov.co/radar_animate/inicio.html#11/4.6457/-74.0957
    const initialLat = 4.6457;
    const initialLng = -74.0957;
    const initialZoom = 11;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: initialZoom,
      zoomControl: false,
      attributionControl: false,
      minZoom: 9,
      maxZoom: 18,
    });

    // Suppress default Leaflet prefix / flag for a clean UI
    if (map.attributionControl) {
      map.attributionControl.setPrefix(false);
    }

    // Initial Base Tile Layer
    const activeBasemapConfig = BASEMAP_TILES[currentBasemap];
    const tileLayer = L.tileLayer(activeBasemapConfig.url, {
      attribution: activeBasemapConfig.attribution,
      subdomains: activeBasemapConfig.subdomains || 'abc',
      maxNativeZoom: activeBasemapConfig.lastZoom ?? 19,
      className: activeBasemapConfig.className || '',
      maxZoom: 19,
    }).addTo(map);

    tileLayerRef.current = tileLayer;

    // Add labels layer if present (e.g. for dark basemap)
    if (activeBasemapConfig.labelsUrl) {
      const labelsLayer = L.tileLayer(activeBasemapConfig.labelsUrl, {
        subdomains: activeBasemapConfig.subdomains || 'abc',
      maxNativeZoom: activeBasemapConfig.lastZoom ?? 19,
        className: 'dark-labels',
        minZoom: NAMES_FROM,
        maxZoom: 19,
      }).addTo(map);
      labelsTileLayerRef.current = labelsLayer;
    }

    // Layer group for station markers
    const markersGroup = L.layerGroup().addTo(map);
    markersGroupRef.current = markersGroup;

    map.setView(centreFor(map, initialLat, initialLng, initialZoom), initialZoom, { animate: false });
    mapInstanceRef.current = map;

    // Automatically activate GPS detection by default (without zooming in)
    // Ask for notification permission first, then GPS (Android shows one permission dialog at a time)
    ensureNotificationPermission().then(() => handleGetLocation(false));

    return () => {
      if (tileLayerRef.current) {
        tileLayerRef.current.remove();
        tileLayerRef.current = null;
      }
      if (labelsTileLayerRef.current) {
        labelsTileLayerRef.current.remove();
        labelsTileLayerRef.current = null;
      }
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      if (userCircleRef.current) {
        userCircleRef.current.remove();
        userCircleRef.current = null;
      }
      map.remove();
      mapInstanceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Refresh the GPS position every 30 s while the app is on screen
  const handleGetLocationRef = useRef(handleGetLocation);
  useEffect(() => {
    handleGetLocationRef.current = handleGetLocation;
  }, [handleGetLocation]);
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        handleGetLocationRef.current(false, true);
      }
    }, 30000);
    return () => clearInterval(id);
  }, []);

  // Handle external GPS trigger (e.g. from Header badge)
  useEffect(() => {
    if (triggerGpsKey && triggerGpsKey > 0) {
      handleGetLocation(true);
    }
  }, [triggerGpsKey, handleGetLocation]);

  // Update Base Tile Layer
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    if (labelsTileLayerRef.current) {
      map.removeLayer(labelsTileLayerRef.current);
      labelsTileLayerRef.current = null;
    }

    const activeConfig = BASEMAP_TILES[currentBasemap];
    const newLayer = L.tileLayer(activeConfig.url, {
      attribution: activeConfig.attribution,
      subdomains: activeConfig.subdomains || 'abc',
      maxNativeZoom: activeConfig.lastZoom ?? 19,
      className: activeConfig.className || '',
      maxZoom: 19,
    }).addTo(map);

    tileLayerRef.current = newLayer;

    if (activeConfig.labelsUrl) {
      const newLabels = L.tileLayer(activeConfig.labelsUrl, {
        subdomains: activeConfig.subdomains || 'abc',
      maxNativeZoom: activeConfig.lastZoom ?? 19,
        className: 'dark-labels',
        minZoom: NAMES_FROM,
        maxZoom: 19,
      }).addTo(map);
      labelsTileLayerRef.current = newLabels;
    }
  }, [currentBasemap]);

  // Update Localidades GeoJSON Layer
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (localidadesLayerRef.current) {
      map.removeLayer(localidadesLayerRef.current);
      localidadesLayerRef.current = null;
    }

    if (showLocalidades && localidadesGeoJson) {
      const isDark = currentBasemap === 'dark';

      const geoLayer = L.geoJSON(localidadesGeoJson, {
        style: {
          color: isDark ? '#869593' : '#5C574E',
          weight: 1,
          className: 'sab-locality',
          opacity: isDark ? 0.16 : 0.7,
          fillColor: isDark ? '#869593' : '#5C574E',
          fillOpacity: 0.015,
          dashArray: isDark ? undefined : '4, 4',
        },
        onEachFeature: (feature, layer) => {
          const rawName =
            feature.properties?.NOMBRE ||
            feature.properties?.LocNombre ||
            feature.properties?.nombre ||
            '';
          if (rawName) {
            const formattedName = rawName
              .toLowerCase()
              .split(' ')
              .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(' ');
            layer.bindTooltip(
              `<span class="font-sans font-semibold text-xs text-slate-300 tracking-wide select-none drop-shadow-sm">${formattedName}</span>`,
              {
                permanent: true,
                direction: 'center',
                className: 'sab-locality-permanent-label',
              }
            );
          }
        },
      }).addTo(map);

      localidadesLayerRef.current = geoLayer;
    }
  }, [localidadesGeoJson, showLocalidades, currentBasemap]);

  // Official IDIGER Leaflet Bounds from inicio.html (main2.js: boundsRadar_IDIGER)
  const IDIGER_RADAR_BOUNDS: L.LatLngBoundsExpression = [
    [4.137996, -74.652930], // south, west
    [5.2123413, -73.575005], // north, east
  ];

  // Fetch Radar Animation Frames list from IDIGER feed
  useEffect(() => {
    let isCancelled = false;

    fetchRadarFrames()
      .then((frames) => ({ frames }))
      .then((data) => {
        if (isCancelled || !data?.frames?.length) return;
        setRadarFrames(data.frames);

        // The 2310x2310 pictures come down now, so playing them doesn't wait for the network
        radarPicturesRef.current = data.frames.map((f: RadarFrame) => {
          const preImg = new Image();
          preImg.src = f.url;
          return preImg;
        });

        // Default to latest frame
        setActiveFrameIndex(data.frames.length - 1);
        const latest = data.frames[data.frames.length - 1];
        if (latest?.label) {
          setRadarScanTime(latest.label);
        }
      })
      .catch((err) => console.warn('Could not load radar frames:', err));

    return () => {
      isCancelled = true;
    };
  }, [radarNonce]);

  // Radar Animation Loop Timer
  useEffect(() => {
    if (!isPlayingRadar || radarFrames.length <= 1) return;

    const intervalMs = Math.round(750 / playbackSpeed);
    const next = () => {
      setActiveFrameIndex((prevIndex) => (prevIndex + 1) % radarFrames.length);
      timer = setTimeout(next, intervalMs);
    };
    // the first scan waits until the switch has slid over
    let timer = setTimeout(next, 600);

    return () => clearTimeout(timer);
  }, [isPlayingRadar, radarFrames.length, playbackSpeed]);

  // Radar Leaflet Overlay Sync (active in Lluvias, currentSensorType === 5)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!showRadar || currentSensorType !== 5) {
      radarOverlaysRef.current?.layers.forEach((layer) => map.removeLayer(layer));
      radarOverlaysRef.current = null;
      return;
    }

    const currentUrl =
      radarFrames.length > 0 && radarFrames[activeFrameIndex]
        ? radarFrames[activeFrameIndex].url
        : BUNDLED_RADAR_URL;

    if (!radarOverlaysRef.current) {
      const layer = (opacity: number) =>
        L.imageOverlay(currentUrl, IDIGER_RADAR_BOUNDS, { opacity, interactive: false, zIndex: 400, className: 'sab-radar-overlay' }).addTo(map);
      radarOverlaysRef.current = { layers: [layer(radarOpacity), layer(0)], front: 0, shown: currentUrl, wanted: currentUrl, opacity: radarOpacity, busy: false };
      return;
    }

    // Two layers: a scan is decoded in the one behind, off the main thread, then the two cross over. What's asked for meanwhile waits,
    // and only the latest of it is shown.
    const radar = radarOverlaysRef.current;
    radar.wanted = currentUrl;
    radar.opacity = radarOpacity;
    radar.layers[radar.front].setOpacity(radarOpacity);
    const show = async () => {
      if (radar.busy) return;
      radar.busy = true;
      while (radar.wanted !== radar.shown && radarOverlaysRef.current === radar) {
        const url = radar.wanted;
        const behind = radar.layers[1 - radar.front];
        let ready = true;
        behind.setUrl(url);
        await behind.getElement()?.decode().catch(() => { ready = false; });
        if (radarOverlaysRef.current !== radar) break;
        radar.shown = url;
        if (!ready) continue; // it didn't come: the one before stays
        radar.layers[radar.front].setOpacity(0);
        behind.setOpacity(radar.opacity);
        radar.front = 1 - radar.front;
        await new Promise((done) => setTimeout(done, 240)); // faded over before the one behind is used again
      }
      radar.busy = false;
    };
    show();
  }, [showRadar, radarOpacity, currentSensorType, radarFrames, activeFrameIndex, radarNonce]);

  // Update Station Markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersGroup = markersGroupRef.current;
    if (!map || !markersGroup) return;

    markersGroup.clearLayers();
    markerByStationIdRef.current.clear();

    stations.forEach((station) => {
      if (station.LATITUD == null || station.LONGITUD == null) return;

      const { date, time } = formatReadingDateTime(station.FECHALECTURA);

      let customIcon: L.DivIcon | L.Icon;

      if (currentSensorType === 1) {
        // --- TEMPERATURA ---
        const temp = station.VALORLECTURA != null ? Number(station.VALORLECTURA) : null;
        const tempCategory = classifyTemperature(temp);

        customIcon = L.divIcon({
          className: 'sab-station-temp-marker',
          html: `
            <div class="flex items-center gap-1 select-none pointer-events-auto group cursor-pointer">
              <img src="${tempCategory.iconSrc}" style="width: 18px; height: 18px; min-width: 18px; min-height: 18px;" class="shrink-0 drop-shadow-sm group-hover:scale-125 transition-transform" alt="" />
              <span class="sab-value-chip">
                ${temp != null && !isNaN(temp) ? temp.toFixed(1) : '--'} °C
              </span>
            </div>
          `,
          iconSize: [64, 24],
          iconAnchor: TRIANGLE_ANCHOR,
          popupAnchor: [0, -TRIANGLE_ANCHOR[1]],
        });
      } else if (currentSensorType === 2) {
        // --- HUMEDAD RELATIVA (%) (Sensor 2) ---
        const hum = station.VALORLECTURA != null ? Number(station.VALORLECTURA) : 0;
        const humCat = classifyHumidity(hum);

        customIcon = L.divIcon({
          className: 'sab-station-humidity-marker',
          html: `
            <div class="flex items-center gap-1 select-none pointer-events-auto group cursor-pointer">
              <img src="${humCat.iconSrc}" style="width: 18px; height: 18px; min-width: 18px; min-height: 18px;" class="shrink-0 drop-shadow-sm group-hover:scale-125 transition-transform" alt="" />
              <span class="sab-value-chip">
                ${Math.round(hum)}%
              </span>
            </div>
          `,
          iconSize: [60, 24],
          iconAnchor: TRIANGLE_ANCHOR,
          popupAnchor: [0, -TRIANGLE_ANCHOR[1]],
        });
      } else {
        // --- LLUVIAS (PLUVIÓMETROS) (Sensor 5 - Default) ---
        const rainVal = Number(station.ACUMULADODIA) || 0;
        const isRaining = isCurrentlyRaining(station);
        const category = classifyRainfall(rainVal);

        customIcon = L.icon({
          iconUrl: category.iconSrc,
          iconSize: [18, 18],
          iconAnchor: TRIANGLE_ANCHOR,
          popupAnchor: [0, -TRIANGLE_ANCHOR[1]],
          // No scale and no transition on it: Leaflet places the image with its transform, so either one moves it.
          className: isRaining ? 'drop-shadow-sm animate-blink' : 'drop-shadow-sm',
        });
      }

      const marker = L.marker([station.LATITUD, station.LONGITUD], {
        icon: customIcon,
        title: station.ESTACION || T('Estación'),
        riseOnHover: true,
      });

      // Hover Tooltip
      const valDisplay =
        currentSensorType === 1
          ? `${(Number(station.VALORLECTURA) || 0).toFixed(1)} °C`
          : currentSensorType === 2
          ? `${station.VALORLECTURA ?? 0} %`
          : T('Acumulado: {n} mm', { n: station.ACUMULADODIA ?? 0 });

      marker.bindTooltip(
        `<div class="sab-tip">
          <b>${station.ESTACION}</b>
          <div>${station.LOCALIDAD} · ${time}</div>
          <div class="v">${valDisplay}</div>
        </div>`,
        { direction: 'top', offset: [0, -TRIANGLE_ANCHOR[1]], opacity: 0.95 }
      );

      // A tap opens the station in the panel at the foot (no balloon over it)
      marker.on('click', () => {
        try {
          marker.closeTooltip();
        } catch {}
        onOpenStation(station);
      });

      marker.addTo(markersGroup);
      markerByStationIdRef.current.set(station.IDSENSOR, marker);
    });
  }, [stations, currentSensorType, onOpenStation]);

  // The tapped station's triangle is larger, with a pale edge, over the rest
  const pickedId = picked?.station.IDSENSOR;
  useEffect(() => {
    markerByStationIdRef.current.forEach((marker, id) => {
      marker.getElement()?.classList.toggle('sab-picked', id === pickedId);
      marker.setZIndexOffset(id === pickedId ? 1000 : 0);
    });
  }, [pickedId, stations, currentSensorType, onOpenStation]);

  // A tap brings its station to the middle of what the panel leaves (the zoom stays); opening or hiding the panel moves
  // the map by half of what it took, so what was in the middle still is
  const tap = picked?.tap;
  const seen = useRef({ tap, foot: 0 });
  useEffect(() => {
    const map = mapInstanceRef.current;
    const foot = footRef.current?.offsetHeight ?? 0;
    const was = seen.current;
    seen.current = { tap, foot };
    if (!map || !was.foot) return;
    if (picked && tap !== was.tap && picked.station.LATITUD != null && picked.station.LONGITUD != null) {
      map.setView(centreFor(map, Number(picked.station.LATITUD), Number(picked.station.LONGITUD)), map.getZoom(), { animate: true });
    } else if (foot !== was.foot) {
      map.panBy([0, (foot - was.foot) / 2], { animate: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tap, footOpen, currentSensorType]);

  // Reset view to all Bogotá (matching inicio.html)
  const handleResetView = () => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setView(centreFor(mapInstanceRef.current, 4.6457, -74.0957, 11), 11, { animate: true });
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <filter id="sab-night" colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR type="table" tableValues={nightTable(0)} />
            <feFuncG type="table" tableValues={nightTable(1)} />
            <feFuncB type="table" tableValues={nightTable(2)} />
          </feComponentTransfer>
        </filter>
      </svg>
      {/* Map DOM Element */}
      <div
        ref={mapContainerRef}
        className="w-full h-full z-0 outline-none focus:outline-none focus:ring-0 select-none"
        aria-label={T('Mapa de Bogotá')}
      />
      <Melt />
      <div className="nv-shade absolute top-0 left-0 right-0 z-10" aria-hidden="true" />

      {/* The map's buttons: a column of discs on the ground at the right, lit while their panel is open or while
          they show you */}
      <div className="nv-tools z-20">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="nv-btn nv-round nv-float disabled:!opacity-100"
          title={T('Actualizar los datos del SAB')}
          aria-label={T('Actualizar')}
        >
          <RefreshCw className={isLoading ? 'animate-spin' : ''} />
        </button>

        <button
          type="button"
          onClick={() => {
            setShowBasemapMenu(!showBasemapMenu);
            setShowRadarControls(false);
          }}
          className={`nv-btn nv-round nv-float ${showBasemapMenu ? 'nv-lit' : ''}`}
          title={T('Cambiar mapa base')}
          aria-label={T('Cambiar mapa base')}
          aria-expanded={showBasemapMenu}
        >
          <Layers />
        </button>

        <button
          type="button"
          onClick={() => handleGetLocation(true)}
          disabled={isLocating}
          className={`nv-btn nv-round nv-float ${hasLocation && !isLocating ? 'nv-lit' : ''}`}
          title={T('Mi ubicación GPS actual')}
          aria-label={T('Obtener mi ubicación GPS')}
        >
          {isLocating ? <Loader2 className="animate-spin" /> : hasLocation ? <LocateFixed /> : <Locate />}
        </button>

        <button
          type="button"
          onClick={handleResetView}
          className="nv-btn nv-round nv-float"
          title={T('Centrar en Bogotá')}
          aria-label={T('Centrar en Bogotá')}
        >
          <Compass />
        </button>

        <button
          type="button"
          onClick={() => {
            setShowRadarControls(!showRadarControls);
            setShowBasemapMenu(false);
          }}
          className={`nv-btn nv-round nv-float ${showRadarControls ? 'nv-lit' : ''}`}
          title={T('Ajustes de Radar Meteorológico')}
          aria-label={T('Ajustes del radar')}
          aria-expanded={showRadarControls}
        >
          <Sliders />
        </button>
      </div>

      {/* The panels open beside the buttons: cards with no frame, kept apart from the map by their shadow */}
      <div className="absolute top-[calc(var(--top)+16px)] right-[calc(var(--page)+52px)] left-[var(--page)] z-40 flex flex-col items-end gap-3 pointer-events-none">
        {/* Can't find you: needs a look */}
        {locationError && (
          <div className="nv-card pointer-events-auto max-w-xs p-4 flex items-center gap-3 animate-fade-in">
            <span className="nv-dot nv-attention" />
            <span className="nv-sub">{locationError}</span>
          </div>
        )}

        {showBasemapMenu && (
          <div className="nv-card pointer-events-auto w-full max-w-[300px] p-4 animate-fade-in">
            <p className="nv-section pb-3">{T('Mapa')}</p>
            <Segmented
              label={T('Mapa base')}
              value={currentBasemap}
              onChange={(v) => setCurrentBasemap(v)}
              options={Object.entries(BASEMAP_TILES).map(([key, config]) => ({
                value: key as keyof typeof BASEMAP_TILES,
                label: key === 'satellite' ? T('Satélite') : T(config.name),
              }))}
            />
            <p className="nv-hint pt-3">{T('Oscuro deja ver mejor las estaciones y el radar.')}</p>
          </div>
        )}

        {showRadarControls && (
          <div className="nv-card pointer-events-auto w-full max-w-[300px] py-4 text-[var(--text-soft)] animate-fade-in">
            <div className="flex items-center justify-between px-4 pb-3">
              <p className="nv-section">{T('Radar IDIGER')}</p>
              <button
                type="button"
                onClick={() => setShowRadarControls(false)}
                className="text-[var(--off)] hover:text-[var(--on)] cursor-pointer -m-2 p-2"
                aria-label={T('Cerrar')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[16px] leading-[1.25] text-[var(--text)]">{T('Reflectividad')}</span>
                <Segmented
                  className="w-[120px] shrink-0"
                  label={T('Reflectividad del radar')}
                  value={showRadar ? 'on' : 'off'}
                  onChange={(v) => onToggleRadar(v === 'on')}
                  options={[
                    { value: 'off', label: T('No') },
                    { value: 'on', label: T('Sí') },
                  ]}
                />
              </div>

              {showRadar && (
                <div className="pt-4">
                  <div className="flex justify-between items-baseline">
                    <span className="nv-label">{T('Opacidad de la nube')}</span>
                    <span className="nv-fig text-[16px]">{Math.round(radarOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={radarOpacity}
                    onChange={(e) => onChangeRadarOpacity(parseFloat(e.target.value))}
                    className="nv-slider mt-1"
                    style={{ '--fill': `${((radarOpacity - 0.1) / 0.9) * 100}%` } as React.CSSProperties}
                    aria-label={T('Opacidad de la nube')}
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-4">
                <span className="text-[16px] text-[var(--text)]">{T('Localidades')}</span>
                <Segmented
                  className="w-[120px] shrink-0"
                  label={T('Polígonos de localidades')}
                  value={showLocalidades ? 'on' : 'off'}
                  onChange={(v) => setShowLocalidades(v === 'on')}
                  options={[
                    { value: 'off', label: T('No') },
                    { value: 'on', label: T('Sí') },
                  ]}
                />
              </div>
            </div>

            <div className="mx-4 mt-4 h-px bg-[var(--div)]" />

            <div className="flex items-center gap-3 px-4 pt-4">
              <span className="nv-dot" />
              <span className="flex-1 min-w-0">
                <span className="block text-[16px] leading-[1.25] text-[var(--text)]">{T('En vivo, cada 45 s')}</span>
                {radarScanTime && (
                  <span className="nv-sub block mt-1">{T('Último escaneo {time}', { time: radarScanTime })}</span>
                )}
              </span>
              {onRefreshRadar && (
                <button
                  type="button"
                  onClick={() => {
                    setIsRadarRefreshing(true);
                    onRefreshRadar();
                    setTimeout(() => setIsRadarRefreshing(false), 1200);
                  }}
                  className="nv-btn nv-round"
                  title={T('Refrescar capa de radar ahora')}
                  aria-label={T('Actualizar el radar')}
                >
                  <RefreshCw className={isRadarRefreshing ? 'animate-spin' : ''} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowRadarScale(!showRadarScale)}
              className="w-full flex items-center justify-between px-4 pt-4 text-[14px] text-[var(--soft)] hover:text-[var(--on)] cursor-pointer"
              aria-expanded={showRadarScale}
            >
              <span>{T('Escala de reflectividad (dBZ)')}</span>
              {showRadarScale ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {showRadarScale && (
              <div className="mx-4 mt-3 p-3 rounded-[6px] bg-[var(--raised)] flex justify-center">
                <img
                  src="/sab-assets/barraRadar.png"
                  alt={T('Escala de reflectividad radar IDIGER (dBZ)')}
                  className="max-h-48 object-contain"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* The radar's time, on the map under the card: live, or the last hours playing; the half in use says the time */}
      {showRadar && currentSensorType === 5 && radarFrames.length > 0 && (
          <Segmented
            className="nv-short nv-float z-20"
            label="Radar"
            value={isLiveMode ? 'live' : 'loop'}
            onChange={(v) => {
              if (v === 'live') {
                setIsLiveMode(true);
                setIsPlayingRadar(false);
                setActiveFrameIndex(radarFrames.length - 1);
              } else if (isLiveMode) {
                setIsLiveMode(false);
                setIsPlayingRadar(true);
              } else {
                setIsPlayingRadar(!isPlayingRadar);
              }
            }}
            options={[
              {
                value: 'live',
                icon: <Radio />,
                label: <span>{radarFrames[radarFrames.length - 1]?.timeStr || radarScanTime || '--:--'}</span>,
                title: T('En vivo'),
              },
              {
                value: 'loop',
                icon: isPlayingRadar ? <Pause /> : <Play />,
                label: <span>{radarFrames[activeFrameIndex]?.timeStr || '--:--'}</span>,
                title: T('Animado (2×)'),
              },
            ]}
          />
      )}
    </div>
  );
};
