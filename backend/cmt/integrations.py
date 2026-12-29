"""Plug-in connections. Every provider switches on the moment its environment variables are set
on the server (Vercel → Settings → Environment Variables); until then endpoints answer "not_connected"
so the UI can explain what's missing instead of failing.

  AI Guide        OPENAI_API_KEY (+ OPENAI_MODEL)
  Voice calls     VAPI_API_KEY, VAPI_PHONE_NUMBER_ID            (see public_api.dispatch_calls)
  Online payment  SSLCZ_STORE_ID, SSLCZ_STORE_PASSWORD, SSLCZ_SANDBOX, SUPABASE_SECRET_KEY
  SMS             SMS_PROVIDER=bulksmsbd, SMS_API_KEY, SMS_SENDER_ID
  Email codes     SMTP is configured inside Supabase (Auth → SMTP); flag it with SMTP_CONFIGURED=1
"""
from __future__ import annotations

import os

import httpx
from fastapi import APIRouter, Depends, Form, Header, HTTPException, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field

from .auth import call_rpc
from .config import Settings, get_settings

router = APIRouter()
env = os.getenv

PROVIDERS = {
    "email_codes": {"label": "Email verification codes (SMTP)", "vars": ["SMTP_CONFIGURED"]},
    "ai_guide": {"label": "AI Guide (OpenAI)", "vars": ["OPENAI_API_KEY"]},
    "voice": {"label": "AI voice calls (Vapi)", "vars": ["VAPI_API_KEY", "VAPI_PHONE_NUMBER_ID"]},
    "online_payment": {"label": "Online payment (SSLCommerz: cards, bKash, Nagad)", "vars": ["SSLCZ_STORE_ID", "SSLCZ_STORE_PASSWORD", "SUPABASE_SECRET_KEY"]},
    "sms": {"label": "SMS notifications", "vars": ["SMS_API_KEY", "SMS_SENDER_ID"]},
    "server_writes": {"label": "Server key (webhooks, payment auto-approval)", "vars": ["SUPABASE_SECRET_KEY"]},
}


def connected(name: str) -> bool:
    return all(env(v) for v in PROVIDERS[name]["vars"])


@router.get("/api/py/integrations/status")
def status():
    """Which connections are live. Safe to show: only says yes/no and which variable names are needed."""
    return {k: {"label": v["label"], "connected": connected(k), "needs": [x for x in v["vars"] if not env(x)]} for k, v in PROVIDERS.items()}


# ---------------- AI Guide ----------------
class ChatIn(BaseModel):
    tenant_id: str
    messages: list[dict] = Field(min_length=1, max_length=30)
    locale: str = "bn"


SYSTEM = ("You are the AI Guide inside Click Marketing Tools, an app for visa and recruitment agencies in Bangladesh. "
          "Help the agency team use the app (leads, clients, visa files, documents, payments, accounts, sub-agents, website, call center, plans) "
          "and draft short, polite client messages. Never promise a visa outcome. Answer in {lang}. Agency snapshot: {stats}")


@router.post("/api/py/ai/chat")
def ai_chat(body: ChatIn, authorization: str | None = Header(default=None), settings: Settings = Depends(get_settings)):
    token = authorization[7:] if authorization and authorization.lower().startswith("bearer ") else ""
    if not token:
        raise HTTPException(401, "not_authenticated")
    stats = call_rpc(settings, token, "dashboard_stats", {"p_tenant": body.tenant_id})  # also proves the caller is staff here
    if not connected("ai_guide"):
        return {"connected": False, "reply": None}
    msgs = [{"role": "system", "content": SYSTEM.format(lang="Bangla" if body.locale == "bn" else "English", stats=stats[0] if stats else {})}]
    msgs += [{"role": m.get("role", "user"), "content": str(m.get("content", ""))[:4000]} for m in body.messages if m.get("role") in ("user", "assistant")]
    r = httpx.post("https://api.openai.com/v1/chat/completions", timeout=45,
                   headers={"Authorization": f"Bearer {env('OPENAI_API_KEY')}"},
                   json={"model": env("OPENAI_MODEL", "gpt-4o-mini"), "messages": msgs, "temperature": 0.4, "max_tokens": 600})
    if r.status_code >= 400:
        raise HTTPException(502, "ai_provider_error")
    return {"connected": True, "reply": r.json()["choices"][0]["message"]["content"]}


# ---------------- SSLCommerz online payment ----------------
def _sslcz_base() -> str:
    return "https://sandbox.sslcommerz.com" if env("SSLCZ_SANDBOX", "1") == "1" else "https://securepay.sslcommerz.com"


def _admin_rest(settings: Settings, method: str, path: str, **kw):
    key = env("SUPABASE_SECRET_KEY") or ""
    return httpx.request(method, f"{settings.supabase_url}/rest/v1/{path}", timeout=20,
                         headers={"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json", "Prefer": "return=representation"}, **kw)


