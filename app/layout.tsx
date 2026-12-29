import type { Metadata } from "next";
import { Hind_Siliguri } from "next/font/google";
import "./globals.css";

const hind = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-hind" });

export const metadata: Metadata = {
  title: "Click Marketing Tools",
  description: "AI-powered, white-label software for visa and recruitment agencies.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <body className={`${hind.variable} font-sans antialiased bg-white text-slate-900`}>{children}</body>
    </html>
  );
}
