import { useEffect, useRef, useState } from "react";
import { api, HwCatalog, HwPage, HwSet } from "../../api";
import { filesToPages, MAX_PDF_PAGES } from "../../homework/pages";
import { friendly } from "../../homework/messages";

const thumbs = new Map<string, string>();

export function PageThumb({ setId, page, className }: { setId: string; page: HwPage; className?: string }) {
  const [url, setUrl] = useState(thumbs.get(page.id) || "");
  useEffect(() => {
    if (url) return;
    let on = true;
    api.hw.pageImage({ id: setId, pageId: page.id }).then((r) => {
      if (r.ok && r.base64 && on) { const u = `data:${r.mime};base64,${r.base64}`; thumbs.set(page.id, u); setUrl(u); }
    }).catch(() => { /* thumbnail stays blank */ });
    return () => { on = false; };
  }, [page.id]);
  return url ? <img src={url} alt={page.name || "Textbook page"} className={className} /> : <div className={(className || "") + " blank"} />;
}

/** Add pages (photos, screenshots, PDFs: pick, drop or paste) and see each page's reading status. */
export function PagesTab({ set, cat, queue, reading, onChanged, onRead, onOpenNotes }: {
  set: HwSet; cat: HwCatalog; queue: string[]; reading: string | null;
  onChanged: () => Promise<void>; onRead: (ids: string[]) => void; onOpenNotes: () => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [big, setBig] = useState<HwPage | null>(null);

  async function addFiles(files: File[]) {
    if (!files.length) return;
    setNote(null);
    setBusy("Preparing pages…");
    try {
      const { pages, skipped, truncated } = await filesToPages(files, setBusy);
      const added: string[] = [];
      for (let i = 0; i < pages.length; i++) {
        setBusy(`Saving page ${i + 1} of ${pages.length}…`);
        const r = await api.hw.addPage({ id: set.id, imageBase64: pages[i].base64, mime: pages[i].mime, name: pages[i].name });
        if (r.ok && r.page) { added.push(r.page.id); thumbs.set(r.page.id, pages[i].dataUrl); }
        else { setNote(friendly(r.reason)); break; }
      }
      await onChanged();
      const warn = [
        skipped.length ? `Skipped (not a picture or PDF): ${skipped.join(", ")}.` : "",
        truncated ? `Only the first ${MAX_PDF_PAGES} pages of a PDF are added — add the rest as another homework.` : "",
      ].filter(Boolean).join(" ");
      if (warn) setNote(warn);
      if (added.length) onRead(added);
    } finally { setBusy(null); }
  }

  // Ctrl+V a screenshot straight in.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files || []).filter((f) => f.type.startsWith("image/"));
      if (files.length) { e.preventDefault(); void addFiles(files); }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [set.id]);

  async function remove(p: HwPage) {
    if (!window.confirm("Remove this page and its notes?")) return;
    await api.hw.removePage({ id: set.id, pageId: p.id });
    thumbs.delete(p.id);
    await onChanged();
  }
  async function move(p: HwPage, delta: number) {
    await api.hw.movePage({ id: set.id, pageId: p.id, delta });
    await onChanged();
  }

  const unread = set.pages.filter((p) => !p.notes && !queue.includes(p.id)).map((p) => p.id);

  return (
    <div className="fm-sh-pages">
      <div className={"fm-sh-drop" + (drag ? " on" : "")}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); void addFiles(Array.from(e.dataTransfer.files)); }}>
        <div className="fm-sh-drop-ico">📷 🖼️ 📕</div>
        <b>Add textbook pages</b>
        <span>Photos, screenshots or a PDF of your book. Drop them here, paste a screenshot (Ctrl+V), or</span>
        <button className="fm-primary" disabled={!!busy} onClick={() => fileRef.current?.click()}>{busy || "Choose files"}</button>
        <input ref={fileRef} type="file" accept="image/*,application/pdf,.pdf" multiple hidden
          onChange={(e) => { const f = Array.from(e.target.files || []); e.target.value = ""; void addFiles(f); }} />
        {!cat.sarvam && <small className="fm-sh-dim">Tip: with a Sarvam voice key (Parents' Corner → Voice), pronunciation is read aloud in a natural Hindi / Telugu voice.</small>}
      </div>
      {note && <div className="fm-sh-note">{note}</div>}

      {set.pages.length > 0 && (
        <div className="fm-sh-row">
          {unread.length > 0 && <button className="fm-primary" onClick={() => onRead(unread)}>🤖 Read {unread.length} page{unread.length === 1 ? "" : "s"}</button>}
          {set.pages.some((p) => p.notes) && <button className="fm-secondary" onClick={onOpenNotes}>📝 Open study notes</button>}
        </div>
      )}

      <div className="fm-sh-thumbs">
        {set.pages.map((p, i) => {
          const state = reading === p.id ? "reading" : queue.includes(p.id) ? "queued" : p.notes ? "done" : p.error ? "error" : "new";
          return (
            <figure key={p.id} className={"fm-sh-thumb " + state}>
              <button className="fm-sh-thumb-img" onClick={() => setBig(p)} title="See bigger"><PageThumb setId={set.id} page={p} /></button>
              <figcaption>
                <b>Page {i + 1}</b>
                <span className="fm-sh-state">
                  {state === "done" && <>✅ {p.notes!.title}</>}
                  {state === "reading" && <>⏳ Reading…</>}
                  {state === "queued" && <>🕒 Waiting</>}
                  {state === "new" && <>Not read yet</>}
                  {state === "error" && <>⚠️ {friendly(p.error!)}</>}
                </span>
                <span className="fm-sh-thumb-actions">
                  {(state === "error" || state === "done" || state === "new") && (
                    <button onClick={() => onRead([p.id])} title={state === "done" ? "Read again" : "Read this page"}>{state === "done" ? "↻" : "🤖"}</button>
                  )}
                  <button onClick={() => move(p, -1)} disabled={i === 0} title="Move earlier">↑</button>
                  <button onClick={() => move(p, 1)} disabled={i === set.pages.length - 1} title="Move later">↓</button>
                  <button onClick={() => remove(p)} title="Remove page">🗑️</button>
                </span>
              </figcaption>
            </figure>
          );
        })}
      </div>

      {big && (
        <div className="fm-sh-lightbox" onClick={() => setBig(null)} role="dialog" aria-label="Page preview">
          <PageThumb setId={set.id} page={big} className="fm-sh-lightbox-img" />
        </div>
      )}
    </div>
  );
}
