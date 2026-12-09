# Nagar Netra AI (CivicLens 360)

Nagar Netra AI is a civic road-hazard reporting prototype. Citizens can submit a hazard photo and map location, review reports on a map, and compare sample routes. An optional YOLO computer-vision service analyzes selected photos and offers a category and confidence suggestion for human review.

> **Prototype notice:** Report records, review activity, and route calculations use browser `localStorage` and demo data by default. There is no persistent application backend or shared database in this project. The ML service is a separate inference API and does not store reports or images.

## Features

- Hazard-report form with photo upload, map pin, coordinates, and optional GPS location.
- Sample incident map, report tracking, dashboard, and authority review screens.
- Demo route comparison based on verified sample hazards.
- Optional image inference through the FastAPI YOLO detector.
- AI output remains advisory: submitted reports stay **Pending Review** until a person reviews them.

## Requirements

- Node.js 20.19+ (or 22.12+) and npm.
- Python 3.10+ for the detector service.
- A compatible, hazard-trained YOLO checkpoint for live detection. The checkpoint is not included in this repository.

## Run the web app

From the repository root:

```powershell
npm install
npm run dev
```

Open the Vite URL shown in the terminal (by default `http://localhost:3000`).

Useful project commands:

```powershell
npm run lint
npm run build
npm run preview
```

`npm run lint` runs the TypeScript compiler without emitting files.

## Run the ML detector

Place a **hazard-trained** checkpoint at `ml-service/weights/best.pt`. From the repository root, create and activate a Python environment, then install the detector requirements and start the API:

```powershell
cd ml-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8001
```

Check `http://localhost:8001/health`. Its status should be `ready` when compatible weights are loaded. The API accepts image uploads at `POST /detect` using the multipart form field `file`.

The detector recognizes these trained class names (case-insensitive):

| Model class | Suggested category |
| --- | --- |
| `POTHOLES` | `pothole` |
| `GARBAGE` | `garbage` |
| `BAD_STREETLIGHT` or `street light broken` | `streetlight` |
| `Crack-damage-hole` | `road_damage` |
| `traffic light broken` | `traffic_light` |

The supplied generic `yolov8n.pt` COCO checkpoint is not trained for these hazards and is not a substitute for `best.pt`. The Roboflow dataset metadata describes a three-class model (`Crack-damage-hole`, `street light broken`, and `traffic light broken`); it does not include trained weights.

## Connect the web app to the detector

Create `.env.local` in the repository root:

```dotenv
VITE_DETECTOR_URL=http://localhost:8001
```

Restart the Vite server after changing the environment file. The detector allows requests from `http://localhost:3000` and `http://127.0.0.1:3000` by default. For another frontend origin, set `DETECTOR_CORS_ORIGINS` in the ML service environment to a comma-separated list of allowed origins.

When a photo is selected in the report form, the browser sends it directly to the detector. If the detector is unavailable or finds no supported hazard, the report can still be submitted with the citizen's chosen category. AI output is stored as a suggestion only; it does not verify a report or affect route decisions.

Detector configuration is documented in [ml-service/README.md](ml-service/README.md).

## Application API configuration

The report and route services currently use demo/local-storage mode (`useMockService: true` in `src/services/apiConfig.ts`). Setting `VITE_API_BASE_URL` alone does not enable a production backend: API endpoints for persistent reports, image storage, authentication, and shared route data must be implemented before switching to live API mode.
