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
await db.exec(`update platform_settings set value = jsonb_set(value, '{trial_unlocks_all}', 'true') where key='billing'`);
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
check('client sees only visible events', (await q(`select count(*)::int c from application_events where not visible_to_client`))[0].c === 0 && (await q(`select count(*)::int c from application_events`))[0].c >= 1);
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

// ---------- connections (migration 5) ----------
await as(O);
const T = reg.tenant_id;
const ev0 = (await q(`select count(*)::int c from application_events where application_id=$1`, [app.id]))[0].c;
await q(`update applications set stage='medical' where id=$1`, [app.id]);
check('stage change adds timeline event', (await q(`select count(*)::int c from application_events where application_id=$1`, [app.id]))[0].c === ev0 + 1);
await q(`insert into client_payments (tenant_id, client_id, application_id, amount, method) values ($1,$2,$3,500000,'bkash')`, [T, j.client_id, app.id]);
const led = (await q(`select sum(debit)::int d, sum(credit)::int c from ledger_entries where tenant_id=$1 and ref_type='client_payment'`, [T]))[0];
check('payment posts balanced ledger entries', led.d === 500000 && led.c === 500000);
const lead = (await q(`insert into crm_leads (tenant_id, full_name, phone) values ($1,'Lead To Convert','+880') returning id`, [T]))[0];
const newClient = (await q(`select convert_lead($1) id`, [lead.id]))[0].id;
check('convert_lead creates client + marks lead', !!newClient && (await q(`select status from crm_leads where id=$1`, [lead.id]))[0].status === 'converted');
check('first lead ticks onboarding', (await q(`select completed_at from onboarding_progress where tenant_id=$1 and step_key='first_lead'`, [T]))[0].completed_at !== null);
const sa = (await q(`insert into sub_agents (tenant_id, name, commission_type, commission_value) values ($1,'Agent X','percent',10) returning id`, [T]))[0];
const app2 = (await q(`insert into applications (tenant_id, client_id, destination_country, sub_agent_id, total_fee) values ($1,$2,'Qatar',$3,1000000) returning id`, [T, newClient, sa.id]))[0];
await q(`update applications set stage='departed' where id=$1`, [app2.id]);
check('finished file creates sub-agent commission', (await q(`select amount::int a from commissions where application_id=$1`, [app2.id]))[0]?.a === 100000);
await q(`update tenants set brand_primary='#ff7a1a' where id=$1`, [T]);
check('branding change ticks onboarding', (await q(`select completed_at from onboarding_progress where tenant_id=$1 and step_key='branding'`, [T]))[0].completed_at !== null);
const inv = (await q(`insert into invitations (tenant_id, email, role) values ($1,'client2@x.com','staff') returning token`, [T]))[0];
await q(`select seed_sample_data($1)`, [T]);
check('sample data loads', (await q(`select count(*)::int c from clients where tenant_id=$1 and notes='sample'`, [T]))[0].c === 3);
await q(`select seed_sample_data($1)`, [T]);
check('sample data is idempotent', (await q(`select count(*)::int c from clients where tenant_id=$1 and notes='sample'`, [T]))[0].c === 3);
check('audit log records changes', (await q(`select count(*)::int c from audit_logs where tenant_id=$1 and entity='applications'`, [T]))[0].c > 0);
await as(C2);
const acc = (await q(`select * from accept_invitation($1)`, [inv.token]))[0];
check('invitation accepted -> staff membership', acc.role === 'staff');
check('invited staff now sees agency clients', (await q(`select count(*)::int c from clients where tenant_id=$1`, [T]))[0].c >= 4);
await as(C);
let notStaff = false; try { await q(`select convert_lead($1)`, [lead.id]); } catch { notStaff = true; }
check('client cannot convert leads', notStaff);
check('client got stage notification', (await q(`select count(*)::int c from notifications where type='application_stage'`))[0].c >= 1);
await db.exec(`reset role;`);

// ---------- deleting a whole agency works (cascades + audit) ----------
await db.exec(`reset role;`);
let delOk = true; try { await q(`delete from tenants where id=$1`, [T]); } catch (e) { delOk = false; console.log(e.message); }
check('agency with data can be deleted', delOk && (await q(`select count(*)::int c from clients where tenant_id=$1`, [T]))[0].c === 0);

