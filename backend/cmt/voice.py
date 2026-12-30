"""Voice AI (Vapi): build assistants from the agency's agent settings, test calls, inbound numbers,
the website voice widget and the webhook that writes every call back into the portal.

Env (Vercel -> Settings -> Environment Variables):
  VAPI_API_KEY            private key, server only (outbound + test calls)
  VAPI_PHONE_NUMBER_ID    default outbound line (agencies can get their own line from the platform team)
  VAPI_PUBLIC_KEY         public key, used by the website voice widget / "talk in browser"
  VAPI_WEBHOOK_SECRET     any long random string; Vapi sends it back so we know the webhook is genuine
  SUPABASE_SECRET_KEY     lets the webhook save calls and leads
"""
from __future__ import annotations

import json
import os

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from pydantic import BaseModel, Field

from .auth import call_rpc
from .config import Settings, get_settings

router = APIRouter()
env = os.getenv

VOICES = {  # voice key -> (provider, voiceId). Azure neural voices speak natural Bangla.
    "female-bn-1": ("azure", "bn-BD-NabanitaNeural"),
    "male-bn-1": ("azure", "bn-BD-PradeepNeural"),
    "female-bn-in": ("azure", "bn-IN-TanishaaNeural"),
    "male-bn-in": ("azure", "bn-IN-BashkarNeural"),
    "female-en-1": ("azure", "en-US-JennyNeural"),
    "male-en-1": ("azure", "en-US-GuyNeural"),
    "female-en-in": ("azure", "en-IN-NeerjaNeural"),
}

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


def _token(authorization: str | None) -> str:
    return authorization[7:].strip() if authorization and authorization.lower().startswith("bearer ") else ""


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


def _origin(request: Request) -> str:
    return env("PUBLIC_APP_URL") or str(request.base_url).rstrip("/")


def _visa_countries(settings: Settings) -> list[str]:
    cfg = _anon_rpc(settings, "visa_check_config", {}) or {}
    return list(cfg.get("countries") or []) if isinstance(cfg, dict) else []


def build_prompt(agent: dict, agency: str, countries: list[str] | None = None) -> str:
    lang = agent.get("language") or "bn"
    parts = [
        f"You are {agent.get('name') or 'the assistant'}, the AI voice agent of {agency}, a visa and travel agency in Bangladesh.",
        "Your job: " + PURPOSES.get(agent.get("purpose") or "receptionist", PURPOSES["receptionist"]),
        LANG_RULES.get(lang, LANG_RULES["bn"]),
        "Style: warm, respectful, confident. One question at a time. Never invent prices, visa approvals or guarantees; "
        "if you don't know, say a consultant will confirm.",
    ]
    if agent.get("goal"):
        parts.append("Goal of this call: " + str(agent["goal"]))
    if agent.get("instructions"):
        parts.append("Agency instructions:\n" + str(agent["instructions"]))
    if agent.get("knowledge"):
        parts.append("Agency knowledge (services, prices, office hours, FAQs). Use only this for facts:\n" + str(agent["knowledge"]))
    if countries and agent.get("use_visa_check", True):
        parts.append("Destinations the agency processes: " + ", ".join(countries) +
                     ". Use the visa_requirements tool to read the document checklist for a country.")
    if agent.get("capture_lead", True):
        parts.append("Before ending, collect the caller's name, mobile number, destination country and visa type, "
                     "then call the save_lead tool once with what you learned.")
    if agent.get("transfer_number"):
        parts.append("If the caller asks for a human or the question is complex, use the transferCall tool.")
    return "\n\n".join(parts)


