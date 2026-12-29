-- Seed data (Step 1). Prices are placeholders in paisa (BDT minor units): edit in the admin later.
insert into public.reserved_slugs (slug) values
 ('www'),('admin'),('app'),('api'),('mail'),('help'),('support'),('docs'),('status'),('billing'),('cdn'),('static'),('portal')
on conflict do nothing;

insert into public.plans (code, name_bn, name_en, monthly_price, yearly_price, currency, sort) values
 ('starter','স্টার্টার','Starter', 199900, 1999000,'BDT',1),
 ('growth', 'গ্রোথ',   'Growth',  499900, 4999000,'BDT',2),
 ('pro',    'প্রো',     'Pro',     999900, 9999000,'BDT',3)
on conflict (code) do nothing;

insert into public.plan_limits (plan_code, limit_key, limit_value) values
 ('starter','staff_seats',5),('starter','storage_mb',2048),('starter','ai_voice_minutes',0),
 ('growth','staff_seats',20),('growth','storage_mb',10240),('growth','ai_voice_minutes',0),
 ('pro','staff_seats',null),('pro','storage_mb',51200),('pro','ai_voice_minutes',500)
on conflict do nothing;

insert into public.services (code, name_bn, name_en, description_bn, description_en, category, activation_mode, monthly_price, yearly_price, included_in_plans, icon, sort) values
 ('crm','সিআরএম','CRM','লিড ও ক্লায়েন্ট ম্যানেজমেন্ট','Leads and client management','module','instant',99900,999000,'{starter,growth,pro}','users',1),
 ('b2c_portal','বি২সি ক্লায়েন্ট পোর্টাল','B2C client portal','গ্রাহকের নিজস্ব পোর্টাল','Self-service portal for your customers','module','instant',99900,999000,'{starter,growth,pro}','globe',2),
 ('documents','ডকুমেন্টস','Documents','ডকুমেন্ট সংগ্রহ ও যাচাই','Collect and verify documents','module','instant',49900,499000,'{starter,growth,pro}','file-text',3),
 ('reports','রিপোর্টস','Reports','ব্যবসার রিপোর্ট','Business reports','module','instant',49900,499000,'{starter,growth,pro}','bar-chart-3',4),
 ('erp','ইআরপি ও হিসাব','ERP & accounting','হিসাব ও ইনভয়েস','Accounting and invoicing','module','instant',149900,1499000,'{growth,pro}','calculator',5),
 ('staff_office','স্টাফ ও অফিস','Staff & office','স্টাফ, হাজিরা ও কাজ','Staff, attendance and tasks','module','instant',99900,999000,'{growth,pro}','briefcase',6),
 ('b2b','বি২বি সাব-এজেন্ট','B2B sub-agents','সাব-এজেন্ট ম্যানেজমেন্ট','Sub-agent management','module','instant',99900,999000,'{growth,pro}','network',7),
 ('automation','অটোমেশন','Automation','স্বয়ংক্রিয় ফলো-আপ','Automated follow-ups','module','instant',99900,999000,'{growth,pro}','workflow',8),
 ('ai_voice','এআই ভয়েস কল এজেন্ট','AI voice call agent','এআই দিয়ে কল','AI-powered calls','addon','instant',299900,2999000,'{pro}','phone-call',9),
 ('ai_manager','এআই ম্যানেজার','AI manager','এআই অপারেশনস সহকারী','AI operations assistant','addon','instant',199900,1999000,'{pro}','bot',10),
 ('multi_branch','মাল্টি-ব্রাঞ্চ','Multi-branch','একাধিক শাখা','Multiple branches','addon','instant',149900,1499000,'{pro}','building-2',11),
 ('air_ticketing','এয়ার টিকেটিং','Air ticketing','টিকেটিং সাপোর্ট','Ticketing support','expert_service','manual_review',299900,2999000,'{}','plane',12),
 ('visa_processing','ভিসা প্রসেসিং সাপোর্ট','Visa processing support','বিশেষজ্ঞ ভিসা প্রসেসিং সহায়তা','Expert visa processing support','expert_service','manual_review',499900,4999000,'{}','stamp',13),
 ('work_permit_network','ওয়ার্ক পারমিট নেটওয়ার্ক','Work-permit network','ওয়ার্ক পারমিট পার্টনার নেটওয়ার্ক','Work-permit partner network','expert_service','manual_review',499900,4999000,'{}','handshake',14),
 ('student_admission','স্টুডেন্ট অ্যাডমিশন সাপোর্ট','Student admission support','বিদেশে ভর্তি সহায়তা','Overseas admission support','expert_service','manual_review',299900,2999000,'{}','graduation-cap',15)
on conflict (code) do nothing;

insert into public.kb_articles (scope, slug, title_bn, title_en, body_bn, body_en, tags, published)
select 'platform', 'article-' || g, 'সহায়িকা নিবন্ধ ' || g, 'Help article ' || g,
       'প্লেসহোল্ডার লেখা।', 'Placeholder content.', array['getting-started'], true
from generate_series(1, 15) g
on conflict do nothing;

-- Demo tenant "Demo Visa Agency" (slug demo). The owner auth user is created by `python -m cmt.scripts.seed_demo`
-- (it needs the Supabase Admin API); this block only creates the tenant if that user already exists.
do $$
declare v_owner uuid;
begin
  select id into v_owner from auth.users where email = coalesce(current_setting('app.demo_owner_email', true), 'demo@clickmarketingtools.com');
  if v_owner is not null then
    perform public.provision_tenant(v_owner, 'Demo Visa Agency', 'demo', 'demo@clickmarketingtools.com', '+8801700000000', 'BD', 14, 'starter');
  end if;
end $$;
