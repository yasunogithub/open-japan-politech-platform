import { prisma } from "@ojpp/db";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

const SOURCE_LABELS: Record<string, string> = {
  DIET_SPEECH: "Diet Speech",
  DIET_QUESTION: "Diet Question",
  LOCAL_COUNCIL_SPEECH: "Local Council",
  PRESS_CONFERENCE: "Press Conference",
  SNS_POST: "SNS",
};

export default async function PoliticianDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  const politician = await prisma.politician.findUnique({
    where: { id },
    include: {
      party: true,
      statements: {
        orderBy: { spokenAt: "desc" },
        take: 50,
      },
    },
  });

  if (!politician) notFound();

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <Link href="/politicians" className="mb-6 inline-block text-sm text-emerald-400 hover:text-emerald-300">
        &larr; Back to Politicians
      </Link>

      {/* Profile */}
      <div className="mb-8 rounded-lg border border-white/6 bg-white/3 p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-2xl text-emerald-400">
            {politician.name.charAt(0)}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">{politician.name}</h1>
            {politician.nameKana && (
              <p className="text-sm text-[#6b7280]">{politician.nameKana}</p>
            )}
            <p className="mt-1 text-sm text-[#8b949e]">
              {politician.party?.name ?? "Independent"}
              {politician.district && <> | {politician.district}</>}
              {politician.municipality && <> | {politician.municipality}</>}
            </p>
          </div>
        </div>
        <div className="mt-4 text-sm text-[#8b949e]">
          {politician.statements.length} statements recorded
        </div>
      </div>

      {/* Statements */}
      <h2 className="mb-4 text-lg font-semibold text-white">Statements</h2>
      <div className="space-y-3">
        {politician.statements.map((stmt) => (
          <Link
            key={stmt.id}
            href={`/statements/${stmt.id}`}
            className="block rounded-lg border border-white/6 bg-white/3 p-4 transition-colors hover:border-white/12 hover:bg-white/6"
          >
            <div className="flex items-center gap-2 text-sm text-[#8b949e]">
              <time className="font-mono text-xs text-emerald-400">
                {new Date(stmt.spokenAt).toLocaleDateString("ja-JP")}
              </time>
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-xs">
                {SOURCE_LABELS[stmt.source] ?? stmt.source}
              </span>
            </div>
            <h3 className="mt-1 font-medium text-white">{stmt.title}</h3>
            <p className="mt-1 line-clamp-2 text-sm text-[#8b949e]">
              {stmt.content.slice(0, 200)}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
