-- Click Marketing Tools — connect the modules to each other
-- Triggers keep related data in sync automatically; RPCs do multi-table actions in one transaction.

-- ---------- helper: mark an onboarding step done ----------
create or replace function public.complete_onboarding_step(p_tenant uuid, p_step text) returns void
language sql security definer set search_path = public as $$
  update public.onboarding_progress set completed_at = coalesce(completed_at, now()), completed_by = coalesce(completed_by, auth.uid())
  where tenant_id = p_tenant and step_key = p_step and completed_at is null;
$$;

-- ---------- visa file stage change -> timeline event + client notification ----------
create or replace function public.on_application_stage() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    insert into public.application_events (tenant_id, application_id, stage, note, visible_to_client, created_by)
    values (new.tenant_id, new.id, new.stage,
            case when tg_op = 'INSERT' then 'ফাইল খোলা হয়েছে / File opened' else 'ধাপ আপডেট: ' || new.stage || ' / Stage updated: ' || new.stage end,
            true, auth.uid());
    select user_id into v_user from public.clients where id = new.client_id;
    if v_user is not null and tg_op = 'UPDATE' then
      insert into public.notifications (tenant_id, user_id, type, title, body, link)
      values (new.tenant_id, v_user, 'application_stage', 'আপনার ফাইল আপডেট হয়েছে / Your file was updated', new.file_no || ' → ' || new.stage, '/dashboard');
    end if;
  end if;
  -- finished file brought by a sub-agent -> pending commission (once)
  if new.sub_agent_id is not null and new.stage in ('departed','completed')
     and (tg_op = 'INSERT' or old.stage not in ('departed','completed'))
     and not exists (select 1 from public.commissions c where c.application_id = new.id) then
    insert into public.commissions (tenant_id, sub_agent_id, application_id, amount, currency)
    select new.tenant_id, s.id, new.id,
           case when s.commission_type = 'percent' then new.total_fee * s.commission_value / 100 else s.commission_value end, new.currency
    from public.sub_agents s where s.id = new.sub_agent_id;
  end if;
  return new;
end $$;
create trigger application_stage after insert or update of stage on public.applications
  for each row execute function public.on_application_stage();

-- ---------- client payment -> double-entry ledger (cash/bank/wallet debit, service fees credit) ----------
create or replace function public.on_client_payment() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_debit uuid; v_credit uuid; v_code text; v_name text;
begin
  v_code := case new.method when 'cash' then '1000' when 'bank' then '1010' when 'card' then '1010' when 'other' then '1000' else '1020' end;
  select id into v_debit from public.ledger_accounts where tenant_id = new.tenant_id and code = v_code;
  select id into v_credit from public.ledger_accounts where tenant_id = new.tenant_id and code = '4000';
  select full_name into v_name from public.clients where id = new.client_id;
  if v_debit is not null and v_credit is not null then
    insert into public.ledger_entries (tenant_id, account_id, entry_date, description, debit, credit, ref_type, ref_id, created_by) values
      (new.tenant_id, v_debit,  (new.paid_at at time zone 'Asia/Dhaka')::date, 'Payment from ' || coalesce(v_name, 'client'), new.amount, 0, 'client_payment', new.id, auth.uid()),
      (new.tenant_id, v_credit, (new.paid_at at time zone 'Asia/Dhaka')::date, 'Payment from ' || coalesce(v_name, 'client'), 0, new.amount, 'client_payment', new.id, auth.uid());
  end if;
  return new;
end $$;
create trigger client_payment_ledger after insert on public.client_payments for each row execute function public.on_client_payment();

create or replace function public.on_client_payment_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.ledger_entries where ref_type = 'client_payment' and ref_id = old.id;
  return old;
end $$;
create trigger client_payment_ledger_delete after delete on public.client_payments for each row execute function public.on_client_payment_delete();

-- ---------- expense -> ledger (office expense debit, cash credit) ----------
create or replace function public.on_expense() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_exp uuid; v_cash uuid;
begin
  select id into v_exp from public.ledger_accounts where tenant_id = new.tenant_id and code = '5300';
  select id into v_cash from public.ledger_accounts where tenant_id = new.tenant_id and code = '1000';
  if v_exp is not null and v_cash is not null then
    insert into public.ledger_entries (tenant_id, account_id, entry_date, description, debit, credit, ref_type, ref_id, created_by) values
      (new.tenant_id, v_exp, new.paid_at, new.category, new.amount, 0, 'expense', new.id, auth.uid()),
      (new.tenant_id, v_cash, new.paid_at, new.category, 0, new.amount, 'expense', new.id, auth.uid());
  end if;
  return new;
