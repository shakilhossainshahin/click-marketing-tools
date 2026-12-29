"""Portal address (slug) rules from Step 3."""
import re
import unicodedata

SLUG_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$")
DEFAULT_RESERVED = frozenset(
    "www admin app api mail help support docs status billing cdn static portal".split()
)


def slugify(text: str) -> str:
    """Turn an agency name into a slug candidate (non-Latin letters are dropped)."""
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-z0-9]+", "-", ascii_text.lower()).strip("-")
    return re.sub(r"-{2,}", "-", s)[:30].strip("-")


def slug_error(slug: str, reserved: frozenset[str] | set[str] = DEFAULT_RESERVED) -> str | None:
    """Return an error code, or None when the slug is well-formed and not reserved."""
    if not 3 <= len(slug) <= 30:
        return "length"
    if not SLUG_RE.match(slug):
        return "format"
    if "--" in slug:
        return "format"
    if slug in reserved:
        return "reserved"
    return None


def suggest(slug: str, taken: set[str], reserved=DEFAULT_RESERVED, count: int = 3) -> list[str]:
    """Suggest free alternatives such as dhaka-visa-bd, dhaka-visa-2."""
    base = slugify(slug)[:24] or "agency"
    out: list[str] = []
    for suffix in ["bd", "agency", "visa", *map(str, range(2, 100))]:
        cand = f"{base}-{suffix}"[:30].strip("-")
        if cand not in taken and slug_error(cand, reserved) is None and cand not in out:
            out.append(cand)
        if len(out) == count:
            break
    return out
