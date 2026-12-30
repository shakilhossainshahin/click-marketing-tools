"""Server keys: Vercel environment first, then the values pasted in Super admin -> Setup & environment.
Pasted values live privately in Supabase Storage (bucket platform-config, file secrets.json) and are readable
only with SUPABASE_SECRET_KEY. Cached for 60 seconds, so a pasted key goes live within a minute without a redeploy."""
from __future__ import annotations

import os
import time

import httpx

_cache: dict = {"at": 0.0, "data": {}}


def _vault() -> dict:
    if time.time() - _cache["at"] < 60:
        return _cache["data"]
    url = os.getenv("SUPABASE_URL") or os.getenv("NEXT_PUBLIC_SUPABASE_URL") or "https://kyonfdjhulqeshteluzk.supabase.co"
    key = os.getenv("SUPABASE_SECRET_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY") or ""
    data: dict = {}
    if key:
        try:
            r = httpx.get(f"{url}/storage/v1/object/platform-config/secrets.json",
                          headers={"apikey": key, "Authorization": f"Bearer {key}"}, timeout=8)
            if r.status_code == 200:
                parsed = r.json()
                data = parsed if isinstance(parsed, dict) else {}
        except (httpx.HTTPError, ValueError):
            data = {}
    _cache["at"], _cache["data"] = time.time(), data
    return data


def get(name: str, default: str | None = None) -> str | None:
    value = os.getenv(name)
    if value:
        return value
    value = _vault().get(name)
    return value if isinstance(value, str) and value else default
