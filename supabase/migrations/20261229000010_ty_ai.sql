-- TY AI: skills -> training -> bots/agents -> deployed where they work in the business
-- Run after migration 9 (supabase db push, or paste into the Supabase SQL editor).

create type ai_skill_kind as enum ('knowledge','instruction','script','faq');
create type ai_channel    as enum ('chat','voice','both');

create table public.ai_skills (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null, kind ai_skill_kind not null default 'knowledge',
  content text not null default '', tags text[] not null default '{}',
  is_active boolean not null default true,
  trained_at timestamptz, chunk_count int not null default 0,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.ai_skill_chunks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  skill_id uuid not null references public.ai_skills(id) on delete cascade,
  content text not null, embedding vector(1536),
  created_at timestamptz not null default now()
);
create index on public.ai_skill_chunks (skill_id);
create table public.ai_agents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null, role text not null default 'assistant',
  persona text not null default '', instructions text not null default '',
  language text not null default 'bn', channel ai_channel not null default 'chat',
  model text not null default 'gpt-4o-mini', voice text, temperature numeric not null default 0.4,
  skill_ids uuid[] not null default '{}',
  deployed_to text[] not null default '{}',   -- dashboard | client_portal | website_chat | voice_calls | lead_followup | collections
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.call_agents add column if not exists ai_agent_id uuid references public.ai_agents(id) on delete set null;

