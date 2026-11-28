import { HwWord } from "../../api";
import { SayButton, sayIn } from "../../homework/voice";
import { picUrl } from "../ObjectIcon";

/**
 * One hard word: the word + how to say it + English meaning, its meaning explained in
 * the chapter's own language, and similar / opposite words (tap a word to hear it).
 */
export function HardWord({ w, bcp, htmlLang, langName, indic }: {
  w: HwWord; bcp: string; htmlLang: string; langName: string; indic: boolean;
}) {
  const chip = (x: { word: string; say: string }, kind: string) => (
    <button key={kind + x.word} type="button" className={"fm-sh-wchip " + kind} lang={htmlLang}
      title={`Hear ${x.word}`} onClick={() => sayIn(x.word, bcp, "chip|" + x.word)}>
      {x.word}{x.say && <i> ({x.say})</i>}
    </button>
  );
  const pic = picUrl(w.pic);
  return (
    <li className={"fm-sh-hw" + (pic ? " has-pic" : "")}>
      {pic && <img className="fm-sh-hw-pic" src={pic} alt="" width={56} height={56} draggable={false} />}
      <div className="fm-sh-hw-main">
      <div className="fm-sh-hw-top">
        <SayButton text={w.word} bcp={bcp} label={`Say ${w.word}`} small />
        <b lang={htmlLang}>{w.word}</b>
        {w.pronunciation && <i>({w.pronunciation})</i>}
        <span>— {w.meaning}</span>
      </div>
      {indic && w.localMeaning && (
        <div className="fm-sh-hw-local">
          <span className="fm-sh-hw-lab">📖 {langName}</span>
          <span lang={htmlLang}>{w.localMeaning}</span>
          <SayButton text={w.localMeaning} bcp={bcp} label={`Hear the meaning in ${langName}`} small />
        </div>
      )}
      {((w.similar?.length ?? 0) > 0 || (w.opposite?.length ?? 0) > 0) && (
        <div className="fm-sh-hw-rel">
          {(w.similar?.length ?? 0) > 0 && (
            <span className="fm-sh-hw-group"><span className="fm-sh-hw-lab">≈ Similar</span>{w.similar!.map((x) => chip(x, "sim"))}</span>
          )}
          {(w.opposite?.length ?? 0) > 0 && (
            <span className="fm-sh-hw-group"><span className="fm-sh-hw-lab">⇄ Opposite</span>{w.opposite!.map((x) => chip(x, "opp"))}</span>
          )}
        </div>
      )}
      </div>
    </li>
  );
}
