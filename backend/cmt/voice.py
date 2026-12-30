"""Voice AI on ElevenLabs Agents + a Vonage number over SIP.

How it fits together
- Each agent built in the portal's Voice studio becomes an ElevenLabs agent (created/updated through the API on save).
- Calls go out through the agency's phone number imported into ElevenLabs as a SIP trunk number (Vonage).
- Incoming calls to that number are answered by the agent the agency picks (we assign it on the number).
- The website voice button is the ElevenLabs widget for the agency's chosen agent.
- During a call the agent can save the caller as a CRM lead and read the visa checklist (webhook tools -> /api/py/voice/tool/...).
- After every call ElevenLabs posts the transcript + summary to /api/py/voice/webhook, which fills the Call log.

Env (Vercel -> Settings -> Environment Variables):
  ELEVENLABS_API_KEY          ElevenLabs API key (server only)
  ELEVENLABS_PHONE_NUMBER_ID  default number id (ElevenLabs -> Phone numbers, after importing the Vonage SIP number)
  ELEVENLABS_WEBHOOK_SECRET   HMAC secret ElevenLabs shows when you create the post-call webhook
  ELEVENLABS_TOOL_SECRET      any long random text; sent by agent tools so only they can write leads
  ELEVENLABS_TTS_MODEL        optional TTS model id (pick one that supports Bengali for Bangla agents)
  ELEVENLABS_LLM              optional, default gpt-4o-mini
  SUPABASE_SECRET_KEY         lets the webhooks save calls and leads
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import time

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from pydantic import BaseModel, Field

from .auth import call_rpc
from .config import Settings, get_settings

router = APIRouter()
from .secrets import get as env  # noqa: E402
EL = "https://api.elevenlabs.io"

PURPOSES = {
    "receptionist": "Answer questions about the agency's services, countries and process, then take the caller's details so a consultant can follow up.",
    "lead_followup": "Call new enquiries, find out which country and visa type they want, their budget and timeline, and book a visit or consultation.",
    "payment_reminder": "Politely remind the client about their pending payment, confirm the amount and when they will pay. Never threaten.",
    "file_update": "Give the client a short update about their visa file and answer simple questions. Hand complex questions to a human.",
    "visa_info": "Explain document requirements for the destination the caller asks about and invite them to submit documents for a free check.",
}
LANG_RULES = {
    "bn": "Speak natural, polite Bangla (Bangladeshi). Use 'apni'. Keep sentences short. Say numbers clearly.",
    "en": "Speak clear, friendly English. Keep sentences short.",
    "mixed": "Speak the way Bangladeshi customers talk: Bangla with common English words (Banglish). Switch fully to English if the caller does.",
}
DEFAULT_VOICE = "EXAVITQu4vr4xnSDxMaL"  # ElevenLabs premade "Sarah"; agencies can paste any voice id from the Voice Library


def _token(authorization: str | None) -> str:
    return authorization[7:].strip() if authorization and authorization.lower().startswith("bearer ") else ""


def _el(method: str, path: str, **kw) -> httpx.Response:
    return httpx.request(method, f"{EL}{path}", timeout=30, headers={"xi-api-key": env("ELEVENLABS_API_KEY") or "", "Content-Type": "application/json"}, **kw)


def _admin_rest(settings: Settings, method: str, path: str, **kw):
    key = env("SUPABASE_SECRET_KEY") or ""
    return httpx.request(method, f"{settings.supabase_url}/rest/v1/{path}", timeout=20,
                         headers={"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json",
                                  "Prefer": "return=representation"}, **kw)


def _user_rest(settings: Settings, token: str, method: str, path: str, **kw):
    return httpx.request(method, f"{settings.supabase_url}/rest/v1/{path}", timeout=20,
                         headers={"apikey": settings.supabase_publishable_key or "", "Authorization": f"Bearer {token}",
                                  "Content-Type": "application/json", "Prefer": "return=representation"}, **kw)


def _anon_rpc(settings: Settings, fn: str, args: dict):
    r = httpx.post(f"{settings.supabase_url}/rest/v1/rpc/{fn}", json=args, timeout=15,
                   headers={"apikey": settings.supabase_publishable_key or "", "Content-Type": "application/json"})
    return r.json() if r.status_code < 400 else None


def _rows(r: httpx.Response) -> list:
    if r.status_code >= 400:
        return []
    data = r.json()
    return data if isinstance(data, list) else [data]


def _origin(request: Request) -> str:
    return env("PUBLIC_APP_URL") or str(request.base_url).rstrip("/")


def _visa_countries(settings: Settings) -> list[str]:
    cfg = _anon_rpc(settings, "visa_check_config", {}) or {}
    return list(cfg.get("countries") or []) if isinstance(cfg, dict) else []


def build_prompt(agent: dict, agency: str, countries: list[str] | None = None) -> str:
    ty = agent.get("ai_agents") or {}
    extra = "\n".join(x for x in [ty.get("persona"), ty.get("instructions"), agent.get("instructions")] if x)
    parts = [
        f"You are {agent.get('name') or 'the assistant'}, the AI voice agent of {agency}, a visa and travel agency in Bangladesh.",
        "Your job: " + PURPOSES.get(agent.get("purpose") or "receptionist", PURPOSES["receptionist"]),
        LANG_RULES.get(agent.get("language") or "bn", LANG_RULES["bn"]),
        "Style: warm, respectful, confident. One question at a time. Never invent prices, visa approvals or guarantees; "
        "if you don't know, say a consultant will confirm.",
    ]
    if agent.get("goal"):
        parts.append("Goal of this call: " + str(agent["goal"]))
    if extra:
        parts.append("Agency instructions:\n" + extra)
    if agent.get("knowledge"):
        parts.append("Agency knowledge (services, prices, office hours, FAQs). Use only this for facts:\n" + str(agent["knowledge"]))
    if countries and agent.get("use_visa_check", True):
        parts.append("Destinations the agency processes: " + ", ".join(countries) +
                     ". Use the visa_requirements tool to read the document checklist.")
    if agent.get("capture_lead", True):
        parts.append("Before ending, collect the caller's name, mobile number, destination country and visa type, "
                     "then call the save_lead tool once with what you learned.")
    if agent.get("transfer_number"):
        parts.append("If the caller asks for a human or the question is complex, transfer the call to a consultant.")
    return "\n\n".join(parts)


def agent_config(agent: dict, agency: str, countries: list[str], tool_ids: list[str]) -> dict:
    """ElevenLabs agent body (create / update)."""
    lang = agent.get("language") or "bn"
    tts: dict = {"voice_id": agent.get("voice") if (agent.get("voice") or "").strip() and "-" not in (agent.get("voice") or "") else DEFAULT_VOICE}
    if env("ELEVENLABS_TTS_MODEL"):
        tts["model_id"] = env("ELEVENLABS_TTS_MODEL")
    prompt: dict = {"prompt": build_prompt(agent, agency, countries), "llm": env("ELEVENLABS_LLM") or "gpt-4o-mini",
                    "temperature": float(agent.get("temperature") or 0.4), "tool_ids": tool_ids,
                    "built_in_tools": {"end_call": {"type": "system", "name": "end_call", "description": "",
                                                    "params": {"system_tool_type": "end_call"}}}}
    return {
        "name": f"{agency[:40]} · {(agent.get('name') or 'Agent')[:30]}",
        "tags": ["click-marketing-tools", str(agent.get("tenant_id") or "")],
        "conversation_config": {
            "agent": {"first_message": agent.get("greeting") or ("Hello! How can I help you today?" if lang == "en" else "আসসালামু আলাইকুম! আমি কীভাবে সাহায্য করতে পারি?"),
                      "language": "en" if lang == "en" else "bn", "prompt": prompt},
            "tts": tts,
            "conversation": {"max_duration_seconds": int(agent.get("max_call_seconds") or 300)},
        },
    }


def _tool_body(name: str, url: str) -> dict:
    secret = env("ELEVENLABS_TOOL_SECRET") or env("ELEVENLABS_WEBHOOK_SECRET") or ""
    if name == "save_lead":
        desc = "Save the caller as a new enquiry in the agency CRM once you know their name and phone."
        props = {"name": {"type": "string", "description": "Caller's full name"},
                 "phone": {"type": "string", "description": "Caller's mobile number"},
                 "country": {"type": "string", "description": "Destination country"},
                 "visa_type": {"type": "string", "description": "work, student, visit, residence, ticketing or other"},
                 "notes": {"type": "string", "description": "Budget, timeline and questions"}}
        req = ["name", "phone"]
    else:
        desc = "Get the document checklist for a visa type (work, student or visit)."
        props = {"visa_type": {"type": "string", "description": "work, student or visit"},
                 "country": {"type": "string", "description": "Destination country"}}
        req = ["visa_type"]
    return {"tool_config": {"type": "webhook", "name": name, "description": desc,
                            "api_schema": {"url": url, "method": "POST", "request_headers": {"x-cmt-secret": secret},
                                           "request_body_schema": {"type": "object", "description": desc, "properties": props, "required": req}}}}


def sync_agent(settings: Settings, agent: dict, agency: str, origin: str, save) -> dict:
    """Create or update the ElevenLabs agent (and its tools). save(patch) stores ids on our row."""
    if not env("ELEVENLABS_API_KEY"):
        return {"status": "not_connected"}
    tool_ids = list(agent.get("el_tool_ids") or [])
    wanted = (["save_lead"] if agent.get("capture_lead", True) else []) + (["visa_requirements"] if agent.get("use_visa_check", True) else [])
    if not tool_ids and wanted:
        for name in wanted:
            url = f"{origin}/api/py/voice/tool/{name}?t={agent['tenant_id']}&a={agent['id']}"
            r = _el("POST", "/v1/convai/tools", json=_tool_body(name, url))
            if r.status_code < 300 and r.json().get("id"):
                tool_ids.append(r.json()["id"])
    cfg = agent_config(agent, agency, _visa_countries(settings), tool_ids)
    if agent.get("el_agent_id"):
        r = _el("PATCH", f"/v1/convai/agents/{agent['el_agent_id']}", json=cfg)
        el_id = agent["el_agent_id"]
    else:
        r = _el("POST", "/v1/convai/agents/create", json=cfg)
        el_id = r.json().get("agent_id") if r.status_code < 300 else None
    if r.status_code >= 300 or not el_id:
        return {"status": "error", "detail": r.text[:400]}
    save({"el_agent_id": el_id, "el_tool_ids": tool_ids})
    warn = None
    if agent.get("transfer_number"):  # human hand-off; kept separate so a schema change never blocks the agent itself
        t = _el("PATCH", f"/v1/convai/agents/{el_id}", json={"conversation_config": {"agent": {"prompt": {"built_in_tools": {
            "end_call": cfg["conversation_config"]["agent"]["prompt"]["built_in_tools"]["end_call"],
            "transfer_to_number": {"type": "system", "name": "transfer_to_number", "description": "Transfer to a human consultant",
                                   "params": {"system_tool_type": "transfer_to_number", "transfers": [
                                       {"phone_number": agent["transfer_number"], "condition": "The caller asks for a human or the question is complex"}]}}}}}}})
        if t.status_code >= 300:
            warn = "Agent saved, but the transfer number was not accepted: " + t.text[:200]
    return {"status": "synced", "el_agent_id": el_id, "warning": warn}


AGENT_SELECT = ("id,tenant_id,name,purpose,language,voice,greeting,instructions,goal,knowledge,end_message,max_call_seconds,"
                "transfer_number,capture_lead,use_visa_check,temperature,el_agent_id,el_tool_ids,ai_agents(name,persona,instructions)")


def _load_agent(settings: Settings, token: str, agent_id: str) -> tuple[dict, str]:
    rows = _rows(_user_rest(settings, token, "GET", "call_agents", params={"id": f"eq.{agent_id}", "select": AGENT_SELECT + ",tenants(name)"}))
    if not rows:
        raise HTTPException(404, "agent_not_found")
    return rows[0], (rows[0].get("tenants") or {}).get("name") or "our agency"


def _phone_id(settings: Settings, token: str, tenant_id: str) -> str | None:
    rows = _rows(_user_rest(settings, token, "GET", "telephony_settings", params={"tenant_id": f"eq.{tenant_id}", "select": "phone_number_id,status"}))
    own = rows[0].get("phone_number_id") if rows and rows[0].get("status") == "connected" else None
    return own or env("ELEVENLABS_PHONE_NUMBER_ID")


@router.get("/api/py/voice/status")
def voice_status():
    """Yes/no for each voice piece (never the values)."""
    key = bool(env("ELEVENLABS_API_KEY"))
    return {"provider": "elevenlabs", "calls": key and bool(env("ELEVENLABS_PHONE_NUMBER_ID")), "widget": key,
            "webhook": bool(env("SUPABASE_SECRET_KEY")), "secured": bool(env("ELEVENLABS_WEBHOOK_SECRET"))}


class AgentIn(BaseModel):
    agent_id: str
    phone: str | None = Field(default=None, max_length=32)


@router.post("/api/py/voice/preview")
def voice_preview(body: AgentIn, authorization: str | None = Header(default=None), settings: Settings = Depends(get_settings)):
    """Staff: what the agent will be told (works before ElevenLabs is connected)."""
    token = _token(authorization)
    if not token:
        raise HTTPException(401, "not_authenticated")
    agent, agency = _load_agent(settings, token, body.agent_id)
    return {"prompt": build_prompt(agent, agency, _visa_countries(settings)), "config": agent_config(agent, agency, [], agent.get("el_tool_ids") or [])}


@router.post("/api/py/voice/sync")
def voice_sync(body: AgentIn, request: Request, authorization: str | None = Header(default=None), settings: Settings = Depends(get_settings)):
    """Staff: push the agent to ElevenLabs after saving it in the studio."""
    token = _token(authorization)
    if not token:
        raise HTTPException(401, "not_authenticated")
    agent, agency = _load_agent(settings, token, body.agent_id)
    return sync_agent(settings, agent, agency, _origin(request),
                      lambda patch: _user_rest(settings, token, "PATCH", f"call_agents?id=eq.{agent['id']}", json=patch))


@router.post("/api/py/voice/test-call")
def voice_test_call(body: AgentIn, request: Request, authorization: str | None = Header(default=None), settings: Settings = Depends(get_settings)):
    """Staff: the agent calls a phone (usually the staff member's own) right now."""
    token = _token(authorization)
    if not token:
        raise HTTPException(401, "not_authenticated")
    if not body.phone:
        raise HTTPException(422, "phone_required")
    agent, agency = _load_agent(settings, token, body.agent_id)
    phone_id = _phone_id(settings, token, agent["tenant_id"])
    if not (env("ELEVENLABS_API_KEY") and phone_id):
        return {"status": "not_connected"}
    s = sync_agent(settings, agent, agency, _origin(request),
                   lambda patch: _user_rest(settings, token, "PATCH", f"call_agents?id=eq.{agent['id']}", json=patch))
    if s["status"] != "synced":
        return {"status": "failed", "detail": s.get("detail")}
    r = _el("POST", "/v1/convai/sip-trunk/outbound-call", json={"agent_id": s["el_agent_id"], "agent_phone_number_id": phone_id, "to_number": body.phone})
    ok = r.status_code < 300
    conv = r.json().get("conversation_id") if ok else None
    _user_rest(settings, token, "POST", "calls", json={"tenant_id": agent["tenant_id"], "agent_id": agent["id"], "phone": body.phone,
                                                        "status": "ringing" if ok else "failed", "provider": "elevenlabs",
                                                        "provider_call_id": conv, "outcome": "test"})
    return {"status": "calling" if ok else "failed", "detail": None if ok else r.text[:300]}


class TenantIn(BaseModel):
    tenant_id: str


@router.post("/api/py/voice/assign")
def voice_assign(body: TenantIn, request: Request, authorization: str | None = Header(default=None), settings: Settings = Depends(get_settings)):
    """Staff: make the agency's own number answer with the agent they picked for incoming calls."""
    token = _token(authorization)
    if not token:
        raise HTTPException(401, "not_authenticated")
    rows = _rows(_user_rest(settings, token, "GET", "telephony_settings", params={"tenant_id": f"eq.{body.tenant_id}", "select": "phone_number_id,status,inbound_agent_id,widget_agent_id"}))
    if not rows:
        return {"status": "nothing_to_do"}
    t = rows[0]
    out: dict = {"status": "ok"}
    for key in ("inbound_agent_id", "widget_agent_id"):  # make sure picked agents exist on ElevenLabs
        if t.get(key):
            agent, agency = _load_agent(settings, token, t[key])
            if not agent.get("el_agent_id") and env("ELEVENLABS_API_KEY"):
                s = sync_agent(settings, agent, agency, _origin(request),
                               lambda patch, aid=agent["id"]: _user_rest(settings, token, "PATCH", f"call_agents?id=eq.{aid}", json=patch))
                agent["el_agent_id"] = s.get("el_agent_id")
            if key == "inbound_agent_id":
                out["inbound_el"] = agent.get("el_agent_id")
    if t.get("phone_number_id") and t.get("status") == "connected" and out.get("inbound_el") and env("ELEVENLABS_API_KEY"):
        r = _el("PATCH", f"/v1/convai/phone-numbers/{t['phone_number_id']}", json={"agent_id": out["inbound_el"]})
        out["status"] = "assigned" if r.status_code < 300 else "error"
        if r.status_code >= 300:
            out["detail"] = r.text[:300]
    return out


@router.get("/api/py/voice/widget")
def voice_widget(slug: str = Query(..., max_length=40), settings: Settings = Depends(get_settings)):
    """Public: the ElevenLabs agent id for the agency's website voice button (only when switched on)."""
    cfg = _anon_rpc(settings, "voice_widget", {"p_slug": slug.lower()})
    agent = (cfg or {}).get("agent") if isinstance(cfg, dict) else None
    if not agent or not agent.get("el_agent_id"):
        return {"enabled": False}
    return {"enabled": True, "agent_id": agent["el_agent_id"], "brand": (cfg.get("tenant") or {}).get("brand") or "#ff7a1a"}


def dispatch(settings: Settings, token: str, tenant_id: str, limit: int, origin: str) -> dict:
    """Campaigns: send queued calls out through ElevenLabs + the agency's SIP number."""
    stats = call_rpc(settings, token, "call_stats", {"p_tenant": tenant_id})  # also proves the caller is staff
    phone_id = _phone_id(settings, token, tenant_id)
    if not (env("ELEVENLABS_API_KEY") and phone_id):
        return {"status": "not_connected", "queued": stats[0].get("queued", 0) if stats else 0,
                "message": "Connect ElevenLabs and a phone number on the server to start dialing."}
    q = _rows(_user_rest(settings, token, "GET", "calls", params={
        "tenant_id": f"eq.{tenant_id}", "status": "eq.queued", "limit": str(limit), "order": "created_at.asc",
        "select": "id,phone,agent_id,tenants(name)"}))
    synced: dict[str, str | None] = {}
    sent = 0
    for c in q:
        aid = c.get("agent_id")
        if not aid:
            _user_rest(settings, token, "PATCH", f"calls?id=eq.{c['id']}", json={"status": "failed", "ended_reason": "no_agent"})
            continue
        if aid not in synced:
            agent, agency = _load_agent(settings, token, aid)
            s = sync_agent(settings, agent, agency, origin,
                           lambda patch, a=aid: _user_rest(settings, token, "PATCH", f"call_agents?id=eq.{a}", json=patch)) if not agent.get("el_agent_id") else {"el_agent_id": agent["el_agent_id"]}
            synced[aid] = s.get("el_agent_id")
        el_id = synced[aid]
        ok, conv = False, None
        if el_id:
            r = _el("POST", "/v1/convai/sip-trunk/outbound-call", json={"agent_id": el_id, "agent_phone_number_id": phone_id, "to_number": c["phone"]})
            ok = r.status_code < 300
            conv = r.json().get("conversation_id") if ok else None
        _user_rest(settings, token, "PATCH", f"calls?id=eq.{c['id']}", json={"status": "ringing" if ok else "failed", "provider": "elevenlabs", "provider_call_id": conv})
        sent += 1 if ok else 0
    return {"status": "dispatched", "sent": sent}


# ---------------- tools the agent calls during a conversation ----------------
def _visa_answer(settings: Settings, args: dict) -> str:
    cfg = _anon_rpc(settings, "visa_check_config", {}) or {}
    items = ((cfg.get("types") or {}).get(args.get("visa_type") or "work") or []) if isinstance(cfg, dict) else []
    if not items:
        return "No checklist saved for this visa type. A consultant will confirm the documents."
    names = [f"{i.get('bn')} ({i.get('en')})" for i in items]
    return f"Documents for a {args.get('visa_type', 'work')} visa" + (f" to {args['country']}" if args.get("country") else "") + ": " + "; ".join(names)


@router.post("/api/py/voice/tool/{name}")
async def voice_tool(name: str, request: Request, t: str = Query(...), a: str | None = Query(default=None),
                     x_cmt_secret: str | None = Header(default=None), settings: Settings = Depends(get_settings)):
    secret = env("ELEVENLABS_TOOL_SECRET") or env("ELEVENLABS_WEBHOOK_SECRET")
    if secret and x_cmt_secret != secret:
        raise HTTPException(401, "bad_secret")
    try:
        args = await request.json()
    except ValueError:
        args = {}
    if not isinstance(args, dict):
        args = {}
    if name == "visa_requirements":
        return {"result": _visa_answer(settings, args)}
    if name == "save_lead":
        if not env("SUPABASE_SECRET_KEY"):
            return {"result": "Noted. A consultant will call back."}
        notes = " | ".join(x for x in [args.get("country") and f"Country: {args['country']}", args.get("notes"), "Source: AI voice call"] if x)
        r = _admin_rest(settings, "POST", "rpc/_insert_web_lead", json={
            "p_tenant": t, "p_source": "voice_ai", "p_name": args.get("name") or "Caller", "p_phone": args.get("phone"),
            "p_email": None, "p_country": args.get("country"), "p_message": notes,
            "p_service": args.get("visa_type") if args.get("visa_type") in ("work", "student", "visit", "residence", "ticketing", "other") else None})
        return {"result": "Saved. A consultant will contact them soon." if r.status_code < 400 else "Noted. A consultant will call back."}
    return {"result": "Unknown tool."}


# ---------------- post-call webhook (ElevenLabs -> us) ----------------
def _verify(raw: bytes, header: str | None) -> bool:
    secret = env("ELEVENLABS_WEBHOOK_SECRET")
    if not secret:
        return True
    if not header:
        return False
    parts = dict(p.split("=", 1) for p in header.split(",") if "=" in p)
    ts, sig = parts.get("t"), parts.get("v0")
    if not ts or not sig or not ts.isdigit() or abs(time.time() - int(ts)) > 1800:
        return False
    mac = hmac.new(secret.encode(), f"{ts}.{raw.decode('utf-8')}".encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(mac, sig)


def _agent_by_el(settings: Settings, el_agent_id: str | None) -> dict | None:
    if not el_agent_id:
        return None
    rows = _rows(_admin_rest(settings, "GET", "call_agents", params={"el_agent_id": f"eq.{el_agent_id}", "select": "id,tenant_id"}))
    return rows[0] if rows else None


@router.post("/api/py/voice/webhook")
async def voice_webhook(request: Request, elevenlabs_signature: str | None = Header(default=None), settings: Settings = Depends(get_settings)):
    raw = await request.body()
    if not _verify(raw, elevenlabs_signature):
        raise HTTPException(401, "bad_signature")
    if not env("SUPABASE_SECRET_KEY"):
        raise HTTPException(503, "server_key_missing")
    try:
        body = json.loads(raw.decode("utf-8") or "{}")
    except ValueError:
        return {"ok": False}
    kind = body.get("type")
    data = body.get("data") or {}
    conv = data.get("conversation_id")
    if kind not in ("post_call_transcription", "call_initiation_failure") or not conv:
        return {"ok": True}
    existing = _rows(_admin_rest(settings, "GET", "calls", params={"provider_call_id": f"eq.{conv}", "select": "id,tenant_id,outcome"}))
    row = existing[0] if existing else None
    if kind == "call_initiation_failure":
        reason = str(data.get("failure_reason") or "failed")
        if row:
            _admin_rest(settings, "PATCH", f"calls?id=eq.{row['id']}", json={
                "status": "busy" if reason == "busy" else "no_answer" if reason in ("no-answer", "no_answer") else "failed", "ended_reason": reason[:120]})
        return {"ok": True}
    meta = data.get("metadata") or {}
    phone_call = meta.get("phone_call") or {}
    caller = phone_call.get("external_number") or phone_call.get("from_number") or ""
    if not row:  # incoming call or website conversation
        agent = _agent_by_el(settings, data.get("agent_id"))
        if not agent:
            return {"ok": True}
        made = _rows(_admin_rest(settings, "POST", "calls", json={
            "tenant_id": agent["tenant_id"], "agent_id": agent["id"], "phone": (caller or "web")[:32], "direction": "inbound",
            "status": "in_progress", "provider": "elevenlabs", "provider_call_id": conv, "outcome": "inbound" if caller else "website_widget"}))
        row = made[0] if made else None
        if not row:
            return {"ok": False}
    lines, used_lead = [], False
    for m in data.get("transcript") or []:
        if m.get("message"):
            lines.append(("Agent" if m.get("role") == "agent" else "Caller") + ": " + str(m["message"]))
        for tc in m.get("tool_calls") or []:
            if (tc.get("tool_name") or tc.get("name")) == "save_lead":
                used_lead = True
    ana = data.get("analysis") or {}
    dur = meta.get("call_duration_secs")
    patch = {
        "status": "completed" if lines else "no_answer",
        "duration_sec": int(dur) if isinstance(dur, (int, float)) else None,
        "transcript": "\n".join(lines)[:60000] or None,
        "summary": (ana.get("transcript_summary") or "")[:4000] or None,
        "cost": meta.get("cost"),
        "ended_reason": str(meta.get("termination_reason") or data.get("status") or "")[:120] or None,
        "data": {"call_successful": ana.get("call_successful"), "collected": ana.get("data_collection_results")},
        "outcome": "lead_captured" if used_lead else (row.get("outcome") if row.get("outcome") == "test" else "talked" if lines else "no_answer"),
    }
    _admin_rest(settings, "PATCH", f"calls?id=eq.{row['id']}", json={k: v for k, v in patch.items() if v is not None})
    return {"ok": True}
