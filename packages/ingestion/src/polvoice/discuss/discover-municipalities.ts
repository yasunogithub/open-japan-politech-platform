/**
 * Discover municipalities using the Discuss (議事録センター) system.
 *
 * Probes known URL patterns against Japanese municipality names/codes
 * to find which ones have a gijiroku.com Discuss instance.
 *
 * Usage:
 *   pnpm discover:councils
 *   pnpm discover:councils -- --concurrency 5
 */

import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { MunicipalityConfig } from "./municipalities";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = resolve(__dirname, "municipalities.json");

const PROBE_TIMEOUT_MS = 10000;
const RATE_LIMIT_MS = 500;

// URL patterns observed across different Discuss instances
const URL_PATTERNS = [
  (code: string) => `https://${code}-gikai.gijiroku.com/voices/cgi/voiweb.exe`,
  (code: string) => `https://${code}.gijiroku.com/voices/cgi/voiweb.exe`,
  (code: string) => `https://${code}.gijiroku.com/voices/CGI/voiweb.exe`,
  (code: string) => `https://${code}.gijiroku.com/gikai/cgi/voiweb.exe`,
  (code: string) => `https://${code}.gijiroku.com/gikai/CGI/voiweb.exe`,
];

// Known municipality codes/subdomains to probe.
// This list covers cities, towns, wards, and villages across Japan.
// Sourced from common romanization patterns used in municipal websites.
const MUNICIPALITY_CODES: Array<{ code: string; name: string; prefecture?: string }> = [
  // Hokkaido
  { code: "sapporo", name: "札幌市", prefecture: "北海道" },
  { code: "asahikawa", name: "旭川市", prefecture: "北海道" },
  { code: "hakodate", name: "函館市", prefecture: "北海道" },
  { code: "obihiro", name: "帯広市", prefecture: "北海道" },
  { code: "kushiro", name: "釧路市", prefecture: "北海道" },
  { code: "kitami", name: "北見市", prefecture: "北海道" },
  { code: "tomakomai", name: "苫小牧市", prefecture: "北海道" },
  { code: "ebetsu", name: "江別市", prefecture: "北海道" },
  { code: "chitose", name: "千歳市", prefecture: "北海道" },
  { code: "eniwa", name: "恵庭市", prefecture: "北海道" },
  { code: "hokuto", name: "北斗市", prefecture: "北海道" },
  // Tohoku
  { code: "aomori", name: "青森市", prefecture: "青森県" },
  { code: "hachinohe", name: "八戸市", prefecture: "青森県" },
  { code: "morioka", name: "盛岡市", prefecture: "岩手県" },
  { code: "sendai", name: "仙台市", prefecture: "宮城県" },
  { code: "akita", name: "秋田市", prefecture: "秋田県" },
  { code: "yamagata", name: "山形市", prefecture: "山形県" },
  { code: "fukushima", name: "福島市", prefecture: "福島県" },
  { code: "koriyama", name: "郡山市", prefecture: "福島県" },
  { code: "iwaki", name: "いわき市", prefecture: "福島県" },
  // Kanto
  { code: "mito", name: "水戸市", prefecture: "茨城県" },
  { code: "tsukuba", name: "つくば市", prefecture: "茨城県" },
  { code: "utsunomiya", name: "宇都宮市", prefecture: "栃木県" },
  { code: "maebashi", name: "前橋市", prefecture: "群馬県" },
  { code: "takasaki", name: "高崎市", prefecture: "群馬県" },
  { code: "kawagoe", name: "川越市", prefecture: "埼玉県" },
  { code: "saitama", name: "さいたま市", prefecture: "埼玉県" },
  { code: "kawaguchi", name: "川口市", prefecture: "埼玉県" },
  { code: "tokorozawa", name: "所沢市", prefecture: "埼玉県" },
  { code: "koshigaya", name: "越谷市", prefecture: "埼玉県" },
  { code: "soka", name: "草加市", prefecture: "埼玉県" },
  { code: "kasukabe", name: "春日部市", prefecture: "埼玉県" },
  { code: "warabi", name: "蕨市", prefecture: "埼玉県" },
  { code: "chiba", name: "千葉市", prefecture: "千葉県" },
  { code: "funabashi", name: "船橋市", prefecture: "千葉県" },
  { code: "matsudo", name: "松戸市", prefecture: "千葉県" },
  { code: "ichikawa", name: "市川市", prefecture: "千葉県" },
  { code: "kashiwa", name: "柏市", prefecture: "千葉県" },
  { code: "nagareyama", name: "流山市", prefecture: "千葉県" },
  // Tokyo (wards and cities)
  { code: "chiyoda", name: "千代田区", prefecture: "東京都" },
  { code: "chuo", name: "中央区", prefecture: "東京都" },
  { code: "minato", name: "港区", prefecture: "東京都" },
  { code: "shinjuku", name: "新宿区", prefecture: "東京都" },
  { code: "bunkyo", name: "文京区", prefecture: "東京都" },
  { code: "taito", name: "台東区", prefecture: "東京都" },
  { code: "sumida", name: "墨田区", prefecture: "東京都" },
  { code: "koto", name: "江東区", prefecture: "東京都" },
  { code: "shinagawa", name: "品川区", prefecture: "東京都" },
  { code: "meguro", name: "目黒区", prefecture: "東京都" },
  { code: "ota", name: "大田区", prefecture: "東京都" },
  { code: "setagaya", name: "世田谷区", prefecture: "東京都" },
  { code: "shibuya", name: "渋谷区", prefecture: "東京都" },
  { code: "nakano", name: "中野区", prefecture: "東京都" },
  { code: "suginami", name: "杉並区", prefecture: "東京都" },
  { code: "toshima", name: "豊島区", prefecture: "東京都" },
  { code: "kita", name: "北区", prefecture: "東京都" },
  { code: "arakawa", name: "荒川区", prefecture: "東京都" },
  { code: "itabashi", name: "板橋区", prefecture: "東京都" },
  { code: "nerima", name: "練馬区", prefecture: "東京都" },
  { code: "adachi", name: "足立区", prefecture: "東京都" },
  { code: "katsushika", name: "葛飾区", prefecture: "東京都" },
  { code: "edogawa", name: "江戸川区", prefecture: "東京都" },
  { code: "hachioji", name: "八王子市", prefecture: "東京都" },
  { code: "tachikawa", name: "立川市", prefecture: "東京都" },
  { code: "musashino", name: "武蔵野市", prefecture: "東京都" },
  { code: "mitaka", name: "三鷹市", prefecture: "東京都" },
  { code: "fuchu", name: "府中市", prefecture: "東京都" },
  { code: "chofu", name: "調布市", prefecture: "東京都" },
  { code: "machida", name: "町田市", prefecture: "東京都" },
  { code: "kodaira", name: "小平市", prefecture: "東京都" },
  { code: "hino", name: "日野市", prefecture: "東京都" },
  { code: "higashimurayama", name: "東村山市", prefecture: "東京都" },
  { code: "nishitokyo", name: "西東京市", prefecture: "東京都" },
  // Kanagawa
  { code: "yokohama", name: "横浜市", prefecture: "神奈川県" },
  { code: "kawasaki", name: "川崎市", prefecture: "神奈川県" },
  { code: "sagamihara", name: "相模原市", prefecture: "神奈川県" },
  { code: "yokosuka", name: "横須賀市", prefecture: "神奈川県" },
  { code: "fujisawa", name: "藤沢市", prefecture: "神奈川県" },
  { code: "hiratsuka", name: "平塚市", prefecture: "神奈川県" },
  { code: "kamakura", name: "鎌倉市", prefecture: "神奈川県" },
  { code: "odawara", name: "小田原市", prefecture: "神奈川県" },
  { code: "chigasaki", name: "茅ヶ崎市", prefecture: "神奈川県" },
  { code: "atsugi", name: "厚木市", prefecture: "神奈川県" },
  { code: "yamato", name: "大和市", prefecture: "神奈川県" },
  { code: "ebina", name: "海老名市", prefecture: "神奈川県" },
  { code: "zushi", name: "逗子市", prefecture: "神奈川県" },
  { code: "hayama", name: "葉山町", prefecture: "神奈川県" },
  // Chubu
  { code: "niigata", name: "新潟市", prefecture: "新潟県" },
  { code: "nagaoka", name: "長岡市", prefecture: "新潟県" },
  { code: "toyama", name: "富山市", prefecture: "富山県" },
  { code: "kanazawa", name: "金沢市", prefecture: "石川県" },
  { code: "fukui", name: "福井市", prefecture: "福井県" },
  { code: "kofu", name: "甲府市", prefecture: "山梨県" },
  { code: "nagano", name: "長野市", prefecture: "長野県" },
  { code: "matsumoto", name: "松本市", prefecture: "長野県" },
  { code: "gifu", name: "岐阜市", prefecture: "岐阜県" },
  { code: "shizuoka", name: "静岡市", prefecture: "静岡県" },
  { code: "hamamatsu", name: "浜松市", prefecture: "静岡県" },
  { code: "numazu", name: "沼津市", prefecture: "静岡県" },
  { code: "fuji", name: "富士市", prefecture: "静岡県" },
  { code: "fujieda", name: "藤枝市", prefecture: "静岡県" },
  { code: "nagoya", name: "名古屋市", prefecture: "愛知県" },
  { code: "toyohashi", name: "豊橋市", prefecture: "愛知県" },
  { code: "okazaki", name: "岡崎市", prefecture: "愛知県" },
  { code: "ichinomiya", name: "一宮市", prefecture: "愛知県" },
  { code: "kasugai", name: "春日井市", prefecture: "愛知県" },
  { code: "toyota", name: "豊田市", prefecture: "愛知県" },
  // Kinki
  { code: "tsu", name: "津市", prefecture: "三重県" },
  { code: "yokkaichi", name: "四日市市", prefecture: "三重県" },
  { code: "otsu", name: "大津市", prefecture: "滋賀県" },
  { code: "kusatsu", name: "草津市", prefecture: "滋賀県" },
  { code: "kyoto", name: "京都市", prefecture: "京都府" },
  { code: "uji", name: "宇治市", prefecture: "京都府" },
  { code: "osaka", name: "大阪市", prefecture: "大阪府" },
  { code: "sakai", name: "堺市", prefecture: "大阪府" },
  { code: "takatsuki", name: "高槻市", prefecture: "大阪府" },
  { code: "toyonaka", name: "豊中市", prefecture: "大阪府" },
  { code: "suita", name: "吹田市", prefecture: "大阪府" },
  { code: "hirakata", name: "枚方市", prefecture: "大阪府" },
  { code: "ibaraki", name: "茨木市", prefecture: "大阪府" },
  { code: "yao", name: "八尾市", prefecture: "大阪府" },
  { code: "neyagawa", name: "寝屋川市", prefecture: "大阪府" },
  { code: "higashiosaka", name: "東大阪市", prefecture: "大阪府" },
  { code: "daito", name: "大東市", prefecture: "大阪府" },
  { code: "kobe", name: "神戸市", prefecture: "兵庫県" },
  { code: "himeji", name: "姫路市", prefecture: "兵庫県" },
  { code: "amagasaki", name: "尼崎市", prefecture: "兵庫県" },
  { code: "nishinomiya", name: "西宮市", prefecture: "兵庫県" },
  { code: "akashi", name: "明石市", prefecture: "兵庫県" },
  { code: "kakogawa", name: "加古川市", prefecture: "兵庫県" },
  { code: "takarazuka", name: "宝塚市", prefecture: "兵庫県" },
  { code: "nara", name: "奈良市", prefecture: "奈良県" },
  { code: "wakayama", name: "和歌山市", prefecture: "和歌山県" },
  // Chugoku
  { code: "tottori", name: "鳥取市", prefecture: "鳥取県" },
  { code: "matsue", name: "松江市", prefecture: "島根県" },
  { code: "okayama", name: "岡山市", prefecture: "岡山県" },
  { code: "kurashiki", name: "倉敷市", prefecture: "岡山県" },
  { code: "hiroshima", name: "広島市", prefecture: "広島県" },
  { code: "fukuyama", name: "福山市", prefecture: "広島県" },
  { code: "kure", name: "呉市", prefecture: "広島県" },
  { code: "yamaguchi", name: "山口市", prefecture: "山口県" },
  { code: "shimonoseki", name: "下関市", prefecture: "山口県" },
  // Shikoku
  { code: "tokushima", name: "徳島市", prefecture: "徳島県" },
  { code: "takamatsu", name: "高松市", prefecture: "香川県" },
  { code: "matsuyama", name: "松山市", prefecture: "愛媛県" },
  { code: "kochi", name: "高知市", prefecture: "高知県" },
  // Kyushu & Okinawa
  { code: "kitakyushu", name: "北九州市", prefecture: "福岡県" },
  { code: "fukuoka", name: "福岡市", prefecture: "福岡県" },
  { code: "kurume", name: "久留米市", prefecture: "福岡県" },
  { code: "saga", name: "佐賀市", prefecture: "佐賀県" },
  { code: "nagasaki", name: "長崎市", prefecture: "長崎県" },
  { code: "sasebo", name: "佐世保市", prefecture: "長崎県" },
  { code: "kumamoto", name: "熊本市", prefecture: "熊本県" },
  { code: "oita", name: "大分市", prefecture: "大分県" },
  { code: "miyazaki", name: "宮崎市", prefecture: "宮崎県" },
  { code: "kagoshima", name: "鹿児島市", prefecture: "鹿児島県" },
  { code: "naha", name: "那覇市", prefecture: "沖縄県" },
  { code: "okinawa", name: "沖縄市", prefecture: "沖縄県" },
  { code: "ginowan", name: "宜野湾市", prefecture: "沖縄県" },
  { code: "urasoe", name: "浦添市", prefecture: "沖縄県" },
];

