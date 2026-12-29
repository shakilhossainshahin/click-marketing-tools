-- Click Marketing Tools — security helpers, RLS policies and business functions (Step 1)

-- ---------- helpers (SECURITY DEFINER so they can read memberships without recursive RLS) ----------
create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create or replace function public.current_tenant_role(tenant uuid) returns member_role
language sql stable security definer set search_path = public as $$
  select m.role from public.memberships m
  where m.tenant_id = tenant and m.user_id = auth.uid() and m.status = 'active';
$$;

create or replace function public.is_tenant_member(tenant uuid, allowed member_role[] default null) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_platform_admin() or exists (
    select 1 from public.memberships m
    where m.tenant_id = tenant and m.user_id = auth.uid() and m.status = 'active'
      and (allowed is null or m.role = any(allowed))
  );
$$;

-- true if the service is included in the tenant's live plan, or separately activated and not expired
create or replace function public.has_service(tenant uuid, service_code text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.subscriptions s
    join public.services sv on sv.code = has_service.service_code and sv.is_active
    where s.tenant_id = tenant
      and s.status in ('trialing','active','past_due','grace')
      and s.current_period_end > now()
      and s.plan_code = any(sv.included_in_plans)
  ) or exists (
    select 1 from public.service_activations a
    where a.tenant_id = tenant and a.service_code = has_service.service_code
      and a.status = 'active'
      and (a.current_period_end is null or a.current_period_end > now())
  );
$$;

-- ---------- enable RLS everywhere ----------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------- public catalogue: readable by everyone, writable by platform admins ----------
create policy plans_read    on public.plans    for select using (is_active or public.is_platform_admin());
create policy plans_admin   on public.plans    for all using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy services_read on public.services for select using (is_active or public.is_platform_admin());
create policy services_admin on public.services for all using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy plan_limits_read  on public.plan_limits for select using (true);
create policy plan_limits_admin on public.plan_limits for all using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy reserved_read on public.reserved_slugs for select using (true);
create policy reserved_admin on public.reserved_slugs for all using (public.is_platform_admin()) with check (public.is_platform_admin());

-- ---------- platform-only tables ----------
create policy platform_admins_self on public.platform_admins for select using (user_id = auth.uid() or public.is_platform_admin());
create policy coupons_admin on public.coupons for all using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy leads_admin   on public.leads   for select using (public.is_platform_admin());
-- leads are inserted by the server (service role) from the contact form; no anon insert policy.

-- ---------- tenants & membership ----------
create policy tenants_member_read on public.tenants for select using (public.is_tenant_member(id));
create policy tenants_owner_update on public.tenants for update
  using (public.is_tenant_member(id, array['tenant_owner','tenant_admin']::member_role[]))
  with check (public.is_tenant_member(id, array['tenant_owner','tenant_admin']::member_role[]));
create policy tenants_admin_all on public.tenants for all using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy profiles_self on public.profiles for all using (user_id = auth.uid() or public.is_platform_admin())
  with check (user_id = auth.uid() or public.is_platform_admin());
create policy profiles_colleagues on public.profiles for select using (
  exists (select 1 from public.memberships me join public.memberships them on them.tenant_id = me.tenant_id
          where me.user_id = auth.uid() and me.status = 'active' and them.user_id = profiles.user_id));