def build_assistant(agent: dict, agency: str, server_url: str | None = None, countries: list[str] | None = None,
                    metadata: dict | None = None) -> dict:
    """Vapi transient assistant from a call_agents row (plus its linked TY AI persona, if any)."""
    ty = agent.get("ai_agents") or {}
    if ty:
        agent = {**agent, "instructions": "\n".join(x for x in [ty.get("persona"), ty.get("instructions"), agent.get("instructions")] if x)}
    lang = agent.get("language") or "bn"
    provider, voice_id = VOICES.get(agent.get("voice") or "", VOICES["female-en-1" if lang == "en" else "female-bn-1"])
    tools: list[dict] = []
    secret = env("VAPI_WEBHOOK_SECRET") or ""
    server = {"url": server_url, **({"secret": secret} if secret else {})} if server_url else None
    if server and agent.get("capture_lead", True):
        tools.append({"type": "function", "server": server, "function": {
            "name": "save_lead", "description": "Save the caller as a new enquiry in the agency CRM.",
            "parameters": {"type": "object", "properties": {
                "name": {"type": "string"}, "phone": {"type": "string"}, "country": {"type": "string"},
                "visa_type": {"type": "string", "enum": ["work", "student", "visit", "residence", "ticketing", "other"]},
                "notes": {"type": "string", "description": "Budget, timeline, questions"}}, "required": ["name"]}}})
    if server and agent.get("use_visa_check", True):
        tools.append({"type": "function", "server": server, "function": {
            "name": "visa_requirements", "description": "Document checklist for a visa type.",
            "parameters": {"type": "object", "properties": {
                "country": {"type": "string"}, "visa_type": {"type": "string", "enum": ["work", "student", "visit"]}},
                "required": ["visa_type"]}}})
    if agent.get("transfer_number"):
        tools.append({"type": "transferCall", "destinations": [{"type": "number", "number": agent["transfer_number"],
                                                                "message": "Connecting you to a consultant." if lang == "en" else "আপনাকে একজন কনসালট্যান্টের সাথে যুক্ত করছি।"}]})
    tools.append({"type": "endCall"})
    transcriber = ({"provider": "deepgram", "model": "nova-2", "language": "en"} if lang == "en"
                   else {"provider": "google", "model": "gemini-2.0-flash", "language": "Multilingual" if lang == "mixed" else "Bengali"})
    a = {
        "name": (agent.get("name") or "Agent")[:40],
        "firstMessage": agent.get("greeting") or ("Hello! How can I help you today?" if lang == "en" else "আসসালামু আলাইকুম! আমি কীভাবে সাহায্য করতে পারি?"),
        "maxDurationSeconds": int(agent.get("max_call_seconds") or 300),
        "model": {"provider": "openai", "model": env("VAPI_MODEL") or "gpt-4o-mini", "temperature": float(agent.get("temperature") or 0.4),
                  "messages": [{"role": "system", "content": build_prompt(agent, agency, countries)}], "tools": tools},
        "voice": {"provider": provider, "voiceId": voice_id},
        "transcriber": transcriber,
        "metadata": metadata or {},
    }
    if agent.get("end_message"):
        a["endCallMessage"] = agent["end_message"]
    if server:
        a["server"] = server
        a["serverMessages"] = ["end-of-call-report", "status-update", "tool-calls"]
    return a


AGENT_SELECT = ("id,tenant_id,name,purpose,language,voice,greeting,instructions,goal,knowledge,end_message,max_call_seconds,"
                "transfer_number,capture_lead,use_visa_check,temperature,ai_agents(name,persona,instructions)")


@router.get("/api/py/voice/status")
def voice_status():
    """Yes/no for each voice piece (never the values)."""
    return {"calls": bool(env("VAPI_API_KEY") and env("VAPI_PHONE_NUMBER_ID")), "widget": bool(env("VAPI_PUBLIC_KEY")),
            "webhook": bool(env("SUPABASE_SECRET_KEY")), "secured": bool(env("VAPI_WEBHOOK_SECRET"))}


class AgentIn(BaseModel):
    agent_id: str
    phone: str | None = Field(default=None, max_length=32)


def _load_agent(settings: Settings, token: str, agent_id: str) -> tuple[dict, str]:
    r = _user_rest(settings, token, "GET", "call_agents", params={"id": f"eq.{agent_id}", "select": AGENT_SELECT + ",tenants(name)"})
    rows = r.json() if r.status_code < 400 else []
    if not rows:
        raise HTTPException(404, "agent_not_found")
    agent = rows[0]
    return agent, (agent.get("tenants") or {}).get("name") or "our agency"


@router.post("/api/py/voice/preview")
def voice_preview(body: AgentIn, request: Request, authorization: str | None = Header(default=None),
                  settings: Settings = Depends(get_settings)):
    """Staff: the exact assistant the agent becomes (prompt, voice, tools). Works before Vapi is connected."""
    token = _token(authorization)
    if not token:
        raise HTTPException(401, "not_authenticated")
    agent, agency = _load_agent(settings, token, body.agent_id)
    return build_assistant(agent, agency, f"{_origin(request)}/api/py/voice/webhook", _visa_countries(settings))


