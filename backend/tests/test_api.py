from fastapi.testclient import TestClient

from cmt.api import app
from cmt.repository import DemoRepository, get_repository

repo = DemoRepository()
app.dependency_overrides[get_repository] = lambda: repo
client = TestClient(app)


def test_health():
    assert client.get("/api/py/health").json()["ok"] is True


def test_catalog_comes_from_seed():
    data = client.get("/api/py/catalog").json()
    assert [p["code"] for p in data["plans"]] == ["starter", "growth", "pro"]
    assert len(data["services"]) == 15
    starter = data["plans"][0]
    assert starter["monthly_price"] == 199900 and starter["yearly_saving_pct"] > 0
    assert set(starter["services"]) == {"crm", "b2c_portal", "documents", "reports"}
    assert all(r["service"] not in ("visa_processing", "air_ticketing") for r in data["comparison"])


def test_tenant_resolve():
    r = client.get("/api/py/tenant/resolve", params={"host": "demo.clickmarketingtools.com"}).json()
    assert r["surface"] == "portal" and r["found"] and r["tenant"]["name"] == "Demo Visa Agency"
    r = client.get("/api/py/tenant/resolve", params={"host": "nope.clickmarketingtools.com"}).json()
    assert r["found"] is False
    assert client.get("/api/py/tenant/resolve", params={"host": "admin.clickmarketingtools.com"}).json()["surface"] == "admin"


def test_slug_check():
    assert client.get("/api/py/slugs/check", params={"slug": "dhaka-visa"}).json()["available"] is True
    r = client.get("/api/py/slugs/check", params={"slug": "demo"}).json()
    assert r["error"] == "taken" and len(r["suggestions"]) == 3
    assert client.get("/api/py/slugs/check", params={"slug": "admin"}).json()["error"] == "reserved"


def test_leads():
    assert client.post("/api/py/leads", json={"name": "Rahim", "phone": "+8801711111111"}).status_code == 201
    assert client.post("/api/py/leads", json={"name": "Rahim"}).status_code == 422
    assert repo.leads[-1]["name"] == "Rahim"


def test_register_requires_login():
    body = {"agency_name": "Test Agency", "slug": "test-agency", "full_name": "Owner", "phone": "+8801711111111"}
    assert client.post("/api/py/agency/register", json=body).status_code == 401
    assert client.post("/api/py/agency/register", json={**body, "slug": "admin"}).status_code == 422


def test_join_requires_login():
    assert client.post("/api/py/portal/join", json={"slug": "demo", "full_name": "Client"}).status_code == 401


def test_public_lead_needs_key_and_contact():
    assert client.post("/api/py/public/leads", json={"name": "Rahim", "phone": "+880"}).status_code == 401
    assert client.post("/api/py/public/leads", json={"name": "Rahim", "key": "x"}).status_code == 422
    assert client.post("/api/py/public/site-leads", json={"name": "Rahim", "phone": "+880"}).status_code == 422


def test_cors_preflight():
    r = client.options("/api/py/public/leads", headers={"Origin": "https://agency.example", "Access-Control-Request-Method": "POST"})
    assert r.status_code == 200 and r.headers.get("access-control-allow-origin") in ("*", "https://agency.example")


def test_dispatch_requires_login():
    assert client.post("/api/py/calls/dispatch", json={"tenant_id": "x"}).status_code == 401


def test_integrations_status_and_ai_needs_login():
    s = client.get("/api/py/integrations/status").json()
    assert {"ai_guide", "voice", "online_payment", "sms", "email_codes"} <= set(s) and s["ai_guide"]["connected"] is False
    assert client.post("/api/py/ai/chat", json={"slug": "x", "messages": [{"role": "user", "content": "hi"}]}).status_code == 401
    assert client.post("/api/py/ai/train", json={"skill_id": "x"}).status_code == 401
    assert client.post("/api/py/payments/sslcommerz/init", json={"order_id": "x"}).json() == {"connected": False}


def test_offline_manager_answers():
    from cmt.integrations import _offline_answer
    ctx = {"role": "tenant_owner", "snapshot": {"plan": "starter (trialing)", "leads_open": 4, "leads_today": 1, "files_open": 2, "pipeline": {"medical": 2},
           "revenue_month": 150000, "stale_new_leads": 2, "clients_with_dues": [{"full_name": "Rahim", "file_no": "F-1", "due": 300000}]}}
    assert "Rahim" in _offline_answer("who has dues?", ctx, False)
    assert "OPENAI_API_KEY" in _offline_answer("what connections do I need", ctx, False)
    assert "stale" in _offline_answer("how is business", ctx, False)
    c = {"role": "customer", "snapshot": {"files": [{"file_no": "F-9", "country": "UAE", "stage": "visa"}], "paid": 5000, "documents": [{"type": "photo", "status": "requested"}]}}
    assert "F-9" in _offline_answer("status?", c, False) and "photo" in _offline_answer("status?", c, False)
