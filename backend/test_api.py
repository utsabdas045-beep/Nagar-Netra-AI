import base64, io, os, tempfile
d = tempfile.mkdtemp()
os.environ.update(DATABASE_URL=f"sqlite:///{d}/t.db", UPLOAD_DIR=d, ADMIN_EMAIL="a@x.io", ADMIN_PASSWORD="password123")
from fastapi.testclient import TestClient
from PIL import Image
from app.main import app
c = TestClient(app); b = io.BytesIO(); Image.new("RGB", (32, 32)).save(b, "PNG")
img = "data:image/png;base64," + base64.b64encode(b.getvalue()).decode()
body = dict(category="Pothole", description="deep hole", locationName="KIIT Road", latitude=20.35, longitude=85.81, imageUrl=img)
assert c.post("/api/reports", json=body).status_code == 401
cit = c.post("/api/auth/register", json={"email": "c@x.io", "password": "password123"}).json()["token"]
post = lambda j: c.post("/api/reports", json=j, headers={"Authorization": f"Bearer {cit}"})
r = post(body).json(); u = f"/api/reports/{r['id']}"
assert c.patch(u + "/status", json={"status": "Verified"}).status_code == 401
assert c.get("/api/activity", headers={"Authorization": f"Bearer {cit}"}).status_code == 403
h = {"Authorization": "Bearer " + c.post("/api/auth/login", json={"email": "a@x.io", "password": "password123"}).json()["token"]}
assert c.patch(u + "/status", json={"status": "Verified"}, headers=h).status_code == 200
assert c.patch(u + "/status", json={"status": "Resolved"}, headers=h).status_code == 409
assert c.post(u + "/evidence", json={"imageUrl": img}, headers=h).status_code == 200
assert c.patch(u + "/status", json={"status": "Resolved", "verifyRepair": True}, headers=h).status_code == 200
assert post(body).status_code == 201
assert "duplicateOf" in post(body).json()
assert post({**body, "imageUrl": "data:text/plain;base64,aGk="}).status_code == 400
assert len(c.get("/api/reports").json()) == 3 and c.get("/api/dashboard/summary").json()["resolvedReports"] == 1
ai = post({**body, "aiSuggestion": {"category": "road_damage", "confidence": 0.8, "severity": "high"}}).json()
assert ai["severity"] == "High" and ai["aiSuggestedCategory"] == "Crack / road damage" and "imageHash" not in ai
for _ in range(5): c.post("/api/auth/login", json={"email": "z@x.io", "password": "wrongpass1"})
assert c.post("/api/auth/login", json={"email": "z@x.io", "password": "wrongpass1"}).status_code == 429
assert c.get("/api/health").json()["status"] == "ok"
# oversized / non-image payloads are rejected with a readable message
assert "JPEG" in post({**body, "imageUrl": "data:image/png;base64,AAAA"}).json()["detail"]
print("ALL BACKEND TESTS PASSED")
