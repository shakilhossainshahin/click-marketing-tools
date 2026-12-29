import { BookOpen } from "lucide-react";
import Link from "next/link";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
/** Help centre: published platform articles straight from the database. */
export default async function Help({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; const bn = locale !== "en";
  const sb = await supabaseServer();
  const { data } = await sb.from("kb_articles").select("slug,title_bn,title_en,body_bn,body_en,tags").eq("scope", "platform").eq("published", true).order("slug");
  return (
    <section className="section">
      <div className="container-x">
        <span className="eyebrow">{bn ? "হেল্প সেন্টার" : "Help centre"}</span>
        <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl"><span className="text-gradient neon-text">{bn ? "কীভাবে করবেন" : "How-to guides"}</span></h1>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(data ?? []).map((a) => (
            <Link key={a.slug} href={`/${locale}/help/${a.slug}`} className="card card-hover reveal p-6">
              <BookOpen className="h-6 w-6 text-brand" /><h2 className="mt-4 font-bold">{bn ? a.title_bn : a.title_en}</h2>
              <p className="mt-2 line-clamp-2 text-sm text-slate-500">{bn ? a.body_bn : a.body_en}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
