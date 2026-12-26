/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { NovaIcon } from './components/NovaIcon';
import { Header, ClosestStationInfo } from './components/Header';
import { Stage } from './components/Stage';
import { SABMap } from './components/SABMap';
import { FootPanel } from './components/FootPanel';
import { StationDirectoryTable } from './components/StationDirectoryTable';
import { fetchStations, fetchLocalidadesGeoJson } from './services/sabApi';
import { useRainAlert } from './hooks/useRainAlert';
import { Station, SensorTypeId, SENSOR_TYPES } from './types/sab';
import { feel, Motion, touchedAt } from './nova/kit';
import { T } from './i18n';
import {
  calculateStationStats,
  filterStations,
  isCurrentlyRaining,
  getDistanceInMeters,
  formatDistance,
} from './utils/sabLogic';

export default function App() {
  const [currentSensorType, setCurrentSensorType] = useState<SensorTypeId>(5);
  const glideRef = useRef<HTMLSpanElement>(null);
  const [allStations, setAllStations] = useState<Station[]>([]);
  const [localidadesGeoJson, setLocalidadesGeoJson] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [dataSource, setDataSource] = useState<'live' | 'cache'>('live');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Filters & Selection
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [onlyRaining, setOnlyRaining] = useState<boolean>(false);
  const [selectedLocality, setSelectedLocality] = useState<string>('TODAS');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // The station you tapped (each tap counts, so tapping it again finds it again), and whether the panel at the foot
  // shows what's under its bar: that station, or the legend
  const [picked, setPicked] = useState<{ station: Station; tap: number } | null>(null);
  const [footOpen, setFootOpen] = useState<boolean>(false);
  const footRef = useRef<HTMLDivElement>(null);
  // The place beside the page's title, for the radar's switch
  const [besideTitle, setBesideTitle] = useState<HTMLDivElement | null>(null);

  // GPS User Location & Closest Station
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  useRainAlert(userLocation);
  const [isLocatingGps, setIsLocatingGps] = useState<boolean>(false);
  const [triggerGpsKey, setTriggerGpsKey] = useState<number>(0);

  // Radar Controls
  const [showRadar, setShowRadar] = useState<boolean>(true);
  const [radarOpacity, setRadarOpacity] = useState<number>(0.4);
  const [radarNonce, setRadarNonce] = useState<number>(Date.now());
  const [radarMode, setRadarMode] = useState<'live' | 'animated'>('live');

  const isRadarSlicerActive = showRadar && currentSensorType === 5;

  // View mode
  const [viewMode, setViewMode] = useState<'map' | 'table'>('map');

  // Load Data
  const loadData = useCallback(async (sensorTypeId: SensorTypeId) => {
    setIsLoading(true);
    try {
      const result = await fetchStations(sensorTypeId);
      setAllStations(result.stations);
      setDataSource(result.source);
      setLastUpdated(result.timestamp);
      // Synchronously refresh the live radar overlay
      setRadarNonce(Date.now());
    } catch (err) {
      console.error('Failed to load stations data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial Data Load
  useEffect(() => {
    loadData(currentSensorType);
    fetchLocalidadesGeoJson().then((data) => {
      if (data) setLocalidadesGeoJson(data);
    });

    // Auto-refresh data and radar every 60 seconds matching SAB interval
    const interval = setInterval(() => {
      loadData(currentSensorType);
      setRadarNonce(Date.now());
    }, 60000);

    return () => clearInterval(interval);
  }, [currentSensorType, loadData]);

  // Statistics across all stations
  const stats = useMemo(() => {
    return calculateStationStats(allStations, currentSensorType);
  }, [allStations, currentSensorType]);

  // Closest station calculation based on GPS location and active sensor
  const closestStationInfo: ClosestStationInfo | null = useMemo(() => {
    if (!userLocation || allStations.length === 0) return null;

    const uLat = Number(userLocation.lat);
    const uLng = Number(userLocation.lng);
    if (isNaN(uLat) || isNaN(uLng)) return null;

    let closest: Station | null = null;
    let minDistance = Infinity;

    for (const station of allStations) {
      if (station.LATITUD == null || station.LONGITUD == null) continue;
      const sLat = typeof station.LATITUD === 'number' ? station.LATITUD : parseFloat(String(station.LATITUD));
      const sLon = typeof station.LONGITUD === 'number' ? station.LONGITUD : parseFloat(String(station.LONGITUD));
      if (isNaN(sLat) || isNaN(sLon) || (sLat === 0 && sLon === 0)) continue;

      const d = getDistanceInMeters(uLat, uLng, sLat, sLon);
      if (!isNaN(d) && d < minDistance) {
        minDistance = d;
        closest = station;
      }
    }

    if (!closest) return null;

    let readingFormatted = '';
    if (currentSensorType === 1) {
      const raw = Number(closest.VALORLECTURA);
      readingFormatted = !isNaN(raw) ? `${raw.toFixed(1)} °C` : '-- °C';
    } else if (currentSensorType === 2) {
      const hum = Number(closest.VALORLECTURA ?? closest.HUMEDAD);
      readingFormatted = !isNaN(hum) ? `${Math.round(hum)}%` : '--%';
    } else {
      const rain = Number(closest.ACUMULADODIA) || 0;
      const isRainingNow = isCurrentlyRaining(closest);
      readingFormatted = isRainingNow ? `💧 ${rain} mm` : `${rain} mm`;
    }

    return {
      station: closest,
      distanceMeters: minDistance,
      distanceFormatted: formatDistance(minDistance),
      readingFormatted,
    };
  }, [userLocation, allStations, currentSensorType]);

  // Filtered stations for display on the map or table
  const displayedStations = useMemo(() => {
    return filterStations(
      allStations,
      searchQuery,
      selectedCategory,
      selectedLocality,
      onlyRaining,
      currentSensorType
    );
  }, [allStations, searchQuery, selectedCategory, selectedLocality, onlyRaining, currentSensorType]);

  // Handlers
  const handleSelectSensorType = (typeId: SensorTypeId) => {
    if (typeId !== currentSensorType) {
      // a tick, and the light glides along the tab bar from the tab you left to the one you opened
      feel('tap');
      const from = SENSOR_TYPES.findIndex((t) => t.id === currentSensorType);
      const to = SENSOR_TYPES.findIndex((t) => t.id === typeId);
      Motion.at(touchedAt(), () => Motion.navigate(null, glideRef.current, from, to, SENSOR_TYPES.length));
    }
    setCurrentSensorType(typeId);
    setSelectedCategory('ALL');
    setOnlyRaining(false);
    // the legend stays open from tab to tab; a station belongs to the tab it was tapped on
    if (picked) setFootOpen(false);
    setPicked(null);
  };

  const handleResetFilters = () => {
    setSelectedCategory('ALL');
    setOnlyRaining(false);
    setSelectedLocality('TODAS');
    setSearchQuery('');
  };

  const handleOpenStation = useCallback((station: Station) => {
    setPicked((was) => ({ station, tap: (was?.tap ?? 0) + 1 }));
    setFootOpen(true);
    setViewMode('map');
  }, []);

  const handleCloseStation = () => {
    setPicked(null);
    setFootOpen(false);
  };

  // The tapped station as it reads now: the lists come again every minute
  const openedStation = picked ? allStations.find((s) => s.IDSENSOR === picked.station.IDSENSOR) ?? picked.station : null;
  const openedDistance =
    openedStation && userLocation && openedStation.LATITUD != null && openedStation.LONGITUD != null
      ? formatDistance(getDistanceInMeters(userLocation.lat, userLocation.lng, Number(openedStation.LATITUD), Number(openedStation.LONGITUD)))
      : undefined;

  const handleTriggerGps = () => {
    setTriggerGpsKey((prev) => prev + 1);
  };

  return (
    <div className="relative flex flex-col h-screen w-screen overflow-hidden font-sans select-none">
      {/* The room behind everything: black */}
      <Stage />

      {/* The head, over the map: it fades from black into it (SABMap) */}
      <Header
        currentSensorType={currentSensorType}
        stats={stats}
        lastUpdated={lastUpdated}
        dataSource={dataSource}
        isLoading={isLoading}
        onRefresh={() => loadData(currentSensorType)}
        besideRef={setBesideTitle}
      />

      {/* Main View Area */}
      <main className="flex-1 relative z-10 overflow-hidden flex flex-col">
        {viewMode === 'map' ? (
          <div className="relative w-full h-full">
            {/* Full Leaflet Map */}
            <SABMap
              stations={displayedStations}
              allStations={allStations}
              currentSensorType={currentSensorType}
              picked={picked}
              onOpenStation={handleOpenStation}
              footRef={footRef}
              besideTitle={besideTitle}
              footOpen={footOpen}
              localidadesGeoJson={localidadesGeoJson}
              showRadar={showRadar}
              onToggleRadar={setShowRadar}
              radarOpacity={radarOpacity}
              onChangeRadarOpacity={setRadarOpacity}
              radarNonce={radarNonce}
              onRefreshRadar={() => setRadarNonce(Date.now())}
              onLocationChange={setUserLocation}
              onLocatingStateChange={setIsLocatingGps}
              triggerGpsKey={triggerGpsKey}
              radarMode={radarMode}
              onChangeRadarMode={setRadarMode}
            />

            {/* What matters now, and under it the legend or the station you tapped */}
            <div className="absolute bottom-0 left-0 right-0 sm:left-auto sm:right-[var(--page)] sm:w-[400px] z-20" ref={footRef}>
              <FootPanel
                currentSensorType={currentSensorType}
                stats={stats}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                onlyRaining={onlyRaining}
                onToggleOnlyRaining={() => setOnlyRaining(!onlyRaining)}
                onResetFilters={handleResetFilters}
                nearest={closestStationInfo?.station ?? null}
                nearestDistance={closestStationInfo?.distanceFormatted}
                isLocatingGps={isLocatingGps}
                onTriggerGps={handleTriggerGps}
                onSelectStation={handleOpenStation}
                station={openedStation}
                stationDistance={openedDistance}
                onCloseStation={handleCloseStation}
                open={footOpen}
                onToggle={() => setFootOpen((o) => !o)}
              />
            </div>
          </div>
        ) : (
          /* Table / Directory View */
          <StationDirectoryTable
            stations={allStations}
            currentSensorType={currentSensorType}
            onSelectStationOnMap={handleOpenStation}
            onOpenStationHistory={handleOpenStation}
          />
        )}
      </main>

      {/* The tabs: one per thing the SAB measures, across the bottom; a clay light glides to the
          one you open, and the head puts itself together (Header) */}
      <nav className="nv-bar nv-bottom nv-tabbar relative z-30 h-[72px] shrink-0" role="tablist" aria-label={T('Variables')}>
        <span className="nv-glide" ref={glideRef} style={{ width: `${100 / SENSOR_TYPES.length}%` }} aria-hidden="true" />
        {SENSOR_TYPES.map((type) => {
          const on = currentSensorType === type.id;
          return (
            <button
              key={type.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => handleSelectSensorType(type.id)}
            >
              <NovaIcon name={type.icon} on={on} />
              <span>{T(type.shortName)}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
