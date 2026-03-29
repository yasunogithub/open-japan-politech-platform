import { ScrollReveal, SmoothScrollProvider } from "@ojpp/ui";
import type { Metadata } from "next";
import { Inter, Noto_Sans_JP } from "next/font/google";
import "./globals.css";
import { DarkNavigationBar } from "@/components/dark-navigation-bar";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const notoSansJP = Noto_Sans_JP({ subsets: ["latin"], variable: "--font-noto-sans-jp" });

export const metadata: Metadata = {
  title: "PolVoice - 政治家の声を時系列で、検索できる",
  description:
    "国会議員から地方議員まで、政治家の発言を時系列で閲覧・検索。ベクトル検索で関連発言を横断的に探索。",
  openGraph: {
    title: "PolVoice - 政治家の声を時系列で、検索できる",
    description:
      "国会議員から地方議員まで、政治家の発言を時系列で閲覧・検索。ベクトル検索で関連発言を横断的に探索。",
    siteName: "Open Japan PoliTech Platform",
    locale: "ja_JP",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "PolVoice - 政治家の声を時系列で、検索できる",
    description:
      "国会議員から地方議員まで、政治家の発言を時系列で閲覧・検索。ベクトル検索で関連発言を横断的に探索。",
  },
};

const NAV_ITEMS = [
  { href: "/", label: "Dashboard" },
  { href: "/timeline", label: "Timeline" },
  { href: "/search", label: "Search" },
  { href: "/politicians", label: "Politicians" },
  { href: "/about", label: "About" },
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja" className={`${inter.variable} ${notoSansJP.variable}`}>
      <body className="min-h-screen bg-[#0f0f23] font-sans text-white antialiased">
        <DarkNavigationBar items={NAV_ITEMS} />
        <div className="border-b border-emerald-500/20 bg-emerald-500/5 px-6 py-2 text-center text-xs text-emerald-400/90">
          v0.1 Preview — Data sources: Kokkai API + Hayama Town Council
        </div>
        <SmoothScrollProvider>
          <main>{children}</main>
        </SmoothScrollProvider>
        <ScrollReveal>
          <footer className="border-t border-white/5 bg-[#0a0a1a] px-6 py-12 text-center text-sm text-[#8b949e]">
            <div className="mx-auto max-w-7xl">
              <p>Political statements, searchable across national and local government</p>
              <p className="mt-2 text-[#6b7280]">
                Open Japan PoliTech Platform v0.1 | AGPL-3.0-or-later
              </p>
            </div>
          </footer>
        </ScrollReveal>
      </body>
    </html>
  );
}
