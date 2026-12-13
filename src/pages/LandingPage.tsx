import { DATA_LABEL } from '../services/apiConfig';
import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  FilePlus2,
  Layers,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { DEMO_IMAGES } from '../data/demoHazards';
import { DashboardSummary, PageId } from '../types/hazard';
import { SafeImage } from '../components/SafeImage';

interface LandingPageProps {
  summary: DashboardSummary;
  onNavigate: (page: PageId) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ summary, onNavigate }) => {
  return (
    <div className="bg-[#0B1220] text-slate-100">
      {/* Hero Section */}
      <section className="relative border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-14 lg:pt-16 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <div className="flex items-center gap-2 text-xs text-teal-400 font-medium mb-4">
                <span>Urban Safety &amp; Emergency Intelligence</span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400">Prototype Decision Support ({DATA_LABEL})</span>
              </div>

              <h1
                className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.1] mb-5"
                style={{ textWrap: 'balance' }}
              >
                Smarter Roads. Safer Journeys.
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl mb-8">
                NagarNetraAI transforms citizen-reported road hazards into actionable urban intelligence and hazard-aware route recommendations.
              </p>

              <div className="flex flex-wrap items-center gap-4 mb-6">
                <button
                  type="button"
                  onClick={() => onNavigate('report')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>Report a Hazard</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('planner')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-100 bg-[#162338] hover:bg-[#1d2e49] border border-white/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-[#14B8A6]" />
                  <span>Plan Emergency Route</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-6 text-sm text-slate-400">
                <button
                  type="button"
                  onClick={() => onNavigate('map')}
                  className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  <span>Explore Live Hazard Map</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('tracking')}
                  className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
                >
                  <span>Track a Report ID</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full rounded-xl overflow-hidden border border-white/10 bg-[#162338] flex flex-col">
                <div className="relative flex-1 min-h-[280px] sm:min-h-[340px]">
                  <SafeImage
                    src={DEMO_IMAGES.heroCorridor}
                    alt="Aerial view of metropolitan urban road network and lit arterial highway corridors"
                    className="w-full h-full object-cover"
                    fallbackLabel="Metropolitan Corridor View"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220] via-[#0B1220]/35 to-transparent" />

                  <div className="absolute bottom-0 inset-x-0 p-5 sm:p-6">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                      <div>
                        <p className="text-xs text-teal-400 font-medium mb-1">
                          Downtown Metro · OpenStreetMap GIS
                        </p>
                        <p className="text-base font-semibold text-white">
                          Citizen Intake + Verified Corridor Risk Scoring
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('dashboard')}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-[#162338]/90 hover:bg-[#1f314e] border border-white/15 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Open Command Dashboard
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Full-width 4-column KPI strip below hero split */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
              <div className="text-xs text-slate-400 mb-1">Reported Hazards · {DATA_LABEL}</div>
              <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
                {summary.totalReports}
              </div>
              <div className="text-xs text-slate-400 mt-1">
                {summary.pendingReports} awaiting verification
              </div>
            </div>

            <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
              <div className="text-xs text-slate-400 mb-1">Verified Reports · {DATA_LABEL}</div>
              <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-teal-400">
                {summary.verifiedReports}
              </div>
              <div className="text-xs text-slate-400 mt-1">
                Active in route risk scoring
              </div>
            </div>

            <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
              <div className="text-xs text-slate-400 mb-1">Monitored Areas · {DATA_LABEL}</div>
              <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#3B82F6]">
                {summary.monitoredCorridors}
              </div>
              <div className="text-xs text-slate-400 mt-1">
                Downtown &amp; Civic Center grid
              </div>
            </div>

            <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
              <div className="text-xs text-slate-400 mb-1">High-Risk Locations · {DATA_LABEL}</div>
              <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-amber-400">
                {summary.highRiskLocations}
              </div>
              <div className="text-xs text-slate-400 mt-1">
                {summary.resolvedReports} incidents resolved
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-16 border-b border-white/[0.08] bg-[#111C2E]/45">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-[#3B82F6] mb-2">Workflow Architecture</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              How NagarNetraAI Works
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-mono font-semibold text-[#3B82F6]">01. Intake</span>
                  <MapPin className="w-5 h-5 text-slate-400" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">
                  Report a road hazard
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Citizens upload a street photo, select the hazard category, and pinpoint exact coordinates using GPS or an interactive map pin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B82F6] hover:text-blue-400 cursor-pointer"
              >
                <span>Open Reporting Form</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-mono font-semibold text-[#14B8A6]">02. Triage</span>
                  <ShieldCheck className="w-5 h-5 text-slate-400" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">
                  Verify and map the incident
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Operations moderators review incoming submissions, inspect AI category hints, remove duplicates, and publish verified incidents to the GIS layer.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#14B8A6] hover:text-teal-300 cursor-pointer"
              >
                <span>Open Admin Console</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-mono font-semibold text-amber-400">03. Routing</span>
                  <Compass className="w-5 h-5 text-slate-400" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">
                  Recommend alternative routes
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Response planners compare candidate corridors side by side with simulated hazard counts, delay penalties, and risk explanations.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
              >
                <span>Plan Route</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento Section */}
      <section className="py-16 border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-teal-400 mb-2">Core Capabilities</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Designed for Municipal Visibility and Faster Response Decisions
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-[#162338] border border-white/[0.08] rounded-xl p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400 mb-3">
                  <Layers className="w-4 h-4 text-[#3B82F6]" />
                  <span>Interactive OpenStreetMap GIS Layer</span>
                </div>
                <h3 className="text-xl font-bold text-white mb-3">
                  Unified Hazard Filtering &amp; Inspection
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                  Filter potholes, waterlogging, road damage, and active work zones by severity and verification state. Every marker distinguishes between citizen submissions, AI-suggested tags, and moderator-verified hazards.
                </p>
              </div>
              <div className="mt-6 pt-5 border-t border-white/[0.08] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block">Potholes</span>
                  <span className="text-base font-mono font-semibold text-white">
                    {summary.categoryBreakdown.Pothole}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Waterlogging</span>
                  <span className="text-base font-mono font-semibold text-white">
                    {summary.categoryBreakdown.Waterlogging}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Road Damage</span>
                  <span className="text-base font-mono font-semibold text-white">
                    {summary.categoryBreakdown['Road damage']}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Road obstruction</span>
                  <span className="text-base font-mono font-semibold text-white">
                    {summary.categoryBreakdown['Road obstruction']}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-6 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400 mb-3">
                  <CheckCircle2 className="w-4 h-4 text-teal-400" />
                  <span>Transparent Audit Trail</span>
                </div>
                <h3 className="text-xl font-bold text-white mb-3">
                  End-to-End Report Tracking
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Every citizen submission receives a unique tracking ID (such as CL-1042) with a full timestamped progression from Pending through Verification, Dispatch Assignment, and Resolution.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('tracking')}
                className="mt-6 px-4 py-2 text-xs font-semibold text-white bg-[#111C2E] hover:bg-[#1a2b46] border border-white/15 rounded-lg self-start cursor-pointer"
              >
                Track Report ID
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Mission & Responsible Use Disclaimer */}
      <section className="py-14 bg-[#111C2E]/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6">
              <p className="text-xs font-medium text-slate-400 mb-2">Project Mission</p>
              <h2 className="text-2xl font-bold text-white mb-3">
                Bridging Public Road Observations with Safer Emergency Mobility
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Built as a civic-technology hackathon prototype, NagarNetraAI explores how structured community reporting and human-verified GIS layers can help municipal crews prioritize street repairs while giving emergency route planners clearer visibility into roadway obstructions.
              </p>
            </div>

            <div className="lg:col-span-6 bg-[#162338] border border-amber-500/25 rounded-xl p-6">
              <div className="flex items-center gap-2.5 text-amber-400 font-semibold text-sm mb-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Responsible Use &amp; Safety Notice</span>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                NagarNetraAI is a prototype decision-support platform. It is not an official emergency service or ambulance dispatch system. Route recommendations are based on available hazard information and are not guarantees of the fastest or safest journey.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <div>
            <span className="font-semibold text-white">NagarNetraAI</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Urban Safety &amp; Emergency Intelligence Prototype ({DATA_LABEL})</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => onNavigate('dashboard')} className="hover:text-white cursor-pointer">
              Dashboard
            </button>
            <button type="button" onClick={() => onNavigate('map')} className="hover:text-white cursor-pointer">
              Hazard Map
            </button>
            <button type="button" onClick={() => onNavigate('planner')} className="hover:text-white cursor-pointer">
              Route Planner
            </button>
            <button type="button" onClick={() => onNavigate('admin')} className="hover:text-white cursor-pointer">
              Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
