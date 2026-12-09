import { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import { PRESET_CORRIDORS } from './data/demoHazards';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { LiveHazardMapPage } from './pages/LiveHazardMapPage';
import { ReportHazardPage } from './pages/ReportHazardPage';
import { ReportTrackingPage } from './pages/ReportTrackingPage';
import { RouteComparisonPage } from './pages/RouteComparisonPage';
import { RoutePlannerPage } from './pages/RoutePlannerPage';
import {
  getAdminActivity,
  getDashboardSummary,
  getLastRouteQuery,
  getReports,
  recommendRoutes,
  resetDemoDataset,
  updateReportStatus,
} from './services/civicLensApi';
import {
  AdminActivityEntry,
  DashboardSummary,
  HazardReport,
  HazardSeverity,
  PageId,
  ReportStatus,
  RouteRecommendationResult,
} from './types/hazard';

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageId>('landing');
  const [reports, setReports] = useState<HazardReport[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [activity, setActivity] = useState<AdminActivityEntry[]>([]);
  const [routeResult, setRouteResult] = useState<RouteRecommendationResult | null>(null);
  const [selectedMapHazardId, setSelectedMapHazardId] = useState<string | null>(null);
  const [trackingReportId, setTrackingReportId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAllData = useCallback(async () => {
    const [nextReports, nextSummary] = await Promise.all([
      getReports(),
      getDashboardSummary(),
    ]);
    setReports(nextReports);
    setSummary(nextSummary);
    setActivity(getAdminActivity());
  }, []);

  const buildDefaultRouteComparison = useCallback(async () => {
    const last = getLastRouteQuery();
    const defaultCorridor = PRESET_CORRIDORS[0];
    const result = await recommendRoutes({
      presetId: last?.presetId ?? defaultCorridor.id,
      originName: last?.originName ?? defaultCorridor.originName,
      originCoords: last?.originCoords ?? defaultCorridor.originCoords,
      destinationName: last?.destinationName ?? defaultCorridor.destinationName,
      destinationCoords: last?.destinationCoords ?? defaultCorridor.destinationCoords,
      emergencyType: last?.emergencyType ?? 'Medical emergency',
    });
    setRouteResult(result);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await refreshAllData();
        await buildDefaultRouteComparison();
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refreshAllData, buildDefaultRouteComparison]);

  const handleReportCreated = async (report: HazardReport) => {
    await refreshAllData();
    await buildDefaultRouteComparison();
    setSelectedMapHazardId(report.id);
    setTrackingReportId(report.id);
  };

  const handleUpdateStatus = async (
    id: string,
    status: ReportStatus,
    adminNotes?: string,
    severity?: HazardSeverity
  ) => {
    await updateReportStatus(id, status, adminNotes, severity);
    await refreshAllData();
    await buildDefaultRouteComparison();
  };

  const handleResetDemo = async () => {
    resetDemoDataset();
    await refreshAllData();
    await buildDefaultRouteComparison();
  };

  const handleInspectOnMap = (reportId: string) => {
    setSelectedMapHazardId(reportId);
    setCurrentPage('map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTrackReport = (reportId: string) => {
    setTrackingReportId(reportId);
    setCurrentPage('tracking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRoutesCalculated = (result: RouteRecommendationResult) => {
    setRouteResult(result);
    setCurrentPage('comparison');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRecalculateRoutes = async () => {
    if (!routeResult) {
      await buildDefaultRouteComparison();
      return;
    }
    const last = getLastRouteQuery();
    const updated = await recommendRoutes({
      presetId: last?.presetId,
      originName: routeResult.query.originName,
      originCoords: routeResult.query.originCoords,
      destinationName: routeResult.query.destinationName,
      destinationCoords: routeResult.query.destinationCoords,
      emergencyType: routeResult.query.emergencyType,
    });
    setRouteResult(updated);
  };

  if (loading || !summary) {
    return (
      <div className="min-h-screen bg-[#0B1220] text-slate-200 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="text-lg font-bold text-white">CivicLens 360</div>
          <div className="text-xs text-slate-400">Initializing Demo Intelligence Layer...</div>
        </div>
      </div>
    );
  }

  return (
    <AppShell
      currentPage={currentPage}
      onNavigate={setCurrentPage}
      pendingCount={summary.pendingReports}
    >
      {currentPage === 'landing' && (
        <LandingPage summary={summary} onNavigate={setCurrentPage} />
      )}

      {currentPage === 'dashboard' && (
        <DashboardPage
          reports={reports}
          summary={summary}
          activity={activity}
          onNavigate={setCurrentPage}
          onInspectReport={handleInspectOnMap}
        />
      )}

      {currentPage === 'report' && (
        <ReportHazardPage
          existingReports={reports}
          onReportCreated={handleReportCreated}
          onNavigate={setCurrentPage}
          onTrackReport={handleTrackReport}
        />
      )}

      {currentPage === 'map' && (
        <LiveHazardMapPage
          reports={reports}
          initialSelectedId={selectedMapHazardId}
          onNavigate={setCurrentPage}
          onTrackReport={handleTrackReport}
        />
      )}

      {currentPage === 'planner' && (
        <RoutePlannerPage onRoutesCalculated={handleRoutesCalculated} />
      )}

      {currentPage === 'comparison' && routeResult && (
        <RouteComparisonPage
          result={routeResult}
          allHazards={reports}
          onRecalculate={handleRecalculateRoutes}
          onNavigate={setCurrentPage}
        />
      )}

      {currentPage === 'admin' && (
        <AdminDashboardPage
          reports={reports}
          summary={summary}
          activity={activity}
          onUpdateStatus={handleUpdateStatus}
          onResetDemo={handleResetDemo}
        />
      )}

      {currentPage === 'tracking' && (
        <ReportTrackingPage
          reports={reports}
          initialReportId={trackingReportId}
        />
      )}
    </AppShell>
  );
}
