export const dynamic = "force-dynamic";

import { handleApiError, jsonResponse } from "@ojpp/api";
import { prisma } from "@ojpp/db";
import type { NextRequest } from "next/server";

import { sanitizeStatementContent } from "@/lib/sanitize-statement-content";

// In-memory embedding cache for vector search
let embeddingCache: { id: string; embedding: number[] }[] | null = null;
let vocabularyCache: { terms: string[]; idf: number[] } | null = null;
let corpusCache: string[] | null = null;

async function loadEmbeddings() {
  if (embeddingCache) return;
  const statements = await prisma.pVStatement.findMany({
    select: { id: true, embedding: true, content: true },
  });
  embeddingCache = statements
    .filter((s) => s.embedding.length > 0)
    .map((s) => ({ id: s.id, embedding: s.embedding }));
  corpusCache = statements.map((s) => s.content);
  vocabularyCache = buildVocabulary(corpusCache);
}

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const q = url.searchParams.get("q");
    const source = url.searchParams.get("source");
    const politicianId = url.searchParams.get("politician");
    const from = url.searchParams.get("from");
    const until = url.searchParams.get("until");
    const mode = url.searchParams.get("type") ?? "hybrid"; // semantic | keyword | hybrid
    const limit = Math.min(Number(url.searchParams.get("limit") ?? "20"), 100);

    if (!q) {
      return jsonResponse({ error: "Query parameter 'q' is required" }, 400);
    }

    // Build filter conditions
    const filters: Record<string, unknown> = {};
    if (source) filters.source = source;
    if (politicianId) filters.politicianId = politicianId;
    if (from || until) {
      filters.spokenAt = {
        ...(from && { gte: new Date(from) }),
        ...(until && { lte: new Date(until) }),
      };
    }

    if (mode === "keyword") {
      return await keywordSearch(q, filters, limit);
    }

    if (mode === "semantic") {
      return await semanticSearch(q, filters, limit);
    }

    // Hybrid: combine keyword and semantic scores
    return await hybridSearch(q, filters, limit);
  } catch (error) {
    return handleApiError(error);
  }
}

async function keywordSearch(
  q: string,
  filters: Record<string, unknown>,
  limit: number,
) {
  const where = {
    ...filters,
    OR: [
      { title: { contains: q, mode: "insensitive" as const } },
      { content: { contains: q, mode: "insensitive" as const } },
      { meetingName: { contains: q, mode: "insensitive" as const } },
    ],
  };

  const [statements, total] = await Promise.all([
    prisma.pVStatement.findMany({
      where,
      take: limit,
      orderBy: { spokenAt: "desc" },
      include: { politician: { include: { party: true } } },
    }),
    prisma.pVStatement.count({ where }),
  ]);

  return jsonResponse({
    data: statements.map((s) => ({
      ...s,
      content: sanitizeStatementContent(s.content),
      score: 1,
      matchType: "keyword",
    })),
    pagination: { page: 1, limit, total, totalPages: Math.ceil(total / limit) },
    searchType: "keyword",
  });
}

