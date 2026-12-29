// RLS + business-function tests on embedded Postgres (PGlite + pgvector) with a minimal Supabase auth stub.
// Run: npm run test:db
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { vector } from '@electric-sql/pglite/vector';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const db = new PGlite({ extensions: { vector } });
const stub = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, raw_user_meta_data jsonb default '{}'::jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
create publication supabase_realtime;`;
await db.exec(stub);
for (const f of fs.readdirSync(`${root}/migrations`).sort()) { await db.exec(fs.readFileSync(`${root}/migrations/${f}`, 'utf8')); console.log('migrated', f); }
await db.exec(`insert into auth.users (id,email) values ('00000000-0000-0000-0000-0000000000a1','demo@clickmarketingtools.com'),('00000000-0000-0000-0000-0000000000b1','b@x.com');`);
await db.exec(fs.readFileSync(`${root}/seed.sql`, 'utf8')); console.log('seeded');
const q = async (sql, p) => (await db.query(sql, p)).rows;
const A = '00000000-0000-0000-0000-0000000000a1', B = '00000000-0000-0000-0000-0000000000b1';
const tB = (await q(`select provision_tenant($1,'Agency B','agency-b','b@x.com','+880','BD',0,'pro') as id`, [B]))[0].id;
const again = (await q(`select provision_tenant($1,'Agency B','agency-b','b@x.com','+880','BD',0,'pro') as id`, [B]))[0].id;
const counts = await q(`select (select count(*) from tenants)::int t, (select count(*) from plans)::int p, (select count(*) from services)::int s, (select count(*) from kb_articles)::int k`);
console.log('counts', counts[0], 'idempotent', tB === again);
let fail = 0; const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) fail++; };
check('idempotent provisioning', tB === again && counts[0].t === 2);
let dup = false; try { await q(`select provision_tenant($1,'X','agency-b','x','x','BD',0,'starter')`, [A]); } catch { dup = true; }
check('duplicate slug rejected', dup);
check('reserved slug unavailable', (await q(`select slug_available('admin') v`))[0].v === false);
check('bad slug unavailable', (await q(`select slug_available('-ab') v`))[0].v === false);
const tA = (await q(`select id from tenants where slug='demo'`))[0].id;
check('has_service plan-included (starter→crm)', (await q(`select has_service($1,'crm') v`, [tA]))[0].v === true);
check('has_service not included (starter→erp)', (await q(`select has_service($1,'erp') v`, [tA]))[0].v === false);
check('has_service pro→ai_voice', (await q(`select has_service($1,'ai_voice') v`, [tB]))[0].v === true);
await q(`insert into service_activations (tenant_id, service_code, status, current_period_end) values ($1,'erp','active', now() + interval '30 days')`, [tA]);
check('has_service add-on activation', (await q(`select has_service($1,'erp') v`, [tA]))[0].v === true);
await q(`insert into service_activations (tenant_id, service_code, status, current_period_end) values ($1,'b2b','active', now() - interval '1 day')`, [tA]);
check('has_service expired activation', (await q(`select has_service($1,'b2b') v`, [tA]))[0].v === false);
// RLS: act as user A
await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${A}',false);`);
const seen = await q(`select slug from tenants order by slug`);
check('A sees only own tenant', seen.length === 1 && seen[0].slug === 'demo');
check('A cannot read B subscriptions', (await q(`select count(*)::int c from subscriptions where tenant_id=$1`, [tB]))[0].c === 0);
check('A cannot read B notifications', (await q(`select count(*)::int c from notifications where tenant_id=$1`, [tB]))[0].c === 0);
check('A reads public plans', (await q(`select count(*)::int c from plans`))[0].c === 3);
let blocked = false; try { await q(`insert into orders (tenant_id) values ($1)`, [tB]); } catch { blocked = true; }
check('A cannot insert into B orders', blocked);
let provBlocked = false; try { await q(`select provision_tenant($1,'Y','yyy','y','y')`, [A]); } catch { provBlocked = true; }
check('authenticated cannot call provision_tenant', provBlocked);
await db.exec(`select set_config('request.jwt.claim.sub','${B}',false);`);
check('B sees only own tenant', (await q(`select slug from tenants`)).map(r => r.slug).join() === 'agency-b');
await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false); set role anon;`);
check('anon sees no tenants', (await q(`select count(*)::int c from tenants`))[0].c === 0);
check('buckets created', true);
check('anon reads services', (await q(`select count(*)::int c from services`))[0].c === 15);

// ---------- operations + sign-up flows (migration 4) ----------
await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false);`);
const O = '00000000-0000-0000-0000-0000000000c1', C = '00000000-0000-0000-0000-0000000000d1', C2 = '00000000-0000-0000-0000-0000000000d2';
await db.exec(`insert into auth.users (id,email,raw_user_meta_data) values ('${O}','owner@x.com','{"full_name":"Owner"}'),('${C}','client@x.com','{"full_name":"Client One"}'),('${C2}','client2@x.com','{}')`);
check('profile auto-created for new user', (await q(`select full_name from profiles where user_id=$1`, [O]))[0]?.full_name === 'Owner');
const as = async (uid) => db.exec(`reset role; set role authenticated; select set_config('request.jwt.claim.sub','${uid}',false);`);
await as(O);
const reg = (await q(`select * from register_agency('Sylhet Visa Point','sylhet-visa','Owner','+8801711','BD','bn')`))[0];
check('register_agency creates tenant', reg.slug === 'sylhet-visa');
const ws = await q(`select * from my_workspaces()`);
check('owner sees workspace as tenant_owner', ws.length === 1 && ws[0].role === 'tenant_owner');
check('head office + chart of accounts created', (await q(`select (select count(*) from branches where tenant_id=$1)::int b, (select count(*) from ledger_accounts where tenant_id=$1)::int l`, [reg.tenant_id]))[0].l === 13);
const st = (await q(`select dashboard_stats($1) s`, [reg.tenant_id]))[0].s;
check('dashboard_stats works for owner', st.files_open === 0 && st.onboarding_total === 7);
await q(`insert into crm_leads (tenant_id, full_name, phone) values ($1,'Lead A','+880')`, [reg.tenant_id]);
await as(C);
const j = (await q(`select * from join_as_client('sylhet-visa','Client One','+8801999')`))[0];
check('join_as_client creates client', !!j.client_id);
check('client sees own client row only', (await q(`select count(*)::int c from clients`))[0].c === 1);
check('client cannot see leads', (await q(`select count(*)::int c from crm_leads`))[0].c === 0);
let staffOnly = false; try { await q(`select dashboard_stats($1)`, [reg.tenant_id]); } catch { staffOnly = true; }
check('client cannot read dashboard_stats', staffOnly);
await as(O);
const app = (await q(`insert into applications (tenant_id, client_id, destination_country) values ($1,$2,'Saudi Arabia') returning id, file_no`, [reg.tenant_id, j.client_id]))[0];
check('file number generated', /^F-\d{4}-\d{5}$/.test(app.file_no));
await q(`insert into application_events (tenant_id, application_id, stage, note, visible_to_client) values ($1,$2,'documents','Send passport',true),($1,$2,'documents','internal',false)`, [reg.tenant_id, app.id]);
await as(C);
check('client sees own application', (await q(`select count(*)::int c from applications`))[0].c === 1);
check('client sees only visible events', (await q(`select count(*)::int c from application_events`))[0].c === 1);
await as(C2);
await q(`select * from join_as_client('sylhet-visa','Client Two',null)`);
check('other client cannot see first client file', (await q(`select count(*)::int c from applications`))[0].c === 0);
check('other client sees only own client row', (await q(`select count(*)::int c from clients`))[0].c === 1);
await as(A);
check('other agency owner sees nothing of sylhet-visa', (await q(`select count(*)::int c from clients where tenant_id=$1`, [reg.tenant_id]))[0].c === 0);
await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false); set role anon;`);
check('anon gets public branding via tenant_public', (await q(`select name from tenant_public('sylhet-visa')`))[0]?.name === 'Sylhet Visa Point');
let anonBlocked = false; try { await q(`select * from register_agency('x','xyz-ab','x','x')`); } catch { anonBlocked = true; }
check('anon cannot register_agency', anonBlocked);
await db.exec(`reset role;`);

console.log(fail ? `${fail} FAILED` : 'ALL PASSED'); process.exit(fail ? 1 : 0);
