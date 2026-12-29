"""HTTP API (FastAPI). Mounted under /api/py so it can live next to the Next.js app on Vercel."""
from fastapi import Depends, FastAPI, HTTPException, Query
from pydantic import BaseModel, EmailStr, Field

from . import entitlements, pricing, slugs
from .config import Settings, get_settings
from .repository import MissingServerKey, Repository, get_repository
from .tenancy import resolve_host

app = FastAPI(title="Click Marketing Tools API", docs_url="/api/py/docs", openapi_url="/api/py/openapi.json")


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
