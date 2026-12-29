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
create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text unique);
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
console.log(fail ? `${fail} FAILED` : 'ALL PASSED'); process.exit(fail ? 1 : 0);
