# NagarNetraAI
Civic road-hazard reporting and hazard-aware routing. React/Vite frontend, FastAPI + SQLite backend (`backend/`), separate YOLO detector (`ml-service/`).
Prototype only, not an emergency dispatch service. Known limitations are listed in `SETUP.md`.

## 1. Backend (port 5000)
    cd backend && python -m venv .venv && . .venv/bin/activate
    pip install -r requirements.txt
    cp .env.example .env
    set -a; . ./.env; set +a; uvicorn app.main:app --port 5000
Windows: activate with `.venv\Scripts\activate` and run `uvicorn app.main:app --port 5000 --env-file .env` (needs `pip install python-dotenv`).

**Admin account:** set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (8+ characters) and `JWT_SECRET` in `backend/.env`. The account is created at startup if it does not exist; changing the password later does not update it. Citizens register from the sign-in box when submitting.

The database and tables are created automatically (`DATABASE_URL`, default `sqlite:///nagarnetra.db`). Optional: `WARDS_FILE`, `ESCALATION_WEBHOOK`, `PRIVACY_MODEL`.

## 2. Frontend (port 3000)
    cp .env.example .env
    npm ci && npm run dev
| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Backend URL, default `http://localhost:5000` |
| `VITE_DETECTOR_URL` | Detector URL, default `http://localhost:8001` |
| `VITE_OSRM_URL` | Routing server, default `https://router.project-osrm.org` |
| `VITE_DEMO_MODE` | `true` for demo mode |

For other devices, use your LAN IP in these URLs and in `PUBLIC_URL`, `CORS_ORIGINS` and `DETECTOR_CORS_ORIGINS`.

## 3. Detector (port 8001)
    cd ml-service && pip install -r requirements.txt && uvicorn app:app --port 8001
`GET /health` reports `weights_missing`, `ready` or `error`. Reporting works without the detector.

## 4. Training and best.pt
**Status: no trained weights are included.** This workspace does not contain a dataset or verified trained checkpoint, so no model was trained and no accuracy figures exist. Until `ml-service/weights/best.pt` is present, `/health` reports `weights_missing`, the report form says AI suggestions are off, and reporting works normally.

To train (GPU required: Colab, Kaggle or a GPU server), export a YOLOv8 dataset (e.g. from Roboflow) and run either:

    cd ml-service && python train.py --data /path/to/data.yaml        # CLI, refuses to run on CPU
    # or open ml-service/train_eval.ipynb and run all cells

Both copy the checkpoint to `ml-service/weights/best.pt`. `train.py` also writes `weights/metrics.json` with measured precision/recall/mAP, which `/health` then reports. Restart the detector afterwards. The model only detects the classes in its dataset; waterlogging and road obstructions are not detected.

## 5. Routing
Live mode requests OSRM alternatives; if the server returns fewer than 3, it also routes through via-points offset to either side and keeps only routes on genuinely different roads (all real OSRM routes). After 3 failed attempts, clearly labelled SIMULATED straight-line-style routes are shown. The public OSRM server is for light testing; self-host for real use.

## Demo vs live
Live (default): data comes from the backend. Demo (`VITE_DEMO_MODE=true`): seeded sample records in the browser, labelled "Demo Data", not shared between devices.

## Netlify deployment
This repository includes `netlify.toml` for a frontend-only demo deployment:

```text
Build command: npm run build
Publish directory: dist
NODE_VERSION: 22
VITE_DEMO_MODE: true
VITE_API_BASE_URL: (leave blank)
VITE_DETECTOR_URL: (leave blank)
VITE_OSRM_URL: https://router.project-osrm.org
```

Netlify's SPA redirect is configured in `netlify.toml`. Redeploy after changing environment variables.
For a deployed backend, set `VITE_DEMO_MODE=false` and set `VITE_API_BASE_URL` to a public HTTPS API URL.
Do not use localhost backend or detector URLs in Netlify builds.

## Tests
    cd backend && python test_api.py
    cd ml-service && python test_health.py   # stub model: tests service logic, not model accuracy
    npx tsc --noEmit && npm run build
