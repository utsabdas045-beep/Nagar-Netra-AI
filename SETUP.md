# NagarNetraAI: setup and implementation report

## Run (three terminals)
    cd backend && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
    cp .env.example .env   # edit JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD (8+ chars)
    set -a; . ./.env; set +a; uvicorn app.main:app --port 5000

    cd ml-service && pip install -r requirements.txt && uvicorn app:app --port 8001

    cp .env.example .env && npm ci && npm run dev   # http://localhost:3000

The SQLite database and tables are created on first start. The admin account is created from ADMIN_EMAIL/ADMIN_PASSWORD.
Tests: `cd backend && python test_api.py`. Demo mode: `VITE_DEMO_MODE=true`.

## Model
Training and weight placement: see README.md. **No weights are supplied, no model has been trained, and no metrics are claimed** (no GPU/dataset was available). Without weights, the report form shows that AI suggestions are off and reporting still works.

## Done
Shared SQLite backend, JWT citizen/admin roles, image upload, verify workflow, repair-evidence gate, audit log, SLA/overdue fields,
duplicate flagging (distance, time, category, simple photo hash), OSRM road routes with simulated fallback, AI category preselect.

## Limitations
- Submitting needs a citizen account. Viewing hazards stays public, with reporter names hidden. No email verification or password reset.
- Escalation is a flag computed when reports are read; no notifications are sent.
- Face/plate blur uses basic OpenCV cascades and will miss many; do not rely on it for privacy.
- "Road damage" is used for road cracks and "Road obstruction" for road obstructions.
- OSRM's public server is for demos and may return only one route.
- Verified: `tsc --noEmit` clean, `vite build` succeeds, backend API tests and detector stub tests pass. Not verified: live OSRM calls (no outbound access in the last session), a real trained model, and full browser testing beyond registration and report submission.
- Route queries are not stored.
- Wards: add `backend/wards.geojson` (Polygon features with `name`). No boundary data is supplied.
- Escalation: checked every 5 minutes; set `ESCALATION_WEBHOOK` (Slack-style `{text}`) to be notified.
- Better blurring: set `PRIVACY_MODEL` to face/plate YOLO weights (needs `ultralytics`).

## Latest changes
- Photos are resized in the browser (max 1600 px JPEG) before detection and upload; the limit is now 25 MB original instead of 5 MB. Repair photos are resized too.
- Backend error messages (bad image, sign-in failure, 409 repair-evidence gate) now reach the user instead of a generic failure text.
- Fixed a race where a stale detector response could overwrite the chosen category.
- Report form shows detector status up front; the success banner no longer says "Local Demo Storage" in live mode.
- OSRM: validates response codes, tolerates a trailing slash in `VITE_OSRM_URL`, adds real-road detour alternatives when only one route is returned.
- Added `GET /api/health` (backend), `weights/metrics.json` reporting in detector `/health`, `ml-service/train.py`, and `/detect` tests.
