/**
 * Central API configuration for report and routing endpoints.
 * Set `useMockService` to `false` and configure `VITE_API_BASE_URL` when connecting
 * to the application API. Image detection uses the separate VITE_DETECTOR_URL.
 */
export const API_CONFIG = {
  baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000',
  useMockService: true,
  endpoints: {
    reports: '/api/reports',
    reportById: (id: string) => `/api/reports/${encodeURIComponent(id)}`,
    updateReportStatus: (id: string) => `/api/reports/${encodeURIComponent(id)}/status`,
    routesRecommend: '/api/routes/recommend',
    emergencies: '/api/emergencies',
    dashboardSummary: '/api/dashboard/summary',
  },
} as const;
