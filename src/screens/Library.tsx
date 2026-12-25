import Icon from "../components/Icon";
import { useMemo, useState } from "react";
import type { Nav } from "../App";
import { SECTIONS, label, type Vachanamrut } from "../lib/data";
import { useStore } from "../lib/store";

export default function Library({ all, nav }: { all: Vachanamrut[]; nav: Nav }) {
  const read = useStore((s) => s.read);
  const bookmarks = useStore((s) => s.bookmarks);
  const [q, setQ] = useState("");
  const [sec, setSec] = useState<string>("Gadhada I");

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t) return all.filter((v) => label(v).toLowerCase().includes(t) || v.title.includes(q.trim()) || v.text.includes(q.trim()));
    if (sec === "Saved") return all.filter((v) => bookmarks.includes(v.id));
    return all.filter((v) => v.section === sec);
  }, [all, q, sec, bookmarks]);

  const nextUnread = all.find((v) => !read[v.id]);

  return (
    <div className="pad">
      <h1 className="h1">Vachanamrut</h1>
      <p className="muted small">{Object.keys(read).length} of {all.length} read</p>
      {nextUnread && (
        <button className="card continue" onClick={() => nav.open(nextUnread.id)}>
          <span className="cont-ic"><Icon name="play" size={26} /></span><span className="grow"><span className="eyebrow">Continue reading</span><b>{label(nextUnread)}</b><span className="gu muted">{nextUnread.title}</span></span>
        </button>
      )}
      <label className="search-box"><Icon name="search" size={18} /><input placeholder="Search Gadhada I 37, માયા…" value={q} onChange={(e) => setQ(e.target.value)} />{q && <button onClick={() => setQ("")} aria-label="Clear"><Icon name="x" size={16} /></button>}</label>
      {!q && (
        <div className="chips scroll">
          {[...SECTIONS, "Saved"].map((s) => {
            const items = all.filter((v) => v.section === s);
            const n = items.filter((v) => read[v.id]).length;
            return <button key={s} className={`chip ${sec === s ? "on" : ""}`} onClick={() => setSec(s)}>{s === "Saved" ? "Saved" : <>{s}<i className="cnt">{n}/{items.length}</i></>}</button>;
          })}
        </div>
      )}
      <ul className="list">
        {list.map((v) => (
          <li key={v.id}>
            <button className="row" onClick={() => nav.open(v.id)}>
              <span className={`dot ${read[v.id] ? "on" : ""}`}>{read[v.id] ? <Icon name="check" size={16} stroke={2.6} /> : v.number}</span>
              <span className="rt"><b>{label(v)}</b><span className="gu muted">{v.title}</span></span>
              <span className="chev"><Icon name="chev" size={18} /></span>
            </button>
          </li>
        ))}
        {!list.length && <p className="muted">Nothing here yet.</p>}
      </ul>
    </div>
  );
}
