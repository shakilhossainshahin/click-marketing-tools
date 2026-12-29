import { getMessages } from "@/lib/i18n";

// Internal only (admin.<root>). Auth + platform_admin check arrive with Step 9.
export default function Admin() {
  const t = getMessages("en").admin;
  return (
    <main className="mx-auto max-w-2xl p-10">
      <h1 className="text-2xl font-bold">{t.title}</h1>
      <p className="mt-2 text-slate-600">{t.body}</p>
    </main>
  );
}
