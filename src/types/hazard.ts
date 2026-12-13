export type PageId =
  | 'landing'
  | 'dashboard'
  | 'report'
  | 'map'
  | 'planner'
  | 'comparison'
  | 'admin'
  | 'tracking';

export type HazardCategory =
  | 'Pothole'
  | 'Broken Streetlight'
  | 'Broken Traffic Signal'
  | 'Waterlogging'
  | 'Road damage'
  | 'Road obstruction'
  | 'Other';

export type HazardSeverity = 'Critical' | 'High' | 'Medium' | 'Low';

export type ReportStatus =
  | 'Pending'
  | 'Verified'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved'
  | 'Rejected'
  | 'Duplicate';

export type ReportSource =
  | 'Citizen Report'
  | 'AI-Suggested'
  | 'Admin Verified';

export type EmergencyType =
  | 'Medical emergency'
  | 'Fire emergency'
  | 'General emergency';

export interface StatusHistoryEntry {
  status: ReportStatus;
  timestamp: string;
  actor: string;
  note: string;
}

export interface HazardReport {
  id: string;
  category: HazardCategory;
  severity: HazardSeverity;
  status: ReportStatus;
  source: ReportSource;
  description: string;
  locationName: string;
  district: string;
  latitude: number;
  longitude: number;
  imageUrl: string;
  reportedAt: string;
  updatedAt: string;
  reporterName: string;
  aiSuggestedCategory: string | null;
  aiConfidence: number | null; // 0 to 100
  adminNotes: string;
  statusHistory: StatusHistoryEntry[];
  isDemoData: boolean;
  slaDeadline?: string;
  overdue?: boolean;
  escalated?: boolean;
  duplicateOf?: string;
  repairImageUrl?: string;
  repairVerified?: boolean;
}

export interface AdminActivityEntry {
  id: string;
  action: string;
  reportId: string;
  actor: string;
  timestamp: string;
  details: string;
}

export interface RouteCandidate {
  id: string;
  label: string;
  corridorName: string;
  color: string;
  baseTimeMinutes: number;
  estimatedTimeMinutes: number;
  distanceKm: number;
  verifiedHazardsOnRoute: HazardReport[];
  hazardPenaltyMinutes: number;
  riskScore: number; // 0-100 simulated risk index
  riskLevel: 'Low Risk' | 'Moderate Risk' | 'Elevated Risk';
  isRecommended: boolean;
  coordinates: [number, number][];
}

export interface RoutePlannerQuery {
  originName: string;
  originCoords: [number, number];
  destinationName: string;
  destinationCoords: [number, number];
  emergencyType: EmergencyType;
  requestedAt: string;
}

export interface RouteRecommendationResult {
  query: RoutePlannerQuery;
  routes: RouteCandidate[];
  simulated: boolean;
  explanation: string;
  dataFreshness: string;
  activeVerifiedHazardCount: number;
}

export interface DashboardSummary {
  totalReports: number;
  verifiedReports: number;
  pendingReports: number;
  resolvedReports: number;
  rejectedReports: number;
  inProgressReports: number;
  highRiskLocations: number;
  monitoredCorridors: number;
  averageResolutionHours?: number | null;
  slaCompliancePercent?: number | null;
  categoryBreakdown: Record<HazardCategory, number>;
  severityBreakdown: Record<HazardSeverity, number>;
  weeklyTrend: { day: string; submitted: number; verified: number }[];
  hotspots: { district: string; count: number; criticalCount: number }[];
}
