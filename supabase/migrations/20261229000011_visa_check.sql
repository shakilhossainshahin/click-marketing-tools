-- Visa check & document assessment: one engine for the client portal, the agency website, external embeds and staff walk-ins.
-- Checklists are managed centrally from the platform admin (platform_settings.visa_checklists); submissions land in the agency portal.

create table public.visa_assessments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  lead_id uuid references public.crm_leads(id) on delete set null,
  source text not null default 'website' check (source in ('client_portal','website','embed','staff')),
  full_name text not null, phone text, email text,
  destination_country text not null, visa_type text not null default 'work' check (visa_type in ('work','student','visit')),
  answers jsonb not null default '{}', have_docs text[] not null default '{}', missing jsonb not null default '[]',
  score int not null default 0 check (score between 0 and 100),
  verdict text not null default 'possible' check (verdict in ('strong','possible','needs_work')),
  status text not null default 'new' check (status in ('new','reviewing','reviewed','converted','closed')),
  staff_note text, reviewed_by uuid references auth.users(id), reviewed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.visa_assessments (tenant_id, created_at desc);
create index on public.visa_assessments (user_id);
create trigger set_updated_at before update on public.visa_assessments for each row execute function public.set_updated_at();

alter table public.visa_assessments enable row level security;
create policy visa_assessments_staff on public.visa_assessments for all using (public.is_staff(tenant_id)) with check (public.is_staff(tenant_id));
create policy visa_assessments_platform on public.visa_assessments for all using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy visa_assessments_own on public.visa_assessments for select using (user_id = auth.uid());

