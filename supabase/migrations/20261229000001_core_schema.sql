-- Click Marketing Tools — core schema (Step 1)
-- Multi-tenant: every tenant-owned table carries tenant_id and is protected by RLS (see 0002).
-- Money is integer minor units (paisa/cents) + currency. Timestamps are UTC (timestamptz).

create extension if not exists vector;

-- ---------- enums ----------
create type tenant_status       as enum ('trial','active','past_due','read_only','suspended','cancelled');
create type member_role         as enum ('tenant_owner','tenant_admin','staff','sub_agent','customer');
create type member_status       as enum ('invited','active','disabled');
create type billing_cycle       as enum ('monthly','yearly');
create type subscription_status as enum ('trialing','active','past_due','grace','read_only','cancelled');
create type service_category    as enum ('module','addon','expert_service');
create type activation_mode     as enum ('instant','manual_review');
create type activation_status   as enum ('pending_payment','pending_review','active','rejected','suspended','cancelled');
create type order_status        as enum ('draft','pending','paid','failed','refunded','cancelled');
create type payment_provider    as enum ('sslcommerz','bkash','stripe','manual');
create type payment_status      as enum ('initiated','pending','verified','failed','refunded');
create type invoice_status      as enum ('draft','issued','paid','void');
create type ticket_status       as enum ('open','pending','resolved','closed');
create type ticket_priority     as enum ('low','normal','high','urgent');
create type kb_scope            as enum ('platform','tenant');
create type ai_role             as enum ('system','user','assistant','tool');

-- ---------- shared trigger ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

-- ---------- platform-level ----------
create table public.platform_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.reserved_slugs (slug text primary key);

