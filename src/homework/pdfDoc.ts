/**
 * Printable documents for "Download PDF": study notes and question papers. Built as a
 * self-contained HTML page (no scripts, no remote assets) that the main process prints
 * to an A4 PDF. Indic text uses Windows' Nirmala UI (Devanagari + Telugu), then Noto.
 */
import { HwExam, HwNotes, HwPage, HwSet, HwSubject, HwType } from "../api";

const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const lines = (s: string) => esc(s).replace(/\n/g, "<br>");

const CSS = `
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", "Nirmala UI", "Noto Sans Devanagari", "Noto Sans Telugu", sans-serif; color: #1f2333; font-size: 12.5pt; line-height: 1.5; margin: 0; }
  h1 { font-size: 20pt; margin: 0 0 2pt; color: #6b3fd6; }
  .meta { color: #666; font-size: 10.5pt; margin-bottom: 14pt; border-bottom: 2px solid #eee; padding-bottom: 8pt; }
  h2 { font-size: 15pt; margin: 18pt 0 6pt; color: #333; page-break-after: avoid; }
  .sec { border: 1px solid #e3e0ef; border-radius: 8pt; padding: 9pt 11pt; margin: 0 0 9pt; page-break-inside: avoid; }
  .orig { font-size: 14pt; line-height: 1.7; }
  .lab { font-size: 8.5pt; text-transform: uppercase; letter-spacing: .06em; color: #8a7fb0; font-weight: 700; margin-top: 6pt; }
  .pron { color: #0d6e6e; font-style: italic; }
  .mean { color: #333; }
  table { border-collapse: collapse; width: 100%; margin-top: 4pt; font-size: 11pt; }
  td, th { border: 1px solid #e3e0ef; padding: 3pt 6pt; text-align: left; vertical-align: top; }
  th { background: #f5f2ff; font-size: 9.5pt; }
  .box { background: #fbfaff; border-left: 4px solid #8b5cf6; padding: 7pt 10pt; margin: 6pt 0; page-break-inside: avoid; }
  ul { margin: 4pt 0 0 16pt; padding: 0; }
  .paperhead { display: flex; justify-content: space-between; border: 1.5px solid #333; padding: 6pt 10pt; margin-bottom: 10pt; font-size: 11pt; }
  .namebox { margin-bottom: 12pt; font-size: 11pt; }
  .part { font-weight: 800; font-size: 12.5pt; margin: 14pt 0 6pt; padding: 3pt 0; border-bottom: 1px solid #999; page-break-after: avoid; }
  .q { margin: 0 0 9pt; page-break-inside: avoid; display: flex; gap: 6pt; }
  .q .n { font-weight: 700; min-width: 20pt; }
  .q .body { flex: 1; }
  .q .mk { color: #666; font-size: 10pt; white-space: nowrap; }
  .opts { display: grid; grid-template-columns: 1fr 1fr; gap: 2pt 14pt; margin-top: 3pt; }
  .write { border-bottom: 1px dotted #aaa; height: 20pt; }
  .ans { margin: 0 0 8pt; page-break-inside: avoid; }
  .ans b { color: #6b3fd6; }
  .newpage { page-break-before: always; }
  img.pic { width: 26pt; height: 26pt; vertical-align: middle; margin-right: 5pt; }
`;

