export type Lang = "ja" | "en";

export function getLang(value: string | undefined | null): Lang {
  return value === "en" ? "en" : "ja";
}

export function withLang(href: string, lang: Lang): string {
  if (lang === "ja") return href;
  return href.includes("?") ? `${href}&lang=en` : `${href}?lang=en`;
}
