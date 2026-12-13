import { DATA_LABEL } from '../services/apiConfig';
import React from 'react';
import { ArrowRight, Clock, MapPin } from 'lucide-react';
import {
  CategoryDistributionChart,
  SeverityBreakdownChart,
  WeeklyActivityChart,
} from '../components/AnalyticsCharts';
import { LeafletHazardMap } from '../components/LeafletHazardMap';
import { AdminActivityEntry, DashboardSummary, HazardReport, PageId } from '../types/hazard';
import {
  formatDateTime,
  formatShortDate,
  getSeverityTextClass,
  getStatusTextClass,
} from '../utils/formatters';

interface DashboardPageProps {
  reports: HazardReport[];
  summary: DashboardSummary;
  activity: AdminActivityEntry[];
  onNavigate: (page: PageId) => void;
  onInspectReport: (reportId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  reports,
  summary,
  activity,
  onNavigate,
  onInspectReport,
}) => {
  const recentReports = reports.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Header Context */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-teal-400 font-medium mb-1">
            {DATA_LABEL} · Updates live as reports are added or verified
          </p>
          <p className="text-sm text-slate-300">
            Citywide hazard overview across {summary.monitoredCorridors} reported locations.{summary.slaCompliancePercent != null && ` SLA compliance ${summary.slaCompliancePercent}% · average resolution ${summary.averageResolutionHours} h.`}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('map')}
            className="px-4 py-2 text-xs font-semibold text-slate-200 bg-[#162338] hover:bg-[#1e2f4b] border border-white/15 rounded-lg whitespace-nowrap cursor-pointer"
          >
            Full Hazard Map
          </button>
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#14B8A6] hover:bg-[#0d9488] rounded-lg whitespace-nowrap cursor-pointer"
          >
            Plan Emergency Route
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
          <div className="text-xs text-slate-400 mb-1.5">Total Reported Hazards</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white">
            {summary.totalReports}
          </div>
          <div className="text-xs text-slate-400 mt-1">{DATA_LABEL}</div>
        </div>

        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
          <div className="text-xs text-slate-400 mb-1.5">Verified Hazards</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-teal-400">
            {summary.verifiedReports}
          </div>
          <div className="text-xs text-slate-400 mt-1">Active in routing</div>
        </div>

        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
          <div className="text-xs text-slate-400 mb-1.5">Pending Reports</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-400">
            {summary.pendingReports}
          </div>
          <div className="text-xs text-slate-400 mt-1">Awaiting review</div>
        </div>

        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
          <div className="text-xs text-slate-400 mb-1.5">Resolved Reports</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
            {summary.resolvedReports}
          </div>
          <div className="text-xs text-slate-400 mt-1">Cleared corridors</div>
        </div>

        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5 col-span-2 md:col-span-1">
          <div className="text-xs text-slate-400 mb-1.5">Active High-Risk Sites</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-400">
            {summary.highRiskLocations}
          </div>
          <div className="text-xs text-slate-400 mt-1">Critical &amp; High severity</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">Hazard Category Distribution</h2>
            <span className="text-xs text-slate-400">{DATA_LABEL}</span>
          </div>
          <CategoryDistributionChart breakdown={summary.categoryBreakdown} />
        </div>

        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">Weekly Reporting Activity</h2>
            <span className="text-xs text-slate-400">7-Day Window</span>
          </div>
          <WeeklyActivityChart trend={summary.weeklyTrend} />
        </div>

        <div className="bg-[#162338] border border-white/[0.08] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">Severity Breakdown</h2>
            <span className="text-xs text-slate-400">All Reports</span>
          </div>
          <SeverityBreakdownChart severity={summary.severityBreakdown} />
        </div>
      </div>

      {/* Map Preview + Recent Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-[#162338] border border-white/[0.08] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Interactive Corridor Overview</h2>
              <p className="text-xs text-slate-400">
                Click any marker to inspect report details on the full map
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B82F6] hover:text-blue-400 cursor-pointer"
            >
              <span>Expand Map</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <LeafletHazardMap
            hazards={reports}
            heightClass="h-[310px]"
            onSelectHazard={(h) => onInspectReport(h.id)}
          />
        </div>

        <div className="lg:col-span-5 bg-[#162338] border border-white/[0.08] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">Recent Activity Feed</h2>
            <span className="text-xs text-slate-400">Activity Log</span>
          </div>
          <div className="divide-y divide-white/[0.06] flex-1 overflow-y-auto max-h-[310px]">
            {activity.slice(0, 6).map((item) => (
              <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2 text-xs mb-1">
                  <span className="font-semibold text-slate-100">{item.action}</span>
                  <span className="font-mono text-slate-400 tabular-nums shrink-0">
                    {formatDateTime(item.timestamp)}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">{item.details}</p>
                <div className="mt-1 text-xs text-slate-500">
                  <span className="font-mono text-[#3B82F6]">{item.reportId}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{item.actor}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Hazard Reports Table */}
      <div className="bg-[#162338] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Recent Hazard Reports</h2>
            <p className="text-xs text-slate-400">
              Latest submissions across the demonstration area
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="text-xs font-semibold text-[#3B82F6] hover:text-blue-400 cursor-pointer"
          >
            Manage Queue
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400 bg-[#111C2E]/60">
                <th className="py-3 px-4">Report ID</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Reported</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {recentReports.map((report) => (
                <tr
                  key={report.id}
                  onClick={() => onInspectReport(report.id)}
                  className="hover:bg-white/[0.04] transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-[#3B82F6] whitespace-nowrap">
                    {report.id}
                  </td>
                  <td className="py-3 px-4 text-slate-200 whitespace-nowrap">
                    {report.category}
                  </td>
                  <td className="py-3 px-4 text-slate-300">
                    <div className="flex items-center gap-1.5 max-w-xs truncate">
                      <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate">{report.locationName}</span>
                    </div>
                  </td>
                  <td className={`py-3 px-4 font-medium whitespace-nowrap ${getSeverityTextClass(report.severity)}`}>
                    {report.severity}
                  </td>
                  <td className={`py-3 px-4 font-medium whitespace-nowrap ${getStatusTextClass(report.status)}`}>
                    {report.status}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatShortDate(report.reportedAt)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
