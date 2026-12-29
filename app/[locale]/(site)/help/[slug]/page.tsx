import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export default async function Article({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params; const bn = locale !== "en";
  const sb = await supabaseServer();
  const { data: a } = await sb.from("kb_articles").select("title_bn,title_en,body_bn,body_en").eq("scope", "platform").eq("published", true).eq("slug", slug).maybeSingle();
  if (!a) notFound();
  return (
    <section className="section">
      <div className="container-x max-w-3xl">
        <Link href={`/${locale}/help`} className="btn-ghost !py-2 text-sm"><ArrowLeft className="h-4 w-4" />{bn ? "হেল্প সেন্টার" : "Help centre"}</Link>
        <h1 className="mt-6 text-4xl font-extrabold tracking-tight">{bn ? a.title_bn : a.title_en}</h1>
        <div className="card mt-8 whitespace-pre-line p-6 leading-relaxed text-slate-700 sm:p-8">{bn ? a.body_bn : a.body_en}</div>
      </div>
    </section>
  );
}
