import { prisma } from "@ojpp/db";
import Link from "next/link";

export const dynamic = "force-dynamic";

const CHAMBER_LABELS: Record<string, string> = {
  HOUSE_OF_REPRESENTATIVES: "Reps",
  HOUSE_OF_COUNCILLORS: "Councillors",
  LOCAL: "Local",
};

export default async function PoliticiansPage() {
  const politicians = await prisma.politician.findMany({
    where: { statements: { some: {} } },
    include: {
      party: true,
      _count: { select: { statements: true } },
    },
    orderBy: { name: "asc" },
  });

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="mb-8 text-2xl font-bold text-white">Politicians</h1>
      <p className="mb-6 text-sm text-[#8b949e]">
        Showing politicians with recorded statements ({politicians.length})
      </p>

      {politicians.length === 0 ? (
        <p className="text-[#6b7280]">No politicians with statements yet.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {politicians.map((p) => (
            <Link
              key={p.id}
              href={`/politicians/${p.id}`}
              className="rounded-lg border border-white/6 bg-white/3 p-4 transition-colors hover:border-white/12 hover:bg-white/6"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15 text-sm text-emerald-400">
                  {p.name.charAt(0)}
                </div>
                <div>
                  <div className="font-medium text-white">{p.name}</div>
                  <div className="text-xs text-[#6b7280]">
                    {p.party?.shortName ?? p.party?.name ?? "Independent"}
                    {p.chamber && <> | {CHAMBER_LABELS[p.chamber] ?? p.chamber}</>}
                    {p.municipality && <> | {p.municipality}</>}
                  </div>
                </div>
              </div>
              <div className="mt-3 text-right text-sm text-emerald-400">
                {p._count.statements} statements
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
