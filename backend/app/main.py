import base64, hashlib, hmac, io, json, math, os, secrets, threading, time, urllib.request, uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
import jwt
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageFilter
from pydantic import BaseModel, Field
from sqlalchemy import JSON, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

SECRET = os.getenv("JWT_SECRET") or secrets.token_hex(32)
UPLOADS = Path(os.getenv("UPLOAD_DIR", "uploads")); UPLOADS.mkdir(parents=True, exist_ok=True)
PUBLIC_URL = os.getenv("PUBLIC_URL", "http://localhost:5000")
engine = create_engine(os.getenv("DATABASE_URL", "sqlite:///nagarnetra.db"))
SLA_HOURS = {"Critical": 24, "High": 72, "Medium": 168, "Low": 336}
CATEGORIES = ["Pothole", "Road damage", "Broken Streetlight", "Broken Traffic Signal", "Waterlogging", "Road obstruction", "Other"]
LEGACY_CATEGORIES = {"Road obstruction": "Road obstruction"}
STATUSES = ["Pending", "Verified", "Assigned", "In Progress", "Resolved", "Rejected", "Duplicate"]
OPEN = ["Pending", "Verified", "Assigned", "In Progress"]

class Base(DeclarativeBase): pass
class User(Base):
    __tablename__ = "users"
    email: Mapped[str] = mapped_column(primary_key=True)
    password: Mapped[str]
    role: Mapped[str]
class Report(Base):
    __tablename__ = "reports"
    id: Mapped[str] = mapped_column(primary_key=True)
    data: Mapped[dict] = mapped_column(JSON)  # HazardReport shape used by the frontend
class Audit(Base):
    __tablename__ = "audit"
    id: Mapped[int] = mapped_column(primary_key=True)
    data: Mapped[dict] = mapped_column(JSON)

def now(): return datetime.now(timezone.utc)
def hash_pw(pw, salt=None):
    salt = salt or secrets.token_bytes(16)
    return salt.hex() + ":" + hashlib.scrypt(pw.encode(), salt=salt, n=2**14, r=8, p=1).hex()
def check_pw(pw, stored): return hmac.compare_digest(hash_pw(pw, bytes.fromhex(stored.split(":")[0])), stored)

Base.metadata.create_all(engine)
if os.getenv("ADMIN_EMAIL") and len(os.getenv("ADMIN_PASSWORD", "")) >= 8:
    with Session(engine) as s:
        if not s.get(User, os.environ["ADMIN_EMAIL"]):
            s.add(User(email=os.environ["ADMIN_EMAIL"], password=hash_pw(os.environ["ADMIN_PASSWORD"]), role="admin")); s.commit()

app = FastAPI(title="NagarNetraAI API")
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:3000").split(","), allow_methods=["*"], allow_headers=["*"])
app.mount("/uploads", StaticFiles(directory=UPLOADS), name="uploads")

@app.get("/api/health")
def health(): return {"status": "ok", "time": now().isoformat()}

def db():
    with Session(engine) as s: yield s
def claims_of(authorization: str):
    try: return jwt.decode(authorization.removeprefix("Bearer "), SECRET, algorithms=["HS256"])
    except jwt.PyJWTError: return {}
def user(authorization: str = Header("")):
    c = claims_of(authorization)
    if not c: raise HTTPException(401, "Sign in required")
    return c["sub"]
def admin(authorization: str = Header("")):
    try: claims = jwt.decode(authorization.removeprefix("Bearer "), SECRET, algorithms=["HS256"])
    except jwt.PyJWTError: raise HTTPException(401, "Login required")
    if claims.get("role") != "admin": raise HTTPException(403, "Admin only")
    return claims["sub"]

class Creds(BaseModel):
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+$")
    password: str = Field(min_length=8, max_length=128)
def token(u): return {"token": jwt.encode({"sub": u.email, "role": u.role, "exp": now() + timedelta(hours=8)}, SECRET, "HS256"), "role": u.role}
@app.post("/api/auth/register")
def register(c: Creds, s: Session = Depends(db)):
    if s.get(User, c.email): raise HTTPException(409, "Already registered")
    u = User(email=c.email, password=hash_pw(c.password), role="citizen"); s.add(u); s.commit()
    return token(u)
