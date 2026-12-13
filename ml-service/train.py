"""Train and evaluate the NagarNetraAI hazard detector on a GPU machine.

    python train.py --data /path/to/data.yaml [--epochs 80] [--imgsz 960] [--model yolov8s.pt]

Copies the best checkpoint to weights/best.pt and writes weights/metrics.json with MEASURED
validation/test metrics, which the detector's /health endpoint then reports. Refuses to run on CPU
unless --allow-cpu is passed, because CPU training takes many hours and gives poor results.
"""
import argparse, json, shutil, sys
from pathlib import Path
import yaml

ap = argparse.ArgumentParser()
ap.add_argument("--data", required=True, help="YOLO data.yaml (e.g. a Roboflow YOLOv8 export)")
ap.add_argument("--epochs", type=int, default=80)
ap.add_argument("--imgsz", type=int, default=960)
ap.add_argument("--model", default="yolov8s.pt")
ap.add_argument("--allow-cpu", action="store_true")
a = ap.parse_args()

data_path = Path(a.data).resolve()
if not data_path.is_file():
    sys.exit(f"Dataset config not found: {data_path}")
try:
    config = yaml.safe_load(data_path.read_text())
except Exception as exc:
    sys.exit(f"Could not parse dataset YAML: {exc}")
if not isinstance(config, dict) or "names" not in config:
    sys.exit("Dataset YAML must contain a 'names' class list.")
names = config["names"]
if isinstance(names, dict):
    names = [names[k] for k in sorted(names, key=lambda x: int(x))]
if not isinstance(names, list) or not names:
    sys.exit("Dataset YAML 'names' must be a non-empty class list.")
base_dir = data_path.parent
for split in ("train", "val", "test"):
    value = config.get(split)
    if value:
        split_path = (base_dir / value).resolve() if not Path(value).is_absolute() else Path(value)
        if not split_path.exists():
            sys.exit(f"Dataset {split} path not found: {split_path}")
        if not any(split_path.glob("*")):
            sys.exit(f"Dataset {split} directory is empty: {split_path}")
if not config.get("train") or not config.get("val"):
    sys.exit("Dataset YAML must provide both 'train' and 'val' paths.")

image_extensions = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
for split in ("train", "val", "test"):
    value = config.get(split)
    if not value:
        continue
    split_path = (base_dir / value).resolve() if not Path(value).is_absolute() else Path(value)
    images = [p for p in split_path.rglob("*") if p.suffix.lower() in image_extensions]
    if not images:
        sys.exit(f"Dataset {split} contains no supported images.")
    bad_annotations = 0
    invalid_class_ids = set()
    for image in images:
        label = image.with_suffix(".txt")
        if not label.is_file():
            bad_annotations += 1
            continue
        for line_number, line in enumerate(label.read_text().splitlines(), 1):
            parts = line.split()
            if len(parts) != 5:
                bad_annotations += 1
                continue
            try:
                class_id = int(parts[0])
                values = [float(v) for v in parts[1:]]
            except ValueError:
                bad_annotations += 1
                continue
            if class_id < 0 or class_id >= len(names):
                invalid_class_ids.add(class_id)
            if len(values) != 4 or any(v < 0 or v > 1 for v in values):
                bad_annotations += 1
    if bad_annotations:
        sys.exit(f"Dataset {split} has {bad_annotations} missing or malformed YOLO label entries.")
    if invalid_class_ids:
        sys.exit(f"Dataset {split} has class IDs outside names range: {sorted(invalid_class_ids)}")

import torch
from ultralytics import YOLO

device = 0 if torch.cuda.is_available() else "cpu"
if device == "cpu" and not a.allow_cpu:
    sys.exit("No GPU found. Use Colab/Kaggle/a GPU server, or pass --allow-cpu to force a (slow) CPU run.")

model = YOLO(a.model)
model.train(data=a.data, epochs=a.epochs, imgsz=a.imgsz, device=device)
best = Path(model.trainer.best)
assert best.is_file(), "training produced no best.pt"

out = Path(__file__).parent / "weights"; out.mkdir(exist_ok=True)
shutil.copy2(best, out / "best.pt")
split = "test" if "test" in Path(a.data).read_text() else "val"
m = YOLO(str(out / "best.pt")).val(data=a.data, imgsz=a.imgsz, device=device, split=split).box
metrics = {"split": split, "epochs": a.epochs, "imgsz": a.imgsz, "base_model": a.model,
           "precision": round(float(m.mp), 4), "recall": round(float(m.mr), 4),
           "mAP50": round(float(m.map50), 4), "mAP50_95": round(float(m.map), 4)}
(out / "metrics.json").write_text(json.dumps(metrics, indent=2))
print("Saved", out / "best.pt"); print(metrics)