@router.post("/api/py/voice/test-call")
def voice_test_call(body: AgentIn, request: Request, authorization: str | None = Header(default=None),
                    settings: Settings = Depends(get_settings)):
    """Staff: the agent calls a phone (usually the staff member's own) right now."""
    token = _token(authorization)
    if not token:
        raise HTTPException(401, "not_authenticated")
    if not body.phone:
        raise HTTPException(422, "phone_required")
    agent, agency = _load_agent(settings, token, body.agent_id)
    key = env("VAPI_API_KEY")
    if not key:
        return {"status": "not_connected"}
    tel = _user_rest(settings, token, "GET", "telephony_settings",
                     params={"tenant_id": f"eq.{agent['tenant_id']}", "select": "vapi_phone_number_id,status"}).json()
    phone_id = (tel[0].get("vapi_phone_number_id") if isinstance(tel, list) and tel else None) or env("VAPI_PHONE_NUMBER_ID")
    if not phone_id:
        return {"status": "not_connected"}
    row = _user_rest(settings, token, "POST", "calls", json={"tenant_id": agent["tenant_id"], "agent_id": agent["id"], "phone": body.phone,
                                                              "status": "ringing", "provider": "vapi", "outcome": "test"}).json()
    call_id = row[0]["id"] if isinstance(row, list) and row else None
    r = httpx.post("https://api.vapi.ai/call", timeout=20, headers={"Authorization": f"Bearer {key}"}, json={
        "phoneNumberId": phone_id, "customer": {"number": body.phone},
        "assistant": build_assistant(agent, agency, f"{_origin(request)}/api/py/voice/webhook", _visa_countries(settings),
                                     {"call_id": call_id, "tenant_id": agent["tenant_id"]}),
        "metadata": {"call_id": call_id, "tenant_id": agent["tenant_id"]}})
    ok = r.status_code < 300
    if call_id:
        _user_rest(settings, token, "PATCH", f"calls?id=eq.{call_id}",
                   json={"status": "ringing" if ok else "failed", "provider_call_id": (r.json().get("id") if ok else None)})
    return {"status": "calling" if ok else "failed", "detail": None if ok else r.text[:300]}


@router.get("/api/py/voice/widget")
def voice_widget(request: Request, slug: str = Query(..., max_length=40), settings: Settings = Depends(get_settings)):
    """Public: what the website voice button needs (public key + assistant). Only when the agency switched the widget on."""
    cfg = _anon_rpc(settings, "voice_widget", {"p_slug": slug.lower()})
    if not cfg or not isinstance(cfg, dict) or not env("VAPI_PUBLIC_KEY"):
        return {"enabled": False}
    t, agent = cfg["tenant"], {**cfg["agent"], "tenant_id": cfg["tenant"]["id"]}
    return {"enabled": True, "publicKey": env("VAPI_PUBLIC_KEY"), "brand": t.get("brand") or "#ff7a1a", "agency": t["name"],
            "assistant": build_assistant(agent, t["name"], f"{_origin(request)}/api/py/voice/webhook", _visa_countries(settings),
                                         {"tenant_id": t["id"], "agent_id": agent["id"], "source": "website_widget"})}


class DispatchIn(BaseModel):
    tenant_id: str
    limit: int = Field(default=10, ge=1, le=50)


def dispatch(settings: Settings, token: str, tenant_id: str, limit: int, origin: str) -> dict:
    """Send queued calls to Vapi with the full assistant (knowledge, tools, voice)."""
    stats = call_rpc(settings, token, "call_stats", {"p_tenant": tenant_id})  # also proves the caller is staff
    key = env("VAPI_API_KEY")
    tel = _user_rest(settings, token, "GET", "telephony_settings", params={"tenant_id": f"eq.{tenant_id}", "select": "vapi_phone_number_id"}).json()
    phone_id = (tel[0].get("vapi_phone_number_id") if isinstance(tel, list) and tel else None) or env("VAPI_PHONE_NUMBER_ID")
    if not (key and phone_id):
        return {"status": "not_connected", "queued": stats[0].get("queued", 0) if stats else 0,
                "message": "Connect a voice provider (Vapi) on the server to start dialing."}
    q = _user_rest(settings, token, "GET", "calls", params={
        "tenant_id": f"eq.{tenant_id}", "status": "eq.queued", "limit": str(limit), "order": "created_at.asc",
        "select": "id,phone,call_agents(" + AGENT_SELECT + "),tenants(name)"})
    countries = _visa_countries(settings)
    sent = 0
    for c in q.json() if q.status_code < 400 else []:
        agent = c.get("call_agents") or {"name": "Agent", "tenant_id": tenant_id}
        agency = (c.get("tenants") or {}).get("name") or "our agency"
        meta = {"call_id": c["id"], "tenant_id": tenant_id}
        r = httpx.post("https://api.vapi.ai/call", timeout=20, headers={"Authorization": f"Bearer {key}"}, json={
            "phoneNumberId": phone_id, "customer": {"number": c["phone"]}, "metadata": meta,
            "assistant": build_assistant(agent, agency, f"{origin}/api/py/voice/webhook", countries, meta)})
        ok = r.status_code < 300
        _user_rest(settings, token, "PATCH", f"calls?id=eq.{c['id']}", json={
            "status": "ringing" if ok else "failed", "provider": "vapi", "provider_call_id": (r.json().get("id") if ok else None)})
        sent += 1 if ok else 0
    return {"status": "dispatched", "sent": sent}


