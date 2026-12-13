import React, { useMemo, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { LeafletHazardMap } from '../components/LeafletHazardMap';
import { HazardReport, PageId } from '../types/hazard';
import { getStatusTextClass } from '../utils/formatters';

interface LiveHazardMapPageProps {
  reports: HazardReport[];
  initialSelectedId?: string | null;
  onNavigate: (page: PageId) => void;
  onTrackReport: (id: string) => void;
}

export const LiveHazardMapPage: React.FC<LiveHazardMapPageProps> = ({
  reports,
  initialSelectedId,
  onNavigate,
  onTrackReport,
}) => {
  const [selectedId, setSelectedId] = useState(initialSelectedId ?? null);
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? reports.filter((r) => `${r.id} ${r.category} ${r.locationName} ${r.status}`.toLowerCase().includes(q))
      : reports;
  }, [reports, query]);
  const selected = reports.find((r) => r.id === selectedId) ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs text-teal-400 font-medium mb-1">Live Report Map</p>
          <h2 className="text-xl font-bold text-white">Active and Historical Road Hazards</h2>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reports..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#162338] border border-white/15 rounded-lg text-white"
          />
        </div>
      </div>
      <LeafletHazardMap
        hazards={filtered}
        selectedHazardId={selectedId}
        onSelectHazard={(report) => setSelectedId(report.id)}
        heightClass="h-[480px]"
      />
      {selected && (
        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs mb-1">
              <MapPin className="w-4 h-4 text-[#3B82F6]" />
              <span className="font-mono text-[#3B82F6]">{selected.id}</span>
              <span className={`font-semibold ${getStatusTextClass(selected.status)}`}>{selected.status}</span>
            </div>
            <h3 className="text-white font-semibold truncate">{selected.locationName}</h3>
            <p className="text-xs text-slate-400 mt-1">{selected.category} · {selected.description}</p>
          </div>
          <button
            type="button"
            onClick={() => onTrackReport(selected.id)}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] rounded-lg"
          >
            Track this report
          </button>
        </div>
      )}
      <button type="button" onClick={() => onNavigate('report')} className="text-xs text-teal-400">
        Submit another hazard report
      </button>
    </div>
  );
};