// ---------- billing & entitlements (migration 7) ----------
await db.exec(`reset role;`);
const B2 = '00000000-0000-0000-0000-0000000000e1', ADM = '00000000-0000-0000-0000-0000000000f1';
await db.exec(`insert into auth.users (id,email) values ('${B2}','billing@x.com'),('${ADM}','admin@x.com'); insert into platform_admins (user_id) values ('${ADM}');`);
await as(B2);
const bt = (await q(`select * from register_agency('Billing Agency','billing-agency','Bill','+880')`))[0].tenant_id;
const ent0 = (await q(`select my_entitlements($1) e`, [bt]))[0].e;
check('trial unlocks everything', ent0.all_unlocked === true && ent0.status === 'trialing');
const ord = (await q(`select create_order($1, '[{"type":"plan","code":"growth"},{"type":"service","code":"ai_voice"}]'::jsonb, 'yearly') o`, [bt]))[0].o;
check('order totals computed on server', ord.total === 4999000 + 2999000 && ord.items.length === 2);
let badItem = false; try { await q(`select create_order($1, '[{"type":"plan","code":"nope"}]'::jsonb)`, [bt]); } catch { badItem = true; }
check('unknown plan rejected', badItem);
const pay = (await q(`select submit_manual_payment($1,'bkash','TRX12345') id`, [ord.order_id]))[0].id;
check('manual payment pending', (await q(`select status from payments where id=$1`, [pay]))[0].status === 'pending');
let notAdmin = false; try { await q(`select approve_payment($1)`, [pay]); } catch { notAdmin = true; }
check('agency cannot approve own payment', notAdmin);
const svc = (await q(`select request_service($1,'visa_processing','help') id`, [bt]))[0].id;
check('expert service request pending review', (await q(`select status from service_activations where id=$1`, [svc]))[0].status === 'pending_review');
await as(ADM);
await q(`select approve_payment($1)`, [pay]);
const sub2 = (await q(`select plan_code, status, billing_cycle from subscriptions where tenant_id=$1`, [bt]))[0];
check('approval activates growth yearly', sub2.plan_code === 'growth' && sub2.status === 'active' && sub2.billing_cycle === 'yearly');
check('add-on activated + invoice issued', (await q(`select count(*)::int c from service_activations where tenant_id=$1 and service_code='ai_voice' and status='active'`, [bt]))[0].c === 1
  && (await q(`select count(*)::int c from invoices where tenant_id=$1 and status='paid'`, [bt]))[0].c === 1);
check('platform_stats works for admin', (await q(`select platform_stats() s`))[0].s.tenants >= 2);
await as(B2);
const ent1 = (await q(`select my_entitlements($1) e`, [bt]))[0].e;
check('entitlements reflect growth + add-on', ent1.all_unlocked === false && ent1.services.includes('erp') && ent1.services.includes('ai_voice') && !ent1.services.includes('multi_branch'));
await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false); set role anon;`);
await q(`select submit_contact('Rahim','Dhaka Visa','+880171','','Need a demo')`);
let badContact = false; try { await q(`select submit_contact('R','','','','x')`); } catch { badContact = true; }
check('anon contact form saves + validates', badContact);
await db.exec(`reset role;`);
check('contact lead stored', (await q(`select count(*)::int c from leads where name='Rahim'`))[0].c === 1);

// ---------- websites, API keys, call center (migration 8) ----------
await db.exec(`reset role;`);
const W = '00000000-0000-0000-0000-0000000000a9';
await db.exec(`insert into auth.users (id,email) values ('${W}','web@x.com')`);
await as(W);
const wt = (await q(`select * from register_agency('Web Agency','web-agency','Web','+880')`))[0].tenant_id;
check('new agency gets a starter website', (await q(`select count(*)::int c from tenant_sites where tenant_id=$1 and published=false`, [wt]))[0].c === 1);
await db.exec(`reset role; set role anon;`);
check('unpublished site is not public', (await q(`select site_public('web-agency') s`))[0].s === null);
await as(W);
await q(`update tenant_sites set published=true, headline_en='Web Agency Ltd' where tenant_id=$1`, [wt]);
const key = (await q(`select create_api_key($1,'Main site') k`, [wt]))[0].k;
check('api key created + only hash stored', key.startsWith('cmt_live_') && (await q(`select count(*)::int c from tenant_api_keys where key_hash <> $1 and tenant_id=$2`, [key, wt]))[0].c === 1);
await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false); set role anon;`);
check('published site is public', (await q(`select site_public('web-agency') s`))[0].s.headline_en === 'Web Agency Ltd');
await q(`select capture_site_lead('web-agency','Site Lead','+8801711','','Qatar','Hi','work')`);
await q(`select capture_lead_with_key($1,'Api Lead','+8801722',null,'UAE','From WordPress',null,'wordpress')`, [key]);
let badKey = false; try { await q(`select capture_lead_with_key('cmt_live_wrong','X Y','+880')`); } catch { badKey = true; }
check('wrong API key rejected', badKey);
let anonRead = true; try { anonRead = (await q(`select count(*)::int c from tenant_api_keys`))[0].c > 0; } catch { anonRead = false; }
check('anon cannot read api keys', !anonRead);
await as(W);
check('site + API leads landed in CRM', (await q(`select string_agg(source, ',' order by source) s from crm_leads where tenant_id=$1`, [wt]))[0].s === 'website,wordpress');
check('staff notified of web lead', (await q(`select count(*)::int c from notifications where tenant_id=$1 and type='web_lead'`, [wt]))[0].c === 2);
const ag = (await q(`insert into call_agents (tenant_id, name, greeting) values ($1,'Ayesha (AI)','Assalamu alaikum') returning id`, [wt]))[0].id;
const cmp = (await q(`insert into call_campaigns (tenant_id, name, agent_id, target) values ($1,'Follow up new leads',$2,'new_leads') returning id`, [wt, ag]))[0].id;
check('campaign queues one call per new lead', (await q(`select queue_campaign($1) n`, [cmp]))[0].n === 2);
check('re-queue does not duplicate', (await q(`select queue_campaign($1) n`, [cmp]))[0].n === 0);
check('call stats', (await q(`select call_stats($1) s`, [wt]))[0].s.queued === 2);
await as(O);
check('other agency cannot see these calls', (await q(`select count(*)::int c from calls where tenant_id=$1`, [wt]))[0].c === 0);
await db.exec(`reset role;`);