end $$;
create trigger expense_ledger after insert on public.expenses for each row execute function public.on_expense();
create or replace function public.on_expense_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin delete from public.ledger_entries where ref_type = 'expense' and ref_id = old.id; return old; end $$;
create trigger expense_ledger_delete after delete on public.expenses for each row execute function public.on_expense_delete();

-- ---------- document status -> client notification ----------
create or replace function public.on_document_status() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  if new.status is distinct from old.status and new.status in ('requested','verified','rejected') then
    select user_id into v_user from public.clients where id = new.client_id;
    if v_user is not null and v_user is distinct from auth.uid() then
      insert into public.notifications (tenant_id, user_id, type, title, body, link)
      values (new.tenant_id, v_user, 'document_' || new.status, 'ডকুমেন্ট / Document: ' || new.doc_type, new.status::text, '/dashboard');
    end if;
  end if;
  return new;
end $$;
create trigger document_status after update of status on public.client_documents for each row execute function public.on_document_status();

-- ---------- onboarding auto-ticks ----------
create or replace function public.on_first_lead() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public.complete_onboarding_step(new.tenant_id, 'first_lead'); return new; end $$;
create trigger first_lead after insert on public.crm_leads for each row execute function public.on_first_lead();

create or replace function public.on_tenant_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.logo_url is distinct from old.logo_url or new.brand_primary is distinct from old.brand_primary then
    perform public.complete_onboarding_step(new.id, 'branding');
  end if;
  if new.name is distinct from old.name or new.phone is distinct from old.phone or new.email is distinct from old.email then
    perform public.complete_onboarding_step(new.id, 'profile');
  end if;
  return new;
end $$;
create trigger tenant_update after update on public.tenants for each row execute function public.on_tenant_update();

create or replace function public.on_invitation() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public.complete_onboarding_step(new.tenant_id, 'invite_staff'); return new; end $$;
create trigger invitation_created after insert on public.invitations for each row execute function public.on_invitation();

