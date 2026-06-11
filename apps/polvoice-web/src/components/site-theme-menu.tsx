"use client";

import { useEffect, useState } from "react";

type SiteTheme = "pink-navy" | "emerald-slate" | "amber-cream" | "brown-sand";

const STORAGE_KEY = "polvoice-site-theme";

const OPTIONS: Array<{ key: SiteTheme; label: string; main: string; sub: string }> = [
  { key: "emerald-slate", label: "エメラルド × スレート", main: "#10b981", sub: "#0f172a" },
  { key: "pink-navy", label: "ピンク × ネイビー", main: "#ec4899", sub: "#312e81" },
  { key: "amber-cream", label: "アンバー × クリーム", main: "#f59e0b", sub: "#fef3c7" },
  { key: "brown-sand", label: "ブラウン × サンド", main: "#8c5b34", sub: "#ece4d7" },
];

function applyTheme(theme: SiteTheme) {
  document.documentElement.dataset.pvTheme = theme;
}

export function SiteThemeMenu({ mobile = false }: { mobile?: boolean }) {
  const [theme, setTheme] = useState<SiteTheme>("emerald-slate");

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (
        stored === "pink-navy" ||
        stored === "emerald-slate" ||
        stored === "amber-cream" ||
        stored === "brown-sand"
      ) {
        setTheme(stored);
        applyTheme(stored);
        return;
      }
    } catch {}

    applyTheme("emerald-slate");
  }, []);

  const handleChange = (nextTheme: SiteTheme) => {
    setTheme(nextTheme);
    applyTheme(nextTheme);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
    } catch {}
  };

  return (
    <div
      className={
        mobile
          ? "mt-4 border-t border-[var(--pv-border-card)] pt-4"
          : "ml-4 flex items-center gap-2"
      }
    >
      <span className={`text-xs text-[var(--pv-text-muted)] ${mobile ? "mb-2 block" : ""}`}>
        テーマ
      </span>
      <div className={mobile ? "flex flex-wrap gap-2" : "flex flex-wrap gap-2"}>
        {OPTIONS.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => handleChange(option.key)}
            aria-label={option.label}
            title={option.label}
            className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
              theme === option.key
                ? "border-[var(--pv-accent)] bg-[var(--pv-accent-soft)] text-[var(--pv-accent)]"
                : "border-[var(--pv-border-card)] text-[var(--pv-text-secondary)] hover:border-[var(--pv-border-card-hover)] hover:text-[var(--pv-text-primary)]"
            }`}
          >
            <span className="flex items-center gap-2">
              <span
                className="h-3.5 w-3.5 rounded-full border border-black/10"
                style={{ backgroundColor: option.main }}
              />
              <span
                className="h-3.5 w-3.5 rounded-full border border-black/10"
                style={{ backgroundColor: option.sub }}
              />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
