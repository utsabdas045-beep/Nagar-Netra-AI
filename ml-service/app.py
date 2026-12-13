"""NagarNetraAI - hazard detector service.

Serves the YOLOv8 model trained in CivicLens_360_Model_v2.ipynb.
The model only SUGGESTS a category. It never verifies a report or blocks a road.

Run:  uvicorn app:app --host 0.0.0.0 --port 8001
"""
import io
import json
import os
from contextlib import asynccontextmanager
import threading
import time
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError

MODEL_PATH = Path(os.getenv("MODEL_PATH", "weights/best.pt"))
CONF = float(os.getenv("DETECTOR_CONF", "0.25"))        # use BEST_CONF printed by the notebook
IMGSZ = int(os.getenv("DETECTOR_IMGSZ", "960"))         # must match IMGSZ used for training
MAX_BYTES = int(os.getenv("MAX_UPLOAD_MB", "8")) * 1024 * 1024
LOW_CONFIDENCE = float(os.getenv("LOW_CONFIDENCE", "0.50"))
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}

# Trained model class name -> stable category id exposed to the web app.
CORE_CLASSES = {
    "POTHOLES": "pothole",
    "POTHOLE": "pothole",
    "GARBAGE": "garbage",
    "BAD_STREETLIGHT": "streetlight",
    "CRACK-DAMAGE-HOLE": "road_damage",
    "STREET LIGHT BROKEN": "streetlight",
    "TRAFFIC LIGHT BROKEN": "traffic_light",
    "BROKEN TRAFFIC SIGNAL": "traffic_light",
    "BROKEN TRAFFIC LIGHT": "traffic_light",
    "ROAD OBSTRUCTION": "road_obstruction",
    "ROAD OBSTRUCTIONS": "road_obstruction",
    "CONSTRUCTION": "road_obstruction",
    "WATERLOGGING": "waterlogging",
    "WATER LOGGING": "waterlogging",
}

@asynccontextmanager
async def lifespan(_app):
    load_model()
    yield


app = FastAPI(title="NagarNetraAI detector", lifespan=lifespan)
allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "DETECTOR_CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
_lock = threading.Lock()
_state = {"model": None, "status": "weights_missing", "detail": "", "names": {}, "core_ids": []}


def load_model():
    if not MODEL_PATH.exists():
        _state.update(status="weights_missing", detail=f"{MODEL_PATH} not found")
        return
    try:
        from ultralytics import YOLO

        model = YOLO(str(MODEL_PATH))
        names = {int(k): str(v).upper() for k, v in model.names.items()}
        core_ids = [i for i, n in names.items() if n in CORE_CLASSES]
        if not core_ids:
            _state.update(status="error", detail="model has no supported hazard classes")
            return
        _state.update(model=model, names=names, core_ids=core_ids, status="ready", detail="")
    except Exception as exc:  # keep the service up so /health can explain the problem
        _state.update(status="error", detail=str(exc))


def _read_metrics():
    """Measured metrics written by train.py next to the weights. None when the model was never evaluated here."""
    path = MODEL_PATH.with_name("metrics.json")
    try:
        return json.loads(path.read_text()) if path.is_file() else None
    except (OSError, ValueError):
        return None


@app.get("/health")
def health():
    return {
        "status": _state["status"],
        "detail": _state["detail"],
        "model": MODEL_PATH.name,
        "classes": [_state["names"][i] for i in _state["core_ids"]],
        "conf": CONF,
        "imgsz": IMGSZ,
        "metrics": _read_metrics(),
    }


def _severity_hint(detections):
    """Transparent heuristic: size of the largest pothole box. Reviewers make the real call."""
    areas = [d["bbox"]["w"] * d["bbox"]["h"] for d in detections if d["label"] == "POTHOLES"]
    if not areas:
        return None
    a = max(areas)
    return "low" if a < 0.02 else "medium" if a < 0.08 else "high"


@app.post("/detect")
def detect(file: UploadFile = File(...)):
    if _state["status"] != "ready":
        raise HTTPException(503, f"detector unavailable: {_state['status']} {_state['detail']}".strip())

    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, f"image larger than {MAX_BYTES // (1024 * 1024)} MB")
    try:
        img = Image.open(io.BytesIO(data))
        if img.format not in ALLOWED_FORMATS:
            raise HTTPException(415, "only JPEG, PNG or WEBP images are accepted")
        img = img.convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(400, "file is not a readable image")

    start = time.perf_counter()
    with _lock:
        result = _state["model"].predict(
            img, conf=CONF, imgsz=IMGSZ, classes=_state["core_ids"], verbose=False
        )[0]
    elapsed = round((time.perf_counter() - start) * 1000)

    detections = []
    for xywhn, conf, cls in zip(result.boxes.xywhn.tolist(), result.boxes.conf.tolist(), result.boxes.cls.tolist()):
        label = _state["names"][int(cls)]
        detections.append({
            "label": label,
            "category": CORE_CLASSES[label],
            "confidence": round(float(conf), 3),
            "bbox": {"cx": round(xywhn[0], 4), "cy": round(xywhn[1], 4),
                     "w": round(xywhn[2], 4), "h": round(xywhn[3], 4)},
        })
    detections.sort(key=lambda d: d["confidence"], reverse=True)

    suggestion = None
    if detections:
        top = detections[0]
        suggestion = {
            "category": top["category"],
            "confidence": top["confidence"],
            "severity": _severity_hint(detections),
            "severity_basis": "pothole box area (heuristic)",
            "low_confidence": top["confidence"] < LOW_CONFIDENCE,
            "requires_human_review": True,
            "findings": sorted({d["label"] for d in detections}),
        }

    return {"status": "ok", "model": MODEL_PATH.name, "inference_ms": elapsed,
            "detections": detections, "suggestion": suggestion}