create table public.tenants (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  slug            text not null unique
                  check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$'),
  status          tenant_status not null default 'trial',
  country         text not null default 'BD',
  phone           text,
  email           text,
  logo_url        text,
  brand_primary   text not null default '#1D4ED8',
  brand_secondary text not null default '#0F172A',
  timezone        text not null default 'Asia/Dhaka',
  locale_default  text not null default 'bn' check (locale_default in ('bn','en')),
  trial_ends_at   timestamptz,
  custom_domain   text unique,
  settings        jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.tenant_domains (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  domain      text not null unique,
  verified_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  full_name  text,
  phone      text,
  avatar_url text,
  locale     text not null default 'bn' check (locale in ('bn','en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.memberships (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       member_role not null,
  status     member_status not null default 'invited',
  invited_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, user_id)
);
create index on public.memberships (user_id);

-- ---------- catalogue (dynamic: pricing & menus are read from here, never hard-coded) ----------
create table public.plans (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  name_bn       text not null,
  name_en       text not null,
  monthly_price bigint not null check (monthly_price >= 0),
  yearly_price  bigint not null check (yearly_price >= 0),
  currency      char(3) not null default 'BDT',
  is_active     boolean not null default true,
  sort          int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.plan_limits (
  plan_code  text not null references public.plans(code) on update cascade on delete cascade,
  limit_key  text not null,           -- e.g. staff_seats, ai_voice_minutes, storage_mb
  limit_value bigint,                 -- null = unlimited
  primary key (plan_code, limit_key)
);

create table public.services (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null unique,
  name_bn            text not null,
  name_en            text not null,
  description_bn     text not null default '',
  description_en     text not null default '',
  category           service_category not null,
  activation_mode    activation_mode not null default 'instant',
  monthly_price      bigint not null default 0 check (monthly_price >= 0),
  yearly_price       bigint not null default 0 check (yearly_price >= 0),
  currency           char(3) not null default 'BDT',
  included_in_plans  text[] not null default '{}',
  icon               text,
  is_active          boolean not null default true,
  sort               int not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table public.coupons (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,
  percent_off     int check (percent_off between 1 and 100),
  amount_off      bigint check (amount_off > 0),
  currency        char(3) default 'BDT',
  valid_from      timestamptz,
  valid_to        timestamptz,
  max_redemptions int,
  times_redeemed  int not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check ((percent_off is null) <> (amount_off is null))
);

-- ---------- tenant-owned ----------
create table public.subscriptions (
  id                   uuid primary key default gen_random_uuid(),
  tenant_id            uuid not null references public.tenants(id) on delete cascade,
  plan_code            text not null references public.plans(code) on update cascade,
  billing_cycle        billing_cycle not null default 'monthly',
  status               subscription_status not null default 'trialing',
  current_period_start timestamptz not null default now(),
  current_period_end   timestamptz not null,
  cancel_at_period_end boolean not null default false,
  provider             payment_provider,
  provider_ref         text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index on public.subscriptions (tenant_id);

create table public.service_activations (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null references public.tenants(id) on delete cascade,
  service_code       text not null references public.services(code) on update cascade,
  status             activation_status not null default 'pending_payment',
  requested_by       uuid references auth.users(id),
  approved_by        uuid references auth.users(id),
  approved_at        timestamptz,
  rejection_reason   text,
  current_period_end timestamptz,
  notes              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index on public.service_activations (tenant_id, service_code);

create table public.orders (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  items       jsonb not null default '[]'::jsonb,
  subtotal    bigint not null default 0,
  discount    bigint not null default 0,
  tax         bigint not null default 0,
  total       bigint not null default 0,
  currency    char(3) not null default 'BDT',
  status      order_status not null default 'draft',
  coupon_code text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on public.orders (tenant_id);

create table public.payments (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id) on delete cascade,
  order_id        uuid not null references public.orders(id) on delete cascade,
  provider        payment_provider not null,
  provider_txn_id text not null unique,          -- idempotency key for webhooks
  amount          bigint not null,
  currency        char(3) not null default 'BDT',
  status          payment_status not null default 'initiated',
  raw_payload     jsonb,
  verified_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.invoices (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  order_id   uuid references public.orders(id) on delete set null,
  number     text not null unique,
  pdf_url    text,
  issued_at  timestamptz,
  due_at     timestamptz,
  status     invoice_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.onboarding_progress (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  step_key     text not null,
  completed_at timestamptz,
  completed_by uuid references auth.users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (tenant_id, step_key)
);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  user_id    uuid references auth.users(id) on delete cascade,
  type       text not null,
  title      text not null,
  body       text,
  link       text,
  read_at    timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.notifications (tenant_id, user_id);

create table public.support_tickets (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  created_by uuid references auth.users(id),
  subject    text not null,
  body       text not null,
  status     ticket_status not null default 'open',
  priority   ticket_priority not null default 'normal',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.support_messages (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  ticket_id  uuid not null references public.support_tickets(id) on delete cascade,
  author_id  uuid references auth.users(id),
  body       text not null,
  is_internal boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.kb_articles (
  id         uuid primary key default gen_random_uuid(),
  scope      kb_scope not null default 'platform',
  tenant_id  uuid references public.tenants(id) on delete cascade,
  slug       text not null,
  title_bn   text not null,
  title_en   text not null,
  body_bn    text not null default '',
  body_en    text not null default '',
  tags       text[] not null default '{}',
  embedding  vector(1536),
  published  boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((scope = 'platform' and tenant_id is null) or (scope = 'tenant' and tenant_id is not null))
);
create unique index kb_articles_scope_slug on public.kb_articles (coalesce(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), slug);

create table public.ai_conversations (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  title      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ai_messages (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenants(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role            ai_role not null,
  content         text not null default '',
  tool_calls      jsonb,
  tokens          int,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.leads (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  agency         text,
  phone          text,
  email          text,
  message        text,
  preferred_time text,
  locale         text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.audit_logs (
  id            bigint generated always as identity primary key,
  tenant_id     uuid references public.tenants(id) on delete set null,
  actor_user_id uuid,
  action        text not null,
  entity        text not null,
  entity_id     text,
  before        jsonb,
  after         jsonb,
  ip            inet,
  created_at    timestamptz not null default now()
);
create index on public.audit_logs (tenant_id, created_at desc);

-- updated_at triggers for every table that has the column
do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    where c.table_schema = 'public' and c.column_name = 'updated_at'
  loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;
