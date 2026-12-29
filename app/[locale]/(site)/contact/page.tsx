import { Mail, MapPin, MessageCircle } from "lucide-react";
import { ContactForm } from "@/components/ContactForm";

export default async function Contact({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params; const bn = locale !== "en";
  return (
    <section className="section">
      <div className="container-x grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <span className="eyebrow">{bn ? "যোগাযোগ" : "Contact"}</span>
          <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl"><span className="text-gradient neon-text">{bn ? "ডেমো বা প্রশ্ন? কথা বলুন" : "Questions or a demo? Talk to us"}</span></h1>
          <p className="section-sub">{bn ? "ফর্ম পূরণ করুন, আমাদের টিম এক কর্মদিবসের মধ্যে যোগাযোগ করবে।" : "Fill in the form and our team will reach out within one working day."}</p>
          <ul className="mt-8 space-y-4 text-slate-600">
            <li className="flex items-center gap-3"><Mail className="h-5 w-5 text-brand" />hello@clickmarketingtools.com</li>
            <li className="flex items-center gap-3"><MessageCircle className="h-5 w-5 text-brand" />WhatsApp</li>
            <li className="flex items-center gap-3"><MapPin className="h-5 w-5 text-brand" />Dhaka, Bangladesh</li>
          </ul>
        </div>
        <ContactForm bn={bn} />
      </div>
    </section>
  );
}
