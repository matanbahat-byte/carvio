// Text extraction helpers. PDF text comes as positioned fragments; joining them with spaces loses headings and bullets,
// so fragments are grouped into lines by their vertical position.
export type PdfItem = { str: string; transform?: number[]; hasEOL?: boolean };

export function pdfItemsToText(items: PdfItem[]): string {
  const lines: string[] = []; let current = ""; let lastY: number | null = null; let lastH = 10;
  const push = () => { if (current.trim()) lines.push(current.replace(/[ \t]+/g, " ").trim()); current = ""; };
  for (const item of items) {
    const y = item.transform ? item.transform[5] : null; const h = item.transform ? Math.abs(item.transform[3]) || lastH : lastH;
    if (lastY !== null && y !== null && Math.abs(y - lastY) > Math.max(2, h * 0.5)) push();
    current += (current && item.str && !/\s$/.test(current) && !/^[\s,.;:)]/.test(item.str) ? " " : "") + item.str;
    if (y !== null) lastY = y; lastH = h;
    if (item.hasEOL) push();
  }
  push();
  return lines.join("\n");
}

/** Cleans extracted text: unify bullets, drop page-number-only lines, collapse blank runs. Keeps every real word. */
export function normalizeExtracted(text: string): string {
  return text.replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ").split("\n").map(l => l.replace(/^[\s]*[●▪◦‣·∙■□➢➤✓]\s*/u, "• ").replace(/[ \t]+$/g, "")).filter((l, i, a) => !(/^\s*(?:page\s*)?\d{1,2}(?:\s*(?:\/|of)\s*\d{1,2})?\s*$/i.test(l) && a.length > 3)).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
