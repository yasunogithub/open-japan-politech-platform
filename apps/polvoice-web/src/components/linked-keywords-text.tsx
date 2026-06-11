import Link from "next/link";

import type { PolvoiceTopicDefinition } from "@/lib/polvoice-topics";

interface Match {
  start: number;
  end: number;
  value: string;
  slug: string;
}

function findMatches(text: string, topics: PolvoiceTopicDefinition[]): Match[] {
  const candidates = topics
    .flatMap((topic) =>
      [topic.label, ...topic.aliases].map((term) => ({
        term,
        slug: topic.slug,
      })),
    )
    .sort((a, b) => b.term.length - a.term.length);

  const matches: Match[] = [];
  const occupied = new Array<boolean>(text.length).fill(false);

  for (const candidate of candidates) {
    let searchStart = 0;
    while (searchStart < text.length) {
      const index = text.indexOf(candidate.term, searchStart);
      if (index === -1) break;
      const end = index + candidate.term.length;
      const overlaps = occupied.slice(index, end).some(Boolean);

      if (!overlaps) {
        for (let i = index; i < end; i++) occupied[i] = true;
        matches.push({
          start: index,
          end,
          value: candidate.term,
          slug: candidate.slug,
        });
      }

      searchStart = end;
    }
  }

  return matches.sort((a, b) => a.start - b.start);
}

export function LinkedKeywordsText({
  text,
  topics,
  className,
}: {
  text: string;
  topics: PolvoiceTopicDefinition[];
  className?: string;
}) {
  const matches = findMatches(text, topics);

  if (matches.length === 0) {
    return <div className={className}>{text}</div>;
  }

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  for (const match of matches) {
    if (cursor < match.start) {
      nodes.push(text.slice(cursor, match.start));
    }

    nodes.push(
      <Link
        key={`${match.slug}-${match.start}`}
        href={`/topics/${match.slug}`}
        className="rounded bg-[var(--pv-accent-soft)] px-1 py-0.5 text-[var(--pv-accent)] underline decoration-[color:var(--pv-accent)] underline-offset-2 hover:opacity-80"
      >
        {match.value}
      </Link>,
    );

    cursor = match.end;
  }

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }

  return <div className={className}>{nodes}</div>;
}
