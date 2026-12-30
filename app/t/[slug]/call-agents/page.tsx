import { Bot } from "lucide-react";
import Link from "next/link";
import { PortalShell } from "@/components/portal/PortalShell";
import { TenantNotFound } from "@/components/portal/TenantNotFound";
import { UpgradeCard } from "@/components/portal/UpgradeCard";
import type { PayInfo } from "@/components/portal/Checkout";
import { VoiceStudio, type VoiceAgent, type VoiceLine } from "@/components/voice/VoiceStudio";
import { requirePortal } from "@/lib/portal";
import { readVault } from "@/lib/vault";

export const dynamic = "force-dynamic";

/** Voice AI studio (replaces the plain call-agents table): build, train, test and deploy AI phone agents. */
export default async function CallAgents({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, { staff: true });
  if (!ctx) return <TenantNotFound slug={slug} />;
  const bn = ctx.locale === "bn";
  const shell = (c: React.ReactNode) => <PortalShell tenant={ctx.tenant} base={ctx.base} role={ctx.role} userName={ctx.userName} locale={ctx.locale} active="call-center">{c}</PortalShell>;
  if (ctx.locked.has("call-agents")) {
    const { data: pay } = await ctx.sb.from("platform_settings").select("value").eq("key", "payment_instructions").maybeSingle();
    return shell(<UpgradeCard base={ctx.base} bn={bn} title={bn ? "এআই ভয়েস এজেন্ট" : "AI voice agents"} unlock={ctx.unlock["call-agents"]} tenantId={ctx.tenant.id} pay={(pay?.value ?? {}) as PayInfo} canBuy={["tenant_owner", "tenant_admin"].includes(ctx.role)} />);
  }
  const [{ data: ag }, { data: tel }, { data: ty }] = await Promise.all([
    ctx.sb.from("call_agents").select("*").eq("tenant_id", ctx.tenant.id).order("created_at", { ascending: false }),
    ctx.sb.from("telephony_settings").select("*").eq("tenant_id", ctx.tenant.id).maybeSingle(),
    ctx.sb.from("ai_agents").select("id,name").eq("tenant_id", ctx.tenant.id),
  ]);
  const agents = ((ag ?? []) as Record<string, unknown>[]).map((a) => ({
    purpose: "receptionist", knowledge: "", end_message: "", transfer_number: null, capture_lead: true, use_visa_check: true, ai_agent_id: null, goal: null,
    ...a, voice: (a.voice as string) && !String(a.voice).includes("-") ? (a.voice as string) : "EXAVITQu4vr4xnSDxMaL", temperature: Number(a.temperature ?? 0.4),
  })) as unknown as VoiceAgent[];
  const t = tel as Record<string, unknown> | null;
  const line: VoiceLine = t ? { status: String(t.status ?? "not_connected"), from_number: (t.from_number as string) ?? null, inbound_agent_id: (t.inbound_agent_id as string) ?? null, widget_agent_id: (t.widget_agent_id as string) ?? null, widget_enabled: !!t.widget_enabled } : null;
  const vault = await readVault();
  const has = (n: string) => !!(process.env[n] || vault[n]);
  const status = { calls: has("ELEVENLABS_API_KEY") && has("ELEVENLABS_PHONE_NUMBER_ID"), widget: has("ELEVENLABS_API_KEY"), webhook: !!process.env.SUPABASE_SECRET_KEY };
  return shell(
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 animate-fade-up">
        <div><p className="eyebrow"><Bot className="h-3.5 w-3.5" />Voice AI</p><h1 className="h-title mt-2">{bn ? "এআই ভয়েস এজেন্ট স্টুডিও" : "AI voice agent studio"}</h1>
          <p className="mt-1 text-sm text-slate-500">{bn ? "বাংলায় কথা বলা এআই এজেন্ট বানান, আপনার এজেন্সির তথ্য শেখান, টেস্ট করুন — তারপর ফোন ও ওয়েবসাইটে চালু করুন।" : "Build Bangla-speaking AI agents, teach them your agency, test them — then put them on your phone line and website."}</p></div>
        <div className="flex gap-2"><Link href={`${ctx.base}/call-center`} className="btn btn-ghost !py-2 text-sm">{bn ? "কল সেন্টার" : "Call center"}</Link><Link href={`${ctx.base}/calls`} className="btn btn-ghost !py-2 text-sm">{bn ? "কল লগ" : "Call log"}</Link></div>
      </div>
      <VoiceStudio tenantId={ctx.tenant.id} agency={ctx.tenant.name} agents={agents} line={line} tyAgents={(ty ?? []) as { id: string; name: string }[]} status={status} bn={bn} />
    </div>
  );
}
