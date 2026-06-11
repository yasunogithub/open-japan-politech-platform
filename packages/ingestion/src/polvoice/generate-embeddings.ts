import { prisma } from "@ojpp/db";

/**
 * Generate TF-IDF embeddings for all PVStatements that don't have them yet.
 *
 * Usage:
 *   pnpm --filter @ojpp/ingestion exec tsx src/polvoice/generate-embeddings.ts
 *   pnpm --filter @ojpp/ingestion exec tsx src/polvoice/generate-embeddings.ts -- --force
 */

const TARGET_DIM = 128;
const BATCH_SIZE = 500;

async function main() {
  const force = process.argv.includes("--force");

  // Load all statements (embedding: [] means no embedding yet)
  const allStmts = await prisma.pVStatement.findMany({
    select: { id: true, content: true, embedding: true },
  });
  const statements = force
    ? allStmts
    : allStmts.filter((s) => !s.embedding || s.embedding.length === 0);

  if (statements.length === 0) {
    console.log("All statements already have embeddings.");
    return;
  }

  console.log(`Generating embeddings for ${statements.length} statements (dim=${TARGET_DIM})`);

  // Build vocabulary from all statement content (including those with embeddings for consistent vocab)
  const allStatements = await prisma.pVStatement.findMany({
    select: { content: true },
  });
  console.log(`Building vocabulary from ${allStatements.length} documents...`);
  const corpus = allStatements.map((s) => s.content);
  const vocab = buildVocabulary(corpus);
  console.log(`Vocabulary size: ${vocab.terms.length}`);

  // Generate and store embeddings in batches
  let processed = 0;
  for (let i = 0; i < statements.length; i += BATCH_SIZE) {
    const batch = statements.slice(i, i + BATCH_SIZE);
    const updates = batch.map((stmt) => {
      const embedding = embed(stmt.content, vocab, TARGET_DIM);
      return prisma.pVStatement.update({
        where: { id: stmt.id },
        data: { embedding },
      });
    });

    await prisma.$transaction(updates);
    processed += batch.length;
    console.log(`  ${processed}/${statements.length} embeddings generated`);
  }

  console.log("Done.");
}

// ============================================
// TF-IDF functions (adapted from broadlistening)
// ============================================

interface Vocabulary {
  terms: string[];
  idf: number[];
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);
}

function buildVocabulary(documents: string[]): Vocabulary {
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

function embed(text: string, vocab: Vocabulary, targetDim: number = 128): number[] {
  const tokens = tokenize(text);
  const tf = new Map<string, number>();
  for (const t of tokens) {
    tf.set(t, (tf.get(t) ?? 0) + 1);
  }

  const raw = vocab.terms.map((term, i) => {
    const termFreq = tf.get(term) ?? 0;
    return termFreq * vocab.idf[i];
  });

  const vec = new Array<number>(targetDim).fill(0);
  for (let i = 0; i < Math.min(raw.length, targetDim); i++) {
    vec[i] = raw[i];
  }

  return normalize(vec);
}

function normalize(vec: number[]): number[] {
  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
  if (norm === 0) return vec;
  return vec.map((v) => v / norm);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
