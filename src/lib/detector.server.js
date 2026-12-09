// Server-only client for the CivicLens 360 YOLO detector service (ml-service/app.py).
// Import this only from server functions or API routes, never from client components.
//
// Required env: DETECTOR_URL, for example http://127.0.0.1:8001

const BASE = (process.env.DETECTOR_URL || "").replace(/\/$/, "");
const TIMEOUT_MS = Number(process.env.DETECTOR_TIMEOUT_MS || 20000);

const unavailable = (reason) => ({ available: false, reason, suggestion: null, detections: [] });

export async function getDetectorStatus() {
  if (!BASE) return { available: false, reason: "DETECTOR_URL is not set" };
  try {
    const res = await fetch(`${BASE}/health`, { signal: AbortSignal.timeout(5000) });
    const body = await res.json();
    return { available: body.status === "ready", reason: body.detail || body.status, ...body };
  } catch {
    return { available: false, reason: "detector service is not reachable" };
  }
}

/**
 * @param {Blob|File} file  the uploaded photograph
 * @returns {Promise<{available:boolean, reason?:string, suggestion:object|null, detections:object[]}>}
 * Never throws: if the model is down the report is still saved without an AI suggestion.
 */
export async function detectHazards(file) {
  if (!BASE) return unavailable("DETECTOR_URL is not set");
  try {
    const form = new FormData();
    form.append("file", file, file.name || "report.jpg");
    const res = await fetch(`${BASE}/detect`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return unavailable(err.detail || `detector returned ${res.status}`);
    }
    const body = await res.json();
    return { available: true, ...body };
  } catch {
    return unavailable("detector service did not respond");
  }
}
