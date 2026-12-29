"""Data access. Uses Supabase (PostgREST) when configured, otherwise a demo dataset parsed from
supabase/seed.sql so previews work before the database is connected. Business code depends only on
the Repository protocol, which keeps it testable and swappable."""
from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path
from typing import Protocol

from .config import Settings, get_settings
from .slugs import DEFAULT_RESERVED

SEED = Path(__file__).resolve().parents[2] / "supabase" / "seed.sql"


class Repository(Protocol):
    def plans(self) -> list[dict]: ...
    def services(self) -> list[dict]: ...
    def reserved_slugs(self) -> set[str]: ...
    def taken_slugs(self, candidates: list[str]) -> set[str]: ...
    def tenant_by_slug(self, slug: str) -> dict | None: ...
    def tenant_by_domain(self, domain: str) -> dict | None: ...
    def save_lead(self, lead: dict) -> None: ...


def _parse_seed_rows(table: str, columns: list[str]) -> list[dict]:
    """Tiny parser for the VALUES lists in seed.sql (good enough for our own seed file)."""
    sql = SEED.read_text(encoding="utf-8")
    block = re.search(rf"insert into public\.{table} \([^)]*\) values(.*?)on conflict", sql, re.S).group(1)
    rows = []
    for tup in re.findall(r"\((.*?)\)(?:,|\s*$)", block, re.M):
        vals = [v.strip() for v in re.findall(r"'(?:[^']|'')*'|[^,]+", tup)]
        out = {}
        for col, v in zip(columns, vals):
            if v.startswith("'"):
                v = v[1:-1].replace("''", "'")
                if v.startswith("{") and v.endswith("}"):
                    v = [x for x in v[1:-1].split(",") if x]
            elif re.fullmatch(r"-?\d+", v):
                v = int(v)
            out[col] = v
        rows.append(out)
    return rows


class DemoRepository:
    """Read-only, in-memory data for previews and tests."""

    def __init__(self) -> None:
        self._plans = [dict(r, is_active=True) for r in _parse_seed_rows(
            "plans", ["code", "name_bn", "name_en", "monthly_price", "yearly_price", "currency", "sort"])]
        self._services = [dict(r, currency="BDT", is_active=True) for r in _parse_seed_rows(
            "services", ["code", "name_bn", "name_en", "description_bn", "description_en", "category",
                         "activation_mode", "monthly_price", "yearly_price", "included_in_plans", "icon", "sort"])]
        self._tenants = {"demo": {"id": "demo", "name": "Demo Visa Agency", "slug": "demo", "status": "trial",
                                  "brand_primary": "#1D4ED8", "brand_secondary": "#0F172A", "logo_url": None,
                                  "locale_default": "bn", "allow_client_signup": True}}
        self.leads: list[dict] = []

    def plans(self): return sorted(self._plans, key=lambda p: p["sort"])
    def services(self): return sorted(self._services, key=lambda s: s["sort"])
    def reserved_slugs(self): return set(DEFAULT_RESERVED)
    def taken_slugs(self, candidates): return {c for c in candidates if c in self._tenants}
    def tenant_by_slug(self, slug): return self._tenants.get(slug)
    def tenant_by_domain(self, domain): return None
    def save_lead(self, lead): self.leads.append(lead)


TENANT_PUBLIC_COLS = "id,name,slug,status,logo_url,brand_primary,brand_secondary,locale_default,timezone"


class MissingServerKey(RuntimeError):
    """Raised when a write needs SUPABASE_SECRET_KEY but only the publishable key is set."""


class SupabaseRepository:
    """Server-side access. Uses the secret key when set (only ever in the Python backend);
    with only the publishable key, public reads still work through RLS and writes raise MissingServerKey."""

    def __init__(self, settings: Settings) -> None:
        from supabase import create_client  # imported lazily so tests don't need network
        self.can_write = settings.can_write
        key = settings.supabase_secret_key or settings.supabase_publishable_key
        self.db = create_client(settings.supabase_url, key)

    def plans(self):
        return self.db.table("plans").select("*").eq("is_active", True).order("sort").execute().data

    def services(self):
        return self.db.table("services").select("*").eq("is_active", True).order("sort").execute().data

    def reserved_slugs(self):
        return {r["slug"] for r in self.db.table("reserved_slugs").select("slug").execute().data}

    def taken_slugs(self, candidates):
        if not candidates:
            return set()
        rows = self.db.table("tenants").select("slug").in_("slug", candidates).execute().data
        return {r["slug"] for r in rows}

    def tenant_by_slug(self, slug):
        # tenant_public() is an anon-safe function that only returns branding fields
        rows = self.db.rpc("tenant_public", {"p_slug": slug}).execute().data
        return rows[0] if rows else None

    def tenant_by_domain(self, domain):
        rows = self.db.rpc("tenant_public_by_domain", {"p_domain": domain}).execute().data
        return rows[0] if rows else None

    def save_lead(self, lead):
        # submit_contact() is an anon-safe, validated, rate-limited database function, so no server secret is needed
        self.db.rpc("submit_contact", {"p_name": lead.get("name"), "p_agency": lead.get("agency"), "p_phone": lead.get("phone"),
                                       "p_email": lead.get("email"), "p_message": lead.get("message"),
                                       "p_preferred_time": lead.get("preferred_time"), "p_locale": lead.get("locale", "bn")}).execute()


@lru_cache
def get_repository() -> Repository:
    s = get_settings()
    return SupabaseRepository(s) if s.has_database else DemoRepository()