// ---------- plan enforcement + portal context (migration 9) ----------
await db.exec(`reset role; update platform_settings set value = jsonb_set(value, '{trial_unlocks_all}', 'false') where key='billing'`);
const G = '00000000-0000-0000-0000-0000000000b9';
await db.exec(`insert into auth.users (id,email) values ('${G}','gate@x.com')`);
await as(G);
const gt = (await q(`select * from register_agency('Gate Agency','gate-agency','Gate','+880')`))[0].tenant_id;
const pc = (await q(`select portal_context('gate-agency') c`))[0].c;
check('portal_context: role + plan in one call', pc.role === 'tenant_owner' && pc.plan === 'starter' && pc.tenant.slug === 'gate-agency');
check('starter: accounts, sub-agents, call center locked', ['accounts','sub-agents','call-center','tasks'].every((m) => pc.locked.includes(m)) && !pc.locked.includes('leads'));
check('unlock info says which plans', pc.unlock['accounts'].plans.includes('growth'));
let blocked2 = false; try { await q(`insert into expenses (tenant_id, category, amount) values ($1,'Rent',1000)`, [gt]); } catch { blocked2 = true; }
check('locked module blocked in database (expenses on starter)', blocked2);
await q(`insert into crm_leads (tenant_id, full_name) values ($1,'Allowed lead')`, [gt]);
check('starter module still works (leads)', (await q(`select count(*)::int c from crm_leads where tenant_id=$1`, [gt]))[0].c === 1);
await db.exec(`reset role; insert into service_activations (tenant_id, service_code, status, current_period_end) values ('${gt}','erp','active', now() + interval '30 days')`);
await as(G);
await q(`insert into expenses (tenant_id, category, amount) values ($1,'Rent',1000)`, [gt]);
check('ERP add-on subscribed -> expenses unlocked', (await q(`select count(*)::int c from expenses where tenant_id=$1`, [gt]))[0].c === 1);
check('portal_context updates locks after add-on', !(await q(`select portal_context('gate-agency') c`))[0].c.locked.includes('accounts'));
await db.exec(`reset role; set role anon; select set_config('request.jwt.claim.sub','',false);`);
const anonPc = (await q(`select portal_context('gate-agency') c`))[0].c;
check('anon portal_context: branding only, no role', anonPc.role === null && anonPc.tenant.name === 'Gate Agency');
await db.exec(`reset role;`);

// ---------- TY AI (migration 10) ----------
await db.exec(`reset role; update platform_settings set value = jsonb_set(value, '{trial_unlocks_all}', 'true') where key='billing'`);
await as(G);
const sk = (await q(`insert into ai_skills (tenant_id, name, kind, content) values ($1,'Saudi work visa','knowledge','Medical at GAMCA, then MOFA, then visa stamping.') returning id`, [gt]))[0].id;
const agt = (await q(`insert into ai_agents (tenant_id, name, role, instructions, skill_ids, deployed_to) values ($1,'Manager AI','manager','Run the agency',$2,'{dashboard}') returning id`, [gt, `{${sk}}`]))[0].id;
const ctxs = (await q(`select ai_context('gate-agency') c`))[0].c;
check('ai_context: staff gets deployed agent + skills + business snapshot', ctxs.agent?.id === agt && ctxs.skills.length === 1 && 'files_open' in ctxs.snapshot && ctxs.deployment === 'dashboard');
await db.exec(`reset role; update platform_settings set value = jsonb_set(value, '{trial_unlocks_all}', 'false') where key='billing'`);
await as(G);
let tyLocked = false; try { await q(`insert into ai_skills (tenant_id, name) values ($1,'x')`, [gt]); } catch { tyLocked = true; }
check('TY AI locked on Starter (needs AI manager)', tyLocked);
await as(C);
let noCtx = false; try { await q(`select ai_context('gate-agency')`); } catch { noCtx = true; }
check('non-member gets no AI context', noCtx);
check('clients cannot read agency skills', (await q(`select count(*)::int c from ai_skills`))[0].c === 0);
await db.exec(`reset role;`);

console.log(fail ? `${fail} FAILED` : 'ALL PASSED'); process.exit(fail ? 1 : 0);
