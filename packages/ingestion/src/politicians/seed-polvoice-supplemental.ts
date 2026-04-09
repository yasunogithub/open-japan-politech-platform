import { prisma } from "@ojpp/db";
import type { Chamber } from "@ojpp/db";

interface SupplementalPolitician {
  name: string;
  nameKana: string;
  partyName: string | null;
  district: string | null;
  prefectureName: string | null;
  chamber: Chamber;
  isActive: boolean;
}

const POLITICIANS: SupplementalPolitician[] = [
  {
    name: "細田博之",
    nameKana: "ホソダ ヒロユキ",
    partyName: "自由民主党",
    district: "島根1区",
    prefectureName: "島根県",
    chamber: "HOUSE_OF_REPRESENTATIVES",
    isActive: false,
  },
  {
    name: "海江田万里",
    nameKana: "カイエダ バンリ",
    partyName: "立憲民主党",
    district: "東京1区",
    prefectureName: "東京都",
    chamber: "HOUSE_OF_REPRESENTATIVES",
    isActive: true,
  },
  {
    name: "斉藤鉄夫",
    nameKana: "サイトウ テツオ",
    partyName: "公明党",
    district: "広島3区",
    prefectureName: "広島県",
    chamber: "HOUSE_OF_REPRESENTATIVES",
    isActive: true,
  },
];

async function main() {
  for (const politician of POLITICIANS) {
    const [party, prefecture] = await Promise.all([
      politician.partyName
        ? prisma.party.findFirst({
            where: { name: politician.partyName },
            select: { id: true },
          })
        : Promise.resolve(null),
      politician.prefectureName
        ? prisma.prefecture.findFirst({
            where: { name: politician.prefectureName },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);

    const existing = await prisma.politician.findFirst({
      where: { name: politician.name },
      select: { id: true },
    });

    if (existing) {
      await prisma.politician.update({
        where: { id: existing.id },
        data: {
          nameKana: politician.nameKana,
          partyId: party?.id,
          district: politician.district,
          prefectureId: prefecture?.id,
          chamber: politician.chamber,
          isActive: politician.isActive,
        },
      });
    } else {
      await prisma.politician.create({
        data: {
          name: politician.name,
          nameKana: politician.nameKana,
          partyId: party?.id,
          district: politician.district,
          prefectureId: prefecture?.id,
          chamber: politician.chamber,
          isActive: politician.isActive,
        },
      });
    }

    console.log(`Upserted ${politician.name}`);
  }

  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
