import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Route,
  ShieldAlert,
} from 'lucide-react';
import { LeafletHazardMap } from '../components/LeafletHazardMap';
import { HazardReport, PageId, RouteRecommendationResult } from '../types/hazard';
import { getSeverityTextClass } from '../utils/formatters';

interface RouteComparisonPageProps {
  result: RouteRecommendationResult;
  allHazards: HazardReport[];
  onRecalculate: () => Promise<void>;
  onNavigate: (page: PageId) => void;
}

export const RouteComparisonPage: React.FC<RouteComparisonPageProps> = ({
  result,
  allHazards,
  onRecalculate,
  onNavigate,
}) => {
  const [recalculating, setRecalculating] = useState(false);

  const [routeA, routeB = routeA] = result.routes;
  const single = result.routes.length === 1;
  const activeVerifiedHazards = allHazards.filter((h) =>
    ['Verified', 'Assigned', 'In Progress'].includes(h.status)
  );

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      await onRecalculate();
    } finally {
      setRecalculating(false);
    }
  };

  const timeDelta = Math.abs(routeA.estimatedTimeMinutes - routeB.estimatedTimeMinutes);
  const distDelta = Math.abs(routeA.distanceKm - routeB.distanceKm).toFixed(1);

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-teal-400 font-medium mb-1">
            <span>{result.simulated ? 'SIMULATED route comparison (not real roads)' : 'Live road route comparison (OSRM)'}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">{result.query.emergencyType}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-slate-400">
              Data freshness: {result.dataFreshness}
            </span>
          </div>
          <h2 className="text-lg font-bold text-white">
            {result.query.originName} → {result.query.destinationName}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#0B1220] hover:bg-[#132036] border border-white/15 rounded-lg cursor-pointer"
          >
            Edit Route Inputs
          </button>
          <button
            type="button"
            onClick={handleRecalculate}
            disabled={recalculating}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${recalculating ? 'animate-spin' : ''}`} />
            <span>Recalculate Routes</span>
          </button>
        </div>
      </div>

      {/* Interactive Comparison Map */}
      <div className="space-y-3">
        <LeafletHazardMap
          hazards={activeVerifiedHazards}
          routes={result.routes}
          origin={{ name: result.query.originName, coords: result.query.originCoords }}
          destination={{
            name: result.query.destinationName,
            coords: result.query.destinationCoords,
          }}
          heightClass="h-[430px]"
        />

        <div className="bg-[#162338] border border-white/[0.08] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-5">
            {result.routes.map((r) => (
              <span key={r.id} className="inline-flex items-center gap-2 text-slate-200">
                <span className="w-5 h-1 rounded inline-block" style={{ backgroundColor: r.color }} />
                <span>{r.label} · {r.corridorName}</span>
              </span>
            ))}
          </div>
          <div className="text-slate-400">
            Showing {activeVerifiedHazards.length} verified active hazard(s)
          </div>
        </div>
      </div>

      {/* Recommendation Explanation */}
      <div className="bg-[#162338] border border-teal-500/35 rounded-xl p-5 flex items-start gap-3">
        <CheckCircle2 className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
        <div>
          <div className="text-xs font-semibold text-teal-400 mb-1">
            {result.simulated ? 'Simulated recommendation' : 'Decision-support recommendation'}
          </div>
          <p className="text-sm text-white leading-relaxed">{result.explanation}</p>
        </div>
      </div>

      {/* Route Comparison Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {result.routes.map((route) => (
          <div
            key={route.id}
            className={`bg-[#162338] rounded-xl p-6 border ${
              route.isRecommended ? 'border-[#14B8A6]/60' : 'border-white/[0.08]'
            }`}
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/[0.08]">
              <div>
                <div className="flex items-center gap-2 text-xs mb-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block"
                    style={{ backgroundColor: route.color }}
                  />
                  <span className="font-semibold text-slate-300">{route.corridorName}</span>
                </div>
                <h3 className="text-lg font-bold text-white">{route.label}</h3>
              </div>

              <span
                className={`text-xs font-semibold ${
                  route.isRecommended ? 'text-teal-400' : 'text-slate-400'
                }`}
              >
                {route.isRecommended ? 'Recommended Option' : 'Alternative Corridor'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-4 py-4 border-b border-white/[0.08]">
              <div>
                <div className="text-xs text-slate-400">Est. Travel Time</div>
                <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
                  {route.estimatedTimeMinutes} min
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Distance</div>
                <div className="text-xl font-bold font-mono tabular-nums text-white mt-0.5">
                  {route.distanceKm} km
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Verified Hazards</div>
                <div
                  className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${
                    route.verifiedHazardsOnRoute.length > 0 ? 'text-amber-400' : 'text-teal-400'
                  }`}
                >
                  {route.verifiedHazardsOnRoute.length}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 py-4 text-xs">
              <div>
                <div className="text-slate-400">Hazard Risk Score</div>
                <div className="font-mono font-semibold text-white mt-0.5">
                  {route.riskScore} / 100
                </div>
              </div>
              <div>
                <div className="text-slate-400">Hazard Penalty</div>
                <div className="font-mono font-semibold text-white mt-0.5">
                  +{route.hazardPenaltyMinutes} min
                </div>
              </div>
              <div>
                <div className="text-slate-400">Risk Level</div>
                <div
                  className={`font-semibold mt-0.5 ${
                    route.riskLevel === 'Elevated Risk'
                      ? 'text-red-400'
                      : route.riskLevel === 'Moderate Risk'
                        ? 'text-amber-400'
                        : 'text-teal-400'
                  }`}
                >
                  {route.riskLevel}
                </div>
              </div>
            </div>

            {/* Hazards Encountered List */}
            <div className="pt-3 border-t border-white/[0.08]">
              <div className="text-xs font-medium text-slate-300 mb-2">
                Known Verified Hazards Along Corridor
              </div>
              {route.verifiedHazardsOnRoute.length === 0 ? (
                <p className="text-xs text-slate-400">
                  0 verified hazards currently recorded along this route. Standard road caution still applies.
                </p>
              ) : (
                <ul className="space-y-2">
                  {route.verifiedHazardsOnRoute.map((h) => (
                    <li
                      key={h.id}
                      className="flex items-center justify-between gap-2 text-xs bg-[#0B1220] border border-white/[0.06] rounded-lg px-3 py-2"
                    >
                      <span className="text-slate-200 truncate">
                        <strong className="font-mono text-[#3B82F6] mr-1.5">{h.id}</strong>
                        {h.category} · {h.locationName}
                      </span>
                      <span className={`font-semibold shrink-0 ${getSeverityTextClass(h.severity)}`}>
                        {h.severity}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Comparative Summary Table + Safety Notice */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#162338] border border-white/[0.08] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Corridor Delta Comparison</h3>
          {single && <p className="text-xs text-slate-400">Only one route was returned, so there is nothing to compare.</p>}
          <div className={single ? 'hidden' : "grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs"}>
            <div className="bg-[#0B1220] border border-white/[0.06] rounded-lg p-3.5">
              <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                <Clock className="w-3.5 h-3.5 text-[#3B82F6]" />
                <span>Time Comparison</span>
              </div>
              <div className="font-mono font-semibold text-white text-sm">
                {timeDelta} min difference
              </div>
              <p className="text-slate-400 mt-1">
                Route A: {routeA.estimatedTimeMinutes}m · Route B: {routeB.estimatedTimeMinutes}m
              </p>
            </div>

            <div className="bg-[#0B1220] border border-white/[0.06] rounded-lg p-3.5">
              <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                <Route className="w-3.5 h-3.5 text-teal-400" />
                <span>Distance Comparison</span>
              </div>
              <div className="font-mono font-semibold text-white text-sm">
                {distDelta} km difference
              </div>
              <p className="text-slate-400 mt-1">
                Route A: {routeA.distanceKm} km · Route B: {routeB.distanceKm} km
              </p>
            </div>

            <div className="bg-[#0B1220] border border-white/[0.06] rounded-lg p-3.5">
              <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                <span>Hazard Comparison</span>
              </div>
              <div className="font-mono font-semibold text-white text-sm">
                {routeA.verifiedHazardsOnRoute.length} vs {routeB.verifiedHazardsOnRoute.length} hazards
              </div>
              <p className="text-slate-400 mt-1">
                Based on active verified incidents
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#162338] border border-amber-500/25 rounded-xl p-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-300 leading-relaxed space-y-1.5">
            <div className="font-semibold text-white">Responsible Use &amp; Limitations</div>
            <p>
              NagarNetraAI is a prototype decision-support platform. It is not an official emergency service or ambulance dispatch system. Route recommendations are based on available hazard information and are not guarantees of the fastest or safest journey.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
