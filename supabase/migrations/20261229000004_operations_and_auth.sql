-- Click Marketing Tools — agency operations schema + sign-up / sign-in functions
-- Every table is tenant-scoped with RLS. Roles: tenant_owner / tenant_admin / staff run the agency,
-- sub_agent sees only what they brought in, customer (the agency's client) sees only their own files.

create type lead_status        as enum ('new','contacted','qualified','converted','lost');
create type service_line       as enum ('work','student','visit','residence','ticketing','other');
create type application_stage  as enum ('enquiry','documents','medical','submitted','visa','ticket','departed','completed','cancelled');
create type record_status      as enum ('open','on_hold','closed');
create type document_status    as enum ('requested','uploaded','verified','rejected');
create type payment_method     as enum ('cash','bkash','nagad','rocket','bank','card','other');
create type ledger_type        as enum ('asset','liability','equity','income','expense');
create type commission_type    as enum ('percent','fixed');
create type commission_status  as enum ('pending','approved','paid','cancelled');
create type task_status        as enum ('todo','doing','done');
create type attendance_status  as enum ('present','late','absent','leave','remote');
create type booking_status     as enum ('hold','issued','cancelled','refunded');
create type message_channel    as enum ('email','sms','whatsapp','push');

-- ---------- platform settings (dynamic site-wide config, e.g. theme, contact info) ----------
create table public.platform_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------- organisation ----------
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null, address text, phone text, is_head_office boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  email text, phone text, role member_role not null default 'staff',
  token uuid not null unique default gen_random_uuid(),
  invited_by uuid references auth.users(id), accepted_at timestamptz,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (email is not null or phone is not null)
);

-- ---------- B2B ----------
create table public.sub_agents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null, company text, phone text, email text, address text,
  commission_type commission_type not null default 'percent',
  commission_value bigint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- ---------- CRM ----------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,          -- portal login of the client
  sub_agent_id uuid references public.sub_agents(id) on delete set null,
  full_name text not null, phone text, email text,
  passport_no text, passport_expiry date, date_of_birth date, gender text, nationality text default 'Bangladeshi',
  address text, photo_path text, notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);
create index on public.clients (tenant_id, created_at desc);

create table public.crm_leads (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  sub_agent_id uuid references public.sub_agents(id) on delete set null,
  full_name text not null, phone text, email text,
  source text, interested_country text, service_line service_line,
  status lead_status not null default 'new',
  assigned_to uuid references auth.users(id),
  next_follow_up_at timestamptz, notes text,
  converted_client_id uuid references public.clients(id) on delete set null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.crm_leads (tenant_id, status, created_at desc);

-- ---------- visa desk ----------
create sequence public.application_no_seq;
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  file_no text not null default ('F-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('public.application_no_seq')::text, 5, '0')),
  service_line service_line not null default 'work',
  destination_country text not null, visa_type text, employer text, job_title text,
  stage application_stage not null default 'enquiry',
  status record_status not null default 'open',
  assigned_to uuid references auth.users(id),
  sub_agent_id uuid references public.sub_agents(id) on delete set null,
  total_fee bigint not null default 0, currency char(3) not null default 'BDT',
  expected_departure date, notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (tenant_id, file_no)
);
create index on public.applications (tenant_id, stage, status);

create table public.application_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  application_id uuid not null references public.applications(id) on delete cascade,
  stage application_stage, note text, visible_to_client boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.client_documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  application_id uuid references public.applications(id) on delete set null,
  doc_type text not null,                       -- passport, photo, nid, medical, police_clearance, offer_letter ...
  file_path text,                               -- storage: tenant-documents/<tenant_id>/...
  status document_status not null default 'requested',
  expires_at date, note text,
  uploaded_by uuid references auth.users(id), verified_by uuid references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.flight_bookings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  application_id uuid references public.applications(id) on delete set null,
  pnr text, airline text, from_airport text, to_airport text, depart_at timestamptz, return_at timestamptz,
  fare bigint not null default 0, currency char(3) not null default 'BDT',
  status booking_status not null default 'hold',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- ---------- money (agency <-> its clients) ----------
create table public.client_invoices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  application_id uuid references public.applications(id) on delete set null,
  number text not null, items jsonb not null default '[]'::jsonb,
  total bigint not null default 0, currency char(3) not null default 'BDT',
  status invoice_status not null default 'issued', due_at date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (tenant_id, number)
);
create table public.client_payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  application_id uuid references public.applications(id) on delete set null,
  invoice_id uuid references public.client_invoices(id) on delete set null,
  amount bigint not null check (amount > 0), currency char(3) not null default 'BDT',
  method payment_method not null default 'cash', reference text,
  paid_at timestamptz not null default now(), note text,
  received_by uuid references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index on public.client_payments (tenant_id, paid_at desc);