class PayIn(BaseModel):
    order_id: str


@router.post("/api/py/payments/sslcommerz/init")
def sslcz_init(body: PayIn, request: Request, authorization: str | None = Header(default=None), settings: Settings = Depends(get_settings)):
    """Start an online payment for a pending order; returns the SSLCommerz checkout URL."""
    if not connected("online_payment"):
        return {"connected": False}
    token = authorization[7:] if authorization and authorization.lower().startswith("bearer ") else ""
    # read the order as the user (RLS proves they belong to the agency)
    o = httpx.get(f"{settings.supabase_url}/rest/v1/orders", params={"id": f"eq.{body.order_id}", "select": "id,tenant_id,total,currency,status"},
                  headers={"apikey": settings.supabase_publishable_key or "", "Authorization": f"Bearer {token}"}, timeout=15).json()
    if not o or o[0]["status"] not in ("pending", "draft"):
        raise HTTPException(404, "order_not_found")
    order = o[0]; origin = str(request.base_url).rstrip("/")
    r = httpx.post(f"{_sslcz_base()}/gwprocess/v4/api.php", timeout=30, data={
        "store_id": env("SSLCZ_STORE_ID"), "store_passwd": env("SSLCZ_STORE_PASSWORD"),
        "total_amount": f"{order['total'] / 100:.2f}", "currency": order["currency"], "tran_id": order["id"],
        "success_url": f"{origin}/api/py/payments/sslcommerz/return", "fail_url": f"{origin}/api/py/payments/sslcommerz/return",
        "cancel_url": f"{origin}/api/py/payments/sslcommerz/return", "ipn_url": f"{origin}/api/py/payments/sslcommerz/ipn",
        "cus_name": "Agency", "cus_email": "billing@clickmarketingtools.com", "cus_phone": "01700000000", "cus_add1": "Dhaka", "cus_city": "Dhaka", "cus_country": "Bangladesh",
        "shipping_method": "NO", "product_name": "Click Marketing Tools subscription", "product_category": "SaaS", "product_profile": "non-physical-goods"})
    data = r.json() if r.status_code < 400 else {}
    if data.get("status") != "SUCCESS":
        raise HTTPException(502, "gateway_error")
    return {"connected": True, "url": data["GatewayPageURL"]}


def _verify_and_activate(settings: Settings, val_id: str) -> bool:
    v = httpx.get(f"{_sslcz_base()}/validator/api/validationserverAPI.php", timeout=30,
                  params={"val_id": val_id, "store_id": env("SSLCZ_STORE_ID"), "store_passwd": env("SSLCZ_STORE_PASSWORD"), "format": "json"}).json()
    if v.get("status") not in ("VALID", "VALIDATED"):
        return False
    order_id = v["tran_id"]
    o = _admin_rest(settings, "GET", f"orders?id=eq.{order_id}&select=id,tenant_id,total").json()
    if not o or round(float(v["amount"]) * 100) < o[0]["total"]:
        return False
    pay = _admin_rest(settings, "POST", "payments?on_conflict=provider_txn_id", json={
        "tenant_id": o[0]["tenant_id"], "order_id": order_id, "provider": "sslcommerz", "provider_txn_id": f"SSLCZ:{v['bank_tran_id']}",
        "amount": o[0]["total"], "status": "pending", "raw_payload": v}, headers={"Prefer": "resolution=merge-duplicates,return=representation"}).json()
    if pay:  # same activation path as an admin approval (plan/add-on on, invoice, notification)
        _admin_rest(settings, "POST", "rpc/approve_payment", json={"p_payment": pay[0]["id"]})
    return True


@router.post("/api/py/payments/sslcommerz/ipn")
def sslcz_ipn(val_id: str = Form(default=""), settings: Settings = Depends(get_settings)):
    if not connected("online_payment") or not val_id:
        raise HTTPException(400, "not_connected")
    return {"ok": _verify_and_activate(settings, val_id)}


@router.post("/api/py/payments/sslcommerz/return")
def sslcz_return(val_id: str = Form(default=""), status: str = Form(default=""), settings: Settings = Depends(get_settings)):
    ok = status == "VALID" and connected("online_payment") and _verify_and_activate(settings, val_id)
    return RedirectResponse(url=f"/bn/login?payment={'success' if ok else 'failed'}", status_code=303)


# ---------------- SMS (used by automations / admin test) ----------------
def send_sms(to: str, text: str) -> bool:
    if not connected("sms"):
        return False
    if env("SMS_PROVIDER", "bulksmsbd") == "bulksmsbd":
        r = httpx.get("https://bulksmsbd.net/api/smsapi", timeout=20,
                      params={"api_key": env("SMS_API_KEY"), "type": "text", "number": to, "senderid": env("SMS_SENDER_ID"), "message": text})
        return r.status_code < 300
    return False
