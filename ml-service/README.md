# CivicLens 360 detector

The FastAPI service receives report photos from the React app and runs YOLO inference. It only returns a suggestion; it never verifies a report or changes route safety.

## Setup

1. Put a **hazard-trained** YOLO checkpoint at `ml-service/weights/best.pt`. The generic COCO `yolov8n.pt` checkpoint does not contain supported hazard classes and will not load as a ready detector.
2. From `ml-service`, install dependencies and start the service:

       pip install -r requirements.txt
       uvicorn app:app --host 0.0.0.0 --port 8001

3. Configure the web app's `.env.local`:

       VITE_DETECTOR_URL=http://localhost:8001

4. Check `http://localhost:8001/health`. The status is `ready` when compatible trained weights load.

The service accepts model class names `POTHOLES`, `GARBAGE`, `BAD_STREETLIGHT`, `Crack-damage-hole`, `street light broken`, and `traffic light broken`. CORS defaults to the Vite origins on port 3000; set `DETECTOR_CORS_ORIGINS` in the backend process environment to a comma-separated origin allowlist if the frontend uses a different origin.

The report form runs inference when a photograph is selected, shows no-detection and unavailable states, and stores the result as an AI hint. Reports remain pending review. Confidence and severity are suggestions only; a human reviewer remains responsible for verification.
