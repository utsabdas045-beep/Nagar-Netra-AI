import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ExternalLink,
  Filter,
  MapPin,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { LeafletHazardMap } from '../components/LeafletHazardMap';
import { SafeImage } from '../components/SafeImage';
import {
  HazardCategory,
  HazardReport,
  HazardSeverity,
  PageId,
  ReportStatus,
} from '../types/hazard';
import {
  formatDateTime,
  getSeverityColorHex,
  getSeverityTextClass,
  getStatusTextClass,
} from '../utils/formatters';

interface LiveHazardMapPageProps {
  reports: HazardReport[];
  initialSelectedId?: string | null;
  onNavigate: (page: PageId) => void;
  onTrackReport: (id: string) => void;
}

const CATEGORIES: (HazardCategory | 'All')[] = [
  'All',
  'Pothole',
  'Waterlogging',
  'Road damage',
  'Construction',
  'Other',
];

const SEVERITIES: (HazardSeverity | 'All')[] = ['All', 'Critical', 'High', 'Medium', 'Low'];

const STATUSES: (ReportStatus | 'All')[] = [
  'All',
  'Verified',
  'Pending Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
  'Duplicate',
];

export const LiveHazardMapPage: React.FC<LiveHazardMapPageProps> = ({
  reports,
  initialSelectedId,
  onNavigate,
  onTrackReport,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<HazardCategory | 'All'>('All');
  const [severityFilter, setSeverityFilter] = useState<HazardSeverity | 'All'>('All');
  const [statusFilter, setStatusFilter] = useState<ReportStatus | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId ?? reports[0]?.id ?? null
  );

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (severityFilter !== 'All' && r.severity !== severityFilter) return false;
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.id} ${r.locationName} ${r.district} ${r.description} ${r.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, categoryFilter, severityFilter, statusFilter, searchQuery]);

  const selectedHazard = useMemo(() => {
    if (!selectedId) return null;
    return (
      filteredReports.find((r) => r.id === selectedId) ??
      reports.find((r) => r.id === selectedId) ??
      null
    );
  }, [filteredReports, reports, selectedId]);

  const resetFilters = () => {
    setCategoryFilter('All');
    setSeverityFilter('All');
    setStatusFilter('All');
    setSearchQuery('');
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-teal-400 font-medium">
            <Filter className="w-3.5 h-3.5" />
            <span>Demo Data · {filteredReports.length} of {reports.length} hazard markers shown</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search street, district, or ID..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#0B1220] border border-white/15 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>

            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as HazardSeverity | 'All')}
              className="px-3 py-2 text-xs bg-[#0B1220] border border-white/15 rounded-lg text-slate-100 focus:outline-none focus:border-[#3B82F6]"
            >
              {SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  Severity: {sev}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by verification status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ReportStatus | 'All')}
              className="px-3 py-2 text-xs bg-[#0B1220] border border-white/15 rounded-lg text-slate-100 focus:outline-none focus:border-[#3B82F6]"
            >
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  Status: {st}
                </option>
              ))}
            </select>

            {(categoryFilter !== 'All' ||
              severityFilter !== 'All' ||
              statusFilter !== 'All' ||
              searchQuery) && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-[#0B1220] border border-white/15 rounded-lg cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* Interactive Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/[0.06]">
          {CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#3B82F6] text-white'
                    : 'bg-[#0B1220] text-slate-300 hover:text-white border border-white/10'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Map + Details Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-3">
          {filteredReports.length === 0 ? (
            <div className="h-[540px] bg-[#162338] border border-white/[0.08] rounded-xl flex flex-col items-center justify-center p-6 text-center">
              <AlertTriangle className="w-8 h-8 text-amber-400 mb-3" />
              <h2 className="text-base font-semibold text-white mb-1">
                No matching hazard reports
              </h2>
              <p className="text-sm text-slate-400 max-w-md mb-4">
                No incidents matched your current filter combination. Note that the absence of reports does not mean a roadway is clear or safe.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] rounded-lg cursor-pointer"
              >
                Show All Demo Hazards
              </button>
            </div>
          ) : (
            <LeafletHazardMap
              hazards={filteredReports}
              selectedHazardId={selectedId}
              onSelectHazard={(h) => setSelectedId(h.id)}
              heightClass="h-[540px]"
            />
          )}

          {/* Map Legend & Source Distinction */}
          <div className="bg-[#162338] border border-white/[0.08] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-medium text-slate-300">Severity Legend:</span>
              {(['Critical', 'High', 'Medium', 'Low'] as HazardSeverity[]).map((sev) => (
                <span key={sev} className="inline-flex items-center gap-1.5 text-slate-300">
                  <span
                    className="w-3 h-3 rounded-full inline-block"
                    style={{ backgroundColor: getSeverityColorHex(sev) }}
                  />
                  <span>{sev}</span>
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full border-2 border-white inline-block" />
                <span>Admin Verified</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full border-2 border-dashed border-sky-400 inline-block" />
                <span>AI-Suggested</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full border-2 border-slate-300 inline-block" />
                <span>Citizen Report</span>
              </span>
            </div>
          </div>
        </div>

        {/* Hazard Details Side Panel */}
        <aside className="xl:col-span-4 bg-[#162338] border border-white/[0.08] rounded-xl overflow-hidden">
          {selectedHazard ? (
            <div>
              <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">Selected Incident · Demo Data</div>
                  <div className="text-base font-bold font-mono text-white">
                    {selectedHazard.id}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Clear selected hazard"
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="h-48 w-full bg-[#0B1220]">
                <SafeImage
                  src={selectedHazard.imageUrl}
                  alt={`${selectedHazard.category} at ${selectedHazard.locationName}`}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-white">{selectedHazard.category}</span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className={`font-semibold ${getSeverityTextClass(selectedHazard.severity)}`}>
                    {selectedHazard.severity} Severity
                  </span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className={`font-semibold ${getStatusTextClass(selectedHazard.status)}`}>
                    {selectedHazard.status}
                  </span>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed">
                  {selectedHazard.description}
                </p>

                <div className="pt-3 border-t border-white/[0.08] space-y-2.5 text-xs">
                  <div className="flex items-start gap-2 text-slate-300">
                    <MapPin className="w-4 h-4 text-[#3B82F6] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-medium text-white">{selectedHazard.locationName}</div>
                      <div className="font-mono text-slate-400 mt-0.5">
                        {selectedHazard.latitude.toFixed(4)}, {selectedHazard.longitude.toFixed(4)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-slate-300">
                    <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
                    <span>
                      Source: <strong className="text-white">{selectedHazard.source}</strong>
                      <span className="text-slate-400">
                        {' '}
                        (AI hint:{' '}
                        {selectedHazard.aiSuggestedCategory
                          ? `${selectedHazard.aiSuggestedCategory} · ${selectedHazard.aiConfidence ?? 0}%`
                          : 'unavailable'}
                        )
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-slate-300">
                    <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Reported {formatDateTime(selectedHazard.reportedAt)}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => onTrackReport(selectedHazard.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer"
                  >
                    <span>Track Progress</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    className="px-3 py-2 text-xs font-semibold text-slate-200 bg-[#111C2E] hover:bg-[#1a2a44] border border-white/15 rounded-lg cursor-pointer"
                  >
                    Verify in Admin
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center space-y-2">
              <MapPin className="w-6 h-6 text-[#3B82F6] mx-auto" />
              <h3 className="text-sm font-semibold text-white">Select a Hazard Marker</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Click any colored point on the OpenStreetMap view to inspect its photo, coordinates, AI classification confidence, and verification status.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
