import {
  INITIAL_ADMIN_ACTIVITY,
  INITIAL_DEMO_HAZARDS,
  PRESET_CORRIDORS,
  PresetCorridor,
} from '../data/demoHazards';
import {
  AdminActivityEntry,
  DashboardSummary,
  EmergencyType,
  HazardCategory,
  HazardReport,
  HazardSeverity,
  ReportStatus,
  RouteCandidate,
  RoutePlannerQuery,
  RouteRecommendationResult,
} from '../types/hazard';
import { API_CONFIG } from './apiConfig';
import { detectorCategoryLabel } from './detector';
import type { DetectorSuggestion } from './detector';

const STORAGE_KEYS = {
  reports: 'civiclens360_reports_v1',
  activity: 'civiclens360_admin_activity_v1',
  lastRouteQuery: 'civiclens360_last_route_query_v1',
};

const ACTIVE_ROUTE_HAZARD_STATUSES: ReportStatus[] = ['Verified', 'Assigned', 'In Progress'];

function readReportsFromStorage(): HazardReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.reports);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(INITIAL_DEMO_HAZARDS));
      return [...INITIAL_DEMO_HAZARDS];
    }
    const parsed = JSON.parse(raw) as HazardReport[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...INITIAL_DEMO_HAZARDS];
  } catch {
    return [...INITIAL_DEMO_HAZARDS];
  }
}

function saveReportsToStorage(reports: HazardReport[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(reports));
  } catch {
    // Graceful fallback if storage quota is constrained
  }
}

function readActivityFromStorage(): AdminActivityEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.activity);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.activity, JSON.stringify(INITIAL_ADMIN_ACTIVITY));
      return [...INITIAL_ADMIN_ACTIVITY];
    }
    const parsed = JSON.parse(raw) as AdminActivityEntry[];
    return Array.isArray(parsed) ? parsed : [...INITIAL_ADMIN_ACTIVITY];
  } catch {
    return [...INITIAL_ADMIN_ACTIVITY];
  }
}

function saveActivityToStorage(entries: AdminActivityEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.activity, JSON.stringify(entries.slice(0, 30)));
  } catch {
    // Graceful fallback
  }
}

export function resetDemoDataset(): {
  reports: HazardReport[];
  activity: AdminActivityEntry[];
} {
  saveReportsToStorage(INITIAL_DEMO_HAZARDS);
  saveActivityToStorage(INITIAL_ADMIN_ACTIVITY);
  return {
    reports: [...INITIAL_DEMO_HAZARDS],
    activity: [...INITIAL_ADMIN_ACTIVITY],
  };
}

// Haversine distance in km
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Minimum distance from point to polyline segment in km
function pointToPolylineDistanceKm(
  lat: number,
  lng: number,
  polyline: [number, number][]
): number {
  let minDist = Infinity;
  for (let i = 0; i < polyline.length - 1; i++) {
    const [ax, ay] = polyline[i];
    const [bx, by] = polyline[i + 1];
    // Project point onto segment in flat local space (valid for urban scale)
    const abx = bx - ax;
    const aby = by - ay;
    const apx = lat - ax;
    const apy = lng - ay;
    const abLenSq = abx * abx + aby * aby;
    const t = abLenSq === 0 ? 0 : Math.max(0, Math.min(1, (apx * abx + apy * aby) / abLenSq));
    const projLat = ax + t * abx;
    const projLng = ay + t * aby;
    const dist = haversineKm(lat, lng, projLat, projLng);
    if (dist < minDist) minDist = dist;
  }
  return minDist;
}

const SEVERITY_WEIGHT: Record<HazardSeverity, number> = {
  Critical: 34,
  High: 22,
  Medium: 12,
  Low: 5,
};

const SEVERITY_PENALTY_MINUTES: Record<HazardSeverity, number> = {
  Critical: 3,
  High: 2,
  Medium: 1,
  Low: 0.5,
};

