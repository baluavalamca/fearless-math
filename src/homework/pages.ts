/**
 * Turn what the child adds (photos, screenshots, pasted images, PDF textbooks) into
 * page images ready to store: JPEG, at most 1800 px wide — sharp enough for a model to
 * read small Hindi / Telugu print, small enough to upload quickly.
 * PDF.js is loaded only when a PDF is actually added (keeps the app bundle small).
 */
export interface PageImage { name: string; mime: string; base64: string; dataUrl: string }

export const MAX_PDF_PAGES = 40;
const MAX_W = 1800;

function encode(src: CanvasImageSource, w: number, h: number): string {
  const scale = Math.min(1, MAX_W / (w || MAX_W));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#fff"; // transparent screenshots → white page
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  }
  return canvas.toDataURL("image/jpeg", 0.88);
}

function toPage(name: string, dataUrl: string): PageImage {
  const m = dataUrl.match(/^data:([^;]+);base64,(.*)$/s);
  return { name, mime: m ? m[1] : "image/jpeg", base64: m ? m[2] : "", dataUrl };
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

async function imagePage(file: File): Promise<PageImage> {
  const url = await readAsDataUrl(file);
  const img = new Image();
  await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error("bad-image")); img.src = url; });
  return toPage(file.name || "Screenshot", encode(img, img.naturalWidth, img.naturalHeight));
}

async function pdfPages(file: File, onProgress?: (done: number, total: number) => void): Promise<PageImage[]> {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const total = Math.min(doc.numPages, MAX_PDF_PAGES);
  const out: PageImage[] = [];
  for (let n = 1; n <= total; n++) {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(3, MAX_W / base.width) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    await page.render({ canvasContext: ctx, viewport }).promise;
    out.push(toPage(`${file.name} · page ${n}`, encode(canvas, canvas.width, canvas.height)));
    onProgress?.(n, total);
  }
  await doc.destroy();
  return out;
}

/** Every page image found in the given files, in order. Unsupported files are skipped. */
export async function filesToPages(files: File[], onProgress?: (msg: string) => void): Promise<{ pages: PageImage[]; skipped: string[]; truncated: boolean }> {
  const pages: PageImage[] = [];
  const skipped: string[] = [];
  let truncated = false;
  for (const f of files) {
    try {
      if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
        onProgress?.(`Opening ${f.name}…`);
        const got = await pdfPages(f, (d, t) => onProgress?.(`Reading ${f.name}: page ${d} of ${t}`));
        pages.push(...got);
        // pdf.js is only asked for the first MAX_PDF_PAGES pages.
        if (got.length >= MAX_PDF_PAGES) truncated = true;
      } else if (f.type.startsWith("image/")) {
        pages.push(await imagePage(f));
      } else {
        skipped.push(f.name);
      }
    } catch {
      skipped.push(f.name);
    }
  }
  return { pages, skipped, truncated };
}