# ---------------- webhook (Vapi -> us) ----------------
def _meta(msg: dict) -> dict:
    call = msg.get("call") or {}
    m = {}
    for src in ((msg.get("assistant") or {}).get("metadata"), (call.get("assistant") or {}).get("metadata"), call.get("metadata")):
        if isinstance(src, dict):
            m.update({k: v for k, v in src.items() if v})
    return m


def _tenant_for_number(settings: Settings, phone_number_id: str | None) -> dict | None:
    if not phone_number_id:
        return None
    r = _admin_rest(settings, "GET", "telephony_settings", params={
        "vapi_phone_number_id": f"eq.{phone_number_id}", "select": "tenant_id,inbound_agent_id,tenants(name)"})
    rows = r.json() if r.status_code < 400 else []
    return rows[0] if rows else None


def _find_call(settings: Settings, msg: dict) -> dict | None:
    m, call = _meta(msg), msg.get("call") or {}
    if m.get("call_id"):
        r = _admin_rest(settings, "GET", "calls", params={"id": f"eq.{m['call_id']}", "select": "id,tenant_id,lead_id,client_id,outcome"})
        rows = r.json() if r.status_code < 400 else []
        if rows:
            return rows[0]
    if call.get("id"):
        r = _admin_rest(settings, "GET", "calls", params={"provider_call_id": f"eq.{call['id']}", "select": "id,tenant_id,lead_id,client_id,outcome"})
        rows = r.json() if r.status_code < 400 else []
        if rows:
            return rows[0]
    return None


def _ensure_call(settings: Settings, msg: dict) -> dict | None:
    """Existing row for this call, or a new one for inbound / website calls."""
    row = _find_call(settings, msg)
    if row:
        return row
    m, call = _meta(msg), msg.get("call") or {}
    tenant_id, agent_id = m.get("tenant_id"), m.get("agent_id")
    if not tenant_id:
        t = _tenant_for_number(settings, call.get("phoneNumberId"))
        if not t:
            return None
        tenant_id, agent_id = t["tenant_id"], agent_id or t.get("inbound_agent_id")
    phone = ((call.get("customer") or {}).get("number") or (msg.get("customer") or {}).get("number")
             or ("web" if m.get("source") == "website_widget" else "unknown"))
    r = _admin_rest(settings, "POST", "calls", json={
        "tenant_id": tenant_id, "agent_id": agent_id, "phone": phone[:32], "direction": "inbound", "status": "in_progress",
        "provider": "vapi", "provider_call_id": call.get("id"), "outcome": m.get("source")})
    rows = r.json() if r.status_code < 400 else []
    return rows[0] if rows else None


def _visa_answer(settings: Settings, args: dict) -> str:
    cfg = _anon_rpc(settings, "visa_check_config", {}) or {}
    items = ((cfg.get("types") or {}).get(args.get("visa_type") or "work") or []) if isinstance(cfg, dict) else []
    if not items:
        return "No checklist saved for this visa type. A consultant will confirm the documents."
    names = [f"{i.get('bn')} ({i.get('en')})" for i in items]
    return f"Documents for a {args.get('visa_type', 'work')} visa" + (f" to {args['country']}" if args.get("country") else "") + ": " + "; ".join(names)


