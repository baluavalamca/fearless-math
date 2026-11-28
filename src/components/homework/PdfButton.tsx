import { useState } from "react";
import { api } from "../../api";

/** "Download PDF": builds the HTML lazily, asks where to save, then offers to open it. */
export function PdfButton({ label, fileName, build, disabled }: {
  label: string; fileName: string; build: () => string | Promise<string>; disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  async function go() {
    setBusy(true); setErr(null); setSaved(null);
    try {
      const r = await api.savePdf({ html: await build(), fileName });
      if (r.ok && r.path) setSaved(r.path);
      else if (r.reason !== "cancelled") setErr("Couldn't make the PDF. Please try again.");
    } catch {
      setErr("Couldn't make the PDF. Please try again.");
    } finally { setBusy(false); }
  }
  return (
    <span className="fm-sh-pdf">
      <button type="button" className="fm-secondary" disabled={busy || disabled} onClick={go}>
        {busy ? "Making PDF…" : `⬇️ ${label}`}
      </button>
      {saved && <button type="button" className="fm-sh-link" onClick={() => api.openPdf(saved)}>Saved ✓ Open PDF</button>}
      {err && <span className="fm-sh-err">{err}</span>}
    </span>
  );
}
