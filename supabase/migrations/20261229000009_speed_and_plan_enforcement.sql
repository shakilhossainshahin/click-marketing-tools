-- Click Marketing Tools — faster portal pages + plan enforcement

-- Plans decide access from day one (trial = Starter features). Upgrades / add-ons unlock the rest.
update public.platform_settings set value = jsonb_set(value, '{trial_unlocks_all}', 'false'::jsonb) where key = 'billing';
insert into public.platform_settings (key, value) values ('module_services',
  '{"leads":"crm","clients":"crm","files":"crm","payments":"crm","staff":"crm","activity":"crm","integrations":"crm",
    "documents":"documents","website":"b2c_portal",
    "accounts":"erp","expenses":"erp",
    "tasks":"staff_office",
    "sub-agents":"b2b","commissions":"b2b",
    "call-center":"ai_voice","call-agents":"ai_voice","campaigns":"ai_voice","calls":"ai_voice",
    "tickets":"air_ticketing"}')
on conflict (key) do update set value = excluded.value;

-- can this agency use a module right now?
create or replace function public.can_use(p_tenant uuid, p_module text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select (s.status = 'trialing' and s.current_period_end > now()
             and coalesce((select (value->>'trial_unlocks_all')::boolean from public.platform_settings where key = 'billing'), false))
       from public.subscriptions s where s.tenant_id = p_tenant order by s.created_at desc limit 1), false)
  or coalesce(
    (select public.has_service(p_tenant, m.value ->> p_module) from public.platform_settings m where m.key = 'module_services' and m.value ? p_module),
    true);
$$;

-- Everything a portal page needs, in ONE database call: tenant branding, my role, my name,
-- plan + entitlements, locked modules (with which plans unlock them), unread notifications.
create or replace function public.portal_context(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t public.tenants; v_uid uuid := auth.uid(); v_role member_role; v_name text; s public.subscriptions;
        v_map jsonb; v_locked jsonb := '[]'; v_unlock jsonb := '{}'; k text; v_svc text; v_trial_all boolean;
begin
  select * into t from public.tenants where slug = lower(p_slug) and status <> 'cancelled';
  if t.id is null then return null; end if;
  if v_uid is not null then
    select m.role into v_role from public.memberships m where m.tenant_id = t.id and m.user_id = v_uid and m.status = 'active';
    select full_name into v_name from public.profiles where user_id = v_uid;
  end if;
  if v_role is not null and v_role in ('tenant_owner','tenant_admin','staff') then
    select * into s from public.subscriptions where tenant_id = t.id order by created_at desc limit 1;
    select coalesce((value->>'trial_unlocks_all')::boolean, false) into v_trial_all from public.platform_settings where key = 'billing';
    select value into v_map from public.platform_settings where key = 'module_services';
    if not (s.status = 'trialing' and s.current_period_end > now() and v_trial_all) then
      for k, v_svc in select key, value #>> '{}' from jsonb_each(coalesce(v_map, '{}')) loop
        if not public.has_service(t.id, v_svc) then
          v_locked := v_locked || to_jsonb(k);
          v_unlock := v_unlock || jsonb_build_object(k, jsonb_build_object('service', v_svc,
            'plans', (select to_jsonb(included_in_plans) from public.services where code = v_svc),
            'addon_price', (select monthly_price from public.services where code = v_svc and category in ('addon','module')),
            'category', (select category from public.services where code = v_svc)));
        end if;
      end loop;
    end if;
  end if;
  return jsonb_build_object(
    'tenant', jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug, 'status', t.status, 'logo_url', t.logo_url,
        'brand_primary', t.brand_primary, 'brand_secondary', t.brand_secondary, 'locale_default', t.locale_default, 'timezone', t.timezone,
        'allow_client_signup', coalesce((t.settings->>'allow_client_signup')::boolean, true)),
    'user_id', v_uid, 'role', v_role, 'user_name', v_name,
    'plan', s.plan_code, 'plan_status', s.status, 'period_end', s.current_period_end,
    'locked', v_locked, 'unlock', v_unlock,
    'unread', case when v_role is null then 0 else (select count(*) from public.notifications n where n.tenant_id = t.id and n.read_at is null
                     and (n.user_id is null or n.user_id = v_uid)) end);
