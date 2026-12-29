"""Public endpoints other websites call (CORS open) + the call-center dispatcher.

- POST /api/py/public/leads       — any website/app/form tool, authenticated by the agency's API key
- POST /api/py/public/site-leads  — the agency's own published website on Click Marketing Tools
- POST /api/py/calls/dispatch     — staff: send queued calls to the voice provider (Vapi) if one is connected
Everything is written through database functions, so the same validation, rate limits and RLS apply.
"""
from __future__ import annotations

import os

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, EmailStr, Field

from .auth import call_rpc
from .config import Settings, get_settings

router = APIRouter()


class WebLead(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=32)
    email: EmailStr | None = None
    country: str | None = Field(default=None, max_length=80)
    message: str | None = Field(default=None, max_length=4000)
    service: str | None = Field(default=None, max_length=20)
    source: str | None = Field(default=None, max_length=60)
    key: str | None = Field(default=None, max_length=200)     # or X-API-Key header
    slug: str | None = Field(default=None, max_length=30)     # site-leads only


def _anon_rpc(settings: Settings, fn: str, args: dict) -> object:
    r = httpx.post(f"{settings.supabase_url}/rest/v1/rpc/{fn}", json=args, timeout=15,
                   headers={"apikey": settings.supabase_publishable_key or "", "Content-Type": "application/json"})
    if r.status_code >= 400:
        msg = r.text
        if "invalid_api_key" in msg:
            raise HTTPException(401, "invalid_api_key")
        if "invalid_lead" in msg:
            raise HTTPException(422, "name_and_phone_or_email_required")
        if "rate_limited" in msg:
            raise HTTPException(429, "rate_limited")
        if "site_not_found" in msg:
            raise HTTPException(404, "site_not_found")
        raise HTTPException(502, "database_error")
    return r.json()


@router.post("/api/py/public/leads", status_code=201)
def public_lead(lead: WebLead, x_api_key: str | None = Header(default=None), settings: Settings = Depends(get_settings)):
    key = x_api_key or lead.key
    if not key:
        raise HTTPException(401, "missing_api_key")
    if not (lead.phone or lead.email):
        raise HTTPException(422, "name_and_phone_or_email_required")
    lead_id = _anon_rpc(settings, "capture_lead_with_key", {
        "p_key": key, "p_name": lead.name, "p_phone": lead.phone, "p_email": lead.email, "p_country": lead.country,
        "p_message": lead.message, "p_service": lead.service, "p_source": lead.source or "website"})
    return {"ok": True, "lead_id": lead_id}


@router.post("/api/py/public/site-leads", status_code=201)
def site_lead(lead: WebLead, settings: Settings = Depends(get_settings)):
    if not lead.slug:
        raise HTTPException(422, "slug_required")
    if not (lead.phone or lead.email):
        raise HTTPException(422, "name_and_phone_or_email_required")
    _anon_rpc(settings, "capture_site_lead", {"p_slug": lead.slug, "p_name": lead.name, "p_phone": lead.phone, "p_email": lead.email,
                                              "p_country": lead.country, "p_message": lead.message, "p_service": lead.service})
    return {"ok": True}


# ---------------- call center ----------------
class Dispatch(BaseModel):
    tenant_id: str
    limit: int = Field(default=10, ge=1, le=50)


def _rest(settings: Settings, token: str, method: str, path: str, **kw):
    return httpx.request(method, f"{settings.supabase_url}/rest/v1/{path}", timeout=20,
                         headers={"apikey": settings.supabase_publishable_key or "", "Authorization": f"Bearer {token}",
                                  "Content-Type": "application/json", "Prefer": "return=representation"}, **kw)


@router.post("/api/py/calls/dispatch")
def dispatch_calls(body: Dispatch, authorization: str | None = Header(default=None), settings: Settings = Depends(get_settings)):
    """Send queued calls to Vapi. Needs VAPI_API_KEY + VAPI_PHONE_NUMBER_ID on the server; otherwise says so."""
    token = authorization[7:] if authorization and authorization.lower().startswith("bearer ") else ""
    if not token:
        raise HTTPException(401, "not_authenticated")
    stats = call_rpc(settings, token, "call_stats", {"p_tenant": body.tenant_id})  # also checks the caller is staff
    vapi_key, phone_id = os.getenv("VAPI_API_KEY"), os.getenv("VAPI_PHONE_NUMBER_ID")
    if not (vapi_key and phone_id):
        return {"status": "not_connected", "queued": stats[0].get("queued", 0) if stats else 0,
                "message": "Connect a voice provider (Vapi) on the server to start dialing."}
    q = _rest(settings, token, "GET", "calls", params={"tenant_id": f"eq.{body.tenant_id}", "status": "eq.queued",
                                                         "select": "id,phone,call_agents(name,language,greeting,instructions,goal,max_call_seconds,ai_agents(name,persona,instructions,skill_ids))",
                                                         "limit": str(body.limit), "order": "created_at.asc"})
    sent = 0
    for c in q.json() if q.status_code < 400 else []:
        a = c.get("call_agents") or {}
        ty = a.get("ai_agents") or {}   # trained in TY AI: its persona + instructions drive the call
        if ty:
            a = {**a, "instructions": "\n".join(x for x in [ty.get("persona"), ty.get("instructions"), a.get("instructions")] if x)}
        r = httpx.post("https://api.vapi.ai/call", timeout=20, headers={"Authorization": f"Bearer {vapi_key}"}, json={
            "phoneNumberId": phone_id, "customer": {"number": c["phone"]},
            "assistant": {"name": a.get("name", "Agent"), "firstMessage": a.get("greeting") or "Assalamu alaikum!",
                          "maxDurationSeconds": a.get("max_call_seconds", 300),
                          "model": {"provider": "openai", "model": "gpt-4o-mini",
                                    "messages": [{"role": "system", "content": (a.get("instructions") or "") + "\nGoal: " + (a.get("goal") or "")}]},
                          "transcriber": {"provider": "deepgram", "language": "bn" if a.get("language") == "bn" else "en"}},
            "metadata": {"call_id": c["id"], "tenant_id": body.tenant_id}})
        ok = r.status_code < 300
        _rest(settings, token, "PATCH", f"calls?id=eq.{c['id']}", json={
            "status": "ringing" if ok else "failed", "provider": "vapi",
            "provider_call_id": (r.json().get("id") if ok else None), "started_at": "now()" if False else None})
        sent += ok
    return {"status": "dispatched", "sent": sent}
