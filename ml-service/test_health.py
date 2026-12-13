"""Service logic tests using a STUB model. These do not measure the accuracy of any real trained model."""
import io, json, sys, tempfile, types
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

import app

# --- health states -------------------------------------------------------------------------------
app.MODEL_PATH = Path("missing.pt"); app.load_model()
assert app.health()["status"] == "weights_missing"

class Box(list):
    def tolist(self): return list(self)

class Stub:
    names = {0: "Potholes", 1: "Garbage", 2: "Person"}
    def predict(self, img, conf, imgsz, classes, verbose):
        boxes = types.SimpleNamespace(xywhn=Box([[.5, .5, .4, .4]]), conf=Box([.81]), cls=Box([0]))
        return [types.SimpleNamespace(boxes=boxes)]

sys.modules["ultralytics"] = types.SimpleNamespace(YOLO=lambda p: Stub())
with tempfile.TemporaryDirectory() as d:
    app.MODEL_PATH = Path(d) / "best.pt"; app.MODEL_PATH.write_bytes(b"x")
    app.load_model()
    h = app.health()
    assert h["status"] == "ready" and h["classes"] == ["POTHOLES", "GARBAGE"] and h["metrics"] is None
    (Path(d) / "metrics.json").write_text(json.dumps({"mAP50": 0.5}))
    assert app.health()["metrics"] == {"mAP50": 0.5}

    # --- /detect -----------------------------------------------------------------------------------
    c = TestClient(app.app)
    def png(size=(64, 64)):
        b = io.BytesIO(); Image.new("RGB", size).save(b, "PNG"); return b.getvalue()
    r = c.post("/detect", files={"file": ("a.png", png(), "image/png")})
    assert r.status_code == 200, r.text
    j = r.json(); top = j["suggestion"]
    assert j["detections"][0]["category"] == "pothole" and top["category"] == "pothole"
    assert top["severity"] == "high" and top["requires_human_review"] is True and top["low_confidence"] is False
    assert c.post("/detect", files={"file": ("a.txt", b"hello", "text/plain")}).status_code == 400
    b = io.BytesIO(); Image.new("RGB", (8, 8)).save(b, "GIF")
    assert c.post("/detect", files={"file": ("a.gif", b.getvalue(), "image/gif")}).status_code == 415
    app.MAX_BYTES = 10
    assert c.post("/detect", files={"file": ("a.png", png(), "image/png")}).status_code == 413
    app.MAX_BYTES = 8 * 1024 * 1024

app.MODEL_PATH = Path("missing.pt"); app.load_model()
assert c.post("/detect", files={"file": ("a.png", png(), "image/png")}).status_code == 503
print("HEALTH + DETECT TESTS PASSED")
