import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Icon } from "@/components/Icon";

/**
 * Immersive page opener: drifting glow orbs, a title that rises word by word, floating icon chips,
 * and a parallax layer that eases away as you scroll. Each page passes its own icons and hue.
 */
export function PageHero({ eyebrow, title, sub, icons = [], cta, hue = 0 }: {
  eyebrow: string; title: string; sub: string; icons?: string[]; cta?: { href: string; label: string }; hue?: number;
}) {
  const words = title.split(" ");
  const chips = [["8%", "22%", "-6deg", "0s"], ["84%", "18%", "8deg", "1.2s"], ["12%", "72%", "5deg", "2.4s"], ["88%", "70%", "-8deg", "0.6s"]];
  return (
    <section className="relative -mt-16 overflow-hidden pt-16" style={{ filter: hue ? `hue-rotate(${hue}deg)` : undefined }}>
      <div className="parallax-slow pointer-events-none absolute inset-0">
        <span className="hero-orb left-[-8%] top-[-10%] h-[420px] w-[420px] bg-brand" style={{ ["--ox" as string]: "60px", ["--oy" as string]: "40px" }} />
        <span className="hero-orb right-[-6%] top-[20%] h-[360px] w-[360px] bg-accent [animation-delay:-5s]" style={{ ["--ox" as string]: "-50px", ["--oy" as string]: "30px" }} />
        <span className="hero-orb bottom-[-30%] left-[35%] h-[380px] w-[380px] bg-brand-2 [animation-delay:-9s]" />
      </div>
      <div className="pointer-events-none absolute inset-0 hidden md:block" style={{ filter: hue ? `hue-rotate(${-hue}deg)` : undefined }}>
        {icons.slice(0, 4).map((ic, i) => (
          <span key={ic + i} className="hero-chip card absolute flex h-14 w-14 items-center justify-center !rounded-2xl text-brand"
            style={{ left: chips[i][0], top: chips[i][1], ["--r" as string]: chips[i][2], animationDelay: chips[i][3] }}>
            <Icon name={ic} className="h-6 w-6" />
          </span>
        ))}
      </div>
      <div className="container-x relative py-24 text-center sm:py-32" style={{ filter: hue ? `hue-rotate(${-hue}deg)` : undefined }}>
        <span className="eyebrow animate-fade-up">{eyebrow}</span>
        <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-extrabold leading-[1.15] tracking-tight sm:text-6xl">
          {words.map((w, i) => <span key={i} className="word text-gradient neon-text" style={{ animationDelay: `${120 + i * 70}ms` }}>{w}&nbsp;</span>)}
        </h1>
        <p className="section-sub mx-auto max-w-2xl animate-fade-up [animation-delay:350ms]">{sub}</p>
        {cta && <div className="mt-9 animate-fade-up [animation-delay:500ms]"><Link href={cta.href} className="btn-primary !px-7 !py-3.5 text-base">{cta.label}<ArrowRight className="h-4 w-4" /></Link></div>}
      </div>
    </section>
  );
}
