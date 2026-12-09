import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, LocateFixed } from 'lucide-react';
import { DEMO_DISTRICT_CENTER } from '../data/demoHazards';
import { HazardReport, RouteCandidate } from '../types/hazard';
import { getSeverityColorHex } from '../utils/formatters';

interface LeafletHazardMapProps {
  hazards: HazardReport[];
  selectedHazardId?: string | null;
  onSelectHazard?: (hazard: HazardReport) => void;
  heightClass?: string;
  center?: [number, number];
  zoom?: number;
  // Interactive pin picker mode (Report Hazard page)
  pickerCoords?: [number, number] | null;
  onPickerChange?: (lat: number, lng: number) => void;
  // Route comparison mode
  routes?: RouteCandidate[];
  origin?: { name: string; coords: [number, number] };
  destination?: { name: string; coords: [number, number] };
  showThemeToggle?: boolean;
}

function createHazardDivIcon(hazard: HazardReport, isSelected: boolean): L.DivIcon {
  const color = getSeverityColorHex(hazard.severity);
  const ringStyle =
    hazard.source === 'Admin Verified'
      ? 'border: 2.5px solid #FFFFFF;'
      : hazard.source === 'AI-Suggested'
        ? 'border: 2px dashed #38BDF8;'
        : 'border: 2px solid #CBD5E1;';

  const size = isSelected ? 24 : 18;
  const shadow = isSelected
    ? `0 0 0 6px ${color}40, 0 4px 12px rgba(0,0,0,0.6)`
    : `0 2px 8px rgba(0,0,0,0.55)`;

  return L.divIcon({
    className: 'civiclens-marker-icon',
    html: `<div style="
      width: ${size}px;
      height: ${size}px;
      border-radius: 50%;
      background: ${color};
      ${ringStyle}
      box-shadow: ${shadow};
      transition: transform 150ms ease;
    "></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function createEndpointIcon(label: string, bg: string): L.DivIcon {
  return L.divIcon({
    className: 'civiclens-endpoint-icon',
    html: `<div style="
      padding: 3px 8px;
      border-radius: 6px;
      background: ${bg};
      color: #ffffff;
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      font-weight: 700;
      border: 1.5px solid #ffffff;
      box-shadow: 0 4px 12px rgba(0,0,0,0.5);
      white-space: nowrap;
    ">${label}</div>`,
    iconSize: [48, 24],
    iconAnchor: [24, 12],
  });
}

