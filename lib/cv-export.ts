// DOCX export without dependencies: a minimal OOXML package written as an uncompressed zip. Text stays real, selectable text.
import { type CvDocument, hasHebrew, isBullet, stripBullet } from "./cv-parse.ts";
import { type Density, docIsRtl, templateById } from "./cv-templates.ts";

const enc = new TextEncoder();
const crcTable = (() => { const t: number[] = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

export function zipStore(files: { name: string; data: Uint8Array }[]): Uint8Array {
  const chunks: Uint8Array[] = []; const central: Uint8Array[] = []; let offset = 0;
  const u16 = (n: number) => [n & 255, (n >> 8) & 255]; const u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  for (const f of files) {
    const name = enc.encode(f.name); const crc = crc32(f.data);
    const local = new Uint8Array([0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(f.data.length), ...u32(f.data.length), ...u16(name.length), ...u16(0), ...name]);
    chunks.push(local, f.data);
    central.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(f.data.length), ...u32(f.data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...name]));
    offset += local.length + f.data.length;
  }
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array([0x50, 0x4b, 5, 6, ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(offset), ...u16(0)]);
  const all = [...chunks, ...central, end]; const out = new Uint8Array(all.reduce((n, c) => n + c.length, 0)); let p = 0;
  for (const c of all) { out.set(c, p); p += c.length; }
  return out;
}

const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fontOf = (id: string) => (id === "executive" ? "Georgia" : "Arial");
export function buildDocx(doc: CvDocument, templateId: string, density: Density = "normal"): Uint8Array {
  const tpl = templateById(templateId); const rtlDoc = docIsRtl(doc); const accent = tpl.accent.replace("#", "");
  const size = { compact: 19, normal: 21, airy: 22 }[density];
  const para = (text: string, o: { bold?: boolean; size?: number; color?: string; bullet?: boolean; before?: number; after?: number; caps?: boolean; center?: boolean } = {}) => {
    const rtl = hasHebrew(text) ? true : (!/[A-Za-z]/.test(text) && rtlDoc);
    const f = fontOf(tpl.id);
    const rpr = `<w:rPr><w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/>${o.bold ? "<w:b/><w:bCs/>" : ""}${o.caps ? "<w:caps/>" : ""}${o.color ? `<w:color w:val="${o.color}"/>` : ""}<w:sz w:val="${o.size || size}"/><w:szCs w:val="${o.size || size}"/>${rtl ? "<w:rtl/>" : ""}</w:rPr>`;
    const ppr = `<w:pPr>${rtl ? "<w:bidi/>" : ""}<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 60}"/>${o.bullet ? `<w:ind w:${rtl ? "right" : "left"}="360" w:hanging="260"/>` : ""}${o.center ? '<w:jc w:val="center"/>' : ""}</w:pPr>`;
    return `<w:p>${ppr}<w:r>${rpr}<w:t xml:space="preserve">${x((o.bullet ? "• " : "") + text)}</w:t></w:r></w:p>`;
  };
  const parts: string[] = [];
  if (doc.name) parts.push(para(doc.name, { bold: true, size: tpl.nameSize * 2, color: accent, after: 40, center: tpl.center }));
  doc.contact.split("\n").map(l => l.trim()).filter(Boolean).forEach(l => parts.push(para(l, { size: size - 2, after: 20, center: tpl.center })));
  const order = tpl.order; const secs: typeof doc.sections = []; for (const k of order) secs.push(...doc.sections.filter(s => s.key === k));
  for (const s of secs) {
    parts.push(para(s.heading, { bold: true, size: size + 3, color: accent, before: 200, after: 80, caps: tpl.head !== "mono" && tpl.head !== "bar" }));
    for (const raw of s.body.split("\n")) { const t = raw.trim(); if (!t) continue; if (isBullet(t)) parts.push(para(stripBullet(t), { bullet: true })); else parts.push(para(t, { bold: s.key === "experience" && t.split(/\s+/).length <= 9, before: s.key === "experience" ? 80 : 0 })); }
  }
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${parts.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000" w:header="500" w:footer="500" w:gutter="0"/>${rtlDoc ? "<w:bidi/>" : ""}</w:sectPr></w:body></w:document>`;
  const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  return zipStore([{ name: "[Content_Types].xml", data: enc.encode(types) }, { name: "_rels/.rels", data: enc.encode(rels) }, { name: "word/document.xml", data: enc.encode(document) }]);
}
