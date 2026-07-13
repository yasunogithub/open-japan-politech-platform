import type { Chamber } from "@ojpp/db";
import { prisma } from "@ojpp/db";
import Link from "next/link";

import { getLang } from "@/lib/i18n";

export const dynamic = "force-dynamic";

type SortKey = "latest" | "count" | "name";
type ScopeKey = "all" | "national" | "local";
type LangKey = "ja" | "en";

const HOUSE_OF_REPRESENTATIVES: Chamber = "HOUSE_OF_REPRESENTATIVES";
const HOUSE_OF_COUNCILLORS: Chamber = "HOUSE_OF_COUNCILLORS";
const LOCAL: Chamber = "LOCAL";

const COPY = {
  ja: {
    title: "政治家一覧",
    subtitle: (count: number) => `発言記録がある政治家を表示しています（${count}人）`,
    noData: "発言がある政治家はまだいません。",
    independent: "無所属",
    latest: "最新発言",
    statements: "件",
    filters: "表示条件",
    apply: "反映",
    sort: "並び順",
    scope: "区分",
    municipality: "自治体",
    municipalityAll: "すべての自治体",
    sortOptions: {
      latest: "最新発言順",
      count: "発言数順",
      name: "名前順",
    },
    scopeOptions: {
      all: "すべて",
      national: "国会議員",
      local: "地方議員",
    },
    chamber: {
      [HOUSE_OF_REPRESENTATIVES]: "衆議院",
      [HOUSE_OF_COUNCILLORS]: "参議院",
      [LOCAL]: "地方議会",
    },
    language: "表示言語",
    nationalCount: "国会議員",
    localCount: "地方議員",
  },
  en: {
    title: "Politicians",
    subtitle: (count: number) => `Showing politicians with recorded statements (${count})`,
    noData: "No politicians with statements yet.",
    independent: "Independent",
    latest: "Latest statement",
    statements: "statements",
    filters: "Filters",
    apply: "Apply",
    sort: "Sort",
    scope: "Scope",
    municipality: "Municipality",
    municipalityAll: "All municipalities",
    sortOptions: {
      latest: "Latest statement",
      count: "Most statements",
      name: "Name",
    },
    scopeOptions: {
      all: "All",
      national: "National Diet",
      local: "Local councils",
    },
    chamber: {
      [HOUSE_OF_REPRESENTATIVES]: "House of Representatives",
      [HOUSE_OF_COUNCILLORS]: "House of Councillors",
      [LOCAL]: "Local council",
    },
    language: "Language",
    nationalCount: "National Diet",
    localCount: "Local councils",
  },
} satisfies Record<
  LangKey,
  {
    title: string;
    subtitle: (count: number) => string;
    noData: string;
    independent: string;
    latest: string;
    statements: string;
    filters: string;
    apply: string;
    sort: string;
    scope: string;
    municipality: string;
    municipalityAll: string;
    sortOptions: Record<SortKey, string>;
    scopeOptions: Record<ScopeKey, string>;
    chamber: Record<Chamber, string>;
    language: string;
    nationalCount: string;
    localCount: string;
  }
>;

function buildHref({
  lang,
  sort,
  scope,
  municipality,
}: {
  lang: LangKey;
  sort: SortKey;
  scope: ScopeKey;
  municipality?: string;
}) {
  const params = new URLSearchParams();
  if (lang !== "ja") params.set("lang", lang);
  if (sort !== "latest") params.set("sort", sort);
  if (scope !== "all") params.set("scope", scope);
  if (scope === "local" && municipality) params.set("municipality", municipality);
  const query = params.toString();
  return query ? `/politicians?${query}` : "/politicians";
}

