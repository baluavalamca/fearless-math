/** Kind, child-readable messages for every failure reason the homework backend returns. */
const MSG: Record<string, string> = {
  disabled: "Robo's AI helper is switched off. A grown-up can turn it on in Parents' Corner → AI Tutor.",
  "local-unreachable": "Robo's offline model isn't running. Ask a grown-up to start it, or pick a cloud AI in Parents' Corner.",
  "bad-key": "The AI key was not accepted. A grown-up can check it in Parents' Corner → AI Tutor.",
  "image-rejected": "The AI couldn't accept this picture. Try a clearer, straighter photo of the page.",
  busy: "The AI is busy right now. Wait a minute and try again.",
  "not-schoolwork": "This doesn't look like a textbook page. Try a photo or screenshot of your book.",
  "no-text": "Robo couldn't read any text on this page. Try a sharper, well-lit photo.",
  "not-json": "Robo got muddled reading this page. Please try again.",
  "no-questions": "Robo couldn't make good questions this time. Try again, or choose more pages.",
  "no-notes": "Read at least one page first (Pages tab), then make a test.",
  "no-counts": "Choose how many questions of at least one kind.",
  "too-many-pages": "This homework already has 60 pages. Start a new homework for more.",
  "image-too-large": "That picture is too big. Try a smaller screenshot.",
};
export function friendly(reason?: string): string {
  return (reason && MSG[reason]) || "Something went wrong. Please try again.";
}
