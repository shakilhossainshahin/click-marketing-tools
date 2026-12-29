"""Sign-up actions that run *as the signed-in user*.

The browser signs up / signs in with Supabase Auth and sends its access token here. We forward it to
Supabase so the database functions (register_agency, join_as_client) see auth.uid() and enforce RLS.
No server secret is needed for these flows."""
from __future__ import annotations

import httpx
from fastapi import HTTPException

from .config import Settings

ERRORS = {  # Postgres error text -> (HTTP status, stable code for the UI)
    "slug_unavailable": (409, "slug_unavailable"),
    "not_authenticated": (401, "not_authenticated"),
    "invalid_name": (422, "invalid_name"),
    "tenant_not_found": (404, "tenant_not_found"),
    "signup_closed": (403, "signup_closed"),
}


def call_rpc(settings: Settings, token: str, fn: str, args: dict) -> list[dict]:
    if not token:
        raise HTTPException(401, "not_authenticated")
    r = httpx.post(
        f"{settings.supabase_url}/rest/v1/rpc/{fn}",
        json=args,
        headers={"apikey": settings.supabase_publishable_key or "", "Authorization": f"Bearer {token}",
                 "Content-Type": "application/json"},
        timeout=15,
    )
    if r.status_code >= 400:
        try:
            msg = r.json().get("message", "")
        except ValueError:
            msg = r.text
        for key, (status, code) in ERRORS.items():
            if key in msg:
                raise HTTPException(status, code)
        if r.status_code in (401, 403):
            raise HTTPException(401, "not_authenticated")
        raise HTTPException(502, "database_error")
    data = r.json()
    return data if isinstance(data, list) else [data]
