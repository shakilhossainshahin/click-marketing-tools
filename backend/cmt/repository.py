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
    """Server-side access over Supabase's REST API with plain httpx (no heavy SDK import = fast cold starts).
    Uses the secret key when set; with only the publishable key, public reads work through RLS."""

    def __init__(self, settings: Settings) -> None:
        import httpx
        self.can_write = settings.can_write
        key = settings.supabase_secret_key or settings.supabase_publishable_key or ""
        self.http = httpx.Client(base_url=f"{settings.supabase_url}/rest/v1", timeout=10,
                                 headers={"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"})

    def _get(self, path: str, params: dict) -> list[dict]:
        r = self.http.get(path, params=params); r.raise_for_status(); return r.json()

    def _rpc(self, fn: str, args: dict):
        r = self.http.post(f"/rpc/{fn}", json=args); r.raise_for_status(); return r.json() if r.content else None

    def plans(self):
        return self._get("/plans", {"select": "*", "is_active": "eq.true", "order": "sort"})

    def services(self):
        return self._get("/services", {"select": "*", "is_active": "eq.true", "order": "sort"})

    def reserved_slugs(self):
        return {r["slug"] for r in self._get("/reserved_slugs", {"select": "slug"})}

    def taken_slugs(self, candidates):
        # anon can't list tenants, so ask the database function per candidate
        return {c for c in candidates if not self._rpc("slug_available", {"candidate": c})}

    def tenant_by_slug(self, slug):
        rows = self._rpc("tenant_public", {"p_slug": slug}) or []
        return rows[0] if rows else None

    def tenant_by_domain(self, domain):
        rows = self._rpc("tenant_public_by_domain", {"p_domain": domain}) or []
        return rows[0] if rows else None

    def save_lead(self, lead):
        # submit_contact() is an anon-safe, validated, rate-limited database function
        self._rpc("submit_contact", {"p_name": lead.get("name"), "p_agency": lead.get("agency"), "p_phone": lead.get("phone"),
                                     "p_email": lead.get("email"), "p_message": lead.get("message"),
                                     "p_preferred_time": lead.get("preferred_time"), "p_locale": lead.get("locale", "bn")})


@lru_cache
def get_repository() -> Repository:
    s = get_settings()
    return SupabaseRepository(s) if s.has_database else DemoRepository()
