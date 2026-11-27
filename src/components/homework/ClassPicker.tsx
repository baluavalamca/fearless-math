export const classText = (c: string) => (/^PP/.test(c) ? c : `Class ${c}`);

/** The profile's grade is a number that does not always map to one class (in
 *  Onboarding, Class 8 and Class 9 share grade 8), so ask in that case. */
export function classFromProfile(grade: number | null | undefined): string | null {
  if (grade == null || !Number.isFinite(grade)) return null;
  if (grade <= 0) return "PP1";
  if (grade >= 1 && grade <= 7) return String(grade);
  if (grade === 9) return "10";
  if (grade === 10) return "11";
  if (grade === 11) return "12";
  return null;
}

const BANDS: { label: string; items: string[] }[] = [
  { label: "🌱 Pre-primary", items: ["PP1", "PP2"] },
  { label: "🚀 Primary", items: ["1", "2", "3", "4", "5"] },
  { label: "🏙️ Middle", items: ["6", "7", "8"] },
  { label: "🎯 Secondary", items: ["9", "10"] },
  { label: "🎓 Senior", items: ["11", "12"] },
];

export function ClassPicker({ classes, value, onPick, onCancel }: {
  classes: string[]; value: string | null; onPick: (c: string) => void; onCancel?: () => void;
}) {
  return (
    <div className="fm-sh-classpick">
      <h2 className="fm-sh-h2">Which class are you in?</h2>
      {BANDS.map((b) => (
        <div key={b.label} className="fm-sh-band">
          <span className="fm-sh-bandlabel">{b.label}</span>
          <div className="fm-sh-chips">
            {b.items.filter((c) => classes.includes(c)).map((c) => (
              <button key={c} className={"fm-chip" + (value === c ? " on" : "")} onClick={() => onPick(c)}>{classText(c)}</button>
            ))}
          </div>
        </div>
      ))}
      {onCancel && <button className="fm-secondary" onClick={onCancel}>Keep {value ? classText(value) : "current class"}</button>}
    </div>
  );
}
