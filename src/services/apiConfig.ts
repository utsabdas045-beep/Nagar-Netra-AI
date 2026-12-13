/**
 * Central API configuration for report and routing endpoints.
 *
 * Production builds default to demo mode unless VITE_DEMO_MODE=false and a
 * valid external VITE_API_BASE_URL are explicitly configured.
 */
const demoModeValue = String(import.meta.env.VITE_DEMO_MODE ?? '').trim().toLowerCase();
const configuredBaseUrl = String(import.meta.env.VITE_API_BASE_URL ?? '').trim();

function normalizeExternalUrl(value: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (import.meta.env.PROD && (url.hostname.includes('local') || url.hostname.includes('[') || url.hostname.split('.')[0] === '127')) return null;
    return url.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

const normalizedBaseUrl = normalizeExternalUrl(configuredBaseUrl);
let useMockService = demoModeValue === 'true';
let configurationWarning: string | null = null;

if (demoModeValue === 'false') {
  if (normalizedBaseUrl) {
    useMockService = false;
  } else {
    useMockService = true;
    configurationWarning = import.meta.env.PROD
      ? 'Live mode is missing a valid production backend URL. Using demo data.'
      : 'Live mode needs VITE_API_BASE_URL. Using demo data.';
  }
} else if (demoModeValue !== 'true' && import.meta.env.PROD) {
  useMockService = true;
  configurationWarning = 'VITE_DEMO_MODE is not set. Using demo mode for this Netlify frontend.';
}

if (demoModeValue === 'true' && configuredBaseUrl && !normalizedBaseUrl) {
  configurationWarning = 'VITE_API_BASE_URL is ignored in demo mode.';
}

export const DATA_LABEL = useMockService ? 'Demo Data' : 'Live Data';
export const API_CONFIGURATION_WARNING = configurationWarning;

export const API_CONFIG = {
  baseUrl: normalizedBaseUrl ?? '',
  useMockService,
  osrmUrl: String(import.meta.env.VITE_OSRM_URL || 'https://router.project-osrm.org').replace(/\/+$/, ''),
  endpoints: {
    reports: '/api/reports',
    reportById: (id: string) => `/api/reports/${encodeURIComponent(id)}`,
    updateReportStatus: (id: string) => `/api/reports/${encodeURIComponent(id)}/status`,
    routesRecommend: '/api/routes/recommend',
    emergencies: '/api/emergencies',
    dashboardSummary: '/api/dashboard/summary',
  },
} as const;
