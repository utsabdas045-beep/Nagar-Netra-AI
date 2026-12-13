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
import { compressImage } from '../utils/image';
import type { DetectorSuggestion } from './detector';

let token = sessionStorage.getItem('nn_token') ?? '';
let activityCache: AdminActivityEntry[] = [];

async function errorDetail(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.clone().json();
    if (typeof body?.detail === 'string') return body.detail;
    if (Array.isArray(body?.detail) && body.detail[0]?.msg) return `${fallback} (${body.detail[0].loc?.slice(-1)[0] ?? 'input'}: ${body.detail[0].msg})`;
  } catch {
    // not JSON
  }
  return `${fallback} (HTTP ${res.status})`;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 10000
): Promise<Response> {
  return fetch(url, {
    ...init,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

async function api(path: string, init: RequestInit = {}): Promise<Response> {
  return fetchWithTimeout(`${API_CONFIG.baseUrl}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
  }, 10000);
}

function askLogin(title = 'Administrator sign in', canRegister = false) {
  return new Promise<{ email: string; password: string; register: boolean }>((resolve, reject) => {
    const box = document.createElement('dialog');
    box.style.cssText = 'margin:auto;padding:24px;border-radius:12px;border:1px solid #334155;background:#162338;color:#fff;width:min(90vw,320px)';
    const field = 'display:block;width:100%;margin:8px 0;padding:8px;border-radius:6px;border:1px solid #475569;background:#0B1220';
    box.innerHTML = `<form method="dialog"><b>${title}</b>
      <input name="email" type="email" required placeholder="Email" autocomplete="username" style="${field}">
      <input name="password" type="password" required placeholder="Password" autocomplete="current-password" minlength="8" style="${field}">
      <button value="ok" style="margin-right:12px">Sign in</button>${canRegister ? '<button value="register" style="margin-right:12px">Create account</button>' : ''}<button value="cancel" formnovalidate>Cancel</button></form>`;
    box.onclose = () => {
      const value = (n: string) => box.querySelector<HTMLInputElement>(`[name=${n}]`)!.value;
      if (box.returnValue === 'ok' || box.returnValue === 'register') resolve({ email: value('email'), password: value('password'), register: box.returnValue === 'register' });
      else reject(new Error('Sign-in cancelled.'));
      box.remove();
    };
    document.body.append(box);
    box.showModal();
  });
}

async function ensureUser(): Promise<void> {
  if (token) return;
  const { email, password, register } = await askLogin('Citizen sign in (password: 8+ characters)', true);
  const res = await api(`/api/auth/${register ? 'register' : 'login'}`, { method: 'POST', body: JSON.stringify({ email, password }) });
  if (!res.ok) throw new Error(await errorDetail(res, 'Sign-in failed.'));
  token = (await res.json()).token;
  sessionStorage.setItem('nn_token', token);
}

async function ensureAdmin(): Promise<void> {
  if (token && (await api('/api/activity')).ok) return;
  const { email, password } = await askLogin();
  const res = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  if (!res.ok) throw new Error(await errorDetail(res, 'Administrator login failed.'));
  token = (await res.json()).token;
  sessionStorage.setItem('nn_token', token);
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(blob);
  });

const pickImage = () =>
  new Promise<File>((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.onchange = () => (input.files?.[0] ? resolve(input.files[0]) : reject(new Error('No photo chosen.')));
    input.oncancel = () => reject(new Error('No photo chosen.'));
    input.click();
  });

async function withRetry<T>(task: () => Promise<T>, attempts = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await task();
    } catch (error) {
      if (i >= attempts) throw error;
      await new Promise((r) => setTimeout(r, i * 700));
    }
  }
}

type OsrmRoute = { km: number; min: number; coords: [number, number][] };

async function osrmFetch(points: [number, number][]): Promise<OsrmRoute[]> {
  const path = points.map(([lat, lng]) => `${lng},${lat}`).join(';');
  const base = API_CONFIG.osrmUrl.replace(/\/+$/, '');
  const res = await fetch(`${base}/route/v1/driving/${path}?alternatives=true&overview=full&geometries=geojson`, {
    signal: AbortSignal.timeout(8000),
  });
  const data: {
    code?: string;
    message?: string;
    routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
  } = await res.json().catch(() => ({}));
  if (!res.ok || (data.code && data.code !== 'Ok')) {
    throw new Error(data.message || data.code || `Routing server returned ${res.status}`);
  }
  return (data.routes ?? []).map((r) => ({
    km: Math.round(r.distance / 100) / 10,
    min: Math.round(r.duration / 60),
    coords: r.geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number]),
  }));
}

// Two routes are "the same road" when most of one's vertices lie within ~120 m of the other.
function sharedFraction(a: [number, number][], b: [number, number][]): number {
  const step = Math.max(1, Math.floor(a.length / 40));
  let near = 0;
  let total = 0;
  for (let i = 0; i < a.length; i += step) {
    total++;
    if (pointToPolylineDistanceKm(a[i][0], a[i][1], b) <= 0.12) near++;
  }
  return total ? near / total : 1;
}

/**
 * Real road routes from OSRM. The public server often returns a single route, so when that happens we
 * ask for routes through a via-point offset to each side of the straight line and keep any that follow
 * genuinely different roads. Every returned route is a real OSRM road route.
 */
async function osrmRoutes(a: [number, number], b: [number, number]): Promise<(OsrmRoute & { detour?: boolean })[]> {
  const found: (OsrmRoute & { detour?: boolean })[] = await osrmFetch([a, b]);
  if (!found.length) return found;
  if (found.length < 3) {
    const [lat1, lng1] = a;
    const [lat2, lng2] = b;
    const mid: [number, number] = [(lat1 + lat2) / 2, (lng1 + lng2) / 2];
    const dLat = lat2 - lat1;
    const dLng = lng2 - lng1;
    const offsets = [0.22, -0.22].map((f): [number, number] => [mid[0] - dLng * f, mid[1] + dLat * f]);
    const baseline = found[0];
    for (const via of offsets) {
      if (found.length >= 3) break;
      try {
        const [candidate] = await osrmFetch([a, via, b]);
        if (!candidate || candidate.km > baseline.km * 1.8) continue;
        if (found.every((r) => sharedFraction(candidate.coords, r.coords) < 0.7)) found.push({ ...candidate, detour: true });
      } catch {
        // a failed detour is not fatal; keep what we have
      }
    }
  }
  return found;
}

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
  id: string,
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
    const res = await api(`${API_CONFIG.endpoints.reports}?${params}`);
    if (!res.ok) throw new Error('Failed to fetch hazard reports from backend.');
    const list: HazardReport[] = await res.json();
    const q = filters?.search?.trim().toLowerCase();
    return q ? list.filter((r) => `${r.id} ${r.locationName} ${r.description} ${r.category}`.toLowerCase().includes(q)) : list;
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
    const res = await fetchWithTimeout(`${API_CONFIG.baseUrl}${API_CONFIG.endpoints.reportById(id)}`);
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
    const imageUrl = payload.imageUrl.startsWith('data:')
      ? payload.imageUrl
      : await toDataUrl(await (await fetchWithTimeout(payload.imageUrl, {}, 10000)).blob());
    await ensureUser();
    const res = await api(API_CONFIG.endpoints.reports, { method: 'POST', body: JSON.stringify({ ...payload, imageUrl }) });
    if (res.status === 401) {
      token = '';
      sessionStorage.removeItem('nn_token');
      throw new Error('Your session expired. Submit again to sign in.');
    }
    if (!res.ok) throw new Error(await errorDetail(res, 'Failed to submit hazard report.'));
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
    status: 'Pending',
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
        status: 'Pending',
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
    let verifyRepair = false;
    if (newStatus === 'Resolved') {
      const picking = pickImage();
      const photo = await picking;
      await ensureAdmin();
      const up = await api(`/api/reports/${id}/evidence`, { method: 'POST', body: JSON.stringify({ imageUrl: await toDataUrl(await compressImage(photo)) }) });
      if (!up.ok) throw new Error(await errorDetail(up, 'Repair photo upload failed.'));
      verifyRepair = window.confirm('Have you checked this photo and confirmed the repair?');
    } else {
      await ensureAdmin();
    }
    const res = await api(API_CONFIG.endpoints.updateReportStatus(id), {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus, adminNotes, severity: severityOverride, verifyRepair }),
    });
    if (!res.ok) throw new Error(await errorDetail(res, 'Failed to update report status.'));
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
  const reports = API_CONFIG.useMockService ? readReportsFromStorage() : await getReports();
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

  let candidates: { name: string; coords: [number, number][]; km: number; min: number }[];
  let simulated = false;
  let routingError = '';
  try {
    const live = await withRetry(() => osrmRoutes(preset!.originCoords, preset!.destinationCoords));
    const unique = live.filter((r, i) => live.findIndex((o) => sharedFraction(o.coords, r.coords) > 0.95 && sharedFraction(r.coords, o.coords) > 0.95) === i);
    if (!unique.length) throw new Error('No road route found between these points');
    candidates = unique.map((r, i) => ({ ...r, name: r.detour ? `Alternative road route ${i + 1} (OSRM detour)` : `Road route ${i + 1} (OSRM)` }));
  } catch (error) {
    simulated = true;
    routingError = error instanceof Error ? error.message : 'Unknown routing error';
    candidates = [
      { name: preset.routeAName, coords: preset.routeACoords, km: preset.routeADistanceKm, min: preset.routeABaseMinutes },
      { name: preset.routeBName, coords: preset.routeBCoords, km: preset.routeBDistanceKm, min: preset.routeBBaseMinutes },
    ];
  }

  const colors = ['#3B82F6', '#14B8A6', '#F59E0B'];
  const routes = candidates.map((c, i) =>
    evaluateRouteCandidate(`route-${i + 1}`, `Route ${String.fromCharCode(65 + i)}`, c.name, colors[i % colors.length], c.min, c.km, c.coords, verifiedHazards, input.emergencyType)
  );
  // Lowest hazard risk wins; ties go to the faster route
  const best = [...routes].sort((a, b) => a.riskScore - b.riskScore || a.estimatedTimeMinutes - b.estimatedTimeMinutes)[0];
  best.isRecommended = true;
  const summary =
    routes.length === 1
      ? `Only one road route is available. It passes ${best.verifiedHazardsOnRoute.length} verified active hazard(s).`
      : `${best.label} is recommended: lowest hazard risk (${best.riskScore}) of ${routes.length} routes, ${best.verifiedHazardsOnRoute.length} verified active hazard(s), about ${best.estimatedTimeMinutes} min.`;
  const explanation = simulated
    ? `SIMULATED ROUTES: live road routing failed (${routingError}). These are not real roads. ${summary}`
    : summary;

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
    routes,
    simulated,
    explanation: simulated ? `SIMULATED ROUTES (road routing unavailable). ${explanation}` : explanation,
    dataFreshness: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    activeVerifiedHazardCount: verifiedHazards.length,
  };
}

/**
 * POST /api/emergencies
 */
export async function logEmergencyRouteQuery(query: RoutePlannerQuery): Promise<void> {
  if (!API_CONFIG.useMockService) return; // route queries are not stored server-side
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
    const res = await fetchWithTimeout(`${API_CONFIG.baseUrl}${API_CONFIG.endpoints.dashboardSummary}`);
    if (!res.ok) throw new Error('Failed to load dashboard summary.');
    if (token) {
      const log = await api('/api/activity');
      if (log.ok) activityCache = await log.json();
    }
    return res.json();
  }

  const reports = readReportsFromStorage();
  const categoryBreakdown: Record<HazardCategory, number> = {
    Pothole: 0,
    'Broken Streetlight': 0,
    'Broken Traffic Signal': 0,
    Waterlogging: 0,
    'Road damage': 0,
    'Road obstruction': 0,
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
    if (r.status === 'Pending') pendingReports++;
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

  const weeklyTrend = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(Date.now() - (6 - i) * 86_400_000);
    const on = (iso: string) => new Date(iso).toDateString() === day.toDateString();
    return {
      day: day.toLocaleDateString('en', { weekday: 'short' }),
      submitted: reports.filter((r) => on(r.reportedAt)).length,
      verified: reports.filter((r) => r.statusHistory.some((h) => h.status === 'Verified' && on(h.timestamp))).length,
    };
  });

  return {
    totalReports: reports.length,
    verifiedReports,
    pendingReports,
    resolvedReports,
    rejectedReports,
    inProgressReports,
    highRiskLocations,
    monitoredCorridors: new Set(reports.map((r) => r.locationName)).size,
    categoryBreakdown,
    severityBreakdown,
    weeklyTrend,
    hotspots,
  };
}

export function getAdminActivity(): AdminActivityEntry[] {
  return API_CONFIG.useMockService ? readActivityFromStorage() : activityCache;
}

export function getLastRouteQuery(): (RoutePlannerQuery & { presetId?: string }) | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.lastRouteQuery);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