do $$
declare t text;
begin
  foreach t in array array['ai_skills','ai_agents'] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
  foreach t in array array['ai_skills','ai_skill_chunks','ai_agents'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %1$s_staff on public.%1$I for all using (public.is_staff(tenant_id)) with check (public.is_staff(tenant_id))', t);
    execute format('create policy %1$s_platform on public.%1$I for all using (public.is_platform_admin()) with check (public.is_platform_admin())', t);
    execute format('create policy %1$s_plan_insert on public.%1$I as restrictive for insert to authenticated with check (public.is_platform_admin() or public.can_use(tenant_id, %2$L))', t, 'ty-ai');
    execute format('create policy %1$s_plan_update on public.%1$I as restrictive for update to authenticated using (public.is_platform_admin() or public.can_use(tenant_id, %2$L))', t, 'ty-ai');
  end loop;
end $$;

update public.platform_settings set value = value || '{"ty-ai":"ai_manager"}'::jsonb where key = 'module_services';

create or replace function public.match_skill_chunks(p_tenant uuid, p_embedding vector(1536), p_skill_ids uuid[], p_count int default 6)
returns table (content text, skill_id uuid, similarity float)
language sql stable security definer set search_path = public, extensions as $$
  select c.content, c.skill_id, 1 - (c.embedding <=> p_embedding)
  from public.ai_skill_chunks c
  where c.tenant_id = p_tenant and c.embedding is not null and public.is_tenant_member(p_tenant)
    and (p_skill_ids is null or cardinality(p_skill_ids) = 0 or c.skill_id = any(p_skill_ids))
  order by c.embedding <=> p_embedding limit greatest(1, least(p_count, 20));
$$;

-- Everything the assistant needs, scoped to who is asking (staff: business snapshot; client: only their own file)
create or replace function public.ai_context(p_slug text, p_deployment text default null, p_agent uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t public.tenants; v_uid uuid := auth.uid(); v_role member_role; a public.ai_agents; v_dep text; v_snap jsonb; v_client uuid;
begin
  select * into t from public.tenants where slug = lower(p_slug);
  if t.id is null then raise exception 'tenant_not_found' using errcode = 'P0002'; end if;
  select role into v_role from public.memberships where tenant_id = t.id and user_id = v_uid and status = 'active';
  if v_role is null then raise exception 'forbidden' using errcode = '42501'; end if;
  v_dep := coalesce(p_deployment, case when v_role = 'customer' then 'client_portal' else 'dashboard' end);
  if v_role = 'customer' and v_dep <> 'client_portal' then v_dep := 'client_portal'; end if;
  if p_agent is not null and v_role <> 'customer' then select * into a from public.ai_agents where id = p_agent and tenant_id = t.id;
  else select * into a from public.ai_agents where tenant_id = t.id and is_active and v_dep = any(deployed_to) order by updated_at desc limit 1; end if;

  if v_role = 'customer' then
    select id into v_client from public.clients where tenant_id = t.id and user_id = v_uid;
    v_snap := jsonb_build_object(
      'files', (select coalesce(jsonb_agg(jsonb_build_object('file_no', file_no, 'country', destination_country, 'visa', visa_type, 'stage', stage, 'fee', total_fee)), '[]') from public.applications where client_id = v_client),
      'paid', (select coalesce(sum(amount), 0) from public.client_payments where client_id = v_client),
      'documents', (select coalesce(jsonb_agg(jsonb_build_object('type', doc_type, 'status', status)), '[]') from public.client_documents where client_id = v_client),
      'recent_updates', (select coalesce(jsonb_agg(x), '[]') from (select e.note, e.created_at from public.application_events e join public.applications ap on ap.id = e.application_id
                          where ap.client_id = v_client and e.visible_to_client order by e.created_at desc limit 5) x));
  else
    v_snap := public.dashboard_stats(t.id) || jsonb_build_object(
      'plan', (select plan_code || ' (' || status || ')' from public.subscriptions where tenant_id = t.id order by created_at desc limit 1),
      'stale_new_leads', (select count(*) from public.crm_leads where tenant_id = t.id and status = 'new' and created_at < now() - interval '3 days'),
      'documents_requested', (select count(*) from public.client_documents where tenant_id = t.id and status = 'requested'),
      'documents_to_verify', (select count(*) from public.client_documents where tenant_id = t.id and status = 'uploaded'),
      'clients_with_dues', (select coalesce(jsonb_agg(x), '[]') from (
          select c.full_name, ap2.file_no, ap2.total_fee - coalesce((select sum(p.amount) from public.client_payments p where p.application_id = ap2.id), 0) as due
          from public.applications ap2 join public.clients c on c.id = ap2.client_id
          where ap2.tenant_id = t.id and ap2.status = 'open' and ap2.total_fee > coalesce((select sum(p.amount) from public.client_payments p where p.application_id = ap2.id), 0)
          order by 3 desc limit 5) x),
      'departing_soon', (select coalesce(jsonb_agg(jsonb_build_object('file', file_no, 'date', expected_departure)), '[]') from public.applications
                         where tenant_id = t.id and expected_departure between current_date and current_date + 14),
      'tasks_overdue', (select count(*) from public.tasks where tenant_id = t.id and status <> 'done' and due_at < now()),
      'calls_queued', (select count(*) from public.calls where tenant_id = t.id and status = 'queued'),
      'ai_agents', (select count(*) from public.ai_agents where tenant_id = t.id and is_active),
      'ai_skills', (select count(*) from public.ai_skills where tenant_id = t.id and is_active));
  end if;
  return jsonb_build_object(
    'tenant', jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug), 'role', v_role, 'deployment', v_dep,
    'agent', case when a.id is null then null else jsonb_build_object('id', a.id, 'name', a.name, 'role', a.role, 'persona', a.persona,
              'instructions', a.instructions, 'language', a.language, 'model', a.model, 'temperature', a.temperature, 'skill_ids', a.skill_ids) end,
    'skills', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'kind', s.kind, 'content', left(s.content, 6000))), '[]')
               from public.ai_skills s where s.tenant_id = t.id and s.is_active and (a.id is null or cardinality(a.skill_ids) = 0 or s.id = any(a.skill_ids))),
    'snapshot', v_snap);
end $$;

grant execute on function public.ai_context(text, text, uuid), public.match_skill_chunks(uuid, vector, uuid[], int) to authenticated;