function evaluateRouteCandidate(
  id: 'route-a' | 'route-b',
  label: string,
  corridorName: string,
  color: string,
  baseTimeMinutes: number,
  distanceKm: number,
  coordinates: [number, number][],
  verifiedHazards: HazardReport[],
  emergencyType: EmergencyType
): RouteCandidate {
  // Hazards within 0.24 km (~240 meters) of the corridor centerline affect the route
  const onRoute = verifiedHazards.filter(
    (h) => pointToPolylineDistanceKm(h.latitude, h.longitude, coordinates) <= 0.24
  );

  const emergencyMultiplier =
    emergencyType === 'Medical emergency'
      ? 1.15
      : emergencyType === 'Fire emergency'
        ? 1.25
        : 1.0;

  const rawPenaltyMin = onRoute.reduce(
    (sum, h) => sum + SEVERITY_PENALTY_MINUTES[h.severity],
    0
  );
  const hazardPenaltyMinutes = Math.round(rawPenaltyMin * 0.8 * 10) / 10;
  const estimatedTimeMinutes = Math.round(baseTimeMinutes + hazardPenaltyMinutes);

  const rawRiskScore = onRoute.reduce(
    (sum, h) => sum + SEVERITY_WEIGHT[h.severity] * emergencyMultiplier,
    0
  );
  const riskScore = Math.min(98, Math.round(rawRiskScore));

  let riskLevel: RouteCandidate['riskLevel'] = 'Low Risk';
  if (riskScore >= 45) {
    riskLevel = 'Elevated Risk';
  } else if (riskScore >= 15) {
    riskLevel = 'Moderate Risk';
  }

  return {
    id,
    label,
    corridorName,
    color,
    baseTimeMinutes,
    estimatedTimeMinutes,
    distanceKm,
    verifiedHazardsOnRoute: onRoute,
    hazardPenaltyMinutes,
    riskScore,
    riskLevel,
    isRecommended: false,
    coordinates,
  };
}

/**
 * GET /api/reports
 */
