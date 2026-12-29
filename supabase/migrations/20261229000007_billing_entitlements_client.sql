-- Click Marketing Tools — plans & billing, entitlements, client self-service, public contact form

create sequence if not exists public.invoice_no_seq;

insert into public.platform_settings (key, value) values
  ('billing', '{"vat_percent":0,"currency":"BDT","trial_unlocks_all":true}'),
  ('payment_instructions', '{"bkash":"01XXXXXXXXX (Merchant)","nagad":"","bank":"Bank: —, A/C: —, Branch: —","note_bn":"পেমেন্টের পর ট্রানজেকশন আইডি দিন, আমরা যাচাই করে প্ল্যান চালু করব।","note_en":"After paying, enter the transaction ID — we verify it and activate your plan."}')
on conflict (key) do nothing;

-- module -> service code (used by the app to lock modules that the plan doesn't include)
insert into public.platform_settings (key, value) values
  ('module_services', '{"leads":"crm","clients":"crm","files":"crm","documents":"documents","payments":"erp","expenses":"erp","accounts":"erp","sub-agents":"b2b","commissions":"b2b","tasks":"staff_office","staff":"staff_office","tickets":"air_ticketing"}')
on conflict (key) do nothing;

-- ---------- what this agency can use right now ----------
create or replace function public.my_entitlements(p_tenant uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s public.subscriptions; v_trial_all boolean; v_services text[];
begin
  if not public.is_tenant_member(p_tenant) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into s from public.subscriptions where tenant_id = p_tenant order by created_at desc limit 1;
  select coalesce((value->>'trial_unlocks_all')::boolean, true) into v_trial_all from public.platform_settings where key = 'billing';
  select coalesce(array_agg(code), '{}') into v_services from public.services sv where sv.is_active and public.has_service(p_tenant, sv.code);
  return jsonb_build_object(
    'plan', s.plan_code, 'status', s.status, 'cycle', s.billing_cycle,
    'period_end', s.current_period_end, 'days_left', greatest(0, ceil(extract(epoch from (s.current_period_end - now())) / 86400)),
    'all_unlocked', (s.status = 'trialing' and s.current_period_end > now() and coalesce(v_trial_all, true)),
    'services', to_jsonb(v_services),
    'pending', (select coalesce(jsonb_agg(service_code), '[]') from public.service_activations where tenant_id = p_tenant and status in ('pending_payment','pending_review')));
end $$;

-- ---------- checkout: server computes every amount from the catalogue ----------
-- p_items: [{"type":"plan","code":"growth"}, {"type":"service","code":"ai_voice"}]
create or replace function public.create_order(p_tenant uuid, p_items jsonb, p_cycle billing_cycle default 'monthly', p_coupon text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare it jsonb; v_lines jsonb := '[]'; v_sub bigint := 0; v_disc bigint := 0; v_vat int; v_tax bigint; v_total bigint;
        v_price bigint; v_name text; c public.coupons; v_order uuid; v_code text;
begin
  if not public.is_tenant_member(p_tenant, array['tenant_owner','tenant_admin']::member_role[]) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'empty_cart' using errcode = '22023'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    v_code := it->>'code';
    if it->>'type' = 'plan' then
      select case when p_cycle = 'yearly' then yearly_price else monthly_price end, name_en into v_price, v_name from public.plans where code = v_code and is_active;
    else
      select case when p_cycle = 'yearly' then yearly_price else monthly_price end, name_en into v_price, v_name from public.services where code = v_code and is_active;
    end if;
    if v_price is null then raise exception 'unknown_item %', v_code using errcode = '22023'; end if;
    v_lines := v_lines || jsonb_build_object('type', it->>'type', 'code', v_code, 'name', v_name, 'cycle', p_cycle, 'amount', v_price);
    v_sub := v_sub + v_price;
  end loop;
  if p_coupon is not null and length(trim(p_coupon)) > 0 then
    select * into c from public.coupons where upper(code) = upper(trim(p_coupon))
      and (valid_from is null or valid_from <= now()) and (valid_to is null or valid_to >= now())
      and (max_redemptions is null or times_redeemed < max_redemptions);
    if c.id is null then raise exception 'invalid_coupon' using errcode = '22023'; end if;
    v_disc := least(v_sub, coalesce(v_sub * c.percent_off / 100, c.amount_off, 0));
  end if;
  select coalesce((value->>'vat_percent')::int, 0) into v_vat from public.platform_settings where key = 'billing';
  v_tax := (v_sub - v_disc) * coalesce(v_vat, 0) / 100;
  v_total := v_sub - v_disc + v_tax;
  insert into public.orders (tenant_id, items, subtotal, discount, tax, total, currency, status, coupon_code)
    values (p_tenant, v_lines, v_sub, v_disc, v_tax, v_total, 'BDT', 'pending', nullif(upper(trim(p_coupon)), '')) returning id into v_order;
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity, entity_id, after) values (p_tenant, auth.uid(), 'order.created', 'order', v_order::text, jsonb_build_object('total', v_total, 'items', v_lines));
  return jsonb_build_object('order_id', v_order, 'items', v_lines, 'subtotal', v_sub, 'discount', v_disc, 'tax', v_tax, 'total', v_total, 'cycle', p_cycle);
end $$;

-- ---------- manual payment (bKash / Nagad / bank) awaiting verification ----------
create or replace function public.submit_manual_payment(p_order uuid, p_method text, p_reference text) returns uuid
language plpgsql security definer set search_path = public as $$
declare o public.orders; v_pay uuid;
begin
  select * into o from public.orders where id = p_order;
  if o.id is null then raise exception 'order_not_found' using errcode = 'P0002'; end if;
  if not public.is_tenant_member(o.tenant_id, array['tenant_owner','tenant_admin']::member_role[]) then raise exception 'forbidden' using errcode = '42501'; end if;
  if o.status = 'paid' then raise exception 'already_paid' using errcode = '22023'; end if;
  if coalesce(length(trim(p_reference)), 0) < 4 then raise exception 'invalid_reference' using errcode = '22023'; end if;
  insert into public.payments (tenant_id, order_id, provider, provider_txn_id, amount, currency, status, raw_payload)
    values (o.tenant_id, o.id, 'manual', upper(trim(p_method)) || ':' || trim(p_reference), o.total, o.currency, 'pending',
            jsonb_build_object('method', p_method, 'reference', trim(p_reference), 'submitted_by', auth.uid()))
    on conflict (provider_txn_id) do update set status = 'pending' returning id into v_pay;
  -- service add-ons wait for payment; expert services wait for review after payment
  insert into public.service_activations (tenant_id, service_code, status, requested_by)
    select o.tenant_id, l->>'code', 'pending_payment', auth.uid() from jsonb_array_elements(o.items) l
    where l->>'type' = 'service' and not exists (select 1 from public.service_activations a where a.tenant_id = o.tenant_id and a.service_code = l->>'code' and a.status in ('pending_payment','pending_review','active'));
  insert into public.notifications (tenant_id, type, title, body, link)
    values (o.tenant_id, 'payment_submitted', 'পেমেন্ট যাচাই হচ্ছে / Payment under review', p_method || ' · ' || trim(p_reference), '/billing');
  return v_pay;
end $$;

-- ---------- expert service request (no payment yet; specialists review first) ----------
create or replace function public.request_service(p_tenant uuid, p_service text, p_note text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_tenant_member(p_tenant, array['tenant_owner','tenant_admin']::member_role[]) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.services where code = p_service and is_active) then raise exception 'unknown_service' using errcode = '22023'; end if;
  select id into v_id from public.service_activations where tenant_id = p_tenant and service_code = p_service and status in ('pending_payment','pending_review','active');
  if v_id is not null then return v_id; end if;
  insert into public.service_activations (tenant_id, service_code, status, requested_by, notes) values (p_tenant, p_service, 'pending_review', auth.uid(), p_note) returning id into v_id;
  return v_id;
end $$;

-- ---------- platform admin: approve / reject a payment ----------
create or replace function public.approve_payment(p_payment uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p public.payments; o public.orders; l jsonb; v_cycle billing_cycle; v_end timestamptz; v_inv text; v_expert boolean;
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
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

create or replace function public.reject_payment(p_payment uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare p public.payments;
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into p from public.payments where id = p_payment;
  update public.payments set status = 'failed', raw_payload = coalesce(raw_payload, '{}') || jsonb_build_object('reject_reason', p_reason) where id = p_payment;
  update public.orders set status = 'failed' where id = p.order_id;
  insert into public.notifications (tenant_id, type, title, body, link)
    values (p.tenant_id, 'payment_rejected', 'পেমেন্ট যাচাই হয়নি / Payment not verified', coalesce(p_reason, ''), '/billing');
end $$;

create or replace function public.approve_service(p_activation uuid, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare a public.service_activations;
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.service_activations set status = case when p_approve then 'active'::activation_status else 'rejected'::activation_status end,
    approved_by = auth.uid(), approved_at = now(), rejection_reason = case when p_approve then null else p_reason end,
    current_period_end = coalesce(current_period_end, now() + interval '1 month')
  where id = p_activation returning * into a;
  insert into public.notifications (tenant_id, type, title, body, link)
    values (a.tenant_id, 'service_' || a.status, 'সার্ভিস আপডেট / Service update', a.service_code || ' · ' || a.status, '/marketplace');
end $$;

-- ---------- public contact form (anon) -> platform leads ----------
create or replace function public.submit_contact(p_name text, p_agency text, p_phone text, p_email text, p_message text, p_preferred_time text default null, p_locale text default 'bn')
returns void
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(length(trim(p_name)), 0) < 2 or (coalesce(p_phone, '') = '' and coalesce(p_email, '') = '') then raise exception 'invalid_contact' using errcode = '22023'; end if;
  if (select count(*) from public.leads where created_at > now() - interval '1 minute') > 20 then raise exception 'rate_limited' using errcode = '54000'; end if;
  insert into public.leads (name, agency, phone, email, message, preferred_time, locale)
  values (left(trim(p_name), 120), left(p_agency, 160), left(p_phone, 32), left(p_email, 200), left(p_message, 4000), left(p_preferred_time, 120), case when p_locale in ('bn','en') then p_locale else 'bn' end);
end $$;

-- ---------- platform admin dashboard numbers ----------
create or replace function public.platform_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'tenants', (select count(*) from public.tenants), 'trialing', (select count(*) from public.subscriptions where status = 'trialing'),
    'active', (select count(*) from public.subscriptions where status = 'active'),
    'pending_payments', (select count(*) from public.payments where status = 'pending'),
    'pending_services', (select count(*) from public.service_activations where status = 'pending_review'),
    'revenue_month', (select coalesce(sum(amount), 0) from public.payments where status = 'verified' and verified_at >= date_trunc('month', now())),
    'leads', (select count(*) from public.leads));
end $$;

-- ---------- clients upload their own documents: tenant-documents/<tenant_id>/<client_id>/... ----------
create policy "documents: client own read" on storage.objects for select to authenticated
  using (bucket_id = 'tenant-documents' and public.is_my_client(((storage.foldername(name))[2])::uuid));
create policy "documents: client own upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'tenant-documents' and public.is_my_client(((storage.foldername(name))[2])::uuid));
-- staff/admin of the tenant may read orders & payments (already), clients may mark their notifications read (already)

revoke execute on function public.my_entitlements(uuid), public.create_order(uuid, jsonb, billing_cycle, text), public.submit_manual_payment(uuid, text, text),
  public.request_service(uuid, text, text), public.approve_payment(uuid), public.reject_payment(uuid, text), public.approve_service(uuid, boolean, text), public.platform_stats() from public, anon;
grant execute on function public.my_entitlements(uuid), public.create_order(uuid, jsonb, billing_cycle, text), public.submit_manual_payment(uuid, text, text),
  public.request_service(uuid, text, text), public.approve_payment(uuid), public.reject_payment(uuid, text), public.approve_service(uuid, boolean, text), public.platform_stats() to authenticated;
grant execute on function public.submit_contact(text, text, text, text, text, text, text) to anon, authenticated;

