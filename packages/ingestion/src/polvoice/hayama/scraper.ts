/**
 * Hayama Town Council Minutes Scraper
 *
 * Target: hayama-gikai.gijiroku.com (Gijiroku Center "Discuss" system)
 * Encoding: Shift_JIS
 *
 * API structure:
 *   ACT=100  - Year listing (folders of meetings)
 *   ACT=100 + TITL_SUBT - Meeting detail (speaker list)
 *   ACT=200  - Frameset for a meeting
 *   ACT=203 + HATSUGENMODE=1 - Full transcript split by speaker (what we use)
 */

const BASE_URL = "https://hayama-gikai.gijiroku.com/voices/cgi/voiweb.exe";
const RATE_LIMIT_MS = 2000;
const COMMON_PARAMS = "KENSAKU=0&SORT=0&KTYP=1,2,3,0&FBMODE1=SYNONYM&KGTP=1,2,3";

let lastFetchTime = 0;

async function rateLimitedFetch(url: string): Promise<string> {
  const now = Date.now();
  const elapsed = now - lastFetchTime;
  if (elapsed < RATE_LIMIT_MS) {
    await new Promise((r) => setTimeout(r, RATE_LIMIT_MS - elapsed));
  }
  lastFetchTime = Date.now();

  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);

  // Response is Shift_JIS encoded
  const buffer = await res.arrayBuffer();
  const decoder = new TextDecoder("shift_jis");
  return decoder.decode(buffer);
}

export interface MeetingEntry {
  /** Full URL params for ACT=200 */
  params: string;
  /** Meeting title (decoded) */
  title: string;
  /** FINO value */
  fino: string;
  /** KGNO value */
  kgno: string;
  /** UNID value */
  unid: string;
  /** Extracted date from title */
  date: string | null;
}

export interface SpeechBlock {
  /** HUID from the anchor */
  huid: string;
  /** Speaker name extracted from ○/◎ prefix */
  speaker: string;
  /** Speaker role (委員長, 議長, etc.) */
  role: string | null;
  /** Full speech text */
  text: string;
}

/**
 * List available years for scraping.
 * Returns years like ["2025", "2024", "2023", ...]
 */
export async function listAvailableYears(): Promise<string[]> {
  const url = `${BASE_URL}?ACT=100&${COMMON_PARAMS}`;
  const html = await rateLimitedFetch(url);
  const yearPattern = /href="voiweb\.exe\?ACT=100[^"]*YEAR=(\d{4})"/gi;
  const years: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = yearPattern.exec(html)) !== null) {
    years.push(match[1]);
  }
  return [...new Set(years)].sort().reverse();
}

/**
 * List meetings for a given year.
 * Note: year param is the calendar year (e.g., "2025").
 * The title only contains month/day (e.g., "12月19日-01号"), so we
 * derive the full date from the year param + title.
 */