function doc(title: string, body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`;
}

const classText = (cls: string) => (/^PP/.test(cls) ? cls : `Class ${cls}`);
const today = () => new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

function notesBlock(n: HwNotes, indic: boolean, langName: string, pics: Record<string, string>): string {
  let h = "";
  for (const s of n.sections) {
    h += `<div class="sec"><div class="orig">${lines(s.original)}</div>`;
    if (indic && s.pronunciation) h += `<div class="lab">Pronunciation</div><div class="pron">${lines(s.pronunciation)}</div>`;
    if (s.meaning) h += `<div class="lab">${indic ? "Meaning in English" : "In simple words"}</div><div class="mean">${lines(s.meaning)}</div>`;
    if (s.hardWords.length) {
      const rel = (xs?: { word: string; say: string }[]) => (xs || []).map((x) => esc(x.word) + (x.say ? ` <span class="pron">(${esc(x.say)})</span>` : "")).join(", ");
      h += `<div class="lab">Hard words</div><table><tr><th>${indic ? langName : "Word"}</th><th>Say it</th><th>Meaning</th>`
        + `${indic ? `<th>In ${esc(langName)}</th>` : ""}<th>Similar</th><th>Opposite</th></tr>`;
      for (const w of s.hardWords) {
        const img = w.pic && pics[w.pic] ? `<img class="pic" src="${pics[w.pic]}" alt="">` : "";
        h += `<tr><td>${img}${esc(w.word)}</td><td class="pron">${esc(w.pronunciation)}</td><td>${esc(w.meaning)}</td>`
          + `${indic ? `<td>${esc(w.localMeaning || "")}</td>` : ""}<td>${rel(w.similar)}</td><td>${rel(w.opposite)}</td></tr>`;
      }
      h += `</table>`;
    }
    h += `</div>`;
  }
  if (n.summary || n.keyPoints.length) {
    h += `<div class="box">${n.summary ? `<b>Summary:</b> ${esc(n.summary)}` : ""}`;
    if (n.keyPoints.length) h += `<ul>${n.keyPoints.map((k) => `<li>${esc(k)}</li>`).join("")}</ul>`;
    h += `</div>`;
  }
  return h;
}

export function notesDocument(set: HwSet, subject: HwSubject, pages: HwPage[], langName: string, pics: Record<string, string> = {}): string {
  const indic = subject.lang !== "en";
  let body = `<h1>${esc(set.title)}</h1><div class="meta">${esc(subject.name)} · ${classText(set.cls)} · Study notes · ${today()}</div>`;
  pages.forEach((p, i) => {
    if (!p.notes) return;
    body += `<h2>${i + 1}. ${esc(p.notes.title)}</h2>` + notesBlock(p.notes, indic, langName, pics);
  });
  return doc(set.title + " – notes", body);
}

const ROMAN = ["A", "B", "C", "D"];

export function examDocument(set: HwSet, subject: HwSubject, exam: HwExam, typeLabel: Record<HwType, string>, withAnswers: boolean): string {
  const total = exam.questions.reduce((n, q) => n + q.marks, 0);
  const minutes = Math.max(15, Math.round(total * 1.5 / 5) * 5);
  let body = `<h1>${esc(set.title)}</h1><div class="meta">${esc(subject.name)} · ${classText(set.cls)} · Practice test · ${today()}</div>`;
  body += `<div class="paperhead"><span>Maximum marks: <b>${total}</b></span><span>Time: <b>${minutes} minutes</b></span><span>Questions: <b>${exam.questions.length}</b></span></div>`;
  body += `<div class="namebox">Name: ______________________ &nbsp; Date: ____________ &nbsp; Marks: _____ / ${total}</div>`;
  let n = 0, part = 0;
  let lastType: HwType | null = null;
  for (const q of exam.questions) {
    if (q.type !== lastType) {
      const count = exam.questions.filter((x) => x.type === q.type).length;
      body += `<div class="part">Section ${ROMAN[part++] || part} — ${esc(typeLabel[q.type])} (${count} × ${q.marks} = ${count * q.marks} marks)</div>`;
      lastType = q.type;
    }
    n++;
    let inner = `<div>${lines(q.q)}</div>`;
    if (q.type === "mcq" && q.options) inner += `<div class="opts">${q.options.map((o, i) => `<div>(${"abcd"[i]}) ${esc(o)}</div>`).join("")}</div>`;
    if (!withAnswers && q.type === "short") inner += `<div class="write"></div><div class="write"></div><div class="write"></div>`;
    if (!withAnswers && q.type === "long") inner += Array.from({ length: 7 }, () => `<div class="write"></div>`).join("");
    body += `<div class="q"><span class="n">${n}.</span><div class="body">${inner}</div><span class="mk">[${q.marks}]</span></div>`;
  }
  if (withAnswers) {
    body += `<div class="newpage"></div><h2>Answer key</h2>`;
    exam.questions.forEach((q, i) => {
      const opt = q.type === "mcq" && q.options ? `(${"abcd"[q.options.indexOf(q.answer)] || "?"}) ` : "";
      body += `<div class="ans"><b>${i + 1}.</b> ${opt}${lines(q.answer)}</div>`;
    });
  }
  return doc(set.title + " – test", body);
}

/** The bundled pictures of these keys as data URLs, so the stand-alone PDF page can show them. */
export async function picDataUrls(keys: string[], urlOf: (k: string) => string | null): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  await Promise.all([...new Set(keys)].map(async (k) => {
    const url = urlOf(k);
    if (!url) return;
    try {
      const img = new Image();
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error("img")); img.src = url; });
      const c = document.createElement("canvas");
      c.width = img.naturalWidth || 96; c.height = img.naturalHeight || 96;
      c.getContext("2d")?.drawImage(img, 0, 0);
      out[k] = c.toDataURL("image/png");
    } catch { /* that picture is left out of the PDF */ }
  }));
  return out;
}
