"""HTTP API (FastAPI). Mounted under /api/py so it can live next to the Next.js app on Vercel."""
from fastapi import Depends, FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, EmailStr, Field

from . import entitlements, pricing, slugs
from .auth import call_rpc
from .config import Settings, get_settings
from .repository import MissingServerKey, Repository, get_repository
from .tenancy import resolve_host

app = FastAPI(title="Click Marketing Tools API", docs_url="/api/py/docs", openapi_url="/api/py/openapi.json")

from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from .public_api import router as public_router  # noqa: E402

# Agencies' own websites post leads from any domain (API key / slug decides where they go)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET", "POST", "OPTIONS"], allow_headers=["*"])
app.include_router(public_router)
from .integrations import router as integrations_router  # noqa: E402
app.include_router(integrations_router)
from .voice import router as voice_router  # noqa: E402
app.include_router(voice_router)


@app.get("/api/py/health")
def health(settings: Settings = Depends(get_settings)):
    return {"ok": True, "database": "supabase" if settings.has_database else "demo", "writes": settings.can_write}


@app.get("/api/py/catalog")
def catalog(repo: Repository = Depends(get_repository), settings: Settings = Depends(get_settings)):
    """Everything the Pricing page and marketplace need, straight from the database."""
    plans = repo.plans()
    services = repo.services()
    for p in plans:
        saved, pct = pricing.yearly_savings(p["monthly_price"], p["yearly_price"])
        p["yearly_saving"], p["yearly_saving_pct"] = saved, pct
        p["services"] = [s["code"] for s in services if p["code"] in (s.get("included_in_plans") or [])]
    return {
        "plans": plans,
        "services": services,
        "comparison": entitlements.plan_matrix(plans, services),
        "trial_days": settings.trial_days,
        "currency": settings.default_currency,
    }


@app.get("/api/py/tenant/resolve")
def tenant_resolve(host: str = Query(...), repo: Repository = Depends(get_repository),
                   settings: Settings = Depends(get_settings)):
    """Used by Next.js middleware/server components: host -> surface (+ public tenant branding)."""
    r = resolve_host(host, settings.root_domain)
    tenant = None
    if r.surface == "portal":
        tenant = repo.tenant_by_slug(r.slug)
    elif r.surface == "custom_domain":
        tenant = repo.tenant_by_domain(r.host)
    found = r.surface in ("marketing", "admin") or tenant is not None
    return {"surface": r.surface, "slug": r.slug, "found": found, "tenant": tenant}


@app.get("/api/py/slugs/check")
def slug_check(slug: str = Query(..., max_length=60), repo: Repository = Depends(get_repository)):
    slug = slug.strip().lower()
    reserved = repo.reserved_slugs()
    error = slugs.slug_error(slug, reserved)
    if error is None and repo.taken_slugs([slug]):
        error = "taken"
    suggestions = []
    if error:
        cands = slugs.suggest(slug, set(), reserved, count=8)
        taken = repo.taken_slugs(cands)
        suggestions = [c for c in cands if c not in taken][:3]
    return {"slug": slug, "available": error is None, "error": error, "suggestions": suggestions}


class LeadIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    agency: str | None = Field(default=None, max_length=160)
    phone: str | None = Field(default=None, max_length=32)
    email: EmailStr | None = None
    message: str | None = Field(default=None, max_length=4000)
    preferred_time: str | None = Field(default=None, max_length=120)
    locale: str = Field(default="bn", pattern="^(bn|en)$")


@app.post("/api/py/leads", status_code=201)
def create_lead(lead: LeadIn, repo: Repository = Depends(get_repository)):
    if not (lead.phone or lead.email):
        raise HTTPException(422, "phone_or_email_required")
    try:
        repo.save_lead(lead.model_dump())
    except MissingServerKey:
        raise HTTPException(503, "server_key_missing")
    return {"ok": True}


def _bearer(authorization: str | None) -> str:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return ""


class AgencyIn(BaseModel):
    agency_name: str = Field(min_length=2, max_length=120)
    slug: str = Field(min_length=3, max_length=30)
    full_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=6, max_length=32)
    country: str = Field(default="BD", max_length=2)
    locale: str = Field(default="bn", pattern="^(bn|en)$")


@app.post("/api/py/agency/register", status_code=201)
def register_agency(body: AgencyIn, authorization: str | None = Header(default=None),
                    repo: Repository = Depends(get_repository), settings: Settings = Depends(get_settings)):
    """Signed-in user creates their agency and becomes its owner (idempotent per owner + slug)."""
    slug = body.slug.strip().lower()
    err = slugs.slug_error(slug, repo.reserved_slugs())
    if err:
        raise HTTPException(422, f"slug_{err}")
    try:
        rows = call_rpc(settings, _bearer(authorization), "register_agency", {
            "p_name": body.agency_name.strip(), "p_slug": slug, "p_full_name": body.full_name.strip(),
            "p_phone": body.phone.strip(), "p_country": body.country, "p_locale": body.locale})
    except HTTPException as e:
        if e.detail == "slug_unavailable":
            cands = slugs.suggest(slug, set(), repo.reserved_slugs(), count=8)
            taken = repo.taken_slugs(cands)
            raise HTTPException(409, {"code": "slug_unavailable", "suggestions": [c for c in cands if c not in taken][:3]})
        raise
    return {"tenant_id": rows[0]["tenant_id"], "slug": rows[0]["slug"]}


class ClientJoinIn(BaseModel):
    slug: str = Field(min_length=3, max_length=30)
    full_name: str = Field(min_length=2, max_length=120)
    phone: str | None = Field(default=None, max_length=32)


@app.post("/api/py/portal/join", status_code=201)
def join_portal(body: ClientJoinIn, authorization: str | None = Header(default=None),
                settings: Settings = Depends(get_settings)):
    """Signed-in user becomes a client of the agency at this portal."""
    rows = call_rpc(settings, _bearer(authorization), "join_as_client",
                    {"p_slug": body.slug.strip().lower(), "p_full_name": body.full_name.strip(), "p_phone": body.phone})
    return {"tenant_id": rows[0]["tenant_id"], "client_id": rows[0]["client_id"]}