insert into public.platform_settings (key, value) values ('visa_checklists', $j$
{
  "countries": ["Saudi Arabia","UAE","Qatar","Oman","Kuwait","Bahrain","Malaysia","Singapore","Japan","South Korea","Romania","Poland","Croatia","Serbia","Italy","Portugal","UK","Canada","Australia","USA"],
  "types": {
    "work": [
      {"key":"passport","bn":"পাসপোর্ট (কমপক্ষে ৬ মাস মেয়াদ)","en":"Passport (6+ months valid)","weight":3},
      {"key":"photo","bn":"ছবি (সাদা ব্যাকগ্রাউন্ড)","en":"Photo (white background)","weight":1},
      {"key":"nid","bn":"জাতীয় পরিচয়পত্র / জন্ম নিবন্ধন","en":"National ID / birth certificate","weight":1},
      {"key":"offer_letter","bn":"জব অফার / ভিসা কপি","en":"Job offer / visa copy","weight":3},
      {"key":"medical","bn":"মেডিকেল রিপোর্ট","en":"Medical report","weight":2},
      {"key":"police_clearance","bn":"পুলিশ ক্লিয়ারেন্স","en":"Police clearance","weight":2},
      {"key":"bmet","bn":"BMET রেজিস্ট্রেশন / স্মার্ট কার্ড","en":"BMET registration / smart card","weight":2},
      {"key":"experience","bn":"অভিজ্ঞতা / ট্রেনিং সার্টিফিকেট","en":"Experience / training certificate","weight":1},
      {"key":"vaccine","bn":"টিকা সনদ","en":"Vaccination certificate","weight":1}
    ],
    "student": [
      {"key":"passport","bn":"পাসপোর্ট (কমপক্ষে ৬ মাস মেয়াদ)","en":"Passport (6+ months valid)","weight":3},
      {"key":"photo","bn":"ছবি (সাদা ব্যাকগ্রাউন্ড)","en":"Photo (white background)","weight":1},
      {"key":"admission","bn":"ভর্তির অফার লেটার (CAS / I-20 / CoE)","en":"Admission offer (CAS / I-20 / CoE)","weight":3},
      {"key":"academic","bn":"একাডেমিক সার্টিফিকেট ও মার্কশিট","en":"Academic certificates & transcripts","weight":3},
      {"key":"language","bn":"ভাষা দক্ষতা (IELTS / TOEFL / PTE)","en":"Language test (IELTS / TOEFL / PTE)","weight":2},
      {"key":"bank_statement","bn":"ব্যাংক স্টেটমেন্ট ও সলভেন্সি","en":"Bank statement & solvency","weight":3},
      {"key":"sponsor","bn":"স্পন্সর লেটার ও আয়ের প্রমাণ","en":"Sponsor letter & income proof","weight":2},
      {"key":"sop","bn":"স্টেটমেন্ট অব পারপাস (SOP)","en":"Statement of purpose (SOP)","weight":1},
      {"key":"medical","bn":"মেডিকেল রিপোর্ট","en":"Medical report","weight":1}
    ],
    "visit": [
      {"key":"passport","bn":"পাসপোর্ট (কমপক্ষে ৬ মাস মেয়াদ)","en":"Passport (6+ months valid)","weight":3},
      {"key":"photo","bn":"ছবি (সাদা ব্যাকগ্রাউন্ড)","en":"Photo (white background)","weight":1},
      {"key":"bank_statement","bn":"৬ মাসের ব্যাংক স্টেটমেন্ট","en":"6-month bank statement","weight":3},
      {"key":"job_proof","bn":"চাকরি / ব্যবসার প্রমাণ (NOC / ট্রেড লাইসেন্স)","en":"Job / business proof (NOC / trade licence)","weight":2},
      {"key":"tax","bn":"আয়কর রিটার্ন / TIN","en":"Tax return / TIN","weight":1},
      {"key":"invitation","bn":"আমন্ত্রণপত্র / হোটেল বুকিং","en":"Invitation letter / hotel booking","weight":2},
      {"key":"itinerary","bn":"রিটার্ন টিকিট বুকিং","en":"Return ticket booking","weight":1},
      {"key":"travel_history","bn":"আগের ভিসা / ভ্রমণ ইতিহাস","en":"Previous visas / travel history","weight":1},
      {"key":"insurance","bn":"ট্রাভেল ইন্স্যুরেন্স","en":"Travel insurance","weight":1}
    ]
  },
  "extras": {
    "Saudi Arabia": [{"key":"gamca","bn":"GAMCA মেডিকেল স্লিপ","en":"GAMCA medical slip","weight":2,"types":["work"]},{"key":"musaned","bn":"মুসানেদ / এনজাজ ভিসা কপি","en":"Musaned / Enjaz visa copy","weight":2,"types":["work"]}],
    "UAE": [{"key":"entry_permit","bn":"এন্ট্রি পারমিট","en":"Entry permit","weight":2,"types":["work"]}],
    "Malaysia": [{"key":"fomema","bn":"FOMEMA মেডিকেল","en":"FOMEMA medical","weight":2,"types":["work"]},{"key":"calling_visa","bn":"কলিং ভিসা (VDR)","en":"Calling visa (VDR)","weight":2,"types":["work"]}],
    "Japan": [{"key":"coe","bn":"সার্টিফিকেট অব এলিজিবিলিটি (COE)","en":"Certificate of Eligibility (COE)","weight":3,"types":["work","student"]},{"key":"jlpt","bn":"জাপানি ভাষা সনদ (JLPT / NAT)","en":"Japanese language certificate (JLPT / NAT)","weight":2,"types":["work","student"]}],
    "South Korea": [{"key":"eps_topik","bn":"EPS-TOPIK সনদ","en":"EPS-TOPIK certificate","weight":3,"types":["work"]}],
    "Romania": [{"key":"work_permit","bn":"ওয়ার্ক পারমিট (Aviz)","en":"Work permit (Aviz)","weight":3,"types":["work"]}],
    "UK": [{"key":"tb_test","bn":"টিবি টেস্ট সনদ","en":"TB test certificate","weight":2}],
    "Canada": [{"key":"biometrics","bn":"বায়োমেট্রিক অ্যাপয়েন্টমেন্ট","en":"Biometrics appointment","weight":1}]
  }
}
$j$::jsonb) on conflict (key) do nothing;

