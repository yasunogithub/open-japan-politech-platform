import { prisma } from "@ojpp/db";

/**
 * Seed Hayama Town council members.
 * Source: https://www.town.hayama.lg.jp/gikai/giin/3487.html
 * Last updated: 2026-03-29 (term: ~2027)
 */

interface HayamaMember {
  name: string;
  nameKana: string;
  faction: string | null;
}

// Hayama Town Council members (14 members, from official website)
const HAYAMA_MEMBERS: HayamaMember[] = [
  // Shosei-kai (4)
  { name: "笠原 俊一", nameKana: "かさはら しゅんいち", faction: "尚政会" },
  { name: "荒井 直彦", nameKana: "あらい なおひこ", faction: "尚政会" },
  { name: "土佐 洋子", nameKana: "とさ ようこ", faction: "尚政会" },
  { name: "伊東 圭介", nameKana: "いとう けいすけ", faction: "尚政会" },
  // JCP (2)
  { name: "近藤 昇一", nameKana: "こんどう しょういち", faction: "日本共産党" },
  { name: "窪田 美樹", nameKana: "くぼた みき", faction: "日本共産党" },
  // Komeito (1)
  { name: "星 加代子", nameKana: "ほし かよこ", faction: "公明党" },
  // Hayama Ishin (1)
  { name: "笹本 貢史", nameKana: "ささもと こうじ", faction: "葉山維新の会" },
  // Independent / other (6)
  { name: "金崎 ひさ", nameKana: "かなざき ひさ", faction: null },
  { name: "待寺 真司", nameKana: "まちでら しんじ", faction: null },
  { name: "中村 和雄", nameKana: "なかむら かずお", faction: null },
  { name: "石岡 実成", nameKana: "いしおか じっせい", faction: null },
  { name: "三浦 大輝", nameKana: "みうら だいき", faction: null },
  { name: "山田 由美", nameKana: "やまだ ゆみ", faction: null },
];

async function main() {
  // Find Kanagawa prefecture
  const kanagawa = await prisma.prefecture.findFirst({
    where: { name: "神奈川県" },
  });

  if (!kanagawa) {
    console.error("Kanagawa prefecture not found. Run ingest:prefectures first.");
    process.exit(1);
  }

  console.log(`Found Kanagawa prefecture: ${kanagawa.id}`);

  // Find or create party records for local factions
  // For local councils, we'll use district field to store faction name
  // since these factions may not map to national parties exactly

  let created = 0;
  let updated = 0;

  for (const member of HAYAMA_MEMBERS) {
    // Try to match to existing national party
    let partyId: string | null = null;
    if (member.faction === "日本共産党") {
      const party = await prisma.party.findFirst({ where: { name: { contains: "共産" } } });
      if (party) partyId = party.id;
    } else if (member.faction === "公明党") {
      const party = await prisma.party.findFirst({ where: { name: { contains: "公明" } } });
      if (party) partyId = party.id;
    }

    const result = await prisma.politician.upsert({
      where: {
        // Use name + chamber + municipality as unique identifier
        id: `hayama-${member.name.replace(/\s/g, "")}`,
      },
      create: {
        id: `hayama-${member.name.replace(/\s/g, "")}`,
        name: member.name,
        nameKana: member.nameKana,
        chamber: "LOCAL",
        municipality: "hayama",
        district: member.faction ?? "Independent",
        prefectureId: kanagawa.id,
        partyId,
        isActive: true,
      },
      update: {
        name: member.name,
        nameKana: member.nameKana,
        district: member.faction ?? "Independent",
        partyId,
        isActive: true,
      },
    });

    if (result.createdAt.getTime() === result.updatedAt.getTime()) {
      created++;
    } else {
      updated++;
    }
    console.log(`  ${result.name} (${member.faction ?? "Independent"})`);
  }

  console.log(`\nDone. Created: ${created}, Updated: ${updated}`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
