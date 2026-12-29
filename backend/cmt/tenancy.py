"""Map an incoming Host header to the surface it should serve (Step 4)."""
from dataclasses import dataclass
from typing import Literal

Surface = Literal["marketing", "admin", "portal", "custom_domain"]


@dataclass(frozen=True)
class HostResolution:
    surface: Surface
    slug: str | None = None
    host: str = ""


def resolve_host(host: str, root_domain: str) -> HostResolution:
    """Pure function: never trusts anything except the host name.

    - root / www            -> marketing
    - admin.<root>          -> admin (platform team only; enforced again on the server)
    - <slug>.<root>         -> tenant portal
    - <slug>.localhost      -> tenant portal (local development)
    - anything else         -> custom domain (looked up in tenant_domains)
    """
    h = (host or "").strip().lower().split(":", 1)[0].rstrip(".")
    root = root_domain.lower().rstrip(".")
    if h in ("", root, f"www.{root}", "localhost", "127.0.0.1"):
        return HostResolution("marketing", host=h)
    for base in (root, "localhost"):
        if h.endswith("." + base):
            sub = h[: -len(base) - 1]
            if "." in sub:  # nested subdomains are not tenants
                return HostResolution("custom_domain", host=h)
            if sub == "www":
                return HostResolution("marketing", host=h)
            if sub == "admin":
                return HostResolution("admin", host=h)
            return HostResolution("portal", slug=sub, host=h)
    return HostResolution("custom_domain", host=h)