const COMMON_PARAMS = "KENSAKU=0&SORT=0&KTYP=1,2,3,0&FBMODE1=SYNONYM&KGTP=1,2,3";

async function probeUrl(url: string): Promise<{ ok: boolean; councilName: string | null }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

    const res = await fetch(`${url}?ACT=100&${COMMON_PARAMS}`, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) return { ok: false, councilName: null };

    const buffer = await res.arrayBuffer();
    const decoder = new TextDecoder("shift_jis");
    const html = decoder.decode(buffer);

    // Discuss pages with data have year links containing YEAR= param
    const hasDiscussContent = html.includes("YEAR=") || html.includes("FINO=");
    if (!hasDiscussContent) return { ok: false, councilName: null };

    // Try to extract council name from <TITLE> tag
    const titleMatch = html.match(/<TITLE>([^<]+)<\/TITLE>/i);
    const councilName = titleMatch?.[1]?.trim() ?? null;

    return { ok: true, councilName };
  } catch {
    return { ok: false, councilName: null };
  }
}

async function discoverMunicipality(
  entry: { code: string; name: string; prefecture?: string },
): Promise<MunicipalityConfig | null> {
  for (const patternFn of URL_PATTERNS) {
    const baseUrl = patternFn(entry.code);
    const result = await probeUrl(baseUrl);
    if (result.ok) {
      // TITLE tag is always "会議日程一覧", so derive name from municipality
      const displayName = `${entry.name}議会`;
      console.log(`  Found: ${displayName} -> ${baseUrl}`);
      return {
        id: entry.code,
        name: displayName,
        prefectureName: entry.prefecture,
        baseUrl,
      };
    }
  }
  return null;
}