export default async function PoliticiansPage({
  searchParams,
}: {
  searchParams: Promise<{
    sort?: string;
    scope?: string;
    municipality?: string;
    lang?: string;
  }>;
}) {
  const params = await searchParams;
  const sort = (
    params.sort === "count" || params.sort === "name" ? params.sort : "latest"
  ) as SortKey;
  const municipalityParam = params.municipality?.trim() || undefined;
  const scope = (
    params.scope === "national" || params.scope === "local"
      ? params.scope
      : municipalityParam
        ? "local"
        : "all"
  ) as ScopeKey;
  const lang = getLang(params.lang) as LangKey;
  const municipality = scope === "local" ? municipalityParam : undefined;
  const copy = COPY[lang];

  const where: {
    statements: { some: { id: { not: "" } } };
    chamber?: Chamber | { in: Chamber[] };
    municipality?: string;
  } = {
    statements: { some: { id: { not: "" } } },
  };

  if (scope === "national") {
    where.chamber = { in: [HOUSE_OF_REPRESENTATIVES, HOUSE_OF_COUNCILLORS] };
  } else if (scope === "local") {
    where.chamber = LOCAL;
    if (municipality) {
      where.municipality = municipality;
    }
  }

  const [politicians, localMunicipalityRows, nationalCount, localCount] = await Promise.all([
    prisma.politician.findMany({
      where,
      include: {
        party: true,
        _count: { select: { statements: true } },
        statements: {
          select: { spokenAt: true },
          orderBy: { spokenAt: "desc" },
          take: 1,
        },
      },
    }),
    prisma.politician.findMany({
      where: {
        chamber: LOCAL,
        municipality: { not: null },
        statements: { some: {} },
      },
      distinct: ["municipality"],
      select: { municipality: true },
      orderBy: { municipality: "asc" },
    }),
    prisma.politician.count({
      where: {
        statements: { some: {} },
        chamber: { in: [HOUSE_OF_REPRESENTATIVES, HOUSE_OF_COUNCILLORS] },
      },
    }),
    prisma.politician.count({
      where: {
        statements: { some: {} },
        chamber: LOCAL,
      },
    }),
  ]);

  const municipalities = localMunicipalityRows
    .map((row) => row.municipality)
    .filter((value): value is string => Boolean(value));

  const sortedPoliticians = [...politicians].sort((left, right) => {
    if (sort === "name") {
      return left.name.localeCompare(right.name, lang === "ja" ? "ja-JP" : "en-US");
    }

    if (sort === "count") {
      if (right._count.statements !== left._count.statements) {
        return right._count.statements - left._count.statements;
      }
      return left.name.localeCompare(right.name, lang === "ja" ? "ja-JP" : "en-US");
    }

    const leftLatest = left.statements[0]?.spokenAt?.getTime() ?? 0;
    const rightLatest = right.statements[0]?.spokenAt?.getTime() ?? 0;
    if (rightLatest !== leftLatest) {
      return rightLatest - leftLatest;
    }
    if (right._count.statements !== left._count.statements) {
      return right._count.statements - left._count.statements;
    }
    return left.name.localeCompare(right.name, lang === "ja" ? "ja-JP" : "en-US");
  });

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--pv-text-primary)]">{copy.title}</h1>
          <p className="mt-2 text-sm text-[var(--pv-text-secondary)]">
            {copy.subtitle(sortedPoliticians.length)}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-[var(--pv-text-muted)]">{copy.language}</span>
          {(["ja", "en"] as const).map((option) => (
            <Link
              key={option}
              href={buildHref({ lang: option, sort, scope, municipality })}
              className={`rounded border px-3 py-2 transition-colors ${
                lang === option
                  ? "border-[var(--pv-border-card-hover)] bg-[var(--pv-accent-soft)] text-[var(--pv-accent-light)]"
                  : "border-[var(--pv-border-card)] text-[var(--pv-text-secondary)] hover:border-[var(--pv-border-card-hover)] hover:text-[var(--pv-text-primary)]"
              }`}
            >
              {option.toUpperCase()}
            </Link>
          ))}
        </div>
      </div>

      <div className="mb-6 grid gap-3 md:grid-cols-2">
        <Link
          href={buildHref({ lang, sort, scope: "national" })}
          className={`rounded-xl border p-4 transition-colors ${
            scope === "national"
              ? "border-[var(--pv-border-card-hover)] bg-[var(--pv-accent-soft)]"
              : "border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] hover:border-[var(--pv-border-card-hover)]"
          }`}
        >
          <div className="text-xs text-[var(--pv-text-muted)]">{copy.nationalCount}</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--pv-text-primary)]">
            {nationalCount.toLocaleString()}
          </div>
        </Link>
        <Link
          href={buildHref({ lang, sort, scope: "local" })}
          className={`rounded-xl border p-4 transition-colors ${
            scope === "local"
              ? "border-[var(--pv-border-card-hover)] bg-[var(--pv-accent-soft)]"
              : "border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] hover:border-[var(--pv-border-card-hover)]"
          }`}
        >
          <div className="text-xs text-[var(--pv-text-muted)]">{copy.localCount}</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--pv-text-primary)]">
            {localCount.toLocaleString()}
          </div>
        </Link>
      </div>

      <form
        method="get"
        className="mb-6 rounded-xl border border-[var(--pv-border-card)] bg-[var(--pv-bg-card)] p-4"
      >
        <div className="mb-3 text-sm font-medium text-[var(--pv-text-primary)]">{copy.filters}</div>
        <input type="hidden" name="lang" value={lang} />
        <div className="grid gap-3 md:grid-cols-4">
          <label className="space-y-2 text-sm">
            <span className="block text-[var(--pv-text-secondary)]">{copy.scope}</span>
            <select
              name="scope"
              defaultValue={scope}
              className="w-full rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-secondary)] px-3 py-2 text-[var(--pv-text-primary)] outline-none focus:border-[var(--pv-border-card-hover)]"
            >
              {(["all", "national", "local"] as const).map((option) => (
                <option key={option} value={option}>
                  {copy.scopeOptions[option]}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2 text-sm">
            <span className="block text-[var(--pv-text-secondary)]">{copy.sort}</span>
            <select
              name="sort"
              defaultValue={sort}
              className="w-full rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-secondary)] px-3 py-2 text-[var(--pv-text-primary)] outline-none focus:border-[var(--pv-border-card-hover)]"
            >
              {(["latest", "count", "name"] as const).map((option) => (
                <option key={option} value={option}>
                  {copy.sortOptions[option]}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2 text-sm md:col-span-2">
            <span className="block text-[var(--pv-text-secondary)]">{copy.municipality}</span>
            <select
              name="municipality"
              defaultValue={municipality ?? ""}
              className="w-full rounded-lg border border-[var(--pv-border-card)] bg-[var(--pv-bg-secondary)] px-3 py-2 text-[var(--pv-text-primary)] outline-none focus:border-[var(--pv-border-card-hover)]"
            >
              <option value="">{copy.municipalityAll}</option>
              {municipalities.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 flex gap-3">
          <button
            type="submit"
            className="rounded-lg pv-accent-button px-4 py-2 text-sm font-medium text-[var(--pv-text-primary)] transition-colors "
          >
            {copy.apply}
          </button>
          <Link
            href={buildHref({ lang, sort: "latest", scope: "all" })}
            className="rounded-lg border border-[var(--pv-border-card)] px-4 py-2 text-sm text-[var(--pv-text-secondary)] transition-colors hover:border-[var(--pv-border-card-hover)] hover:text-[var(--pv-text-primary)]"
          >
            Reset
          </Link>
        </div>
      </form>

      {sortedPoliticians.length === 0 ? (
        <p className="text-[var(--pv-text-muted)]">{copy.noData}</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sortedPoliticians.map((politician) => (
            <Link
              key={politician.id}
              href={`/politicians/${politician.id}`}
              className="pv-card pv-card-hover rounded-lg p-4"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--pv-accent-soft)] text-sm text-[var(--pv-accent)]">
                  {politician.name.charAt(0)}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-medium text-[var(--pv-text-primary)]">
                    {politician.name}
                  </div>
                  <div className="text-xs text-[var(--pv-text-muted)]">
                    {politician.party?.shortName ?? politician.party?.name ?? copy.independent}
                    {politician.chamber && <> | {copy.chamber[politician.chamber]}</>}
                    {politician.municipality && <> | {politician.municipality}</>}
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-3 text-xs">
                <span className="text-[var(--pv-text-muted)]">
                  {copy.latest}:{" "}
                  {politician.statements[0]
                    ? new Date(politician.statements[0].spokenAt).toLocaleDateString(
                        lang === "ja" ? "ja-JP" : "en-US",
                      )
                    : "-"}
                </span>
                <span className="text-sm text-[var(--pv-accent)]">
                  {politician._count.statements.toLocaleString()} {copy.statements}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