async function semanticSearch(
  q: string,
  filters: Record<string, unknown>,
  limit: number,
) {
  await loadEmbeddings();
  if (!embeddingCache || !vocabularyCache) {
    return jsonResponse({ error: "Embeddings not available" }, 503);
  }

  // Embed the query
  const queryEmbedding = embed(q, vocabularyCache, 128);

  // Compute similarity scores
  const scored = embeddingCache.map((item) => ({
    id: item.id,
    score: cosineSimilarity(queryEmbedding, item.embedding),
  }));

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);

  // Take top results (fetch more than limit to allow filtering)
  const topIds = scored.slice(0, limit * 3).map((s) => s.id);
  const scoreMap = new Map(scored.map((s) => [s.id, s.score]));

  // Fetch full records
  const statements = await prisma.pVStatement.findMany({
    where: { id: { in: topIds }, ...filters },
    include: { politician: { include: { party: true } } },
  });

  // Re-sort by score and limit
  const results = statements
    .map((s) => ({
      ...s,
      content: sanitizeStatementContent(s.content),
      score: scoreMap.get(s.id) ?? 0,
      matchType: "semantic" as const,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return jsonResponse({
    data: results,
    pagination: { page: 1, limit, total: results.length, totalPages: 1 },
    searchType: "semantic",
  });
}

async function hybridSearch(
  q: string,
  filters: Record<string, unknown>,
  limit: number,
) {
  await loadEmbeddings();

  // Get keyword results (IDs + count)
  const keywordWhere = {
    ...filters,
    OR: [
      { title: { contains: q, mode: "insensitive" as const } },
      { content: { contains: q, mode: "insensitive" as const } },
      { meetingName: { contains: q, mode: "insensitive" as const } },
    ],
  };
  const keywordHits = await prisma.pVStatement.findMany({
    where: keywordWhere,
    select: { id: true },
    take: 200,
  });
  const keywordIds = new Set(keywordHits.map((h) => h.id));

  // Semantic scores
  const semanticScores = new Map<string, number>();
  if (embeddingCache && vocabularyCache) {
    const queryEmbedding = embed(q, vocabularyCache, 128);
    for (const item of embeddingCache) {
      const score = cosineSimilarity(queryEmbedding, item.embedding);
      if (score > 0.01) {
        semanticScores.set(item.id, score);
      }
    }
  }

  // Combine scores: hybrid = 0.7 * semantic + 0.3 * keyword
  const allIds = new Set([...keywordIds, ...semanticScores.keys()]);
  const hybridScores: { id: string; score: number; matchType: string }[] = [];

  for (const id of allIds) {
    const semScore = semanticScores.get(id) ?? 0;
    const kwScore = keywordIds.has(id) ? 1 : 0;
    const hybrid = 0.7 * semScore + 0.3 * kwScore;
    const matchType = kwScore > 0 && semScore > 0 ? "both" : kwScore > 0 ? "keyword" : "semantic";
    hybridScores.push({ id, score: hybrid, matchType });
  }

  hybridScores.sort((a, b) => b.score - a.score);
  const topIds = hybridScores.slice(0, limit).map((s) => s.id);
  const scoreMap = new Map(hybridScores.map((s) => [s.id, s]));

  // Fetch full records
  const statements = await prisma.pVStatement.findMany({
    where: { id: { in: topIds }, ...filters },
    include: { politician: { include: { party: true } } },
  });

  const results = statements
    .map((s) => {
      const info = scoreMap.get(s.id);
      return {
        ...s,
        content: sanitizeStatementContent(s.content),
        score: info?.score ?? 0,
        matchType: info?.matchType ?? "unknown",
      };
    })
    .sort((a, b) => b.score - a.score);

  return jsonResponse({
    data: results,
    pagination: { page: 1, limit, total: results.length, totalPages: 1 },
    searchType: "hybrid",
  });
}

// ============================================
// TF-IDF functions (inline to avoid cross-app import)
// ============================================

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function buildVocabulary(documents: string[]): { terms: string[]; idf: number[] } {
  const docFreq = new Map<string, number>();
  const allTerms = new Set<string>();
  for (const doc of documents) {
    const unique = new Set(tokenize(doc));
    for (const term of unique) {
      allTerms.add(term);
      docFreq.set(term, (docFreq.get(term) ?? 0) + 1);
    }
  }
  const terms = Array.from(allTerms).sort();
  const n = documents.length;
  const idf = terms.map((t) => Math.log((n + 1) / ((docFreq.get(t) ?? 0) + 1)) + 1);
  return { terms, idf };
}

function embed(text: string, vocab: { terms: string[]; idf: number[] }, targetDim: number): number[] {
  const tokens = tokenize(text);
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
  const raw = vocab.terms.map((term, i) => (tf.get(term) ?? 0) * vocab.idf[i]);
  const vec = new Array<number>(targetDim).fill(0);
  for (let i = 0; i < Math.min(raw.length, targetDim); i++) vec[i] = raw[i];
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
  return norm === 0 ? vec : vec.map((v) => v / norm);
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}
