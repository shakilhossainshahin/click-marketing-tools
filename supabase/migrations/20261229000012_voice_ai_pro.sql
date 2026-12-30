-- Click Marketing Tools — Voice AI pro on ElevenLabs Agents + Vonage SIP: richer agents, inbound numbers, website voice widget, call analytics.
-- Safe to run more than once.

alter table public.call_agents
  add column if not exists purpose text not null default 'receptionist',
  add column if not exists knowledge text not null default '',
  add column if not exists transfer_number text,
  add column if not exists end_message text not null default '',
  add column if not exists capture_lead boolean not null default true,
  add column if not exists use_visa_check boolean not null default true,
  add column if not exists temperature numeric not null default 0.4,
  add column if not exists el_agent_id text,
  add column if not exists el_tool_ids text[] not null default '{}';
create index if not exists call_agents_el_agent_idx on public.call_agents (el_agent_id);

alter table public.calls
  add column if not exists ended_reason text,
  add column if not exists cost numeric,
  add column if not exists ended_at timestamptz,
  add column if not exists data jsonb;

-- an earlier draft named the number column vapi_phone_number_id; keep any value under the provider-neutral name
do $ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'telephony_settings' and column_name = 'vapi_phone_number_id')
     and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'telephony_settings' and column_name = 'phone_number_id') then
    alter table public.telephony_settings rename column vapi_phone_number_id to phone_number_id;
  end if;
end $;
drop index if exists public.telephony_vapi_number_uq;
alter table public.telephony_settings
  add column if not exists phone_number_id text,
  add column if not exists inbound_agent_id uuid references public.call_agents(id) on delete set null,
  add column if not exists widget_agent_id uuid references public.call_agents(id) on delete set null,
  add column if not exists widget_enabled boolean not null default false;
create unique index if not exists telephony_phone_number_uq on public.telephony_settings (phone_number_id) where phone_number_id is not null;

-- Only the platform team connects numbers: agencies can pick agents and switch the widget, not change the line itself.
create or replace function public.telephony_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() and coalesce(auth.role(), '') <> 'service_role' then
    if tg_op = 'INSERT' then
      new.provider := null; new.from_number := null; new.phone_number_id := null; new.status := 'not_connected';
    else
      new.provider := old.provider; new.from_number := old.from_number; new.phone_number_id := old.phone_number_id; new.status := old.status;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists telephony_guard on public.telephony_settings;
create trigger telephony_guard before insert or update on public.telephony_settings for each row execute function public.telephony_guard();

-- Richer numbers for the voice dashboard (staff of the agency or platform admin).
create or replace function public.voice_stats(p_tenant uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_staff(p_tenant) or public.is_platform_admin()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'today', (select count(*) from public.calls where tenant_id = p_tenant and created_at::date = (now() at time zone 'Asia/Dhaka')::date),
    'month', (select count(*) from public.calls where tenant_id = p_tenant and created_at >= date_trunc('month', now())),
    'queued', (select count(*) from public.calls where tenant_id = p_tenant and status = 'queued'),
    'completed', (select count(*) from public.calls where tenant_id = p_tenant and status = 'completed'),
    'inbound', (select count(*) from public.calls where tenant_id = p_tenant and direction = 'inbound' and created_at >= date_trunc('month', now())),
    'leads', (select count(*) from public.calls where tenant_id = p_tenant and outcome = 'lead_captured' and created_at >= date_trunc('month', now())),
    'minutes', (select coalesce(sum(duration_sec), 0) / 60 from public.calls where tenant_id = p_tenant and created_at >= date_trunc('month', now())),
    'avg_sec', (select coalesce(round(avg(duration_sec)), 0) from public.calls where tenant_id = p_tenant and duration_sec > 0 and created_at >= date_trunc('month', now())),
    'answer_rate', (select case when count(*) = 0 then 0 else round(100.0 * count(*) filter (where status = 'completed') / count(*)) end
                    from public.calls where tenant_id = p_tenant and status <> 'queued' and created_at >= date_trunc('month', now())),
    'agents', (select count(*) from public.call_agents where tenant_id = p_tenant and is_active));
end $$;

-- Public config for the website voice widget (only when the agency switched it on). No phone numbers or secrets.
create or replace function public.voice_widget(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'tenant', jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug, 'brand', t.brand_primary),
    'agent', jsonb_build_object('id', a.id, 'name', a.name, 'purpose', a.purpose, 'language', a.language, 'voice', a.voice,
                                'greeting', a.greeting, 'instructions', a.instructions, 'goal', a.goal, 'knowledge', a.knowledge,
                                'end_message', a.end_message, 'max_call_seconds', a.max_call_seconds, 'capture_lead', a.capture_lead,
                                'use_visa_check', a.use_visa_check, 'temperature', a.temperature, 'el_agent_id', a.el_agent_id))
  from public.tenants t
  join public.telephony_settings s on s.tenant_id = t.id and s.widget_enabled
  join public.call_agents a on a.id = s.widget_agent_id and a.is_active
  where t.slug = lower(p_slug) and t.status not in ('suspended','cancelled');
$$;

revoke execute on function public.voice_stats(uuid) from public, anon;
grant execute on function public.voice_stats(uuid) to authenticated;
grant execute on function public.voice_widget(text) to anon, authenticated;