create policy memberships_read on public.memberships for select using (user_id = auth.uid() or public.is_tenant_member(tenant_id));
create policy memberships_manage on public.memberships for all
  using (public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin']::member_role[]))
  with check (public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin']::member_role[]));

-- ---------- generic tenant-owned tables ----------
-- read: any active member; write: staff and above (customers/sub-agents get narrower policies in their modules)
do $$
declare t text;
begin
  foreach t in array array['tenant_domains','subscriptions','service_activations','orders','payments','invoices',
                           'onboarding_progress','support_tickets','support_messages'] loop
    execute format('create policy %1$s_read on public.%1$I for select using (public.is_tenant_member(tenant_id))', t);
    execute format($p$create policy %1$s_write on public.%1$I for insert with check (public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin','staff']::member_role[]))$p$, t);
    execute format($p$create policy %1$s_update on public.%1$I for update using (public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin','staff']::member_role[])) with check (public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin','staff']::member_role[]))$p$, t);
  end loop;
end $$;
-- billing rows are only ever changed by the server after verified payments (service role bypasses RLS):
drop policy subscriptions_write on public.subscriptions;  drop policy subscriptions_update on public.subscriptions;
drop policy payments_write on public.payments;            drop policy payments_update on public.payments;
drop policy invoices_write on public.invoices;            drop policy invoices_update on public.invoices;
drop policy service_activations_update on public.service_activations;
-- internal support notes are hidden from tenants
drop policy support_messages_read on public.support_messages;
create policy support_messages_read on public.support_messages for select
  using (public.is_platform_admin() or (public.is_tenant_member(tenant_id) and not is_internal));

-- personal per-user tables
create policy notifications_own on public.notifications for select
  using (public.is_tenant_member(tenant_id) and (user_id is null or user_id = auth.uid()));
create policy notifications_mark_read on public.notifications for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy ai_conversations_own on public.ai_conversations for all
  using (user_id = auth.uid() and public.is_tenant_member(tenant_id))
  with check (user_id = auth.uid() and public.is_tenant_member(tenant_id));
create policy ai_messages_own on public.ai_messages for select using (
  exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.user_id = auth.uid()));

create policy kb_read on public.kb_articles for select using (
  (scope = 'platform' and published) or (scope = 'tenant' and public.is_tenant_member(tenant_id)));
create policy kb_tenant_write on public.kb_articles for all
  using (scope = 'tenant' and public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin']::member_role[]))
  with check (scope = 'tenant' and public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin']::member_role[]));
create policy kb_admin on public.kb_articles for all using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy audit_read on public.audit_logs for select using (
  public.is_platform_admin() or (tenant_id is not null and public.is_tenant_member(tenant_id, array['tenant_owner','tenant_admin']::member_role[])));

-- platform admins can do everything on tenant tables
do $$
declare t text;
begin
  foreach t in array array['tenant_domains','subscriptions','service_activations','orders','payments','invoices',
                           'onboarding_progress','notifications','support_tickets','support_messages','ai_conversations','ai_messages'] loop
    execute format('create policy %1$s_platform on public.%1$I for all using (public.is_platform_admin()) with check (public.is_platform_admin())', t);
  end loop;
end $$;

-- ---------- slug availability (callable by anon on the register form) ----------
create or replace function public.slug_available(candidate text) returns boolean
language sql stable security definer set search_path = public as $$
  select candidate ~ '^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$'
     and not exists (select 1 from public.reserved_slugs where slug = candidate)
     and not exists (select 1 from public.tenants where slug = candidate);
$$;

-- ---------- tenant provisioning: one transaction, idempotent per owner+slug ----------
-- Called only by the Python backend with the service role after the owner's email/phone is verified.
create or replace function public.provision_tenant(
  p_owner uuid, p_name text, p_slug text, p_email text, p_phone text,
  p_country text default 'BD', p_trial_days int default 14, p_plan text default 'starter'
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_tenant uuid;
  v_trial  boolean := coalesce(p_trial_days, 0) > 0;
  v_end    timestamptz := now() + make_interval(days => greatest(coalesce(p_trial_days,0), 30));
  v_step   text;
begin
  -- idempotency: a retried request for the same owner+slug returns the existing tenant
  select t.id into v_tenant from public.tenants t
    join public.memberships m on m.tenant_id = t.id and m.user_id = p_owner and m.role = 'tenant_owner'
   where t.slug = p_slug;
  if v_tenant is not null then return v_tenant; end if;

  if not public.slug_available(p_slug) then
    raise exception 'slug_unavailable' using errcode = 'P0001';
  end if;

  insert into public.tenants (name, slug, status, country, email, phone, trial_ends_at)
  values (p_name, p_slug, (case when v_trial then 'trial' else 'active' end)::tenant_status, p_country, p_email, p_phone,
          case when v_trial then now() + make_interval(days => p_trial_days) end)
  returning id into v_tenant;

  insert into public.memberships (tenant_id, user_id, role, status) values (v_tenant, p_owner, 'tenant_owner', 'active');

  insert into public.subscriptions (tenant_id, plan_code, billing_cycle, status, current_period_end)
  values (v_tenant, p_plan, 'monthly', (case when v_trial then 'trialing' else 'active' end)::subscription_status,
          case when v_trial then now() + make_interval(days => p_trial_days) else v_end end);

  foreach v_step in array array['profile','branding','invite_staff','install_app','choose_plan','first_lead','payment_method'] loop
    insert into public.onboarding_progress (tenant_id, step_key) values (v_tenant, v_step);
  end loop;

  insert into public.notifications (tenant_id, user_id, type, title, body, link)
  values (v_tenant, p_owner, 'welcome', 'স্বাগতম! / Welcome!', 'আপনার পোর্টাল তৈরি হয়েছে। / Your portal is ready.', '/onboarding');

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity, entity_id, after)
  values (v_tenant, p_owner, 'tenant.provisioned', 'tenant', v_tenant::text,
          jsonb_build_object('slug', p_slug, 'name', p_name, 'plan', p_plan, 'trial_days', p_trial_days));
  return v_tenant;
end $$;

revoke execute on function public.provision_tenant(uuid,text,text,text,text,text,int,text) from public, anon, authenticated;
grant execute on function public.slug_available(text) to anon, authenticated;
grant execute on function public.has_service(uuid,text), public.current_tenant_role(uuid), public.is_platform_admin() to authenticated;