export const LeafletHazardMap: React.FC<LeafletHazardMapProps> = ({
  hazards,
  selectedHazardId,
  onSelectHazard,
  heightClass = 'h-[480px]',
  center = DEMO_DISTRICT_CENTER,
  zoom = 14,
  pickerCoords,
  onPickerChange,
  routes,
  origin,
  destination,
  showThemeToggle = true,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routesLayerRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const [darkTiles, setDarkTiles] = useState(true);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    routesLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      routesLayerRef.current = null;
      pickerMarkerRef.current = null;
    };
  }, []);

  // Update hazard markers
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    hazards.forEach((hazard) => {
      const isSelected = hazard.id === selectedHazardId;
      const marker = L.marker([hazard.latitude, hazard.longitude], {
        icon: createHazardDivIcon(hazard, isSelected),
        zIndexOffset: isSelected ? 500 : 0,
      });

      marker.bindTooltip(
        `<div style="font-size:12px;"><strong>${hazard.id}</strong> · ${hazard.category}<br/><span style="color:#94a3b8">${hazard.severity} · ${hazard.status}</span></div>`,
        { direction: 'top', offset: [0, -8] }
      );

      marker.on('click', () => {
        onSelectHazard?.(hazard);
      });

      marker.addTo(layer);
    });
  }, [hazards, selectedHazardId, onSelectHazard]);

  // Pan to selected hazard when changed externally
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedHazardId) return;
    const found = hazards.find((h) => h.id === selectedHazardId);
    if (found) {
      map.panTo([found.latitude, found.longitude], { animate: true });
    }
  }, [selectedHazardId, hazards]);

  // Interactive Picker Marker (Report a Hazard page)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickerCoords) return;

    if (!pickerMarkerRef.current) {
      const pinIcon = L.divIcon({
        className: 'civiclens-picker-icon',
        html: `<div style="
          width: 26px;
          height: 26px;
          border-radius: 50%;
          background: #3B82F6;
          border: 3px solid #FFFFFF;
          box-shadow: 0 0 0 6px rgba(59,130,246,0.35), 0 4px 12px rgba(0,0,0,0.6);
        "></div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const marker = L.marker(pickerCoords, {
        icon: pinIcon,
        draggable: true,
        zIndexOffset: 800,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onPickerChange?.(
          Math.round(pos.lat * 10000) / 10000,
          Math.round(pos.lng * 10000) / 10000
        );
      });

      pickerMarkerRef.current = marker;
    } else {
      pickerMarkerRef.current.setLatLng(pickerCoords);
    }

    map.panTo(pickerCoords, { animate: true });
  }, [pickerCoords, onPickerChange]);

  // Click on map updates picker coords when in picker mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onPickerChange) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      onPickerChange(
        Math.round(e.latlng.lat * 10000) / 10000,
        Math.round(e.latlng.lng * 10000) / 10000
      );
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [onPickerChange]);

  // Render candidate route polylines & origin/destination
  useEffect(() => {
    const map = mapRef.current;
    const layer = routesLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (routes && routes.length > 0) {
      const boundsPoints: [number, number][] = [];

      routes.forEach((route) => {
        const poly = L.polyline(route.coordinates, {
          color: route.color,
          weight: route.isRecommended ? 6 : 4.5,
          opacity: route.isRecommended ? 0.95 : 0.72,
          dashArray: route.isRecommended ? undefined : '8 6',
        }).addTo(layer);

        poly.bindTooltip(
          `<strong>${route.label}</strong> (${route.corridorName})<br/>${route.estimatedTimeMinutes} min · ${route.distanceKm} km · ${route.verifiedHazardsOnRoute.length} verified hazard(s)`,
          { sticky: true }
        );

        route.coordinates.forEach((pt) => boundsPoints.push(pt));
      });

      if (origin) {
        L.marker(origin.coords, {
          icon: createEndpointIcon('START', '#2563EB'),
          zIndexOffset: 700,
        })
          .bindTooltip(`Origin: ${origin.name}`)
          .addTo(layer);
        boundsPoints.push(origin.coords);
      }

      if (destination) {
        L.marker(destination.coords, {
          icon: createEndpointIcon('DEST', '#0F766E'),
          zIndexOffset: 700,
        })
          .bindTooltip(`Destination: ${destination.name}`)
          .addTo(layer);
        boundsPoints.push(destination.coords);
      }

      if (boundsPoints.length > 1) {
        map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36] });
      }
    }
  }, [routes, origin, destination]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (pickerCoords) {
      map.setView(pickerCoords, 15);
    } else if (routes && routes.length > 0) {
      const pts = routes.flatMap((r) => r.coordinates);
      if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [36, 36] });
    } else {
      map.setView(center, zoom);
    }
  };

  return (
    <div className={`relative w-full rounded-xl overflow-hidden border border-white/10 bg-[#0B1220] ${heightClass}`}>
      <div
        ref={containerRef}
        className={`w-full h-full ${darkTiles ? 'leaflet-dark-tiles' : ''}`}
      />

      <div className="absolute top-3 right-3 z-[400] flex items-center gap-2">
        {showThemeToggle && (
          <button
            type="button"
            onClick={() => setDarkTiles((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#111C2E]/95 text-slate-200 hover:text-white border border-white/15 rounded-lg shadow-md cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>{darkTiles ? 'Dark Map' : 'Standard OSM'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleRecenter}
          title="Recenter map"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-[#111C2E]/95 text-slate-200 hover:text-white border border-white/15 rounded-lg shadow-md cursor-pointer"
        >
          <LocateFixed className="w-3.5 h-3.5 text-teal-400" />
          <span className="hidden sm:inline">Center</span>
        </button>
      </div>
    </div>
  );
};
