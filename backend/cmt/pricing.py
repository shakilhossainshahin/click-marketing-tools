"""Money and pricing maths. Amounts are integer minor units (paisa/cents) — never floats."""
from dataclasses import dataclass
from datetime import datetime


def yearly_savings(monthly: int, yearly: int) -> tuple[int, int]:
    """(amount saved per year, percent saved) when paying yearly instead of 12 x monthly."""
    full = monthly * 12
    saved = max(full - yearly, 0)
    pct = round(saved * 100 / full) if full else 0
    return saved, pct


def format_money(minor: int, currency: str = "BDT", locale: str = "bn") -> str:
    major, cents = divmod(abs(minor), 100)
    num = f"{major:,}" + (f".{cents:02d}" if cents else "")
    if locale == "bn":
        num = num.translate(str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯"))
    symbol = {"BDT": "৳", "USD": "$"}.get(currency, currency + " ")
    return ("-" if minor < 0 else "") + symbol + num


@dataclass(frozen=True)
class Coupon:
    code: str
    percent_off: int | None = None
    amount_off: int | None = None


@dataclass(frozen=True)
class Totals:
    subtotal: int
    discount: int
    tax: int
    total: int


def cart_totals(line_amounts: list[int], coupon: Coupon | None = None, vat_percent: int = 0) -> Totals:
    """Always recomputed on the server from catalogue prices (never trust client amounts)."""
    subtotal = sum(line_amounts)
    discount = 0
    if coupon:
        if coupon.percent_off:
            discount = subtotal * coupon.percent_off // 100
        elif coupon.amount_off:
            discount = coupon.amount_off
    discount = min(discount, subtotal)
    taxable = subtotal - discount
    tax = taxable * vat_percent // 100
    return Totals(subtotal, discount, tax, taxable + tax)


def proration_credit(period_price: int, period_start: datetime, period_end: datetime, now: datetime) -> int:
    """Unused value of the current period, for upgrade previews (upgrade now, charge the difference)."""
    total = (period_end - period_start).total_seconds()
    if total <= 0 or now >= period_end:
        return 0
    remaining = (period_end - max(now, period_start)).total_seconds()
    return int(period_price * remaining // total)
