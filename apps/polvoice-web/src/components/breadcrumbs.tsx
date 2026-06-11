import Link from "next/link";

import type { Lang } from "@/lib/i18n";
import { withLang } from "@/lib/i18n";

export interface Crumb {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items, lang = "ja" }: { items: Crumb[]; lang?: Lang }) {
  return (
    <nav aria-label={lang === "en" ? "Breadcrumb" : "パンくずリスト"} className="mb-6 text-sm">
      <ol className="flex flex-wrap items-center gap-1 text-[var(--pv-text-muted)]">
        {items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-1">
            {index > 0 && <span aria-hidden="true">/</span>}
            {item.href ? (
              <Link href={withLang(item.href, lang)} className="hover:text-[var(--pv-accent)]">
                {item.label}
              </Link>
            ) : (
              <span className="text-[var(--pv-text-secondary)]">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
