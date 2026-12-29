"""Which services a tenant may use. Mirrors public.has_service() in SQL so UI and DB agree."""
from dataclasses import dataclass
from datetime import datetime, timezone

LIVE_SUB_STATUSES = {"trialing", "active", "past_due", "grace"}


@dataclass(frozen=True)
class Subscription:
    plan_code: str
    status: str
    current_period_end: datetime


@dataclass(frozen=True)
class Activation:
    service_code: str
    status: str
    current_period_end: datetime | None = None


def has_service(service: dict, sub: Subscription | None, activations: list[Activation], now: datetime | None = None) -> bool:
    now = now or datetime.now(timezone.utc)
    if not service.get("is_active", True):
        return False
    if sub and sub.status in LIVE_SUB_STATUSES and sub.current_period_end > now \
            and sub.plan_code in (service.get("included_in_plans") or []):
        return True
    return any(
        a.service_code == service["code"] and a.status == "active"
        and (a.current_period_end is None or a.current_period_end > now)
        for a in activations
    )


def service_state(service: dict, sub: Subscription | None, activations: list[Activation], now=None) -> str:
    """Badge for the marketplace: active | included | pending_review | not_active."""
    if sub and sub.plan_code in (service.get("included_in_plans") or []) and has_service(service, sub, [], now):
        return "included"
    if has_service(service, sub, activations, now):
        return "active"
    if any(a.service_code == service["code"] and a.status == "pending_review" for a in activations):
        return "pending_review"
    return "not_active"


def plan_matrix(plans: list[dict], services: list[dict]) -> list[dict]:
    """Feature comparison table generated from services.included_in_plans (never hard-coded)."""
    codes = [p["code"] for p in sorted(plans, key=lambda p: p.get("sort", 0))]
    return [
        {"service": s["code"], "name_bn": s["name_bn"], "name_en": s["name_en"],
         "plans": {c: c in (s.get("included_in_plans") or []) for c in codes}}
        for s in sorted(services, key=lambda s: s.get("sort", 0)) if s["category"] != "expert_service"
    ]