def _save_lead(settings: Settings, msg: dict, args: dict) -> str:
    row = _ensure_call(settings, msg)
    if not row:
        return "Saved."
    call = msg.get("call") or {}
    phone = args.get("phone") or (call.get("customer") or {}).get("number")
    notes = " | ".join(x for x in [args.get("country") and f"Country: {args['country']}", args.get("notes"), "Source: AI voice call"] if x)
    r = _admin_rest(settings, "POST", "rpc/_insert_web_lead", json={
        "p_tenant": row["tenant_id"], "p_source": "voice_ai", "p_name": args.get("name") or "Caller", "p_phone": phone,
        "p_email": None, "p_country": args.get("country"), "p_message": notes, "p_service": args.get("visa_type")})
    lead_id = r.json() if r.status_code < 400 else None
    patch = {"outcome": "lead_captured"}
    if isinstance(lead_id, str) and not row.get("lead_id") and not row.get("client_id"):
        patch["lead_id"] = lead_id
    _admin_rest(settings, "PATCH", f"calls?id=eq.{row['id']}", json=patch)
    return "Saved. A consultant will contact them soon."


@router.post("/api/py/voice/webhook")
async def voice_webhook(request: Request, x_vapi_secret: str | None = Header(default=None), settings: Settings = Depends(get_settings)):
    secret = env("VAPI_WEBHOOK_SECRET")
    if secret and x_vapi_secret != secret:
        raise HTTPException(401, "bad_secret")
    if not env("SUPABASE_SECRET_KEY"):
        raise HTTPException(503, "server_key_missing")
    body = await request.json()
    msg = body.get("message") or {}
    kind = msg.get("type")
    origin = _origin(request)

    if kind == "assistant-request":  # inbound call to an agency's own number
        call = msg.get("call") or {}
        t = _tenant_for_number(settings, call.get("phoneNumberId"))
        if not t or not t.get("inbound_agent_id"):
            return {"error": "No agent is set to answer this number."}
        r = _admin_rest(settings, "GET", "call_agents", params={"id": f"eq.{t['inbound_agent_id']}", "select": AGENT_SELECT})
        rows = r.json() if r.status_code < 400 else []
        if not rows:
            return {"error": "Agent not found."}
        return {"assistant": build_assistant(rows[0], (t.get("tenants") or {}).get("name") or "our agency",
                                             f"{origin}/api/py/voice/webhook", _visa_countries(settings),
                                             {"tenant_id": t["tenant_id"], "agent_id": rows[0]["id"], "source": "inbound"})}

    if kind == "tool-calls":
        results = []
        for tc in msg.get("toolCallList") or msg.get("toolCalls") or []:
            fn = tc.get("function") or {}
            args = fn.get("arguments") or {}
            if isinstance(args, str):
                try:
                    args = json.loads(args)
                except ValueError:
                    args = {}
            name = fn.get("name")
            if name == "save_lead":
                out = _save_lead(settings, msg, args)
            elif name == "visa_requirements":
                out = _visa_answer(settings, args)
            else:
                out = "Unknown tool."
            results.append({"toolCallId": tc.get("id"), "result": out})
        return {"results": results}

    if kind == "status-update":
        st = {"ringing": "ringing", "in-progress": "in_progress"}.get(msg.get("status") or "")
        row = _ensure_call(settings, msg) if st else None
        if row and st:
            _admin_rest(settings, "PATCH", f"calls?id=eq.{row['id']}", json={"status": st})
        return {"ok": True}

    if kind == "end-of-call-report":
        row = _ensure_call(settings, msg)
        if not row:
            return {"ok": False}
        art = msg.get("artifact") or {}
        ana = msg.get("analysis") or {}
        reason = msg.get("endedReason") or ""
        dur = msg.get("durationSeconds")
        no_answer = reason in ("customer-did-not-answer", "customer-busy", "voicemail")
        failed = reason.startswith("pipeline-error") or "error" in reason
        status = "no_answer" if reason == "customer-did-not-answer" else "busy" if reason == "customer-busy" else "failed" if failed else "completed"
        patch = {
            "status": status, "ended_reason": reason[:120] or None,
            "duration_sec": int(dur) if isinstance(dur, (int, float)) else None,
            "transcript": (art.get("transcript") or msg.get("transcript") or "")[:60000] or None,
            "summary": (ana.get("summary") or msg.get("summary") or "")[:4000] or None,
            "recording_url": art.get("recordingUrl") or msg.get("recordingUrl"),
            "cost": msg.get("cost"), "ended_at": msg.get("endedAt"), "started_at": msg.get("startedAt"),
            "data": {"structured": ana.get("structuredData"), "success": ana.get("successEvaluation")},
        }
        if not row.get("outcome") or row.get("outcome") in ("inbound", "website_widget"):
            patch["outcome"] = "no_answer" if no_answer else "talked"
        _admin_rest(settings, "PATCH", f"calls?id=eq.{row['id']}", json={k: v for k, v in patch.items() if v is not None})
        return {"ok": True}

    return {"ok": True}
