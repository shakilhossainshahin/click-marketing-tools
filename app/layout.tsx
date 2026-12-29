import type { Metadata } from "next";
import { Hind_Siliguri, Plus_Jakarta_Sans } from "next/font/google";
import { Aurora } from "@/components/fx/Aurora";
import { Effects } from "@/components/fx/Effects";
import { platformTheme, themeVars } from "@/lib/theme";
import "./globals.css";

const hind = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-hind" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jakarta" });

export const viewport = { themeColor: "#07060a", colorScheme: "dark" };

export const metadata: Metadata = {
  title: { default: "Click Marketing Tools — the all-in-one app for visa agencies", template: "%s · Click Marketing Tools" },
  description: "White-label CRM, client portal, sub-agents, visa desk, accounting and AI for visa and recruitment agencies.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" style={themeVars(platformTheme)} className={`${hind.variable} ${jakarta.variable}`}>
      <body className="font-sans antialiased">
        <Aurora />
        <Effects />
        {children}
      </body>
    </html>
  );
}
