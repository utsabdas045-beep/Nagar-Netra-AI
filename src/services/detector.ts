export type DetectorCategory =
  | 'pothole'
  | 'garbage'
  | 'streetlight'
  | 'road_damage'
  | 'traffic_light'
  | 'road_obstruction'
  | 'waterlogging';

export interface DetectorSuggestion {
  category: DetectorCategory;
  confidence: number;
  severity: 'low' | 'medium' | 'high' | null;
  severity_basis: string;
  low_confidence: boolean;
  requires_human_review: true;
  findings: string[];
}

export interface DetectorResponse {
  status: 'ok';
  model: string;
  inference_ms: number;
  detections: Array<{
    label: string;
    category: DetectorCategory;
    confidence: number;
    bbox: { cx: number; cy: number; w: number; h: number };
  }>;
  suggestion: DetectorSuggestion | null;
}

const DETECTOR_URL = (import.meta.env.VITE_DETECTOR_URL || 'http://localhost:8001').replace(/\/$/, '');

export function detectorCategoryLabel(category: DetectorCategory): string {
  const labels: Record<DetectorCategory, string> = {
    pothole: 'Pothole',
    garbage: 'Garbage',
    streetlight: 'Broken streetlight',
    road_damage: 'Crack / road damage',
    traffic_light: 'Broken traffic light',
    road_obstruction: 'Road obstruction',
    waterlogging: 'Waterlogging',
  };
  return labels[category];
}

// Shared model-class to report-category mapping. 'garbage' has no road category, so it maps to Other.
export const DETECTOR_TO_REPORT = {
  pothole: 'Pothole',
  road_damage: 'Road damage',
  streetlight: 'Broken Streetlight',
  traffic_light: 'Broken Traffic Signal',
  garbage: 'Other',
  road_obstruction: 'Road obstruction',
  waterlogging: 'Waterlogging',
} as const;

export async function detectHazards(file: Blob, filename = 'report.jpg'): Promise<DetectorResponse> {
  const form = new FormData();
  form.append('file', file, filename);

  const response = await fetch(`${DETECTOR_URL}/detect`, {
    method: 'POST',
    body: form,
  });
  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const detail =
      typeof body === 'object' && body !== null && 'detail' in body && typeof body.detail === 'string'
        ? body.detail
        : `Detector request failed (${response.status}).`;
    throw new Error(detail);
  }

  if (
    typeof body !== 'object' ||
    body === null ||
    !('status' in body) ||
    body.status !== 'ok' ||
    !('detections' in body) ||
    !Array.isArray(body.detections)
  ) {
    throw new Error('Detector returned an invalid response.');
  }

  return body as DetectorResponse;
}

export interface DetectorHealth {
  status: 'weights_missing' | 'ready' | 'error' | 'offline';
  detail: string;
  classes: string[];
  metrics?: Record<string, number> | null;
}

/** Cheap check so the UI can say up front whether AI suggestions will work. */
export async function getDetectorHealth(): Promise<DetectorHealth> {
  try {
    const res = await fetch(`${DETECTOR_URL}/health`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    return { status: body.status, detail: body.detail ?? '', classes: body.classes ?? [], metrics: body.metrics ?? null };
  } catch (error) {
    return { status: 'offline', detail: error instanceof Error ? error.message : 'unreachable', classes: [] };
  }
}
