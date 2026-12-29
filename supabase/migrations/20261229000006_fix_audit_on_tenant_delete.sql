-- Fix: deleting a whole agency cascades to its rows; the audit trigger must not log those
-- against a tenant that no longer exists (it broke tenant deletion with an FK error).
create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_tenant uuid := coalesce(new.tenant_id, old.tenant_id);
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.tenants where id = v_tenant) then
    return old;  -- part of an agency deletion: nothing to audit
  end if;
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity, entity_id, before, after)
  values (v_tenant, auth.uid(), lower(tg_op), tg_table_name, coalesce(new.id, old.id)::text,
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end, case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

-- the same applies to onboarding / ledger helpers fired by cascaded deletes
create or replace function public.on_client_payment_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.tenants where id = old.tenant_id) then
    delete from public.ledger_entries where ref_type = 'client_payment' and ref_id = old.id;
  end if;
  return old;
end $$;
create or replace function public.on_expense_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.tenants where id = old.tenant_id) then
    delete from public.ledger_entries where ref_type = 'expense' and ref_id = old.id;
  end if;
  return old;
end $$;
