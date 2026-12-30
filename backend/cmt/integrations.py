"""Plug-in connections. Every provider switches on the moment its environment variables are set
on the server (Vercel → Settings → Environment Variables); until then endpoints answer "not_connected"
so the UI can explain what's missing instead of failing.

  AI Guide        OPENAI_API_KEY (+ OPENAI_MODEL)
  Voice calls     ELEVENLABS_API_KEY, ELEVENLABS_PHONE_NUMBER_ID  (see voice.py)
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
from .secrets import get as env  # noqa: E402  (Vercel env, then keys pasted in the admin)

PROVIDERS = {
    "email_codes": {"label": "Email verification codes (SMTP)", "vars": ["SMTP_CONFIGURED"]},
    "ai_guide": {"label": "AI Guide (OpenAI)", "vars": ["OPENAI_API_KEY"]},
    "voice": {"label": "AI voice calls (ElevenLabs + Vonage SIP)", "vars": ["ELEVENLABS_API_KEY", "ELEVENLABS_PHONE_NUMBER_ID"]},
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


# ---------------- AI assistant / business manager (TY AI) ----------------
class ChatIn(BaseModel):
    slug: str
    messages: list[dict] = Field(min_length=1, max_length=30)
    locale: str = "bn"
    deployment: str | None = None   # dashboard | client_portal
    agent_id: str | None = None      # test a specific TY AI agent (staff only)


HOWTO = {
    "email_codes": ("ইমেইল কোড: Supabase → Auth → SMTP-এ Resend/Brevo যুক্ত করুন, তারপর SMTP_CONFIGURED=1", "Email codes: add Resend/Brevo in Supabase → Auth → SMTP, then SMTP_CONFIGURED=1"),
    "ai_guide": ("এআই: Vercel-এ OPENAI_API_KEY দিন", "AI: set OPENAI_API_KEY in Vercel"),
    "voice": ("এআই কল: ElevenLabs + Vonage SIP নম্বর → ELEVENLABS_API_KEY, ELEVENLABS_PHONE_NUMBER_ID", "AI calls: ElevenLabs + Vonage SIP number → ELEVENLABS_API_KEY, ELEVENLABS_PHONE_NUMBER_ID"),
    "online_payment": ("অনলাইন পেমেন্ট: SSLCommerz মার্চেন্ট → SSLCZ_STORE_ID, SSLCZ_STORE_PASSWORD + SUPABASE_SECRET_KEY", "Online payment: SSLCommerz merchant → SSLCZ_STORE_ID, SSLCZ_STORE_PASSWORD + SUPABASE_SECRET_KEY"),
    "sms": ("এসএমএস: bulksmsbd.net → SMS_API_KEY, SMS_SENDER_ID", "SMS: bulksmsbd.net → SMS_API_KEY, SMS_SENDER_ID"),
    "server_writes": ("সার্ভার কী: Supabase secret key → SUPABASE_SECRET_KEY", "Server key: Supabase secret key → SUPABASE_SECRET_KEY"),
}


def _taka(minor) -> str:
    try:
        return f"৳{int(minor) / 100:,.0f}"
    except Exception:
        return str(minor)


def _offline_answer(q: str, ctx: dict, bn: bool) -> str:
    """Useful answers without an AI key: connections, leads, dues, files, documents, or a full business summary."""
    ql = q.lower()
    snap = ctx.get("snapshot") or {}
    L = (lambda b, e: b if bn else e)
    if ctx.get("role") == "customer":
        files = snap.get("files") or []
        if not files:
            return L("আপনার এখনো কোনো ফাইল খোলা হয়নি। এজেন্সি ফাইল খুললে এখানে প্রতিটি ধাপ দেখাবো।", "No file has been opened for you yet. Once the agency opens one, I'll show every step here.")
        lines = [f"• {f['file_no']}: {f['country']} — {f['stage']}" for f in files]
        req = [d["type"] for d in (snap.get("documents") or []) if d["status"] in ("requested", "rejected")]
        out = L("আপনার ফাইল:\n", "Your files:\n") + "\n".join(lines) + L(f"\nমোট পরিশোধ: {_taka(snap.get('paid', 0))}", f"\nPaid so far: {_taka(snap.get('paid', 0))}")
        if req:
            out += L(f"\nবাকি ডকুমেন্ট: {', '.join(req)} — ডকুমেন্ট পাতায় আপলোড করুন।", f"\nDocuments still needed: {', '.join(req)} — upload them on the Documents page.")
        return out
    st = status()
    if any(w in ql for w in ["connect", "connection", "setup", "key", "সংযোগ", "কানেক্ট", "সেটআপ", "কী লাগবে", "integration"]):
        rows = [("✅ " if v["connected"] else "⬜ ") + (HOWTO[k][0] if bn else HOWTO[k][1]) for k, v in st.items() if k in HOWTO]
        return L("সংযোগের অবস্থা:\n", "Connection status:\n") + "\n".join(rows)
    if any(w in ql for w in ["due", "বকেয়া", "বাকি টাকা", "payment", "পেমেন্ট", "collect"]):
        d = snap.get("clients_with_dues") or []
        if not d:
            return L("এখন কোনো বকেয়া নেই। 👍", "No outstanding dues right now. 👍")
        return L("সবচেয়ে বেশি বকেয়া:\n", "Largest dues:\n") + "\n".join(f"• {x['full_name']} ({x['file_no']}): {_taka(x['due'])}" for x in d) + \
            L("\nকল সেন্টারে 'বকেয়া আছে এমন ক্লায়েন্ট' ক্যাম্পেইন চালাতে পারেন।", "\nTip: run a 'clients with dues' campaign in the Call center.")
    if any(w in ql for w in ["lead", "লিড"]):
        return L(f"খোলা লিড {snap.get('leads_open', 0)}টি, আজ নতুন {snap.get('leads_today', 0)}টি, ৩ দিনের বেশি পুরোনো নতুন লিড {snap.get('stale_new_leads', 0)}টি — এগুলো আজই ফলো-আপ করুন।",
                 f"{snap.get('leads_open', 0)} open leads, {snap.get('leads_today', 0)} new today, {snap.get('stale_new_leads', 0)} new leads older than 3 days — follow those up today.")
    if any(w in ql for w in ["document", "ডকুমেন্ট"]):
        return L(f"ক্লায়েন্টের কাছে চাওয়া ডকুমেন্ট {snap.get('documents_requested', 0)}টি, যাচাই বাকি {snap.get('documents_to_verify', 0)}টি।",
                 f"{snap.get('documents_requested', 0)} documents requested from clients, {snap.get('documents_to_verify', 0)} waiting for you to verify.")
    pipe = ", ".join(f"{k}: {v}" for k, v in (snap.get("pipeline") or {}).items()) or "—"
    tips = []
    if snap.get("stale_new_leads"):
        tips.append(L(f"{snap['stale_new_leads']}টি পুরোনো লিড ফলো-আপ করুন", f"follow up {snap['stale_new_leads']} stale leads"))
    if snap.get("documents_to_verify"):
        tips.append(L(f"{snap['documents_to_verify']}টি ডকুমেন্ট যাচাই করুন", f"verify {snap['documents_to_verify']} documents"))
    if snap.get("tasks_overdue"):
        tips.append(L(f"{snap['tasks_overdue']}টি দেরি হওয়া কাজ", f"{snap['tasks_overdue']} overdue tasks"))
    if snap.get("clients_with_dues"):
        tips.append(L("বকেয়া আদায় করুন", "collect dues"))
    out = L(f"আজকের অবস্থা — প্ল্যান: {snap.get('plan')}, খোলা লিড: {snap.get('leads_open', 0)}, চলমান ফাইল: {snap.get('files_open', 0)} ({pipe}), এ মাসে আদায়: {_taka(snap.get('revenue_month', 0))}।",
            f"Today — plan: {snap.get('plan')}, open leads: {snap.get('leads_open', 0)}, open files: {snap.get('files_open', 0)} ({pipe}), collected this month: {_taka(snap.get('revenue_month', 0))}.")
    if tips:
        out += L("\nআজ করণীয়: ", "\nTo do today: ") + "; ".join(tips)
    if not connected("ai_guide"):
        out += L("\n(সম্পূর্ণ এআই উত্তরের জন্য OPENAI_API_KEY যুক্ত করুন।)", "\n(Add OPENAI_API_KEY for full AI answers.)")
    return out


def _embed(texts: list[str]) -> list[list[float]]:
    r = httpx.post("https://api.openai.com/v1/embeddings", timeout=60, headers={"Authorization": f"Bearer {env('OPENAI_API_KEY')}"},
                   json={"model": "text-embedding-3-small", "input": texts})
    r.raise_for_status()
    return [d["embedding"] for d in r.json()["data"]]


@router.post("/api/py/ai/chat")
def ai_chat(body: ChatIn, authorization: str | None = Header(default=None), settings: Settings = Depends(get_settings)):
    """The assistant. Staff get a business manager over live data; clients get help with their own file only."""
    token = authorization[7:] if authorization and authorization.lower().startswith("bearer ") else ""
    if not token:
        raise HTTPException(401, "not_authenticated")
    ctx = call_rpc(settings, token, "ai_context", {"p_slug": body.slug, "p_deployment": body.deployment, "p_agent": body.agent_id})[0]
    bn = body.locale == "bn"
    question = str(body.messages[-1].get("content", ""))[:2000]
    if not connected("ai_guide"):
        return {"connected": False, "agent": (ctx.get("agent") or {}).get("name"), "reply": _offline_answer(question, ctx, bn)}
    agent = ctx.get("agent") or {}
    knowledge = ""
    try:  # most relevant trained chunks first; fall back to the skills' text
        vec = _embed([question])[0]
        hits = call_rpc(settings, token, "match_skill_chunks", {"p_tenant": ctx["tenant"]["id"], "p_embedding": vec, "p_skill_ids": agent.get("skill_ids") or [], "p_count": 6})
        knowledge = "\n---\n".join(h["content"] for h in hits if h.get("similarity", 0) > 0.2)
    except Exception:
        pass
    if not knowledge:
        knowledge = "\n---\n".join(f"[{s['name']}] {s['content']}" for s in (ctx.get("skills") or []))[:12000]
    is_client = ctx.get("role") == "customer"
    st = status()
    conn = {k: v["connected"] for k, v in st.items()}
    missing = [HOWTO[k][0 if bn else 1] for k, v in st.items() if not v["connected"] and k in HOWTO]
    system = "\n".join([
        f"You are {agent.get('name') or ('the client helper' if is_client else 'the AI business manager')} for {ctx['tenant']['name']}, a visa / overseas-recruitment agency in Bangladesh, inside Click Marketing Tools.",
        agent.get("persona") or "", agent.get("instructions") or "",
        "You speak ONLY about this client's own file; never reveal other clients or internal notes." if is_client else
        "Act as the agency's operations manager: read the live data, point out what needs attention, suggest concrete next steps, draft client messages, and explain how to use the app's sections (leads, clients, visa files, documents, payments, accounts, sub-agents, website, integrations, call center, TY AI, plans).",
        "Never promise a visa outcome. Be concise, use bullet points for lists, and answer in " + ("Bangla" if bn else "English") + ".",
        f"Live data: {ctx.get('snapshot')}",
        "" if is_client else f"Connection status: {conn}. How to connect what is missing: {missing}",
        f"Agency knowledge (skills trained in TY AI):\n{knowledge}" if knowledge else ""])
    msgs = [{"role": "system", "content": system}] + [{"role": m["role"], "content": str(m.get("content", ""))[:4000]} for m in body.messages if m.get("role") in ("user", "assistant")]
    r = httpx.post("https://api.openai.com/v1/chat/completions", timeout=60, headers={"Authorization": f"Bearer {env('OPENAI_API_KEY')}"},
                   json={"model": agent.get("model") or env("OPENAI_MODEL", "gpt-4o-mini"), "messages": msgs, "temperature": float(agent.get("temperature") or 0.4), "max_tokens": 700})
    if r.status_code >= 400:
        return {"connected": True, "agent": agent.get("name"), "reply": _offline_answer(question, ctx, bn)}
    return {"connected": True, "agent": agent.get("name"), "reply": r.json()["choices"][0]["message"]["content"]}


class TrainIn(BaseModel):
    skill_id: str


@router.post("/api/py/ai/train")
def ai_train(body: TrainIn, authorization: str | None = Header(default=None), settings: Settings = Depends(get_settings)):
    """TY AI training: split a skill into chunks, embed them (OpenAI), store for retrieval. Without a key the skill is still used as plain text."""
    token = authorization[7:] if authorization and authorization.lower().startswith("bearer ") else ""
    if not token:
        raise HTTPException(401, "not_authenticated")
    h = {"apikey": settings.supabase_publishable_key or "", "Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    base = f"{settings.supabase_url}/rest/v1"
    sk = httpx.get(f"{base}/ai_skills", params={"id": f"eq.{body.skill_id}", "select": "id,tenant_id,name,content"}, headers=h, timeout=15).json()
    if not sk:
        raise HTTPException(404, "skill_not_found")
    sk = sk[0]
    words = (sk["content"] or "").split()
    chunks, cur = [], []
    for w in words:
        cur.append(w)
        if len(" ".join(cur)) > 900:
            chunks.append(" ".join(cur))
            cur = cur[-20:]
    if cur:
        chunks.append(" ".join(cur))
    chunks = [f"[{sk['name']}] {c}" for c in chunks][:200]
    vecs = _embed(chunks) if connected("ai_guide") and chunks else [None] * len(chunks)
    httpx.delete(f"{base}/ai_skill_chunks", params={"skill_id": f"eq.{sk['id']}"}, headers=h, timeout=15)
    if chunks:
        r = httpx.post(f"{base}/ai_skill_chunks", headers=h, timeout=60,
                       json=[{"tenant_id": sk["tenant_id"], "skill_id": sk["id"], "content": c, "embedding": v} for c, v in zip(chunks, vecs)])
        if r.status_code >= 400:
            raise HTTPException(403, "not_allowed")
    httpx.patch(f"{base}/ai_skills", params={"id": f"eq.{sk['id']}"}, headers=h, timeout=15, json={"trained_at": "now()", "chunk_count": len(chunks)})
    return {"ok": True, "chunks": len(chunks), "embedded": bool(chunks) and vecs[0] is not None}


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