export async function listMeetings(year: string): Promise<MeetingEntry[]> {
  const html = await rateLimitedFetch(`${BASE_URL}?ACT=100&${COMMON_PARAMS}&YEAR=${year}`);

  const meetings: MeetingEntry[] = [];
  // Match winopen('voiweb.exe?ACT=200&...&TITL_SUBT=...&KGNO=...&FINO=...&UNID=...')
  const pattern =
    /winopen\('voiweb\.exe\?(ACT=200[^']+)'\)[^>]*>([^<]+)<\/A>/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    const params = match[1];
    const title = match[2].trim();

    const finoMatch = params.match(/FINO=(\d+)/);
    const kgnoMatch = params.match(/KGNO=(\d+)/);
    const unidMatch = params.match(/UNID=([^&']+)/);

    // Title format: "12月19日-01号" -> extract month/day, combine with year
    const date = extractDateFromTitleAndYear(title, year);

    meetings.push({
      params,
      title,
      fino: finoMatch?.[1] ?? "",
      kgno: kgnoMatch?.[1] ?? "",
      unid: unidMatch?.[1] ?? "",
      date,
    });
  }

  return meetings;
}

/**
 * Fetch full transcript for a meeting, split by speaker.
 */
export async function fetchTranscript(meeting: MeetingEntry): Promise<SpeechBlock[]> {
  // ACT=203 with HATSUGENMODE=1 splits by speaker
  const url = `${BASE_URL}?ACT=203&${COMMON_PARAMS}&FINO=${meeting.fino}&HATSUGENMODE=1&HYOUJIMODE=0&STYLE=0`;
  const html = await rateLimitedFetch(url);

  return parseTranscript(html);
}

/**
 * Parse transcript HTML into speech blocks.
 */
export function parseTranscript(html: string): SpeechBlock[] {
  const blocks: SpeechBlock[] = [];

  // Split by HUID anchors
  const parts = html.split(/<A NAME="HUID(\d+)">/);
  // parts[0] = before first HUID (skip)
  // parts[1] = HUID, parts[2] = content, parts[3] = HUID, parts[4] = content, ...

  for (let i = 1; i < parts.length - 1; i += 2) {
    const huid = parts[i];
    const content = parts[i + 1];

    // Remove HTML tags
    const text = content
      .replace(/<\/A>/g, "")
      .replace(/<BR>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .trim();

    // Skip script/style blocks and metadata
    if (!text || text.startsWith("var ") || text.startsWith("function ")) continue;

    // Extract speaker from patterns like:
    //   ○委員長（伊東圭介君）  -> role=委員長, speaker=伊東圭介
    //   ○１番（三浦大輝君）    -> role=1番, speaker=三浦大輝
    //   ◎陳情提出人（黒下行雄君）-> role=陳情提出人, speaker=黒下行雄
    //   ○伊東圭介君            -> role=null, speaker=伊東圭介
    const speakerMatch = text.match(
      /^[○◎](?:([^（]+?)）?\s*)?(?:（([^）]+?)君）|([一-龥ぁ-んァ-ヶ]+君))/,
    );

    let speaker = "";
    let role: string | null = null;

    if (speakerMatch) {
      if (speakerMatch[2]) {
        // Pattern: ○role（speaker君）
        role = speakerMatch[1]?.trim() ?? null;
        speaker = speakerMatch[2].replace(/君$/, "").trim();
      } else if (speakerMatch[3]) {
        // Pattern: ○speaker君
        speaker = speakerMatch[3].replace(/君$/, "").trim();
      }
    } else {
      // Try simpler pattern
      const simpleMatch = text.match(/^[○◎]([^　\s]+)/);
      if (simpleMatch) {
        speaker = simpleMatch[1].replace(/君$/, "").trim();
      }
    }

    // Get the speech text (everything after the first line)
    const speechLines = text.split("\n");
    const speechText = speechLines.length > 0
      ? speechLines
          .map((l) => l.replace(/^[○◎][^　]*　/, "").trim())
          .join("\n")
          .trim()
      : text;

    const cleanedSpeechText = cleanTranscriptText(speechText);

    if (speaker && cleanedSpeechText.length > 10) {
      blocks.push({ huid, speaker, role, text: cleanedSpeechText });
    }
  }

  return blocks;
}

function cleanTranscriptText(text: string): string {
  let cleaned = text.replace(/\n{3,}/g, "\n\n");
  const markers = [
    "function get_view_no",
    "var i;",
    "if( self.frames.name == 'hat' )",
    "(version = 0)",
  ];

  for (const marker of markers) {
    const index = cleaned.indexOf(marker);
    if (index >= 0) {
      cleaned = cleaned.slice(0, index);
    }
  }

  return cleaned.trim();
}

/**
 * Extract date from title + year.
 * title: "12月19日-01号" or "令和8年1月27日..."
 * year: "2025" (calendar year from YEAR param)
 */
function extractDateFromTitleAndYear(title: string, year: string): string | null {
  // Try full format first: "令和8年1月27日..."
  const eraMatch = title.match(/令和(\d+)年(\d+)月(\d+)日/);
  if (eraMatch) {
    const westernYear = parseInt(eraMatch[1]) + 2018;
    const month = eraMatch[2].padStart(2, "0");
    const day = eraMatch[3].padStart(2, "0");
    return `${westernYear}-${month}-${day}`;
  }

  // Short format: "12月19日-01号"
  const shortMatch = title.match(/(\d+)月(\d+)日/);
  if (shortMatch) {
    const month = shortMatch[1].padStart(2, "0");
    const day = shortMatch[2].padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  return null;
}
