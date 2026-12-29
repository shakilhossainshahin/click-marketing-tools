-- Click Marketing Tools — agency websites, website/API lead connections, call center

create type call_direction as enum ('outbound','inbound');
create type call_status    as enum ('queued','ringing','in_progress','completed','no_answer','busy','failed','cancelled');
create type campaign_status as enum ('draft','running','paused','completed');
create type agent_kind     as enum ('ai','human');

-- ---------- agency website (built in the dashboard, served on the agency's subdomain) ----------
create table public.tenant_sites (
  tenant_id   uuid primary key references public.tenants(id) on delete cascade,
  published   boolean not null default false,
  template    text not null default 'glass',
  headline_bn text not null default '', headline_en text not null default '',
  tagline_bn  text not null default '', tagline_en  text not null default '',
  about_bn    text not null default '', about_en    text not null default '',
  services    jsonb not null default '[]'::jsonb,       -- [{title_bn,title_en,body_bn,body_en,icon}]
  countries   text[] not null default '{}',
  stats       jsonb not null default '[]'::jsonb,       -- [{value,label_bn,label_en}]
  testimonials jsonb not null default '[]'::jsonb,      -- [{name,text}]
  whatsapp    text, phone text, email text, address text, map_url text,
  facebook_url text, hero_image_url text,
  sections    jsonb not null default '{"services":true,"countries":true,"stats":true,"about":true,"testimonials":true,"contact":true}'::jsonb,
  seo_title   text, seo_description text,
  created_at  timestamptz not null default now(), updated_at timestamptz not null default now()
);
create trigger set_updated_at before update on public.tenant_sites for each row execute function public.set_updated_at();
alter table public.tenant_sites enable row level security;
create policy tenant_sites_read on public.tenant_sites for select using (public.is_tenant_member(tenant_id));
create policy tenant_sites_write on public.tenant_sites for all
  using (public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin']::member_role[]))
  with check (public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin']::member_role[]));

-- every new agency gets a starter site (unpublished) filled from its name
create or replace function public.tenant_site_default() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.tenant_sites (tenant_id, headline_bn, headline_en, tagline_bn, tagline_en, about_bn, about_en, services, countries, stats, phone, email)
  values (new.id, new.name, new.name,
    'বিশ্বস্ত ভিসা ও বিদেশে চাকরির সেবা', 'Trusted visa and overseas employment services',
    new.name || ' বছরের পর বছর ধরে মানুষকে নিরাপদে বিদেশে যেতে সাহায্য করছে।', new.name || ' has helped people travel and work abroad safely for years.',
    '[{"title_bn":"ওয়ার্ক ভিসা","title_en":"Work visas","body_bn":"মধ্যপ্রাচ্য, মালয়েশিয়া ও ইউরোপে চাকরির ভিসা।","body_en":"Jobs in the Middle East, Malaysia and Europe.","icon":"briefcase"},
      {"title_bn":"স্টুডেন্ট ভিসা","title_en":"Student visas","body_bn":"বিদেশে পড়াশোনার ভর্তি ও ভিসা সহায়তা।","body_en":"Admission and visa support for studying abroad.","icon":"graduation-cap"},
      {"title_bn":"ভিজিট ভিসা","title_en":"Visit visas","body_bn":"ট্যুরিস্ট ও ফ্যামিলি ভিজিট ভিসা।","body_en":"Tourist and family visit visas.","icon":"plane"},
      {"title_bn":"এয়ার টিকেট","title_en":"Air tickets","body_bn":"সেরা দামে ফ্লাইট বুকিং।","body_en":"Flights at the best fares.","icon":"stamp"}]'::jsonb,
    array['Saudi Arabia','UAE','Malaysia','Qatar','Oman','Romania'],
    '[{"value":"1000+","label_bn":"সফল ভিসা","label_en":"Visas processed"},{"value":"10+","label_bn":"দেশ","label_en":"Countries"},{"value":"24/7","label_bn":"সাপোর্ট","label_en":"Support"}]'::jsonb,
    new.phone, new.email)
  on conflict (tenant_id) do nothing;
  return new;
end $$;
create trigger tenant_site_default after insert on public.tenants for each row execute function public.tenant_site_default();
insert into public.tenant_sites (tenant_id, headline_bn, headline_en, phone, email)
  select id, name, name, phone, email from public.tenants on conflict do nothing;

-- public read of a published site (anon-safe; only site + branding fields)
create or replace function public.site_public(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(s) || jsonb_build_object('tenant', jsonb_build_object('name', t.name, 'slug', t.slug, 'logo_url', t.logo_url,
           'brand_primary', t.brand_primary, 'brand_secondary', t.brand_secondary, 'locale_default', t.locale_default))
  from public.tenant_sites s join public.tenants t on t.id = s.tenant_id
  where t.slug = lower(p_slug) and s.published and t.status not in ('suspended','cancelled');
$$;

-- ---------- lead capture from the agency's own site / any external site ----------
create table public.tenant_api_keys (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  name         text not null,
  key_prefix   text not null,                 -- first chars, shown in the UI
  key_hash     text not null unique,          -- sha256 of the full key; the key itself is shown once
  created_by   uuid references auth.users(id),
  last_used_at timestamptz, use_count bigint not null default 0, revoked_at timestamptz,
  created_at   timestamptz not null default now(), updated_at timestamptz not null default now()
);
create trigger set_updated_at before update on public.tenant_api_keys for each row execute function public.set_updated_at();
alter table public.tenant_api_keys enable row level security;
create policy api_keys_read on public.tenant_api_keys for select using (public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin']::member_role[]));
create policy api_keys_revoke on public.tenant_api_keys for update
  using (public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin']::member_role[]))
  with check (public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin']::member_role[]));

create or replace function public.create_api_key(p_tenant uuid, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare v_key text := 'cmt_live_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
begin
  if not public.is_tenant_member(p_tenant, array['tenant_owner','tenant_admin']::member_role[]) then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.tenant_api_keys (tenant_id, name, key_prefix, key_hash, created_by)
    values (p_tenant, coalesce(nullif(trim(p_name), ''), 'Website'), left(v_key, 16), encode(sha256(convert_to(v_key, 'UTF8')), 'hex'), auth.uid());
  return v_key;  -- shown once
end $$;

create or replace function public._insert_web_lead(p_tenant uuid, p_source text, p_name text, p_phone text, p_email text, p_country text, p_message text, p_service text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if coalesce(length(trim(p_name)), 0) < 2 or (coalesce(p_phone, '') = '' and coalesce(p_email, '') = '') then raise exception 'invalid_lead' using errcode = '22023'; end if;
  if (select count(*) from public.crm_leads where tenant_id = p_tenant and created_at > now() - interval '1 minute') > 30 then raise exception 'rate_limited' using errcode = '54000'; end if;
  insert into public.crm_leads (tenant_id, full_name, phone, email, interested_country, notes, source, service_line)
    values (p_tenant, left(trim(p_name), 120), left(p_phone, 32), left(p_email, 200), left(p_country, 80), left(p_message, 4000), left(coalesce(p_source, 'website'), 60),
            case when p_service in ('work','student','visit','residence','ticketing','other') then p_service::service_line end)
    returning id into v_id;
  insert into public.notifications (tenant_id, user_id, type, title, body, link)
    select p_tenant, m.user_id, 'web_lead', 'নতুন ওয়েবসাইট লিড / New website lead', left(trim(p_name), 120), '/leads'
    from public.memberships m where m.tenant_id = p_tenant and m.status = 'active' and m.role in ('tenant_owner','tenant_admin','staff');
  return v_id;
end $$;

-- from the agency's own published site (anon)
create or replace function public.capture_site_lead(p_slug text, p_name text, p_phone text, p_email text default null, p_country text default null, p_message text default null, p_service text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_tenant uuid;
begin
  select t.id into v_tenant from public.tenants t join public.tenant_sites s on s.tenant_id = t.id where t.slug = lower(p_slug) and s.published;
  if v_tenant is null then raise exception 'site_not_found' using errcode = 'P0002'; end if;
  return public._insert_web_lead(v_tenant, 'website', p_name, p_phone, p_email, p_country, p_message, p_service);
end $$;

-- from any external website / app / form tool, with the agency's API key (anon)
create or replace function public.capture_lead_with_key(p_key text, p_name text, p_phone text, p_email text default null, p_country text default null, p_message text default null, p_service text default null, p_source text default 'api')
returns uuid language plpgsql security definer set search_path = public as $$
declare k public.tenant_api_keys;
begin
  select * into k from public.tenant_api_keys where key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex') and revoked_at is null;
  if k.id is null then raise exception 'invalid_api_key' using errcode = '28000'; end if;
  update public.tenant_api_keys set last_used_at = now(), use_count = use_count + 1 where id = k.id;
  return public._insert_web_lead(k.tenant_id, coalesce(nullif(p_source, ''), 'api'), p_name, p_phone, p_email, p_country, p_message, p_service);
end $$;

-- ---------- call center ----------
create table public.call_agents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null, kind agent_kind not null default 'ai',
  user_id uuid references auth.users(id) on delete set null,          -- human agent
  language text not null default 'bn', voice text default 'female-bn-1',
  greeting text not null default '', instructions text not null default '',
  goal text, max_call_seconds int not null default 300, is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.call_campaigns (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null, agent_id uuid references public.call_agents(id) on delete set null,
  status campaign_status not null default 'draft',
  target text not null default 'new_leads',      -- new_leads | all_leads | clients_with_due | custom
  scheduled_at timestamptz, notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.calls (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  campaign_id uuid references public.call_campaigns(id) on delete set null,
  agent_id uuid references public.call_agents(id) on delete set null,
  lead_id uuid references public.crm_leads(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  direction call_direction not null default 'outbound', phone text not null,
  status call_status not null default 'queued',
  started_at timestamptz, duration_sec int, recording_url text, transcript text, summary text, outcome text,
  provider text, provider_call_id text unique,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.calls (tenant_id, created_at desc);
create table public.telephony_settings (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  provider text,                      -- vapi | twilio | retell | sip  (secret keys live on the server, never here)
  from_number text, status text not null default 'not_connected', business_hours text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
do $$
declare t text;
begin
  foreach t in array array['call_agents','call_campaigns','calls','telephony_settings'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %1$s_staff on public.%1$I for all using (public.is_staff(tenant_id)) with check (public.is_staff(tenant_id))', t);
    execute format('create policy %1$s_platform on public.%1$I for all using (public.is_platform_admin()) with check (public.is_platform_admin())', t);
  end loop;
end $$;

-- start a campaign: queue one call per matching contact with a phone number
create or replace function public.queue_campaign(p_campaign uuid) returns int
language plpgsql security definer set search_path = public as $$
declare c public.call_campaigns; n int := 0;
begin
  select * into c from public.call_campaigns where id = p_campaign;
  if c.id is null then raise exception 'campaign_not_found' using errcode = 'P0002'; end if;
  if not public.is_staff(c.tenant_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if c.target in ('new_leads','all_leads') then
    insert into public.calls (tenant_id, campaign_id, agent_id, lead_id, phone)
      select c.tenant_id, c.id, c.agent_id, l.id, l.phone from public.crm_leads l
      where l.tenant_id = c.tenant_id and coalesce(l.phone, '') <> '' and (c.target = 'all_leads' or l.status = 'new')
        and not exists (select 1 from public.calls x where x.campaign_id = c.id and x.lead_id = l.id);
  else
    insert into public.calls (tenant_id, campaign_id, agent_id, client_id, phone)
      select c.tenant_id, c.id, c.agent_id, cl.id, cl.phone from public.clients cl
      where cl.tenant_id = c.tenant_id and coalesce(cl.phone, '') <> ''
        and not exists (select 1 from public.calls x where x.campaign_id = c.id and x.client_id = cl.id)
        and (c.target <> 'clients_with_due' or exists (
          select 1 from public.applications a where a.client_id = cl.id and a.status = 'open'
            and a.total_fee > coalesce((select sum(p.amount) from public.client_payments p where p.application_id = a.id), 0)));
  end if;
  get diagnostics n = row_count;
  update public.call_campaigns set status = 'running' where id = c.id;
  return n;
end $$;

create or replace function public.call_stats(p_tenant uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff(p_tenant) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'today', (select count(*) from public.calls where tenant_id = p_tenant and created_at::date = (now() at time zone 'Asia/Dhaka')::date),
    'queued', (select count(*) from public.calls where tenant_id = p_tenant and status = 'queued'),
    'completed', (select count(*) from public.calls where tenant_id = p_tenant and status = 'completed'),
    'minutes', (select coalesce(sum(duration_sec), 0) / 60 from public.calls where tenant_id = p_tenant and created_at >= date_trunc('month', now())),
    'agents', (select count(*) from public.call_agents where tenant_id = p_tenant and is_active));
end $$;

-- ---------- grants ----------
revoke execute on function public.create_api_key(uuid, text), public.queue_campaign(uuid), public.call_stats(uuid), public._insert_web_lead(uuid, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_api_key(uuid, text), public.queue_campaign(uuid), public.call_stats(uuid) to authenticated;
grant execute on function public.site_public(text) to anon, authenticated;
grant execute on function public.capture_site_lead(text, text, text, text, text, text, text), public.capture_lead_with_key(text, text, text, text, text, text, text, text) to anon, authenticated;

insert into public.platform_settings (key, value) values
  ('module_services', '{"leads":"crm","clients":"crm","files":"crm","documents":"documents","payments":"erp","expenses":"erp","accounts":"erp","sub-agents":"b2b","commissions":"b2b","tasks":"staff_office","staff":"staff_office","tickets":"air_ticketing","website":"b2c_portal","integrations":"crm","activity":"crm","call-center":"ai_voice","call-agents":"ai_voice","campaigns":"ai_voice","calls":"ai_voice"}')
on conflict (key) do update set value = excluded.value;

alter publication supabase_realtime add table public.calls;
