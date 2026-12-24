// Loads the original Gujarati Vachanamrut text (public domain, 1819-1829) at cold start.
// Source: Rinil-Parmar/paramrut, pinned to a commit so the text never changes underneath us.
// The same mapping is used by scripts/build-data.py for the app's bundled copy.
export type V = { id: number; code: string; section: string; number: string; title: string; date: string; text: string };

const SRC =
  "https://raw.githubusercontent.com/Rinil-Parmar/paramrut/d79a61756dd39f5a6b16ba0b75799c62f821f53d/data/vachanamrut.json";

const SECTIONS: Record<string, [string, string]> = {
  GP: ["Gadhada I", "GI"], S: ["Sarangpur", "S"], K: ["Kariyani", "K"], L: ["Loya", "L"], P: ["Panchala", "P"],
  GM: ["Gadhada II", "GII"], V: ["Vartal", "V"], A: ["Amdavad", "A"], GA: ["Gadhada III", "GIII"],
  J: ["Jetalpur", "J"], KB: ["Additional", "X"],
};

type Raw = { id: number | null; section_code: string; number: string; title_gu: string; name_gu: string; date: string; text: string };

export async function loadCorpus(): Promise<V[]> {
  const raw = (await (await fetch(SRC)).json()) as Raw[];
  return raw
    .filter((x) => x.id !== null && SECTIONS[x.section_code])
    .map((x) => {
      const [section, ab] = SECTIONS[x.section_code];
      const t = x.title_gu ?? "";
      const title = t.includes(":") ? t.split(":").slice(1).join(":").trim() : t.includes(" - ") ? t.split(" - ").slice(1).join(" - ").trim() : x.name_gu;
      return { id: x.id as number, code: `${ab}-${x.number}`, section, number: x.number, title, date: x.date, text: x.text.trim() };
    });
}
