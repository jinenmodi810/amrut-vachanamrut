export type Vachanamrut = { id: number; code: string; section: string; number: string; title: string; date: string; text: string };

export const SECTIONS = [
  "Gadhada I", "Sarangpur", "Kariyani", "Loya", "Panchala", "Gadhada II",
  "Vartal", "Amdavad", "Gadhada III", "Jetalpur", "Additional",
] as const;

let cache: Promise<Vachanamrut[]> | null = null;
export function loadAll(): Promise<Vachanamrut[]> {
  cache ??= fetch(`${import.meta.env.BASE_URL}data/vachanamrut.json`).then((r) => r.json());
  return cache;
}

export const label = (v: Pick<Vachanamrut, "section" | "number">) => `${v.section} ${v.number}`;

/** Today's Vachanamrut: walks through all 273 in order, one per day, same for everyone. */
export function dailyIndex(total: number, date = new Date()): number {
  const epoch = Date.UTC(2026, 0, 1);
  const day = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - epoch) / 86400000);
  return ((day % total) + total) % total;
}

export const paragraphs = (t: string) => t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
