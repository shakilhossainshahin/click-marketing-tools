import type { Metadata } from "next";
import { Hind_Siliguri, Plus_Jakarta_Sans } from "next/font/google";
import { Aurora } from "@/components/fx/Aurora";
import { Effects } from "@/components/fx/Effects";
import { ZoomLock } from "@/components/fx/ZoomLock";
import { platformTheme, themeVars } from "@/lib/theme";
import "./globals.css";

const hind = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-hind" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jakarta" });

export const viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover" as const, themeColor: [{ media: "(prefers-color-scheme: dark)", color: "#07060a" }, { media: "(prefers-color-scheme: light)", color: "#f7f2eb" }] };

export const metadata: Metadata = {
  title: { default: "Click Marketing Tools — the all-in-one app for visa agencies", template: "%s · Click Marketing Tools" },
  description: "White-label CRM, client portal, sub-agents, visa desk, accounting and AI for visa and recruitment agencies.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" data-theme="dark" suppressHydrationWarning style={themeVars(platformTheme)} className={`${hind.variable} ${jakarta.variable}`}>
      <head>
        {/* apply the saved theme before first paint (dark is the default) */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("cmt-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}` }} />
      </head>
      <body className="font-sans antialiased">
        <Aurora />
        <div className="scroll-progress" aria-hidden />
        <Effects />
        <ZoomLock />
        {children}
      </body>
    </html>
  );
}