export async function getReports(filters?: {
  category?: HazardCategory | 'All';
  severity?: HazardSeverity | 'All';
  status?: ReportStatus | 'All';
  search?: string;
}): Promise<HazardReport[]> {
  if (!API_CONFIG.useMockService) {
    const params = new URLSearchParams();
    if (filters?.category && filters.category !== 'All') params.set('category', filters.category);
    if (filters?.severity && filters.severity !== 'All') params.set('severity', filters.severity);
    if (filters?.status && filters.status !== 'All') params.set('status', filters.status);
    const res = await fetch(`${API_CONFIG.baseUrl}${API_CONFIG.endpoints.reports}?${params}`);
    if (!res.ok) throw new Error('Failed to fetch hazard reports from backend.');
    return res.json();
  }

  const all = readReportsFromStorage();
  return all.filter((report) => {
    if (filters?.category && filters.category !== 'All' && report.category !== filters.category) {
      return false;
    }
    if (filters?.severity && filters.severity !== 'All' && report.severity !== filters.severity) {
      return false;
    }
    if (filters?.status && filters.status !== 'All' && report.status !== filters.status) {
      return false;
    }
    if (filters?.search && filters.search.trim().length > 0) {
      const q = filters.search.trim().toLowerCase();
      const hay = `${report.id} ${report.locationName} ${report.district} ${report.description} ${report.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * GET /api/reports/:id
 */
export async function getReportById(id: string): Promise<HazardReport | null> {
  if (!API_CONFIG.useMockService) {
    const res = await fetch(`${API_CONFIG.baseUrl}${API_CONFIG.endpoints.reportById(id)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('Failed to fetch report details.');
    return res.json();
  }

  const normalized = id.trim().toUpperCase();
  const all = readReportsFromStorage();
  return all.find((r) => r.id.toUpperCase() === normalized) ?? null;
}

/**
 * POST /api/reports
 */
export async function createReport(payload: {
  category: HazardCategory;
  description: string;
  locationName: string;
  latitude: number;
  longitude: number;
  imageUrl: string;
  reporterName?: string;
  aiSuggestion?: DetectorSuggestion | null;
}): Promise<HazardReport> {
  if (!API_CONFIG.useMockService) {
    const res = await fetch(`${API_CONFIG.baseUrl}${API_CONFIG.endpoints.reports}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to submit hazard report.');
    return res.json();
  }

  const existing = readReportsFromStorage();
  const maxNumeric = existing.reduce((max, r) => {
    const num = parseInt(r.id.replace(/\D/g, ''), 10);
    return Number.isFinite(num) && num > max ? num : max;
  }, 1048);

  const newId = `CL-${maxNumeric + 1}`;
  const nowIso = new Date().toISOString();
  const aiSuggestion = payload.aiSuggestion ?? null;
  const severityLabels = { low: 'Low', medium: 'Medium', high: 'High' } as const;
  const suggestedSeverity: HazardSeverity = aiSuggestion?.severity
    ? severityLabels[aiSuggestion.severity]
    : 'Medium';

  const newReport: HazardReport = {
    id: newId,
    category: payload.category,
    severity: suggestedSeverity,
    status: 'Pending Review',
    source: 'Citizen Report',
    description: payload.description.trim(),
    locationName: payload.locationName.trim(),
    district: 'Citizen Submitted Corridor',
    latitude: payload.latitude,
    longitude: payload.longitude,
    imageUrl: payload.imageUrl,
    reportedAt: nowIso,
    updatedAt: nowIso,
    reporterName: payload.reporterName?.trim() || 'Citizen Reporter',
    aiSuggestedCategory: aiSuggestion ? detectorCategoryLabel(aiSuggestion.category) : null,
    aiConfidence: aiSuggestion ? Math.round(aiSuggestion.confidence * 100) : null,
    adminNotes: 'Report queued for Operations verification.',
    isDemoData: true,
    statusHistory: [
      {
        status: 'Pending Review',
        timestamp: nowIso,
        actor: 'Citizen Submission',
        note: `Report logged with photo & coordinates (${payload.latitude.toFixed(4)}, ${payload.longitude.toFixed(4)}).`,
      },
    ],
  };

  const updated = [newReport, ...existing];
  saveReportsToStorage(updated);

  const activity = readActivityFromStorage();
  saveActivityToStorage([
    {
      id: `ACT-${Date.now()}`,
      action: 'New Citizen Report',
      reportId: newId,
      actor: newReport.reporterName,
      timestamp: nowIso,
      details: `${newReport.category} reported at ${newReport.locationName}.`,
    },
    ...activity,
  ]);

  return newReport;
}

/**
 * PATCH /api/reports/:id/status
 */
export async function updateReportStatus(
  id: string,
  newStatus: ReportStatus,
  adminNotes?: string,
  severityOverride?: HazardSeverity
): Promise<HazardReport> {
  if (!API_CONFIG.useMockService) {
    const res = await fetch(`${API_CONFIG.baseUrl}${API_CONFIG.endpoints.updateReportStatus(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus, adminNotes, severity: severityOverride }),
    });
    if (!res.ok) throw new Error('Failed to update report status.');
    return res.json();
  }

  const reports = readReportsFromStorage();
  const idx = reports.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error(`Report ${id} not found.`);

  const nowIso = new Date().toISOString();
  const target = reports[idx];
  const noteText =
    adminNotes?.trim() ||
    (newStatus === 'Verified'
      ? 'Verified by Operations; eligible for simulated route risk scoring.'
      : newStatus === 'Rejected'
        ? 'Marked invalid / cleared upon inspection.'
        : newStatus === 'Duplicate'
          ? 'Consolidated with an existing active report.'
          : newStatus === 'Resolved'
            ? 'Field remediation complete; removed from active route penalties.'
            : `Status updated to ${newStatus}.`);

  const updatedReport: HazardReport = {
    ...target,
    status: newStatus,
    severity: severityOverride ?? target.severity,
    source: newStatus === 'Verified' ? 'Admin Verified' : target.source,
    updatedAt: nowIso,
    adminNotes: noteText,
    statusHistory: [
      ...target.statusHistory,
      {
        status: newStatus,
        timestamp: nowIso,
        actor: 'Operations Console',
        note: noteText,
      },
    ],
  };

  const nextReports = [...reports];
  nextReports[idx] = updatedReport;
  saveReportsToStorage(nextReports);

  const activity = readActivityFromStorage();
  saveActivityToStorage([
    {
      id: `ACT-${Date.now()}`,
      action: `Marked ${newStatus}`,
      reportId: id,
      actor: 'Operations Console',
      timestamp: nowIso,
      details: `${target.category} at ${target.locationName} → ${newStatus}`,
    },
    ...activity,
  ]);

  return updatedReport;
}

/**
 * POST /api/routes/recommend & POST /api/emergencies
 */
export async function recommendRoutes(input: {
  presetId?: string;
  originName: string;
  originCoords: [number, number];
  destinationName: string;
  destinationCoords: [number, number];
  emergencyType: EmergencyType;
}): Promise<RouteRecommendationResult> {
  if (!API_CONFIG.useMockService) {
    const res = await fetch(`${API_CONFIG.baseUrl}${API_CONFIG.endpoints.routesRecommend}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error('Route recommendation endpoint failed.');
    return res.json();
  }

  const reports = readReportsFromStorage();
  const verifiedHazards = reports.filter((r) => ACTIVE_ROUTE_HAZARD_STATUSES.includes(r.status));

  let preset: PresetCorridor | undefined = PRESET_CORRIDORS.find((c) => c.id === input.presetId);
  if (!preset) {
    // Build dynamic corridor between custom origin/destination coordinates
    const [oLat, oLng] = input.originCoords;
    const [dLat, dLng] = input.destinationCoords;
    const dist = Math.max(2.4, Math.round(haversineKm(oLat, oLng, dLat, dLng) * 1.35 * 10) / 10);
    const midLat = (oLat + dLat) / 2;
    const midLng = (oLng + dLng) / 2;

    preset = {
      id: 'custom-corridor',
      label: `${input.originName} → ${input.destinationName}`,
      originName: input.originName,
      originCoords: input.originCoords,
      destinationName: input.destinationName,
      destinationCoords: input.destinationCoords,
      routeAName: 'Route A · Primary Direct Corridor',
      routeADistanceKm: dist,
      routeABaseMinutes: Math.max(8, Math.round(dist * 2.3)),
      routeACoords: [
        [oLat, oLng],
        [oLat + (dLat - oLat) * 0.35, oLng + (dLng - oLng) * 0.35],
        [midLat, midLng],
        [oLat + (dLat - oLat) * 0.7, oLng + (dLng - oLng) * 0.7],
        [dLat, dLng],
      ],
      routeBName: 'Route B · Secondary Arterial Bypass',
      routeBDistanceKm: Math.round((dist + 0.9) * 10) / 10,
      routeBBaseMinutes: Math.max(10, Math.round((dist + 0.9) * 2.8)),
      routeBCoords: [
        [oLat, oLng],
        [oLat + (dLat - oLat) * 0.25 - 0.0042, oLng + (dLng - oLng) * 0.25 + 0.0018],
        [midLat - 0.0052, midLng + 0.0022],
        [oLat + (dLat - oLat) * 0.75 - 0.0035, oLng + (dLng - oLng) * 0.75 + 0.0014],
        [dLat, dLng],
      ],
    };
  }

  const routeA = evaluateRouteCandidate(
    'route-a',
    'Route A',
    preset.routeAName,
    '#3B82F6',
    preset.routeABaseMinutes,
    preset.routeADistanceKm,
    preset.routeACoords,
    verifiedHazards,
    input.emergencyType
  );

  const routeB = evaluateRouteCandidate(
    'route-b',
    'Route B',
    preset.routeBName,
    '#14B8A6',
    preset.routeBBaseMinutes,
    preset.routeBDistanceKm,
    preset.routeBCoords,
    verifiedHazards,
    input.emergencyType
  );

  // Recommend route with lower risk score; break ties by faster estimated time
  let recommended: RouteCandidate;
  let other: RouteCandidate;
  if (routeB.riskScore < routeA.riskScore) {
    routeB.isRecommended = true;
    recommended = routeB;
    other = routeA;
  } else if (routeA.riskScore < routeB.riskScore) {
    routeA.isRecommended = true;
    recommended = routeA;
    other = routeB;
  } else if (routeA.estimatedTimeMinutes <= routeB.estimatedTimeMinutes) {
    routeA.isRecommended = true;
    recommended = routeA;
    other = routeB;
  } else {
    routeB.isRecommended = true;
    recommended = routeB;
    other = routeA;
  }

  const timeDiff = recommended.estimatedTimeMinutes - other.estimatedTimeMinutes;
  let explanation = '';
  if (recommended.verifiedHazardsOnRoute.length < other.verifiedHazardsOnRoute.length) {
    explanation =
      timeDiff > 0
        ? `Recommended alternative (${recommended.label}): This route has fewer known verified hazards (${recommended.verifiedHazardsOnRoute.length} vs ${other.verifiedHazardsOnRoute.length}), although estimated travel time is slightly longer (+${timeDiff} min).`
        : `Recommended route (${recommended.label}): Avoids ${other.verifiedHazardsOnRoute.length} known verified hazard(s) on ${other.label} while maintaining a competitive travel time.`;
  } else if (recommended.riskScore < other.riskScore) {
    explanation = `Recommended route (${recommended.label}): Lower simulated hazard severity penalty (${recommended.riskScore} vs ${other.riskScore} risk index) for ${input.emergencyType.toLowerCase()}.`;
  } else {
    explanation = `Recommended route (${recommended.label}): Both corridors currently have comparable verified hazard exposure (${recommended.verifiedHazardsOnRoute.length} active report(s)); ${recommended.label} has the shorter estimated transit time.`;
  }

  const query: RoutePlannerQuery = {
    originName: preset.originName,
    originCoords: preset.originCoords,
    destinationName: preset.destinationName,
    destinationCoords: preset.destinationCoords,
    emergencyType: input.emergencyType,
    requestedAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(STORAGE_KEYS.lastRouteQuery, JSON.stringify({ ...query, presetId: preset.id }));
  } catch {
    // ignore
  }

  return {
    query,
    routes: [routeA, routeB],
    explanation,
    dataFreshness: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    activeVerifiedHazardCount: verifiedHazards.length,
  };
}

/**
 * POST /api/emergencies
 */
export async function logEmergencyRouteQuery(query: RoutePlannerQuery): Promise<void> {
  if (!API_CONFIG.useMockService) {
    await fetch(`${API_CONFIG.baseUrl}${API_CONFIG.endpoints.emergencies}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(query),
    });
    return;
  }
  const activity = readActivityFromStorage();
  saveActivityToStorage([
    {
      id: `ACT-${Date.now()}`,
      action: 'Emergency Route Simulation',
      reportId: 'ROUTE-SIM',
      actor: query.emergencyType,
      timestamp: query.requestedAt,
      details: `${query.originName} → ${query.destinationName}`,
    },
    ...activity,
  ]);
}

/**
 * GET /api/dashboard/summary
 */
export async function getDashboardSummary(): Promise<DashboardSummary> {
  if (!API_CONFIG.useMockService) {
    const res = await fetch(`${API_CONFIG.baseUrl}${API_CONFIG.endpoints.dashboardSummary}`);
    if (!res.ok) throw new Error('Failed to load dashboard summary.');
    return res.json();
  }

  const reports = readReportsFromStorage();
  const categoryBreakdown: Record<HazardCategory, number> = {
    Pothole: 0,
    Waterlogging: 0,
    'Road damage': 0,
    Construction: 0,
    Other: 0,
  };
  const severityBreakdown: Record<HazardSeverity, number> = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  };

  const districtMap = new Map<string, { count: number; criticalCount: number }>();

  let verifiedReports = 0;
  let pendingReports = 0;
  let resolvedReports = 0;
  let rejectedReports = 0;
  let inProgressReports = 0;
  let highRiskLocations = 0;

  for (const r of reports) {
    categoryBreakdown[r.category] = (categoryBreakdown[r.category] || 0) + 1;
    severityBreakdown[r.severity] = (severityBreakdown[r.severity] || 0) + 1;

    if (r.status === 'Verified' || r.status === 'Assigned' || r.status === 'In Progress') {
      verifiedReports++;
    }
    if (r.status === 'Pending Review') pendingReports++;
    if (r.status === 'Resolved') resolvedReports++;
    if (r.status === 'Rejected') rejectedReports++;
    if (r.status === 'In Progress' || r.status === 'Assigned') inProgressReports++;

    if (
      (r.severity === 'Critical' || r.severity === 'High') &&
      r.status !== 'Resolved' &&
      r.status !== 'Rejected'
    ) {
      highRiskLocations++;
    }

    const curr = districtMap.get(r.district) || { count: 0, criticalCount: 0 };
    curr.count++;
    if (r.severity === 'Critical' || r.severity === 'High') curr.criticalCount++;
    districtMap.set(r.district, curr);
  }

  const hotspots = Array.from(districtMap.entries())
    .map(([district, stats]) => ({ district, ...stats }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  // Weekly trend with live reflection of today's total submissions
  const extraToday = Math.max(0, reports.length - INITIAL_DEMO_HAZARDS.length);
  const weeklyTrend = [
    { day: 'Mon', submitted: 4, verified: 3 },
    { day: 'Tue', submitted: 6, verified: 5 },
    { day: 'Wed', submitted: 5, verified: 4 },
    { day: 'Thu', submitted: 8, verified: 6 },
    { day: 'Fri', submitted: 7, verified: 5 },
    { day: 'Sat', submitted: 9, verified: 6 },
    { day: 'Sun', submitted: 5 + extraToday, verified: Math.min(verifiedReports, 4 + extraToday) },
  ];

  return {
    totalReports: reports.length,
    verifiedReports,
    pendingReports,
    resolvedReports,
    rejectedReports,
    inProgressReports,
    highRiskLocations,
    monitoredCorridors: 14,
    categoryBreakdown,
    severityBreakdown,
    weeklyTrend,
    hotspots,
  };
}

export function getAdminActivity(): AdminActivityEntry[] {
  return readActivityFromStorage();
}

export function getLastRouteQuery(): (RoutePlannerQuery & { presetId?: string }) | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.lastRouteQuery);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