-- ---------- audit trail for the main records ----------
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity, entity_id, before, after)
  values (coalesce(new.tenant_id, old.tenant_id), auth.uid(), lower(tg_op), tg_table_name, coalesce(new.id, old.id)::text,
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end, case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $$;
do $$
declare t text;
begin
  foreach t in array array['crm_leads','clients','applications','client_payments','client_documents','sub_agents','expenses'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function public.audit_row()', t);
  end loop;
end $$;

-- ---------- lead -> client (one click) ----------
create or replace function public.convert_lead(p_lead uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare l public.crm_leads; v_client uuid;
begin
  select * into l from public.crm_leads where id = p_lead;
  if l.id is null then raise exception 'lead_not_found' using errcode = 'P0002'; end if;
  if not public.is_staff(l.tenant_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if l.converted_client_id is not null then return l.converted_client_id; end if;
  insert into public.clients (tenant_id, branch_id, sub_agent_id, full_name, phone, email, notes, created_by)
  values (l.tenant_id, l.branch_id, l.sub_agent_id, l.full_name, l.phone, l.email, l.notes, auth.uid()) returning id into v_client;
  update public.crm_leads set status = 'converted', converted_client_id = v_client where id = p_lead;
  return v_client;
end $$;

-- ---------- staff invitation -> membership ----------
create or replace function public.accept_invitation(p_token uuid) returns table (tenant_id uuid, slug text, role member_role)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare i public.invitations; v_uid uuid := auth.uid(); v_email text;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into i from public.invitations where token = p_token and accepted_at is null and expires_at > now();
  if i.id is null then raise exception 'invitation_invalid' using errcode = 'P0002'; end if;
  select email into v_email from auth.users where id = v_uid;
  if i.email is not null and lower(i.email) <> lower(v_email) then raise exception 'invitation_email_mismatch' using errcode = '42501'; end if;
  insert into public.memberships (tenant_id, user_id, role, status, invited_by) values (i.tenant_id, v_uid, i.role, 'active', i.invited_by)
    on conflict (tenant_id, user_id) do update set role = excluded.role, status = 'active';
  update public.invitations set accepted_at = now() where id = i.id;
  if i.role = 'sub_agent' then
    update public.sub_agents set user_id = v_uid where tenant_id = i.tenant_id and lower(email) = lower(v_email) and user_id is null;
  end if;
  return query select t.id, t.slug, i.role from public.tenants t where t.id = i.tenant_id;
end $$;

-- invitation details for the accept page (token holders only)
create or replace function public.invitation_info(p_token uuid) returns table (tenant_name text, slug text, role member_role, email text, valid boolean)
language sql stable security definer set search_path = public as $$
  select t.name, t.slug, i.role, i.email, (i.accepted_at is null and i.expires_at > now())
  from public.invitations i join public.tenants t on t.id = i.tenant_id where i.token = p_token;
$$;

-- ---------- sample data so a new agency can see everything working ----------
create or replace function public.seed_sample_data(p_tenant uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_agent uuid; c1 uuid; c2 uuid; c3 uuid; a1 uuid; a2 uuid; a3 uuid;
begin
  if not public.is_tenant_member(p_tenant, array['tenant_owner','tenant_admin']::member_role[]) then raise exception 'forbidden' using errcode = '42501'; end if;
  if exists (select 1 from public.clients where tenant_id = p_tenant and notes = 'sample') then return; end if;
  insert into public.sub_agents (tenant_id, name, company, phone, commission_type, commission_value)
    values (p_tenant, 'Sylhet Travels', 'Sylhet Travels Ltd', '+8801711000001', 'percent', 10) returning id into v_agent;
  insert into public.clients (tenant_id, full_name, phone, passport_no, notes, created_by) values (p_tenant, 'রহিম উদ্দিন / Rahim Uddin', '+8801711000010', 'A01234567', 'sample', auth.uid()) returning id into c1;
  insert into public.clients (tenant_id, full_name, phone, passport_no, sub_agent_id, notes, created_by) values (p_tenant, 'নুসরাত জাহান / Nusrat Jahan', '+8801711000011', 'A07654321', v_agent, 'sample', auth.uid()) returning id into c2;
  insert into public.clients (tenant_id, full_name, phone, passport_no, notes, created_by) values (p_tenant, 'করিম হোসেন / Karim Hossain', '+8801711000012', 'B01122334', 'sample', auth.uid()) returning id into c3;
  insert into public.applications (tenant_id, client_id, destination_country, visa_type, employer, stage, total_fee, created_by)
    values (p_tenant, c1, 'Saudi Arabia', 'Work visa', 'Al Rajhi Construction', 'medical', 45000000, auth.uid()) returning id into a1;
  insert into public.applications (tenant_id, client_id, destination_country, visa_type, sub_agent_id, stage, total_fee, created_by)
    values (p_tenant, c2, 'Malaysia', 'Work permit', v_agent, 'visa', 38000000, auth.uid()) returning id into a2;
  insert into public.applications (tenant_id, client_id, destination_country, visa_type, stage, total_fee, created_by)
    values (p_tenant, c3, 'UAE', 'Visit visa', 'documents', 2500000, auth.uid()) returning id into a3;
  insert into public.client_documents (tenant_id, client_id, application_id, doc_type, status) values
    (p_tenant, c1, a1, 'passport', 'verified'), (p_tenant, c1, a1, 'medical', 'requested'),
    (p_tenant, c2, a2, 'passport', 'verified'), (p_tenant, c3, a3, 'photo', 'requested');
  insert into public.client_payments (tenant_id, client_id, application_id, amount, method, reference, received_by) values
    (p_tenant, c1, a1, 15000000, 'bkash', 'BK-SAMPLE-1', auth.uid()), (p_tenant, c2, a2, 20000000, 'bank', 'BANK-SAMPLE-2', auth.uid()),
    (p_tenant, c3, a3, 1000000, 'cash', null, auth.uid());
  insert into public.crm_leads (tenant_id, full_name, phone, interested_country, service_line, status, source, created_by) values
    (p_tenant, 'সাকিব হাসান / Sakib Hasan', '+8801811000020', 'Qatar', 'work', 'new', 'facebook', auth.uid()),
    (p_tenant, 'মিতু আক্তার / Mitu Akter', '+8801811000021', 'Canada', 'student', 'contacted', 'website', auth.uid()),
    (p_tenant, 'জাহিদ ইসলাম / Zahid Islam', '+8801811000022', 'Romania', 'work', 'qualified', 'referral', auth.uid());
  insert into public.tasks (tenant_id, title, related_type, related_id, due_at, priority, created_by) values
    (p_tenant, 'Collect medical report from Rahim', 'application', a1, now() + interval '2 days', 'high', auth.uid()),
    (p_tenant, 'Call Mitu about IELTS', 'lead', null, now() + interval '1 day', 'normal', auth.uid());
  insert into public.expenses (tenant_id, category, amount, note, created_by) values (p_tenant, 'Office rent', 3500000, 'sample', auth.uid());
end $$;

revoke execute on function public.convert_lead(uuid), public.accept_invitation(uuid), public.seed_sample_data(uuid), public.complete_onboarding_step(uuid, text) from public, anon;
grant execute on function public.convert_lead(uuid), public.accept_invitation(uuid), public.seed_sample_data(uuid) to authenticated;
grant execute on function public.invitation_info(uuid) to anon, authenticated;

alter publication supabase_realtime add table public.client_payments, public.client_documents, public.application_events;