-- ---------- ERP / accounting ----------
create table public.ledger_accounts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  code text not null, name text not null, type ledger_type not null, is_system boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (tenant_id, code)
);
create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  account_id uuid not null references public.ledger_accounts(id) on delete restrict,
  entry_date date not null default current_date, description text,
  debit bigint not null default 0 check (debit >= 0), credit bigint not null default 0 check (credit >= 0),
  ref_type text, ref_id uuid, created_by uuid references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  branch_id uuid references public.branches(id) on delete set null,
  category text not null, amount bigint not null check (amount > 0), currency char(3) not null default 'BDT',
  paid_at date not null default current_date, note text, created_by uuid references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.commissions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  sub_agent_id uuid not null references public.sub_agents(id) on delete cascade,
  application_id uuid references public.applications(id) on delete set null,
  amount bigint not null default 0, currency char(3) not null default 'BDT',
  status commission_status not null default 'pending', paid_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

-- ---------- staff & office ----------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  title text not null, description text,
  assigned_to uuid references auth.users(id), related_type text, related_id uuid,
  due_at timestamptz, status task_status not null default 'todo', priority ticket_priority not null default 'normal',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  work_date date not null default current_date, check_in timestamptz, check_out timestamptz,
  status attendance_status not null default 'present', note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (tenant_id, user_id, work_date)
);

