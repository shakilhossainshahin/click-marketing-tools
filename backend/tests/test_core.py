from datetime import datetime, timedelta, timezone

from cmt import entitlements as e
from cmt import pricing as p
from cmt import slugs
from cmt.tenancy import resolve_host

ROOT = "clickmarketingtools.com"
NOW = datetime(2026, 12, 29, tzinfo=timezone.utc)


def test_resolve_host():
    assert resolve_host(ROOT, ROOT).surface == "marketing"
    assert resolve_host("www." + ROOT + ":443", ROOT).surface == "marketing"
    assert resolve_host("admin." + ROOT, ROOT).surface == "admin"
    r = resolve_host("Dhaka-Visa." + ROOT, ROOT)
    assert (r.surface, r.slug) == ("portal", "dhaka-visa")
    assert resolve_host("demo.localhost:3000", ROOT).slug == "demo"
    assert resolve_host("portal.myagency.com", ROOT).surface == "custom_domain"
    assert resolve_host("a.b." + ROOT, ROOT).surface == "custom_domain"


def test_slug_rules():
    assert slugs.slug_error("dhaka-visa") is None
    assert slugs.slug_error("ab") == "length"
    assert slugs.slug_error("-abc") == "format"
    assert slugs.slug_error("abc-") == "format"
    assert slugs.slug_error("ab--c") == "format"
    assert slugs.slug_error("Abc") == "format"
    assert slugs.slug_error("admin") == "reserved"
    assert slugs.slugify("Dhaka Visa & Travels Ltd.") == "dhaka-visa-travels-ltd"
    s = slugs.suggest("dhaka-visa", {"dhaka-visa-bd"})
    assert len(s) == 3 and "dhaka-visa-bd" not in s and all(slugs.slug_error(x) is None for x in s)


def test_pricing():
    assert p.yearly_savings(100000, 1000000) == (200000, 17)
    assert p.format_money(199900, "BDT", "en") == "৳1,999"
    assert p.format_money(199950, "BDT", "bn") == "৳১,৯৯৯.৫০"
    t = p.cart_totals([100000, 50000], p.Coupon("X", percent_off=10), vat_percent=15)
    assert (t.subtotal, t.discount, t.tax, t.total) == (150000, 15000, 20250, 155250)
    assert p.cart_totals([1000], p.Coupon("Y", amount_off=5000)).total == 0
    start, end = NOW, NOW + timedelta(days=30)
    assert p.proration_credit(30000, start, end, NOW + timedelta(days=10)) == 20000
    assert p.proration_credit(30000, start, end, end) == 0


CRM = {"code": "crm", "category": "module", "included_in_plans": ["starter", "growth", "pro"], "name_bn": "", "name_en": "", "sort": 1}
ERP = {"code": "erp", "category": "module", "included_in_plans": ["growth", "pro"], "name_bn": "", "name_en": "", "sort": 2}
VISA = {"code": "visa_processing", "category": "expert_service", "included_in_plans": [], "name_bn": "", "name_en": "", "sort": 3}


def test_entitlements():
    sub = e.Subscription("starter", "trialing", NOW + timedelta(days=14))
    assert e.has_service(CRM, sub, [], NOW)
    assert not e.has_service(ERP, sub, [], NOW)
    assert e.has_service(ERP, sub, [e.Activation("erp", "active", NOW + timedelta(days=1))], NOW)
    assert not e.has_service(ERP, sub, [e.Activation("erp", "active", NOW - timedelta(days=1))], NOW)
    assert not e.has_service(CRM, e.Subscription("starter", "read_only", NOW + timedelta(days=1)), [], NOW)
    assert e.service_state(CRM, sub, [], NOW) == "included"
    assert e.service_state(VISA, sub, [e.Activation("visa_processing", "pending_review")], NOW) == "pending_review"
    assert e.service_state(ERP, sub, [], NOW) == "not_active"


def test_plan_matrix_excludes_expert_services():
    plans = [{"code": "starter", "sort": 1}, {"code": "growth", "sort": 2}]
    m = e.plan_matrix(plans, [CRM, ERP, VISA])
    assert [r["service"] for r in m] == ["crm", "erp"]
    assert m[1]["plans"] == {"starter": False, "growth": True}
