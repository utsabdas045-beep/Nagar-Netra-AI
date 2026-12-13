import { DATA_LABEL } from '../services/apiConfig';
import SlaPanel from '../components/SlaPanel';
import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Search,
  XCircle,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import { getReportById } from '../services/civicLensApi';
import { HazardReport, ReportStatus } from '../types/hazard';
import {
  formatDateTime,
  getSeverityTextClass,
  getStatusTextClass,
} from '../utils/formatters';

interface ReportTrackingPageProps {
  reports: HazardReport[];
  initialReportId?: string | null;
}

const TIMELINE_STEPS: ReportStatus[] = [
  'Pending',
  'Verified',
  'Assigned',
  'In Progress',
  'Resolved',
];

export const ReportTrackingPage: React.FC<ReportTrackingPageProps> = ({
  reports,
  initialReportId,
}) => {
  const [queryId, setQueryId] = useState(initialReportId || reports[0]?.id || 'CL-1042');
  const [activeReport, setActiveReport] = useState<HazardReport | null>(null);
  const [notFoundId, setNotFoundId] = useState('');
  const [loading, setLoading] = useState(false);

  const performLookup = async (idToLookup: string) => {
    const trimmed = idToLookup.trim();
    if (!trimmed) return;
    setLoading(true);
    setNotFoundId('');
    try {
      const found = await getReportById(trimmed);
      if (found) {
        setActiveReport(found);
      } else {
        setActiveReport(null);
        setNotFoundId(trimmed.toUpperCase());
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const target = initialReportId || reports[0]?.id || 'CL-1042';
    setQueryId(target);
    performLookup(target);
  }, [initialReportId, reports]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLookup(queryId);
  };

  const quickSampleIds = reports.slice(0, 6).map((r) => r.id);

  const isTerminalAlternative =
    activeReport?.status === 'Rejected' || activeReport?.status === 'Duplicate';

  const currentStageIndex = activeReport
    ? TIMELINE_STEPS.indexOf(activeReport.status)
    : -1;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Lookup Bar */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#162338] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-4"
      >
        <div>
          <p className="text-xs text-teal-400 font-medium mb-1">
            Citizen Transparency Portal · {DATA_LABEL} Tracking
          </p>
          <h2 className="text-lg font-bold text-white">Track Hazard Report Progress</h2>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={queryId}
              onChange={(e) => setQueryId(e.target.value)}
              placeholder="Enter Report ID (e.g., CL-1042)"
              className="w-full pl-10 pr-3 py-2.5 text-sm font-mono bg-[#0B1220] border border-white/15 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? 'Searching...' : 'Track Report'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">Sample Report IDs:</span>
          {quickSampleIds.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setQueryId(id);
                performLookup(id);
              }}
              className={`px-2.5 py-1 font-mono rounded-md border transition-colors cursor-pointer ${
                activeReport?.id === id
                  ? 'bg-[#3B82F6]/20 border-[#3B82F6] text-white'
                  : 'bg-[#0B1220] border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {id}
            </button>
          ))}
        </div>
      </form>

      {/* Not Found State */}
      {notFoundId && (
        <div className="bg-[#162338] border border-red-500/30 rounded-xl p-6 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-white">
              Report ID &ldquo;{notFoundId}&rdquo; Not Found
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Verify the report ID format (e.g., CL-1042) or select one of the sample report IDs above.
            </p>
          </div>
        </div>
      )}

      {/* Active Report Details & Timeline */}
      {activeReport && (
        <div className="space-y-6">
          {/* Status Header Card */}
          <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
              <div>
                <div className="text-xs text-slate-400 mb-1">
                  Tracking Reference · {activeReport.district}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="text-2xl font-bold font-mono text-white">
                    {activeReport.id}
                  </h3>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="text-sm font-medium text-slate-200">
                    {activeReport.category}
                  </span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className={`text-sm font-semibold ${getSeverityTextClass(activeReport.severity)}`}>
                    {activeReport.severity} Severity
                  </span>
                </div>
              </div>

              <div className="text-left sm:text-right">
                <div className="text-xs text-slate-400">Current Status</div>
                <div className={`text-lg font-bold ${getStatusTextClass(activeReport.status)}`}>
                  {activeReport.status}
                </div>
              </div>
            </div>

            {/* Visual Status Timeline */}
            {isTerminalAlternative ? (
              <div className="bg-[#0B1220] border border-white/10 rounded-xl p-5 flex items-start gap-3">
                {activeReport.status === 'Rejected' ? (
                  <XCircle className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
                ) : (
                  <Copy className="w-6 h-6 text-slate-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-sm font-semibold text-white">
                    Closed as {activeReport.status}
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {activeReport.status === 'Rejected'
                      ? 'This report did not advance to active remediation after Operations verification.'
                      : 'This report was consolidated with an existing active hazard incident to prevent duplicate dispatch.'}
                  </p>
                </div>
              </div>
            ) : (
              <div>
                <div className="text-xs font-medium text-slate-400 mb-4">
                  Lifecycle Progression
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  {TIMELINE_STEPS.map((step, index) => {
                    const completed = index <= currentStageIndex;
                    const isCurrent = index === currentStageIndex;
                    return (
                      <div
                        key={step}
                        className={`p-3.5 rounded-lg border transition-colors ${
                          isCurrent
                            ? 'bg-[#3B82F6]/15 border-[#3B82F6]'
                            : completed
                              ? 'bg-[#0B1220] border-teal-500/40'
                              : 'bg-[#0B1220]/60 border-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[11px] font-mono text-slate-400">
                            0{index + 1}
                          </span>
                          {completed ? (
                            <CheckCircle2
                              className={`w-4 h-4 ${
                                isCurrent ? 'text-[#3B82F6]' : 'text-teal-400'
                              }`}
                            />
                          ) : (
                            <Clock className="w-4 h-4 text-slate-600" />
                          )}
                        </div>
                        <div
                          className={`text-xs font-semibold ${
                            completed ? 'text-white' : 'text-slate-500'
                          }`}
                        >
                          {step}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Metadata Grid */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-4 border-t border-white/[0.08]">
              <div className="md:col-span-5 h-52 rounded-xl overflow-hidden border border-white/10">
                <SafeImage
                  src={activeReport.imageUrl}
                  alt={activeReport.locationName}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="md:col-span-7 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block">Submission Date</span>
                    <span className="font-mono text-white mt-0.5 block">
                      {formatDateTime(activeReport.reportedAt)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Location</span>
                    <span className="text-white mt-0.5 inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#3B82F6]" />
                      {activeReport.locationName}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-xs text-slate-400 block mb-1">Citizen Description</span>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {activeReport.description}
                  </p>
                </div>

                <div className="bg-[#0B1220] border border-white/[0.08] rounded-lg p-3.5">
                  <span className="text-xs font-semibold text-teal-400 block mb-1">
                    Operations / Admin Notes
                  </span>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {activeReport.adminNotes}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <SlaPanel report={activeReport} />

          {/* Status History Log */}
          <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-6">
            <h4 className="text-sm font-semibold text-white mb-4">Status History</h4>
            <div className="space-y-3">
              {activeReport.statusHistory.map((entry, idx) => (
                <div
                  key={`${entry.status}-${idx}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/[0.06] last:border-b-0 last:pb-0 text-xs"
                >
                  <div>
                    <span className={`font-semibold mr-2 ${getStatusTextClass(entry.status)}`}>
                      {entry.status}
                    </span>
                    <span className="text-slate-300">{entry.note}</span>
                  </div>
                  <div className="text-slate-400 font-mono shrink-0">
                    {entry.actor} · {formatDateTime(entry.timestamp)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
