import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface PolvoiceTopicDefinition {
  slug: string;
  label: string;
  aliases: string[];
  description: string;
  searchTerms: string[];
}

export interface PolvoiceTopicDraft {
  slug?: string;
  label: string;
  aliases?: string[];
  description: string;
  searchTerms?: string[];
}

const DEFAULT_DICTIONARY_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../data/polvoice-topics.json",
);

function getDictionaryPath() {
  const configured = process.env.POLVOICE_TOPIC_DICTIONARY_PATH;
  if (!configured) return DEFAULT_DICTIONARY_PATH;
  return path.isAbsolute(configured) ? configured : path.join(process.cwd(), configured);
}

function normalizeTopicDefinition(raw: unknown): PolvoiceTopicDefinition | null {
  if (!raw || typeof raw !== "object") return null;

  const candidate = raw as Record<string, unknown>;
  const slug = typeof candidate.slug === "string" ? candidate.slug.trim() : "";
  const label = typeof candidate.label === "string" ? candidate.label.trim() : "";
  const description = typeof candidate.description === "string" ? candidate.description.trim() : "";
  const aliases = Array.isArray(candidate.aliases)
    ? candidate.aliases
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
    : [];
  const searchTerms = Array.isArray(candidate.searchTerms)
    ? candidate.searchTerms
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
    : [];

  if (!slug || !label || !description) {
    return null;
  }

  return {
    slug,
    label,
    aliases: uniqueNonEmptyStrings(aliases),
    description,
    searchTerms: uniqueNonEmptyStrings([label, ...aliases, ...searchTerms]),
  };
}

function uniqueNonEmptyStrings(values: string[]) {
  return Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));
}

function slugify(label: string) {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

export async function getTopicDefinitions(): Promise<PolvoiceTopicDefinition[]> {
  const raw = await readFile(getDictionaryPath(), "utf8");
  const parsed = JSON.parse(raw) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error("Topic dictionary must be a JSON array.");
  }

  const normalized = parsed
    .map(normalizeTopicDefinition)
    .filter((topic): topic is PolvoiceTopicDefinition => topic !== null);

  const bySlug = new Map<string, PolvoiceTopicDefinition>();
  for (const topic of normalized) {
    const existing = bySlug.get(topic.slug);
    if (!existing || topic.description.length > existing.description.length) {
      bySlug.set(topic.slug, topic);
    }
  }

  const byLabel = new Map<string, PolvoiceTopicDefinition>();
  for (const topic of bySlug.values()) {
    const existing = byLabel.get(topic.label);
    if (
      !existing ||
      topic.description.length > existing.description.length ||
      topic.searchTerms.length > existing.searchTerms.length
    ) {
      byLabel.set(topic.label, topic);
    }
  }

  return Array.from(byLabel.values()).sort((a, b) => a.label.localeCompare(b.label, "ja-JP"));
}

export async function getTopicBySlug(slug: string) {
  const topics = await getTopicDefinitions();
  return topics.find((topic) => topic.slug === slug) ?? null;
}

export function getTopicsForText(text: string, topics: PolvoiceTopicDefinition[]) {
  return topics.filter((topic) =>
    [topic.label, ...topic.aliases].some((term) => text.includes(term)),
  );
}

export function normalizeTopicDraft(draft: PolvoiceTopicDraft): PolvoiceTopicDefinition {
  const label = draft.label.trim();
  const description = draft.description.trim();
  const aliases = uniqueNonEmptyStrings(draft.aliases ?? []);
  const searchTerms = uniqueNonEmptyStrings(draft.searchTerms ?? []);
  const slug = (draft.slug?.trim() || slugify(label)).toLowerCase();

  if (!label) {
    throw new Error("Label is required.");
  }
  if (!description) {
    throw new Error("Description is required.");
  }
  if (!slug) {
    throw new Error("Slug is required.");
  }

  return {
    slug,
    label,
    aliases,
    description,
    searchTerms: uniqueNonEmptyStrings([label, ...aliases, ...searchTerms]),
  };
}

export async function saveTopicDefinitions(topics: PolvoiceTopicDefinition[]) {
  const dictionaryPath = getDictionaryPath();
  await mkdir(path.dirname(dictionaryPath), { recursive: true });
  await writeFile(dictionaryPath, `${JSON.stringify(topics, null, 2)}\n`, "utf8");
}

export async function createTopicDefinition(draft: PolvoiceTopicDraft) {
  const topics = await getTopicDefinitions();
  const normalized = normalizeTopicDraft(draft);

  if (topics.some((topic) => topic.slug === normalized.slug)) {
    throw new Error(`Slug already exists: ${normalized.slug}`);
  }

  const updated = [...topics, normalized].sort((a, b) => a.label.localeCompare(b.label, "ja-JP"));
  await saveTopicDefinitions(updated);
  return normalized;
}
