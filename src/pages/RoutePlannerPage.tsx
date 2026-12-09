import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Compass,
  Crosshair,
  Loader2,
  MapPin,
  ShieldAlert,
} from 'lucide-react';
import { DEMO_DISTRICT_CENTER, PRESET_CORRIDORS } from '../data/demoHazards';
import { logEmergencyRouteQuery, recommendRoutes } from '../services/civicLensApi';
import { EmergencyType, RouteRecommendationResult } from '../types/hazard';

interface RoutePlannerPageProps {
  onRoutesCalculated: (result: RouteRecommendationResult) => void;
}

const EMERGENCY_TYPES: EmergencyType[] = [
  'Medical emergency',
  'Fire emergency',
  'General emergency',
];

export const RoutePlannerPage: React.FC<RoutePlannerPageProps> = ({
  onRoutesCalculated,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(PRESET_CORRIDORS[0].id);
  const [originName, setOriginName] = useState(PRESET_CORRIDORS[0].originName);
  const [destinationName, setDestinationName] = useState(PRESET_CORRIDORS[0].destinationName);
  const [originCoords, setOriginCoords] = useState<[number, number]>(
    PRESET_CORRIDORS[0].originCoords
  );
  const [destinationCoords, setDestinationCoords] = useState<[number, number]>(
    PRESET_CORRIDORS[0].destinationCoords
  );
  const [emergencyType, setEmergencyType] = useState<EmergencyType>('Medical emergency');
  const [gpsNotice, setGpsNotice] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [loadingRoutes, setLoadingRoutes] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSelectPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    const found = PRESET_CORRIDORS.find((p) => p.id === presetId);
    if (found) {
      setOriginName(found.originName);
      setOriginCoords(found.originCoords);
      setDestinationName(found.destinationName);
      setDestinationCoords(found.destinationCoords);
      setErrorMsg('');
    }
  };

  const handleUseCurrentLocation = () => {
    setGpsNotice('');
    if (!navigator.geolocation) {
      setOriginName('Civic Center Demo Position');
      setOriginCoords(DEMO_DISTRICT_CENTER);
      setSelectedPresetId('custom');
      setGpsNotice('Geolocation unavailable; applied Civic Center demonstration coordinates.');
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lng = Math.round(pos.coords.longitude * 10000) / 10000;
        // If user is far outside demo corridor, preserve readable demo corridor option while noting GPS
        setOriginName(`Current Location (${lat}, ${lng})`);
        setOriginCoords([lat, lng]);
        setSelectedPresetId('custom');
        setGpsNotice(`Current GPS location set (${lat}, ${lng}).`);
        setGpsLoading(false);
      },
      () => {
        setOriginName('Civic Center Station (Demo GPS Fallback)');
        setOriginCoords(PRESET_CORRIDORS[0].originCoords);
        setSelectedPresetId(PRESET_CORRIDORS[0].id);
        setGpsNotice('GPS access declined; reverted to Civic Center Station demonstration coordinates.');
        setGpsLoading(false);
      },
      { timeout: 5000 }
    );
  };

  const handleFindRoutes = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!originName.trim() || !destinationName.trim()) {
      setErrorMsg('Please enter both an origin and a destination.');
      return;
    }

    setLoadingRoutes(true);
    try {
      const result = await recommendRoutes({
        presetId: selectedPresetId === 'custom' ? undefined : selectedPresetId,
        originName: originName.trim(),
        originCoords,
        destinationName: destinationName.trim(),
        destinationCoords,
        emergencyType,
      });
      await logEmergencyRouteQuery(result.query);
      onRoutesCalculated(result);
    } catch {
      setErrorMsg('Unable to compute simulated routes. Please verify inputs and try again.');
    } finally {
      setLoadingRoutes(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Safety Disclaimer */}
      <div className="bg-[#162338] border border-amber-500/30 rounded-xl p-4 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          <strong className="text-white">Simulated Decision Support Only:</strong>{' '}
          CivicLens 360 is a prototype decision-support platform. It is not an official emergency service or ambulance dispatch system. Route recommendations are based on available hazard information and are not guarantees of the fastest or safest journey.
        </div>
      </div>

      {/* Main Route Planner Form */}
      <form
        onSubmit={handleFindRoutes}
        className="bg-[#162338] border border-white/[0.08] rounded-xl p-6 sm:p-7 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-white/[0.08]">
          <div>
            <p className="text-xs text-teal-400 font-medium mb-1">
              Simulated Demo Route Scoring · Uses Verified Active Hazards
            </p>
            <h2 className="text-xl font-bold text-white">Plan Hazard-Aware Emergency Route</h2>
          </div>
          <Compass className="w-6 h-6 text-[#3B82F6] hidden sm:block" />
        </div>

        {/* Demo Corridor Presets */}
        <div>
          <span className="block text-xs font-medium text-slate-300 mb-2">
            Demonstration Corridors (Demo Data)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {PRESET_CORRIDORS.map((corridor) => {
              const active = selectedPresetId === corridor.id;
              return (
                <button
                  key={corridor.id}
                  type="button"
                  onClick={() => handleSelectPreset(corridor.id)}
                  className={`p-3 rounded-lg text-left border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#3B82F6]/15 border-[#3B82F6] text-white'
                      : 'bg-[#0B1220] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-semibold truncate">{corridor.originName.split('(')[0]}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                    to {corridor.destinationName}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Origin & Destination Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="route-origin" className="text-xs font-medium text-slate-300">
                Origin Location
              </label>
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={gpsLoading}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-400 hover:text-teal-300 cursor-pointer"
              >
                {gpsLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Crosshair className="w-3.5 h-3.5" />
                )}
                <span>Use Current Location</span>
              </button>
            </div>
            <div className="relative">
              <MapPin className="w-4 h-4 text-[#3B82F6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="route-origin"
                type="text"
                value={originName}
                onChange={(e) => {
                  setOriginName(e.target.value);
                  setSelectedPresetId('custom');
                }}
                placeholder="Enter starting intersection or hub"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#0B1220] border border-white/15 rounded-lg text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
            {gpsNotice && <p className="text-[11px] text-slate-400 mt-1.5">{gpsNotice}</p>}
          </div>

          <div>
            <label htmlFor="route-dest" className="block text-xs font-medium text-slate-300 mb-1.5">
              Destination Location
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-teal-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="route-dest"
                type="text"
                value={destinationName}
                onChange={(e) => {
                  setDestinationName(e.target.value);
                  setSelectedPresetId('custom');
                }}
                placeholder="Enter hospital, station, or terminal"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#0B1220] border border-white/15 rounded-lg text-white focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>
        </div>

        {/* Emergency Type */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-end">
          <div>
            <label htmlFor="emergency-type" className="block text-xs font-medium text-slate-300 mb-1.5">
              Emergency Classification
            </label>
            <select
              id="emergency-type"
              value={emergencyType}
              onChange={(e) => setEmergencyType(e.target.value as EmergencyType)}
              className="w-full px-3 py-2.5 text-sm bg-[#0B1220] border border-white/15 rounded-lg text-white focus:outline-none focus:border-[#3B82F6]"
            >
              {EMERGENCY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={loadingRoutes}
              className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {loadingRoutes ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ShieldAlert className="w-4 h-4" />
              )}
              <span>Find Routes</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}
      </form>
    </div>
  );
};