async function main() {
  const args = process.argv.slice(2);
  const concurrency = Number(getArg(args, "--concurrency") ?? "3");

  console.log(`Discovering Discuss system municipalities...`);
  console.log(`Probing ${MUNICIPALITY_CODES.length} municipalities with ${URL_PATTERNS.length} URL patterns each`);
  console.log(`Concurrency: ${concurrency}\n`);

  const discovered: MunicipalityConfig[] = [];

  // Process in batches for rate limiting
  for (let i = 0; i < MUNICIPALITY_CODES.length; i += concurrency) {
    const batch = MUNICIPALITY_CODES.slice(i, i + concurrency);
    const results = await Promise.all(batch.map((entry) => discoverMunicipality(entry)));

    for (const result of results) {
      if (result) discovered.push(result);
    }

    // Rate limit between batches
    if (i + concurrency < MUNICIPALITY_CODES.length) {
      await new Promise((r) => setTimeout(r, RATE_LIMIT_MS));
    }
  }

  // Sort by id for stable output
  discovered.sort((a, b) => a.id.localeCompare(b.id));

  writeFileSync(OUTPUT_PATH, JSON.stringify(discovered, null, 2) + "\n", "utf-8");

  console.log(`\n=== Discovery Complete ===`);
  console.log(`Found: ${discovered.length} / ${MUNICIPALITY_CODES.length} municipalities`);
  console.log(`Output: ${OUTPUT_PATH}`);

  for (const m of discovered) {
    console.log(`  ${m.id}: ${m.name} (${m.prefectureName ?? ""})`);
  }
}

function getArg(args: string[], flag: string): string | null {
  const idx = args.indexOf(flag);
  if (idx === -1 || idx + 1 >= args.length) return null;
  return args[idx + 1];
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
