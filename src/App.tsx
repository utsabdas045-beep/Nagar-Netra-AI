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
import { API_CONFIGURATION_WARNING } from './services/apiConfig';

const EMPTY_SUMMARY: DashboardSummary = {
  totalReports: 0,
  verifiedReports: 0,
  pendingReports: 0,
  resolvedReports: 0,
  rejectedReports: 0,
  inProgressReports: 0,
  highRiskLocations: 0,
  monitoredCorridors: 0,
  categoryBreakdown: {
    Pothole: 0,
    'Broken Streetlight': 0,
    'Broken Traffic Signal': 0,
    Waterlogging: 0,
    'Road damage': 0,
    'Road obstruction': 0,
    Other: 0,
  },
  severityBreakdown: { Critical: 0, High: 0, Medium: 0, Low: 0 },
  weeklyTrend: [],
  hotspots: [],
};

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageId>('landing');
  const [reports, setReports] = useState<HazardReport[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [activity, setActivity] = useState<AdminActivityEntry[]>([]);
  const [routeResult, setRouteResult] = useState<RouteRecommendationResult | null>(null);
  const [selectedMapHazardId, setSelectedMapHazardId] = useState<string | null>(null);
  const [trackingReportId, setTrackingReportId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [initializationError, setInitializationError] = useState<string | null>(null);

  const refreshAllData = useCallback(async () => {
    const [reportsResult, summaryResult] = await Promise.allSettled([
      getReports(),
      getDashboardSummary(),
    ]);

    if (reportsResult.status === 'fulfilled') {
      setReports(reportsResult.value);
    } else {
      setReports([]);
      setInitializationError('Hazard reports could not be loaded. The rest of the interface remains available.');
    }
    if (summaryResult.status === 'fulfilled') {
      setSummary(summaryResult.value);
    } else {
      setSummary((current) => current ?? EMPTY_SUMMARY);
      setInitializationError('Dashboard services could not be reached. Retry or continue with the landing page.');
    }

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
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      try {
        const initialize = async () => {
          await Promise.allSettled([
            refreshAllData(),
            (async () => {
              try {
                await buildDefaultRouteComparison();
              } catch {
                // Optional route recommendations must not block the rest of the app.
              }
            })(),
          ]);
        };

        await Promise.race([
          initialize(),
          new Promise<void>((resolve) => {
            fallbackTimer = setTimeout(resolve, 12000);
          }),
        ]);

        if (mounted) {
          setSummary((current) => current ?? EMPTY_SUMMARY);
          setReports((current) => current);
          if (API_CONFIGURATION_WARNING) {
            setInitializationError(API_CONFIGURATION_WARNING);
          }
          setLoading(false);
        }
      } catch (error) {
        if (mounted) {
          setReports((current) => current);
          setSummary((current) => current ?? EMPTY_SUMMARY);
          setInitializationError(
            error instanceof Error
              ? error.message
              : 'Unable to load NagarNetraAI services. Please retry.'
          );
          setLoading(false);
        }
      } finally {
        if (fallbackTimer) clearTimeout(fallbackTimer);
      }
    })();
    return () => {
      mounted = false;
      if (fallbackTimer) clearTimeout(fallbackTimer);
    };
  }, [refreshAllData, buildDefaultRouteComparison]);

  const handleRetry = useCallback(async () => {
    setLoading(true);
    setInitializationError(null);
    try {
      await Promise.race([
        Promise.all([
          refreshAllData(),
          buildDefaultRouteComparison().catch(() => undefined),
        ]),
        new Promise<void>((resolve) => setTimeout(resolve, 12000)),
      ]);
    } catch (error) {
      setInitializationError(
        error instanceof Error
          ? error.message
          : 'Unable to load NagarNetraAI services. Please retry.'
      );
    } finally {
      setLoading(false);
    }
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
          <div className="text-lg font-bold text-white">NagarNetraAI</div>
          <div className="text-xs text-slate-400">Loading NagarNetraAI services...</div>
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
      {initializationError && (
        <div className="mx-4 mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100 md:mx-6" role="alert">
          <span>{initializationError}</span>
          <button
            type="button"
            onClick={handleRetry}
            className="ml-3 rounded-md border border-amber-300/40 px-2 py-1 text-xs font-semibold hover:bg-amber-300/10"
          >
            Retry
          </button>
        </div>
      )}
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