FAILED: dict = {}
@app.post("/api/auth/login")
def login(c: Creds, s: Session = Depends(db)):
    t = now(); recent = [x for x in FAILED.get(c.email, []) if t - x < timedelta(minutes=10)]
    if len(recent) >= 5: raise HTTPException(429, "Too many attempts; try again in 10 minutes")
    u = s.get(User, c.email)
    if not u or not check_pw(c.password, u.password): FAILED[c.email] = recent + [t]
    if not u or not check_pw(c.password, u.password): raise HTTPException(401, "Wrong email or password")
    return token(u)

def blur(img):
    """Best-effort face/plate blur; needs opencv-python-headless."""
    try:
        import cv2, numpy as np
    except ImportError:
        return img, False
    gray = cv2.equalizeHist(cv2.cvtColor(np.array(img), cv2.COLOR_RGB2GRAY))
    boxes = []
    for name in ("haarcascade_frontalface_default.xml", "haarcascade_profileface.xml", "haarcascade_russian_plate_number.xml"):
        found = cv2.CascadeClassifier(cv2.data.haarcascades + name).detectMultiScale(gray, 1.05, 4)
        boxes += [(x, y, x + w, y + h) for x, y, w, h in found]
    if os.getenv("PRIVACY_MODEL"):  # optional YOLO weights trained on faces / number plates
        from ultralytics import YOLO
        boxes += YOLO(os.environ["PRIVACY_MODEL"]).predict(img, verbose=False)[0].boxes.xyxy.tolist()
    for b in boxes:
        box = tuple(int(v) for v in b)
        img.paste(img.crop(box).filter(ImageFilter.GaussianBlur(max(14, (box[2] - box[0]) // 6))), box)
    return img, True

def save_image(data_url):
    try:
        head, body = data_url.split(",", 1)
        assert head.startswith("data:image/") and len(body) < 11_000_000
        img = Image.open(io.BytesIO(base64.b64decode(body, validate=True)))
        assert img.format in ("JPEG", "PNG", "WEBP")
        img = img.convert("RGB")
    except Exception:
        raise HTTPException(400, "Provide a JPEG, PNG or WEBP image under 8 MB")
    img.thumbnail((1600, 1600))
    img, blurred = blur(img)
    name = f"{uuid.uuid4().hex}.jpg"; img.save(UPLOADS / name, quality=85)
    px = list(img.convert("L").resize((8, 8)).getdata())
    ahash = "".join("1" if p > sum(px) / 64 else "0" for p in px)
    return f"{PUBLIC_URL}/uploads/{name}", ahash, blurred

def view(d):
    out = {k: v for k, v in d.items() if k not in ("imageHash", "submittedBy")}
    end = datetime.fromisoformat(d["resolvedAt"]) if d.get("resolvedAt") else now()
    out["overdue"] = d["status"] not in ("Rejected", "Duplicate") and end > datetime.fromisoformat(d["slaDeadline"])
    out["escalated"] = out["overdue"] and d["status"] != "Resolved"
    return out

def log(s, action, rid, actor, details):
    s.add(Audit(data={"id": uuid.uuid4().hex, "action": action, "reportId": rid, "actor": actor, "timestamp": now().isoformat(), "details": details}))

def km(a, b):
    p, q = math.radians(a["latitude"]), math.radians(b["latitude"])
    h = math.sin((q - p) / 2) ** 2 + math.cos(p) * math.cos(q) * math.sin(math.radians(b["longitude"] - a["longitude"]) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))

AI_LABELS = {"pothole": "Pothole", "road_damage": "Crack / road damage", "streetlight": "Broken streetlight", "traffic_light": "Broken traffic light", "garbage": "Garbage", "road_obstruction": "Road obstruction", "waterlogging": "Waterlogging"}

def ward_of(lat, lng):
    """Point-in-polygon against an optional GeoJSON of ward Polygons (property "name")."""
    path = Path(os.getenv("WARDS_FILE", "wards.geojson"))
    if path.exists():
        for f in json.loads(path.read_text())["features"]:
            ring, inside = f["geometry"]["coordinates"][0], False
            for (x1, y1, *_), (x2, y2, *_) in zip(ring, ring[1:] + ring[:1]):
                if (y1 > lat) != (y2 > lat) and lng < (x2 - x1) * (lat - y1) / (y2 - y1) + x1: inside = not inside
            if inside: return f["properties"]["name"]
    return "Unassigned ward"

def escalate():
    """Record and announce each newly overdue report once."""
    with Session(engine) as s:
        for r in s.scalars(select(Report)):
            if view(r.data)["escalated"] and not r.data.get("notifiedAt"):
                msg = f"SLA breached: {r.id} ({r.data['category']}, {r.data['severity']}) at {r.data['locationName']}"
                if hook := os.getenv("ESCALATION_WEBHOOK"):
                    try: urllib.request.urlopen(urllib.request.Request(hook, json.dumps({"text": msg}).encode(), {"Content-Type": "application/json"}), timeout=8)
                    except Exception as e:
                        print("Escalation webhook failed:", e); continue  # retried next cycle
                r.data = {**r.data, "notifiedAt": now().isoformat()}
                log(s, "SLA Escalation", r.id, "System", msg)
        s.commit()

def watch():
    while True:
        try: escalate()
        except Exception as e: print("Escalation check failed:", e)
        time.sleep(300)
threading.Thread(target=watch, daemon=True).start()

class NewReport(BaseModel):
    category: str
    description: str = Field(min_length=3, max_length=2000)
    locationName: str = Field(min_length=2, max_length=200)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    imageUrl: str
    reporterName: str | None = Field(None, max_length=80)
    aiSuggestion: dict | None = None

@app.post("/api/reports", status_code=201)
def create(p: NewReport, who=Depends(user), s: Session = Depends(db)):
    category = LEGACY_CATEGORIES.get(p.category, p.category)
    if category not in CATEGORIES: raise HTTPException(422, "Unknown category")
    url, ahash, blurred = save_image(p.imageUrl)
    t = now(); rid = "NN-" + uuid.uuid4().hex[:8].upper(); ai = p.aiSuggestion or {}
    severity = {"low": "Low", "medium": "Medium", "high": "High"}.get(str(ai.get("severity")), "Medium")
    d = {**p.model_dump(exclude={"aiSuggestion", "imageUrl", "reporterName", "category"}), "category": category, "id": rid, "severity": severity,
         "status": "Pending", "source": "Citizen Report", "district": ward_of(p.latitude, p.longitude), "submittedBy": who, "imageUrl": url,
         "imageHash": ahash, "privacyBlurApplied": blurred, "reportedAt": t.isoformat(), "updatedAt": t.isoformat(),
         "reporterName": p.reporterName or "Citizen Reporter", "aiSuggestedCategory": AI_LABELS.get(ai.get("category")),
         "aiConfidence": round(float(ai["confidence"]) * 100) if isinstance(ai.get("confidence"), (int, float)) else None,
         "adminNotes": "Awaiting moderator verification.", "isDemoData": False,
         "slaDeadline": (t + timedelta(hours=SLA_HOURS[severity])).isoformat(),
         "statusHistory": [{"status": "Pending", "timestamp": t.isoformat(), "actor": "Citizen", "note": "Submitted"}]}
    for r in s.scalars(select(Report)):
        o = r.data
        if o["status"] in OPEN and o["category"] == p.category and km(o, d) <= 0.05 and t - datetime.fromisoformat(o["reportedAt"]) < timedelta(days=7):
            diff = sum(a != b for a, b in zip(o["imageHash"], ahash))
            d["duplicateOf"] = o["id"]
            d["adminNotes"] = f"Possible duplicate of {o['id']}" + (" (similar photo)." if diff <= 10 else " (same place and category).")
            break
    s.add(Report(id=rid, data=d)); log(s, "New Citizen Report", rid, d["reporterName"], category); s.commit()
    return view(d)

def all_reports(s): return sorted((view(r.data) for r in s.scalars(select(Report))), key=lambda d: d["reportedAt"], reverse=True)
def redact(d, authorization):
    if claims_of(authorization).get("role") == "admin": return d
    return {**d, "reporterName": "Citizen Reporter", "statusHistory": [{**h, "actor": "Citizen" if h["actor"] == "Citizen" else "Operations"} for h in d["statusHistory"]]}
@app.get("/api/reports")
def listing(category: str = "", severity: str = "", status: str = "", authorization: str = Header(""), s: Session = Depends(db)):
    want = {"category": category, "severity": severity, "status": status}
    return [redact(d, authorization) for d in all_reports(s) if all(not v or d[k] == v for k, v in want.items())]

@app.get("/api/reports/mine")
def my_reports(who=Depends(user), s: Session = Depends(db)):
    return [view(r.data) for r in s.scalars(select(Report)) if r.data.get("submittedBy") == who]

def find(s, rid):
    r = s.get(Report, rid.upper())
    if not r: raise HTTPException(404, "Report not found")
    return r
@app.get("/api/reports/{rid}")
def one(rid: str, authorization: str = Header(""), s: Session = Depends(db)): return redact(view(find(s, rid).data), authorization)

class Evidence(BaseModel): imageUrl: str
@app.post("/api/reports/{rid}/evidence")
def evidence(rid: str, e: Evidence, who=Depends(admin), s: Session = Depends(db)):
    r = find(s, rid); url = save_image(e.imageUrl)[0]
    r.data = {**r.data, "repairImageUrl": url, "repairVerified": False}
    log(s, "Repair Evidence Uploaded", r.id, who, url); s.commit()
    return view(r.data)

class Change(BaseModel):
    status: str
    adminNotes: str | None = Field(None, max_length=2000)
    severity: str | None = None
    verifyRepair: bool = False
@app.patch("/api/reports/{rid}/status")
def change(rid: str, c: Change, who=Depends(admin), s: Session = Depends(db)):
    r = find(s, rid); d = dict(r.data); t = now().isoformat()
    if c.status not in STATUSES or (c.severity and c.severity not in SLA_HOURS): raise HTTPException(422, "Invalid status or severity")
    if c.status == "Resolved":
        if not (d.get("repairImageUrl") and c.verifyRepair): raise HTTPException(409, "Upload and verify after-repair evidence first")
        d.update(repairVerified=True, resolvedAt=t)
    else:
        d.pop("resolvedAt", None)
    if c.severity:
        d["severity"] = c.severity
        d["slaDeadline"] = (datetime.fromisoformat(d["reportedAt"]) + timedelta(hours=SLA_HOURS[c.severity])).isoformat()
    if c.status == "Verified": d["source"] = "Admin Verified"
    note = c.adminNotes or f"Status changed to {c.status}"
    d.update(status=c.status, updatedAt=t, adminNotes=note,
             statusHistory=d["statusHistory"] + [{"status": c.status, "timestamp": t, "actor": who, "note": note}])
    r.data = d; log(s, f"Marked {c.status}", r.id, who, note); s.commit()
    return view(d)

@app.get("/api/activity")
def activity(who=Depends(admin), s: Session = Depends(db)):
    return [a.data for a in s.scalars(select(Audit).order_by(Audit.id.desc()).limit(30))]

@app.get("/api/dashboard/summary")
def summary(s: Session = Depends(db)):
    rs = all_reports(s); n = lambda *st: sum(r["status"] in st for r in rs)
    high = [r for r in rs if r["severity"] in ("High", "Critical")]
    days = [(now() - timedelta(days=i)).date() for i in range(6, -1, -1)]
    on = lambda day, ts: datetime.fromisoformat(ts).date() == day
    done = [r for r in rs if r["status"] == "Resolved"]
    wards = {}
    for r in rs:
        w = wards.setdefault(r["district"], {"district": r["district"], "count": 0, "criticalCount": 0})
        w["count"] += 1; w["criticalCount"] += r in high
    return {"totalReports": len(rs), "verifiedReports": n("Verified", "Assigned", "In Progress"), "pendingReports": n("Pending"),
            "resolvedReports": len(done), "rejectedReports": n("Rejected"), "inProgressReports": n("Assigned", "In Progress"),
            "highRiskLocations": sum(r["status"] in OPEN for r in high), "monitoredCorridors": len({r["locationName"].strip().lower() for r in rs}),
            "categoryBreakdown": {c: sum(r["category"] == c for r in rs) for c in CATEGORIES},
            "severityBreakdown": {v: sum(r["severity"] == v for r in rs) for v in SLA_HOURS},
            "weeklyTrend": [{"day": d.strftime("%a"), "submitted": sum(on(d, r["reportedAt"]) for r in rs),
                             "verified": sum(any(h["status"] == "Verified" and on(d, h["timestamp"]) for h in r["statusHistory"]) for r in rs)} for d in days],
            "hotspots": sorted(wards.values(), key=lambda w: -w["count"])[:6],
            "averageResolutionHours": round(sum((datetime.fromisoformat(r["resolvedAt"]) - datetime.fromisoformat(r["reportedAt"])).total_seconds() for r in done) / 3600 / len(done), 1) if done else None,
            "slaCompliancePercent": round(100 * sum(not r["overdue"] for r in done) / len(done)) if done else None}
