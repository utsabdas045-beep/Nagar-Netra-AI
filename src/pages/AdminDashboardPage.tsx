import { DATA_LABEL } from '../services/apiConfig';
import SlaPanel from '../components/SlaPanel';
import { API_CONFIG } from '../services/apiConfig';
import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  RotateCcw,
  Search,
  Sparkles,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import {
  CategoryDistributionChart,
  HotspotChart,
  WeeklyActivityChart,
} from '../components/AnalyticsCharts';
import { SafeImage } from '../components/SafeImage';
import {
  AdminActivityEntry,
  DashboardSummary,
  HazardReport,
  HazardSeverity,
  ReportStatus,
} from '../types/hazard';
import {
  formatDateTime,
  formatShortDate,
  getSeverityTextClass,
  getStatusTextClass,
} from '../utils/formatters';

interface AdminDashboardPageProps {
  reports: HazardReport[];
  summary: DashboardSummary;
  activity: AdminActivityEntry[];
  onUpdateStatus: (
    id: string,
    status: ReportStatus,
    adminNotes?: string,
    severity?: HazardSeverity
  ) => Promise<void>;
  onResetDemo: () => Promise<void>;
}

const STATUS_TABS: (ReportStatus | 'All')[] = [
  'All',
  'Pending',
  'Verified',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
  'Duplicate',
];

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  reports,
  summary,
  activity,
  onUpdateStatus,
  onResetDemo,
}) => {
  const [statusFilter, setStatusFilter] = useState<ReportStatus | 'All'>('All');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [viewingReport, setViewingReport] = useState<HazardReport | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [severityDraft, setSeverityDraft] = useState<HazardSeverity>('Medium');

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.id} ${r.category} ${r.locationName} ${r.district} ${r.aiSuggestedCategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, statusFilter, search]);

  const handleAction = async (
    report: HazardReport,
    newStatus: ReportStatus,
    notes?: string,
    severity?: HazardSeverity
  ) => {
    setBusyId(report.id);
    try {
      await onUpdateStatus(report.id, newStatus, notes, severity);
      setToastMsg(
        `${report.id} updated to "${newStatus}". ${
          newStatus === 'Verified'
            ? 'Eligible for route risk scoring.'
            : newStatus === 'Resolved'
              ? 'Cleared from active route hazard penalties.'
              : ''
        }`
      );
      if (viewingReport?.id === report.id) {
        setViewingReport(null);
      }
    } catch (error) {
      setToastMsg(error instanceof Error ? error.message : 'Update failed.');
    } finally {
      setBusyId(null);
    }
  };

  const openInspectModal = (report: HazardReport) => {
    setViewingReport(report);
    setNoteDraft(report.adminNotes);
    setSeverityDraft(report.severity);
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-teal-400 font-medium mb-1">
            Operations Triage · Admin sign-in is required to change a report
          </p>
          <p className="text-sm text-slate-300">
            Review citizen reports, validate AI classification hints, and manage active corridor incidents.
          </p>
        </div>

        {API_CONFIG.useMockService && (
        <button
          type="button"
          onClick={async () => {
            await onResetDemo();
            setToastMsg('Demo dataset restored to initial 13 seeded reports.');
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#162338] hover:bg-[#1e2f4a] border border-white/15 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
          <span>Reset {DATA_LABEL}</span>
        </button>
        )}
      </div>

      {toastMsg && (
        <div className="bg-[#162338] border border-teal-500/40 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-teal-300">
          <span>{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg('')}
            className="text-slate-400 hover:text-white cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 6 KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-4">
          <div className="text-xs text-slate-400">Total Reports</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white mt-1">
            {summary.totalReports}
          </div>
        </div>
        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-4">
          <div className="text-xs text-slate-400">Pending</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-400 mt-1">
            {summary.pendingReports}
          </div>
        </div>
        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-4">
          <div className="text-xs text-slate-400">Verified Active</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-teal-400 mt-1">
            {summary.verifiedReports}
          </div>
        </div>
        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-4">
          <div className="text-xs text-slate-400">Rejected</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-400 mt-1">
            {summary.rejectedReports}
          </div>
        </div>
        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-4">
          <div className="text-xs text-slate-400">Resolved</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
            {summary.resolvedReports}
          </div>
        </div>
        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-4">
          <div className="text-xs text-slate-400">High-Risk Incidents</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-orange-400 mt-1">
            {summary.highRiskLocations}
          </div>
        </div>
      </div>

      {/* Report Management Table */}
      <div className="bg-[#162338] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-white/[0.08] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-white">
              Report Moderation Queue ({filteredReports.length})
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, location, category..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#0B1220] border border-white/15 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_TABS.map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#3B82F6] text-white'
                      : 'bg-[#0B1220] text-slate-300 hover:text-white border border-white/10'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400 bg-[#111C2E]/60">
                <th className="py-3 px-4">Report ID</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">AI Hint</th>
                <th className="py-3 px-4">Confidence</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-sm text-slate-400">
                    No reports match the current filter.
                  </td>
                </tr>
              ) : (
                filteredReports.map((report) => {
                  const isBusy = busyId === report.id;
                  return (
                    <tr key={report.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#3B82F6] whitespace-nowrap">
                        {report.id}
                      </td>
                      <td className="py-3 px-4 text-slate-200 whitespace-nowrap">
                        {report.category}
                      </td>
                      <td className="py-3 px-4 text-slate-300 max-w-[200px] truncate">
                        {report.locationName}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                        {formatShortDate(report.reportedAt)}
                      </td>
                      <td className={`py-3 px-4 font-medium whitespace-nowrap ${getSeverityTextClass(report.severity)}`}>
                        {report.severity}
                      </td>
                      <td className="py-3 px-4 text-sky-300 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          {report.aiSuggestedCategory ?? 'Unavailable'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                        {report.aiConfidence === null ? '—' : `${report.aiConfidence}%`}
                      </td>
                      <td className={`py-3 px-4 font-semibold whitespace-nowrap ${getStatusTextClass(report.status)}`}>
                        {report.status}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="View report details"
                            onClick={() => openInspectModal(report)}
                            className="p-1.5 text-slate-300 hover:text-white bg-[#0B1220] border border-white/10 rounded-md cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            title="Verify report"
                            onClick={() => handleAction(report, 'Verified')}
                            className="p-1.5 text-teal-400 hover:bg-teal-500/15 bg-[#0B1220] border border-white/10 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            title="Mark resolved"
                            onClick={() => handleAction(report, 'Resolved')}
                            className="p-1.5 text-emerald-400 hover:bg-emerald-500/15 bg-[#0B1220] border border-white/10 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            <Wrench className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            title="Mark duplicate"
                            onClick={() => handleAction(report, 'Duplicate')}
                            className="p-1.5 text-slate-300 hover:bg-white/10 bg-[#0B1220] border border-white/10 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            title="Reject report"
                            onClick={() => handleAction(report, 'Rejected')}
                            className="p-1.5 text-red-400 hover:bg-red-500/15 bg-[#0B1220] border border-white/10 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Analytics & Activity Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Hazard Category Analytics</h3>
          <CategoryDistributionChart breakdown={summary.categoryBreakdown} />
        </div>

        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">District Hotspot Density</h3>
          <HotspotChart hotspots={summary.hotspots} />
        </div>

        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Weekly Report Trends</h3>
          <WeeklyActivityChart trend={summary.weeklyTrend} />
        </div>
      </div>

      {/* Recent Admin Activity */}
      <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
        <h3 className="text-sm font-semibold text-white mb-4">Recent Admin Activity</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {activity.slice(0, 4).map((act) => (
            <div
              key={act.id}
              className="bg-[#0B1220] border border-white/[0.06] rounded-lg p-3.5 space-y-1.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-semibold text-[#3B82F6]">{act.reportId}</span>
                <span className="text-slate-500 font-mono">{formatDateTime(act.timestamp)}</span>
              </div>
              <div className="font-semibold text-white">{act.action}</div>
              <p className="text-slate-400 leading-relaxed">{act.details}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Inspection Modal */}
      {viewingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
          <div className="bg-[#162338] border border-white/15 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400">Operations Inspection · {DATA_LABEL}</div>
                <h3 className="text-lg font-bold font-mono text-white">{viewingReport.id}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingReport(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
                aria-label="Close inspection dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="h-52 rounded-xl overflow-hidden border border-white/10">
                <SafeImage
                  src={viewingReport.imageUrl}
                  alt={viewingReport.locationName}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block">Reported Category</span>
                  <span className="font-semibold text-white">{viewingReport.category}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">AI Hint</span>
                  <span className="font-semibold text-sky-300">
                    {viewingReport.aiSuggestedCategory
                      ? `${viewingReport.aiSuggestedCategory} (${viewingReport.aiConfidence ?? 0}%)`
                      : 'Unavailable'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Current Status</span>
                  <span className={`font-semibold ${getStatusTextClass(viewingReport.status)}`}>
                    {viewingReport.status}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Coordinates</span>
                  <span className="font-mono text-slate-200">
                    {viewingReport.latitude.toFixed(4)}, {viewingReport.longitude.toFixed(4)}
                  </span>
                </div>
              </div>

              <div>
                <SlaPanel report={viewingReport} />
                <div className="text-xs font-medium text-slate-400 mb-1">Description</div>
                <p className="text-sm text-slate-200 leading-relaxed">{viewingReport.description}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="modal-severity" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Adjust Severity
                  </label>
                  <select
                    id="modal-severity"
                    value={severityDraft}
                    onChange={(e) => setSeverityDraft(e.target.value as HazardSeverity)}
                    className="w-full px-3 py-2 text-xs bg-[#0B1220] border border-white/15 rounded-lg text-white"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="modal-notes" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Moderator Notes
                  </label>
                  <input
                    id="modal-notes"
                    type="text"
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#0B1220] border border-white/15 rounded-lg text-white"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleAction(viewingReport, 'Verified', noteDraft, severityDraft)}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-500 rounded-lg cursor-pointer"
                >
                  Verify Report
                </button>
                <button
                  type="button"
                  onClick={() => handleAction(viewingReport, 'Assigned', noteDraft, severityDraft)}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer"
                >
                  Assign Crew
                </button>
                <button
                  type="button"
                  onClick={() => handleAction(viewingReport, 'In Progress', noteDraft, severityDraft)}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg cursor-pointer"
                >
                  Mark In Progress
                </button>
                <button
                  type="button"
                  onClick={() => handleAction(viewingReport, 'Resolved', noteDraft, severityDraft)}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
                >
                  Mark Resolved
                </button>
                <button
                  type="button"
                  onClick={() => handleAction(viewingReport, 'Duplicate', noteDraft, severityDraft)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#0B1220] border border-white/15 rounded-lg cursor-pointer"
                >
                  Mark Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => handleAction(viewingReport, 'Rejected', noteDraft, severityDraft)}
                  className="px-3.5 py-2 text-xs font-semibold text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg cursor-pointer"
                >
                  Reject
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
