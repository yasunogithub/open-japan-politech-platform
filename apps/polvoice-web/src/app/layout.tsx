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
  { href: "/", label: "ホーム" },
  { href: "/timeline", label: "時系列" },
  { href: "/search", label: "検索" },
  { href: "/topics", label: "トピック" },
  { href: "/politicians", label: "政治家" },
  { href: "/about", label: "概要" },
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja" className={`${inter.variable} ${notoSansJP.variable}`}>
      <body className="min-h-screen bg-[linear-gradient(180deg,var(--pv-bg-primary),var(--pv-bg-secondary))] font-sans text-[var(--pv-text-primary)] antialiased transition-colors duration-200">
        <DarkNavigationBar items={NAV_ITEMS} />
        <div className="border-b border-[var(--pv-border-card)] bg-[var(--pv-accent-soft)] px-6 py-2 text-center text-xs text-[var(--pv-accent)]">
          v0.1 Preview | データソース: 国会会議録 API + 葉山町議会
        </div>
        <SmoothScrollProvider>
          <main>{children}</main>
        </SmoothScrollProvider>
        <ScrollReveal>
          <footer className="border-t border-[var(--pv-border-card)] bg-[var(--pv-nav-bg)] px-6 py-12 text-center text-sm text-[var(--pv-text-secondary)] backdrop-blur-md">
            <div className="mx-auto max-w-7xl">
              <p>国会から地方議会まで、政治家の発言を横断して検索できます。</p>
              <p className="mt-2 text-[var(--pv-text-muted)]">
                Open Japan PoliTech Platform v0.1 | AGPL-3.0-or-later
              </p>
            </div>
          </footer>
        </ScrollReveal>
      </body>
    </html>
  );
}