-- Checklists for the form (anon-safe: no agency data)
create or replace function public.visa_check_config() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select value from public.platform_settings where key = 'visa_checklists'), '{"countries":[],"types":{}}'::jsonb);
$$;

-- Platform admin edits the master checklists
create or replace function public.set_visa_checklists(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p->'types') is distinct from 'object' or jsonb_typeof(p->'countries') is distinct from 'array' then
    raise exception 'invalid_config' using errcode = '22023';
  end if;
  insert into public.platform_settings (key, value) values ('visa_checklists', p)
    on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;

-- One submit for every surface. Who is asking decides the source:
--   agency client (customer) -> client_portal, linked to their client record, staff notified
--   agency staff             -> staff (walk-in)
--   anyone else              -> website / embed, needs name + phone, also creates a CRM lead (+ staff notification)
create or replace function public.submit_visa_check(p_slug text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tenant uuid; v_uid uuid := auth.uid(); v_role text; v_cfg jsonb; v_docs jsonb; d jsonb;
  v_country text := left(trim(coalesce(p->>'country', '')), 80);
  v_type text := coalesce(nullif(p->>'visa_type', ''), 'work');
  v_bn boolean := coalesce(p->>'lang', 'bn') <> 'en';
  v_have text[]; v_total numeric := 0; v_got numeric := 0; v_w numeric; v_cnt int := 0; v_cnt_have int := 0;
  v_profile int; v_score int; v_verdict text; v_missing jsonb := '[]'::jsonb;
  v_source text; v_client uuid; v_lead uuid; v_id uuid; v_cname text; v_cphone text;
  v_name text := left(trim(coalesce(p->>'name', '')), 120);
  v_phone text := nullif(left(trim(coalesce(p->>'phone', '')), 32), '');
  v_email text := nullif(left(trim(coalesce(p->>'email', '')), 200), '');
  v_months int := coalesce(nullif(p->>'passport_months', '')::int, 0);
  v_funds boolean := coalesce((p->>'funds')::boolean, false);
  v_offer boolean := coalesce((p->>'offer')::boolean, false);
  v_refused boolean := coalesce((p->>'refused')::boolean, false);
begin
  select id into v_tenant from public.tenants where slug = lower(trim(p_slug));
  if v_tenant is null then raise exception 'tenant_not_found' using errcode = 'P0002'; end if;
  if length(v_country) < 2 then raise exception 'country_required' using errcode = '22023'; end if;
  if v_type not in ('work', 'student', 'visit') then v_type := 'work'; end if;

  -- documents: base checklist for the visa type + country extras (optionally limited to some types)
  select value into v_cfg from public.platform_settings where key = 'visa_checklists';
  v_docs := coalesce(v_cfg->'types'->v_type, '[]'::jsonb) || coalesce(v_cfg->'extras'->v_country, '[]'::jsonb);
  select coalesce(array_agg(x), '{}') into v_have
    from jsonb_array_elements_text(case when jsonb_typeof(p->'have') = 'array' then p->'have' else '[]'::jsonb end) x;
  for d in select value from jsonb_array_elements(v_docs) loop
    continue when jsonb_typeof(d->'types') = 'array' and jsonb_array_length(d->'types') > 0 and not ((d->'types') ? v_type);
    v_w := greatest(coalesce(nullif(d->>'weight', '')::numeric, 1), 0);
    v_total := v_total + v_w; v_cnt := v_cnt + 1;
    if (d->>'key') = any(v_have) then
      v_got := v_got + v_w; v_cnt_have := v_cnt_have + 1;
    else
      v_missing := v_missing || jsonb_build_array(jsonb_build_object('key', d->>'key',
        'label', case when v_bn then coalesce(nullif(d->>'bn', ''), d->>'en') else coalesce(nullif(d->>'en', ''), d->>'bn') end));
    end if;
  end loop;

  -- score: documents 60 + profile 40
  v_profile := (case when v_months >= 6 then 10 else 0 end) + (case when v_funds then 10 else 0 end)
             + (case when v_offer then 10 else 0 end) + (case when not v_refused then 10 else 0 end);
  v_score := least(100, round(case when v_total > 0 then v_got / v_total * 60 else 30 end + v_profile)::int);
  v_verdict := case when v_score >= 75 then 'strong' when v_score >= 50 then 'possible' else 'needs_work' end;

  if v_uid is not null then
    select role::text into v_role from public.memberships where tenant_id = v_tenant and user_id = v_uid and status = 'active';
  end if;

  if v_role = 'customer' then
    v_source := 'client_portal';
    select id, full_name, phone into v_client, v_cname, v_cphone from public.clients where tenant_id = v_tenant and user_id = v_uid limit 1;
    v_name := coalesce(nullif(v_name, ''), nullif(v_cname, ''), 'Client');
    v_phone := coalesce(v_phone, v_cphone);
  elsif v_role in ('tenant_owner', 'tenant_admin', 'staff') then
    v_source := 'staff';
    if length(v_name) < 2 then raise exception 'invalid_lead' using errcode = '22023'; end if;
  else
    v_source := case when p->>'source' = 'embed' then 'embed' else 'website' end;
    if length(v_name) < 2 or v_phone is null then raise exception 'invalid_lead' using errcode = '22023'; end if;
    if (select count(*) from public.visa_assessments where tenant_id = v_tenant and phone = v_phone and created_at > now() - interval '10 minutes') >= 5 then
      raise exception 'rate_limited' using errcode = '54000';
    end if;
    v_lead := public._insert_web_lead(v_tenant, 'visa_check', v_name, v_phone, v_email, v_country,
      format('%s: %s / %s — %s/100 (%s). %s: %s',
        case when v_bn then 'ভিসা চেক' else 'Visa check' end, v_country, v_type, v_score, v_verdict,
        case when v_bn then 'বাকি ডকুমেন্ট' else 'Missing' end,
        coalesce((select string_agg(x->>'label', ', ') from jsonb_array_elements(v_missing) x), '—')),
      v_type);
  end if;

  insert into public.visa_assessments (tenant_id, client_id, user_id, lead_id, source, full_name, phone, email, destination_country, visa_type,
                                       answers, have_docs, missing, score, verdict)
  values (v_tenant, v_client, case when v_role = 'customer' then v_uid end, v_lead, v_source, v_name, v_phone, v_email, v_country, v_type,
          jsonb_build_object('passport_months', v_months, 'funds', v_funds, 'offer', v_offer, 'refused', v_refused, 'docs_total', v_cnt, 'docs_ready', v_cnt_have),
          v_have, v_missing, v_score, v_verdict)
  returning id into v_id;

  if v_source = 'client_portal' then
    insert into public.notifications (tenant_id, user_id, type, title, body, link)
      select v_tenant, m.user_id, 'visa_check', 'নতুন ভিসা চেক / New visa check', v_name || ' · ' || v_country || ' · ' || v_score || '/100', '/visa-check'
      from public.memberships m where m.tenant_id = v_tenant and m.status = 'active' and m.role in ('tenant_owner', 'tenant_admin', 'staff');
  end if;

  return jsonb_build_object('id', v_id, 'score', v_score, 'verdict', v_verdict, 'missing', v_missing, 'source', v_source,
                            'docs_total', v_cnt, 'docs_ready', v_cnt_have);
end $$;

grant execute on function public.visa_check_config(), public.submit_visa_check(text, jsonb) to anon, authenticated;
grant execute on function public.set_visa_checklists(jsonb) to authenticated;
