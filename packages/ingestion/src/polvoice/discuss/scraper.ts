/**
 * Generic Discuss System Scraper (議事録センター)
 *
 * Works with any municipality using the gijiroku.com "Discuss" system.
 * The baseUrl parameter is the full URL to voiweb.exe for the target municipality.
 *
 * API structure:
 *   ACT=100  - Year listing (folders of meetings)
 *   ACT=200  - Frameset for a meeting
 *   ACT=203 + HATSUGENMODE=1 - Full transcript split by speaker
 */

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

  const buffer = await res.arrayBuffer();
  const decoder = new TextDecoder("shift_jis");
  return decoder.decode(buffer);
}

export interface MeetingEntry {
  params: string;
  title: string;
  fino: string;
  kgno: string;
  unid: string;
  date: string | null;
}

export interface SpeechBlock {
  huid: string;
  speaker: string;
  role: string | null;
  text: string;
}

export async function listAvailableYears(baseUrl: string): Promise<string[]> {
  const html = await rateLimitedFetch(`${baseUrl}?ACT=100&${COMMON_PARAMS}`);
  const yearPattern = /href="voiweb\.exe\?ACT=100[^"]*YEAR=(\d{4})"/gi;
  const years: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = yearPattern.exec(html)) !== null) {
    years.push(match[1]);
  }
  return [...new Set(years)].sort().reverse();
}

export async function listMeetings(baseUrl: string, year: string): Promise<MeetingEntry[]> {
  const html = await rateLimitedFetch(`${baseUrl}?ACT=100&${COMMON_PARAMS}&YEAR=${year}`);

  const meetings: MeetingEntry[] = [];
  // Pattern 1: winopen('voiweb.exe?ACT=200...')>title</A>  (e.g. Hayama)
  // Pattern 2: HREF="voiweb.exe?ACT=200...">title  (e.g. Ota)
  const pattern =
    /(?:winopen\('voiweb\.exe\?(ACT=200[^']+)'\)[^>]*|HREF="voiweb\.exe\?(ACT=200[^"]+)"[^>]*)>([^<]+)/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    const params = (match[1] || match[2]);
    const title = match[3].trim();

    const finoMatch = params.match(/FINO=(\d+)/);
    const kgnoMatch = params.match(/KGNO=(\d+)/);
    const unidMatch = params.match(/UNID=([^&']+)/);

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

export async function fetchTranscript(baseUrl: string, meeting: MeetingEntry): Promise<SpeechBlock[]> {
  const url = `${baseUrl}?ACT=203&${COMMON_PARAMS}&FINO=${meeting.fino}&HATSUGENMODE=1&HYOUJIMODE=0&STYLE=0`;
  const html = await rateLimitedFetch(url);
  return parseTranscript(html);
}

export function parseTranscript(html: string): SpeechBlock[] {
  const blocks: SpeechBlock[] = [];

  const parts = html.split(/<A NAME="HUID(\d+)">/);

  for (let i = 1; i < parts.length - 1; i += 2) {
    const huid = parts[i];
    const content = parts[i + 1];

    const text = content
      .replace(/<\/A>/g, "")
      .replace(/<BR>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
      .trim();

    if (!text || text.startsWith("var ") || text.startsWith("function ")) continue;

    // Patterns:
    //   ○委員長（伊東圭介君）  -> role=委員長, speaker=伊東圭介
    //   ○議長（星野一広）      -> role=議長, speaker=星野一広 (no suffix)
    //   ○１番（三浦大輝君）    -> role=1番, speaker=三浦大輝
    //   ○伊東圭介君            -> role=null, speaker=伊東圭介
    const speakerMatch = text.match(
      /^[○◎]([^（\s]+?)（([^）]+?)(?:[君さん])?）/,
    );

    let speaker = "";
    let role: string | null = null;

    if (speakerMatch) {
      role = speakerMatch[1]?.trim() ?? null;
      speaker = speakerMatch[2].replace(/[君さん]$/, "").trim();
    } else {
      // Pattern without parens: ○伊東圭介君 or ○伊東圭介
      const simpleMatch = text.match(/^[○◎]([^　\s（]+)/);
      if (simpleMatch) {
        speaker = simpleMatch[1].replace(/[君さん]$/, "").trim();
      }
    }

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

export function extractDateFromTitleAndYear(title: string, year: string): string | null {
  const eraMatch = title.match(/令和(\d+)年(\d+)月(\d+)日/);
  if (eraMatch) {
    const westernYear = parseInt(eraMatch[1]) + 2018;
    const month = eraMatch[2].padStart(2, "0");
    const day = eraMatch[3].padStart(2, "0");
    return `${westernYear}-${month}-${day}`;
  }

  const shortMatch = title.match(/(\d+)月(\d+)日/);
  if (shortMatch) {
    const month = shortMatch[1].padStart(2, "0");
    const day = shortMatch[2].padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  return null;
}