-- ---------- automation & messaging ----------
create table public.message_templates (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete cascade,      -- null = platform default
  channel message_channel not null, key text not null, subject text, body_bn text not null default '', body_en text not null default '',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.automation_rules (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null, trigger text not null, conditions jsonb not null default '{}'::jsonb, actions jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique, keys jsonb not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.otp_codes (                       -- server only (no policies): phone/email verification
  id uuid primary key default gen_random_uuid(),
  target text not null, purpose text not null, code_hash text not null,
  attempts int not null default 0, expires_at timestamptz not null, used_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.usage_counters (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  period date not null, metric text not null, value bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (tenant_id, period, metric)
);

-- updated_at triggers + RLS on every new table
do $$
declare t text;
begin
  foreach t in array array['platform_settings','branches','invitations','sub_agents','clients','crm_leads','applications','application_events',
    'client_documents','flight_bookings','client_invoices','client_payments','ledger_accounts','ledger_entries','expenses','commissions',
    'tasks','attendance','message_templates','automation_rules','push_subscriptions','otp_codes','usage_counters'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------- access helpers ----------
create or replace function public.is_staff(tenant uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_tenant_member(tenant, array['tenant_owner','tenant_admin','staff']::member_role[]);
$$;
create or replace function public.my_sub_agent_ids(tenant uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  select s.id from public.sub_agents s where s.tenant_id = tenant and s.user_id = auth.uid() and s.is_active;
$$;
create or replace function public.is_my_client(client uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.clients c where c.id = client and c.user_id = auth.uid());
$$;
create or replace function public.is_my_application(app uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.applications a join public.clients c on c.id = a.client_id
                 where a.id = app and c.user_id = auth.uid());
$$;

-- ---------- policies ----------
create policy platform_settings_read on public.platform_settings for select using (true);
create policy platform_settings_admin on public.platform_settings for all using (public.is_platform_admin()) with check (public.is_platform_admin());

-- staff run everything in their agency (+ platform admins)
do $$
declare t text;
begin
  foreach t in array array['branches','invitations','sub_agents','clients','crm_leads','applications','application_events','client_documents',
    'flight_bookings','client_invoices','client_payments','ledger_accounts','ledger_entries','expenses','commissions','tasks',
    'attendance','automation_rules','usage_counters'] loop
    execute format('create policy %1$s_staff on public.%1$I for all using (public.is_staff(tenant_id)) with check (public.is_staff(tenant_id))', t);
  end loop;
end $$;
-- branches are visible to every member (shown in headers / forms)
create policy branches_members on public.branches for select using (public.is_tenant_member(tenant_id));
-- ledger and expenses: only owners / admins may change (staff read)
drop policy ledger_entries_staff on public.ledger_entries;
create policy ledger_entries_read on public.ledger_entries for select using (public.is_staff(tenant_id));
create policy ledger_entries_write on public.ledger_entries for all
  using (public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin']::member_role[]))
  with check (public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin']::member_role[]));

-- customers (the agency's clients) see only their own records
create policy clients_self on public.clients for select using (user_id = auth.uid());
create policy clients_self_update on public.clients for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy applications_client on public.applications for select using (public.is_my_client(client_id));
create policy application_events_client on public.application_events for select using (visible_to_client and public.is_my_application(application_id));
create policy client_documents_client on public.client_documents for select using (public.is_my_client(client_id));
create policy client_documents_client_upload on public.client_documents for insert with check (public.is_my_client(client_id) and status in ('requested','uploaded'));
create policy client_documents_client_update on public.client_documents for update
  using (public.is_my_client(client_id) and status in ('requested','uploaded','rejected'))
  with check (public.is_my_client(client_id) and status in ('requested','uploaded'));
create policy client_payments_client on public.client_payments for select using (public.is_my_client(client_id));
create policy client_invoices_client on public.client_invoices for select using (public.is_my_client(client_id));
create policy flight_bookings_client on public.flight_bookings for select using (public.is_my_client(client_id));

-- sub-agents see what they brought in, and their own commissions
create policy sub_agents_self on public.sub_agents for select using (user_id = auth.uid());
create policy crm_leads_sub_agent on public.crm_leads for all
  using (sub_agent_id in (select public.my_sub_agent_ids(tenant_id)))
  with check (sub_agent_id in (select public.my_sub_agent_ids(tenant_id)));
create policy clients_sub_agent on public.clients for select using (sub_agent_id in (select public.my_sub_agent_ids(tenant_id)));
create policy applications_sub_agent on public.applications for select using (sub_agent_id in (select public.my_sub_agent_ids(tenant_id)));
create policy commissions_sub_agent on public.commissions for select using (sub_agent_id in (select public.my_sub_agent_ids(tenant_id)));

-- staff see their own attendance rows and can check in/out themselves
create policy attendance_self on public.attendance for select using (user_id = auth.uid());
create policy attendance_self_write on public.attendance for insert with check (user_id = auth.uid() and public.is_tenant_member(tenant_id));
create policy attendance_self_update on public.attendance for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- templates: platform defaults readable by members, tenant templates by staff
create policy message_templates_read on public.message_templates for select using (tenant_id is null or public.is_staff(tenant_id));
create policy message_templates_write on public.message_templates for all using (tenant_id is not null and public.is_staff(tenant_id)) with check (tenant_id is not null and public.is_staff(tenant_id));
create policy push_subscriptions_own on public.push_subscriptions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
-- otp_codes: no policies -> only the server (service role) can touch it.

-- platform admins: everything
do $$
declare t text;
begin
  foreach t in array array['branches','invitations','sub_agents','clients','crm_leads','applications','application_events','client_documents',
    'flight_bookings','client_invoices','client_payments','ledger_accounts','ledger_entries','expenses','commissions','tasks',
    'attendance','message_templates','automation_rules','push_subscriptions','usage_counters'] loop
    execute format('create policy %1$s_platform on public.%1$I for all using (public.is_platform_admin()) with check (public.is_platform_admin())', t);
  end loop;
end $$;

-- ---------- new users get a profile ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, full_name, phone, locale)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'phone',
          coalesce(nullif(new.raw_user_meta_data->>'locale', ''), 'bn'))
  on conflict (user_id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- every new tenant gets a head office + a starter chart of accounts ----------
create or replace function public.tenant_defaults() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.branches (tenant_id, name, phone, is_head_office) values (new.id, 'Head office', new.phone, true);
  insert into public.ledger_accounts (tenant_id, code, name, type, is_system) values
    (new.id, '1000', 'Cash', 'asset', true), (new.id, '1010', 'Bank', 'asset', true),
    (new.id, '1020', 'Mobile wallet (bKash/Nagad)', 'asset', true), (new.id, '1100', 'Client receivables', 'asset', true),
    (new.id, '2000', 'Sub-agent payables', 'liability', true), (new.id, '3000', 'Owner equity', 'equity', true),
    (new.id, '4000', 'Service fees', 'income', true), (new.id, '4100', 'Ticketing income', 'income', true),
    (new.id, '5000', 'Embassy & government fees', 'expense', true), (new.id, '5100', 'Medical & travel costs', 'expense', true),
    (new.id, '5200', 'Salaries', 'expense', true), (new.id, '5300', 'Office expenses', 'expense', true),
    (new.id, '5400', 'Commissions', 'expense', true);
  return new;
end $$;
create trigger tenant_defaults after insert on public.tenants for each row execute function public.tenant_defaults();

-- ---------- public branding lookup (anon-safe: only public fields) ----------
create or replace function public.tenant_public(p_slug text) returns table (
  id uuid, name text, slug text, status tenant_status, logo_url text, brand_primary text, brand_secondary text,
  locale_default text, timezone text, allow_client_signup boolean)
language sql stable security definer set search_path = public as $$
  select t.id, t.name, t.slug, t.status, t.logo_url, t.brand_primary, t.brand_secondary, t.locale_default, t.timezone,
         coalesce((t.settings->>'allow_client_signup')::boolean, true)
  from public.tenants t where t.slug = lower(p_slug) and t.status <> 'cancelled';
$$;
create or replace function public.tenant_public_by_domain(p_domain text) returns table (
  id uuid, name text, slug text, status tenant_status, logo_url text, brand_primary text, brand_secondary text,
  locale_default text, timezone text, allow_client_signup boolean)
language sql stable security definer set search_path = public as $$
  select t.id, t.name, t.slug, t.status, t.logo_url, t.brand_primary, t.brand_secondary, t.locale_default, t.timezone,
         coalesce((t.settings->>'allow_client_signup')::boolean, true)
  from public.tenant_domains d join public.tenants t on t.id = d.tenant_id
  where d.domain = lower(p_domain) and d.verified_at is not null and t.status <> 'cancelled';
$$;

-- ---------- agency sign-up: the signed-in user registers an agency and becomes its owner ----------
create or replace function public.register_agency(p_name text, p_slug text, p_full_name text, p_phone text,
                                                  p_country text default 'BD', p_locale text default 'bn')
returns table (tenant_id uuid, slug text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare v_uid uuid := auth.uid(); v_email text; v_tenant uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if coalesce(length(trim(p_name)), 0) < 2 then raise exception 'invalid_name' using errcode = '22023'; end if;
  select email into v_email from auth.users where id = v_uid;
  v_tenant := public.provision_tenant(v_uid, trim(p_name), lower(trim(p_slug)), v_email, p_phone, coalesce(p_country, 'BD'),
                                      coalesce((select (value->>'trial_days')::int from public.platform_settings where key = 'signup'), 14), 'starter');
  update public.tenants set locale_default = case when p_locale in ('bn','en') then p_locale else 'bn' end where id = v_tenant;
  insert into public.profiles (user_id, full_name, phone) values (v_uid, p_full_name, p_phone)
  on conflict (user_id) do update set full_name = coalesce(excluded.full_name, profiles.full_name), phone = coalesce(excluded.phone, profiles.phone);
  return query select v_tenant, lower(trim(p_slug));
end $$;

-- ---------- client sign-up on an agency portal: becomes a customer of that agency ----------
create or replace function public.join_as_client(p_slug text, p_full_name text, p_phone text default null)
returns table (tenant_id uuid, client_id uuid)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare v_uid uuid := auth.uid(); v_tenant uuid; v_allow boolean; v_email text; v_client uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select t.id, coalesce((t.settings->>'allow_client_signup')::boolean, true) into v_tenant, v_allow
    from public.tenants t where t.slug = lower(p_slug) and t.status not in ('suspended','cancelled');
  if v_tenant is null then raise exception 'tenant_not_found' using errcode = 'P0002'; end if;
  if not v_allow then raise exception 'signup_closed' using errcode = '42501'; end if;
  select email into v_email from auth.users where id = v_uid;
  insert into public.memberships (tenant_id, user_id, role, status) values (v_tenant, v_uid, 'customer', 'active')
    on conflict (tenant_id, user_id) do nothing;
  insert into public.clients (tenant_id, user_id, full_name, phone, email, created_by)
    values (v_tenant, v_uid, trim(p_full_name), p_phone, v_email, v_uid)
    on conflict (tenant_id, user_id) do update set full_name = excluded.full_name
    returning id into v_client;
  insert into public.profiles (user_id, full_name, phone) values (v_uid, p_full_name, p_phone)
    on conflict (user_id) do update set full_name = coalesce(profiles.full_name, excluded.full_name);
  insert into public.notifications (tenant_id, user_id, type, title, body, link)
    select v_tenant, m.user_id, 'new_client_signup', 'নতুন ক্লায়েন্ট / New client', trim(p_full_name), '/clients'
    from public.memberships m where m.tenant_id = v_tenant and m.role in ('tenant_owner','tenant_admin') and m.status = 'active';
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity, entity_id) values (v_tenant, v_uid, 'client.self_signup', 'client', v_client::text);
  return query select v_tenant, v_client;
end $$;

-- ---------- which workspaces does the signed-in user belong to ----------
create or replace function public.my_workspaces() returns table (
  tenant_id uuid, slug text, name text, role member_role, status tenant_status, logo_url text, brand_primary text)
language sql stable security definer set search_path = public as $$
  select t.id, t.slug, t.name, m.role, t.status, t.logo_url, t.brand_primary
  from public.memberships m join public.tenants t on t.id = m.tenant_id
  where m.user_id = auth.uid() and m.status = 'active' order by m.created_at;
$$;

-- ---------- dashboard numbers for staff (RLS-checked) ----------
create or replace function public.dashboard_stats(p_tenant uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_tz text;
begin
  if not public.is_staff(p_tenant) then raise exception 'forbidden' using errcode = '42501'; end if;
  select timezone into v_tz from public.tenants where id = p_tenant;
  return jsonb_build_object(
    'leads_today', (select count(*) from public.crm_leads where tenant_id = p_tenant and (created_at at time zone v_tz)::date = (now() at time zone v_tz)::date),
    'leads_open', (select count(*) from public.crm_leads where tenant_id = p_tenant and status in ('new','contacted','qualified')),
    'clients', (select count(*) from public.clients where tenant_id = p_tenant),
    'files_open', (select count(*) from public.applications where tenant_id = p_tenant and status = 'open'),
    'revenue_month', (select coalesce(sum(amount), 0) from public.client_payments where tenant_id = p_tenant and date_trunc('month', paid_at at time zone v_tz) = date_trunc('month', now() at time zone v_tz)),
    'tasks_pending', (select count(*) from public.tasks where tenant_id = p_tenant and status <> 'done'),
    'pipeline', (select coalesce(jsonb_object_agg(stage, n), '{}'::jsonb) from (select stage, count(*) n from public.applications where tenant_id = p_tenant and status = 'open' group by stage) s),
    'onboarding_done', (select count(*) from public.onboarding_progress where tenant_id = p_tenant and completed_at is not null),
    'onboarding_total', (select count(*) from public.onboarding_progress where tenant_id = p_tenant)
  );
end $$;

revoke execute on function public.register_agency(text,text,text,text,text,text), public.join_as_client(text,text,text),
  public.my_workspaces(), public.dashboard_stats(uuid) from public, anon;
grant execute on function public.register_agency(text,text,text,text,text,text), public.join_as_client(text,text,text),
  public.my_workspaces(), public.dashboard_stats(uuid), public.is_staff(uuid) to authenticated;
grant execute on function public.tenant_public(text), public.tenant_public_by_domain(text) to anon, authenticated;

-- realtime for live dashboards
alter publication supabase_realtime add table public.crm_leads, public.applications, public.tasks;

insert into public.platform_settings (key, value) values
  ('theme', '{"brand":"#2563eb","brand2":"#7c3aed","ink":"#0b1220"}'),
  ('signup', '{"trial_days":14,"agency_signup_open":true}'),
  ('contact', '{"email":"hello@clickmarketingtools.com","phone":"","address":"Dhaka, Bangladesh"}')
on conflict (key) do nothing;
