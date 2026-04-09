const LEGACY_MARKERS = [
  "function get_view_no",
  "get_view_no(",
  "if( self.frames.name == 'hat' )",
  "parent.v_n_no=null",
  "(version = 0)",
];

export function sanitizeStatementContent(content: string) {
  let cleaned = content.replace(/\r\n/g, "\n");

  for (const marker of LEGACY_MARKERS) {
    const index = cleaned.indexOf(marker);
    if (index >= 0) {
      cleaned = cleaned.slice(0, index);
    }
  }

  return cleaned.replace(/\n{3,}/g, "\n\n").trim();
}