end $$;
grant execute on function public.portal_context(text), public.can_use(uuid, text) to anon, authenticated;

-- Plan enforcement in the database: locked modules are read-only (existing data stays visible after a downgrade)
do $$
declare r record;
begin
  for r in select * from (values ('expenses','expenses'), ('sub_agents','sub-agents'), ('commissions','commissions'), ('tasks','tasks'),
                                 ('attendance','tasks'), ('flight_bookings','tickets'), ('call_agents','call-center'), ('call_campaigns','call-center'), ('calls','call-center')) v(tbl, module) loop
    execute format('create policy %1$s_plan_insert on public.%1$I as restrictive for insert to authenticated with check (public.is_platform_admin() or public.can_use(tenant_id, %2$L))', r.tbl, r.module);
    execute format('create policy %1$s_plan_update on public.%1$I as restrictive for update to authenticated using (public.is_platform_admin() or public.can_use(tenant_id, %2$L))', r.tbl, r.module);
  end loop;
end $$;

-- speed: indexes for the portal's most common lookups
create index if not exists notifications_unread_idx on public.notifications (tenant_id, read_at) where read_at is null;
create index if not exists applications_client_idx on public.applications (client_id);
create index if not exists client_payments_client_idx on public.client_payments (client_id);
create index if not exists client_documents_client_idx on public.client_documents (client_id);
create index if not exists clients_user_idx on public.clients (user_id) where user_id is not null;
create index if not exists crm_leads_tenant_created_idx on public.crm_leads (tenant_id, created_at desc);
create index if not exists service_activations_status_idx on public.service_activations (tenant_id, status);
create index if not exists payments_status_idx on public.payments (status) where status = 'pending';

-- online gateway webhooks (server secret key = service_role) activate through the same path as an admin approval
create or replace function public.approve_payment(p_payment uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p public.payments; o public.orders; l jsonb; v_cycle billing_cycle; v_end timestamptz; v_inv text; v_expert boolean;
begin
  if not (public.is_platform_admin() or current_user = 'service_role') then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into p from public.payments where id = p_payment;
  if p.id is null then raise exception 'payment_not_found' using errcode = 'P0002'; end if;
  if p.status = 'verified' then return; end if;
  select * into o from public.orders where id = p.order_id;
  update public.payments set status = 'verified', verified_at = now() where id = p.id;
  update public.orders set status = 'paid' where id = o.id;
  for l in select * from jsonb_array_elements(o.items) loop
    v_cycle := coalesce((l->>'cycle')::billing_cycle, 'monthly');
    v_end := now() + case when v_cycle = 'yearly' then interval '1 year' else interval '1 month' end;
    if l->>'type' = 'plan' then
      update public.subscriptions set plan_code = l->>'code', billing_cycle = v_cycle, status = 'active',
             current_period_start = now(), current_period_end = v_end, provider = 'manual', provider_ref = p.provider_txn_id
      where id = (select id from public.subscriptions where tenant_id = o.tenant_id order by created_at desc limit 1);
      update public.tenants set status = 'active' where id = o.tenant_id;
      perform public.complete_onboarding_step(o.tenant_id, 'choose_plan');
      perform public.complete_onboarding_step(o.tenant_id, 'payment_method');
    else
      select category = 'expert_service' into v_expert from public.services where code = l->>'code';
      update public.service_activations set status = case when v_expert then 'pending_review'::activation_status else 'active'::activation_status end,
             current_period_end = v_end, approved_by = case when v_expert then null else auth.uid() end, approved_at = case when v_expert then null else now() end
      where tenant_id = o.tenant_id and service_code = l->>'code' and status in ('pending_payment','pending_review');
    end if;
  end loop;
  v_inv := 'CMT-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.invoice_no_seq')::text, 5, '0');
  insert into public.invoices (tenant_id, order_id, number, issued_at, due_at, status) values (o.tenant_id, o.id, v_inv, now(), now(), 'paid');
  insert into public.notifications (tenant_id, type, title, body, link)
    values (o.tenant_id, 'payment_verified', 'পেমেন্ট যাচাই হয়েছে / Payment verified', v_inv, '/billing');
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity, entity_id) values (o.tenant_id, auth.uid(), 'payment.verified', 'payment', p.id::text);
end $$;
grant execute on function public.approve_payment(uuid) to service_role;
