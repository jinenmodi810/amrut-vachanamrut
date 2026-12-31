import type { Reel } from "./api";

const THEME_COLORS: Record<string, [string, string, string]> = {
  sunrise: ["#ff7e3a", "#d9306b", "#5a1450"], ocean: ["#0f4c81", "#1b2a6b", "#0b0f2e"], forest: ["#136f4f", "#0e3b3a", "#071a1c"],
  night: ["#2a1b4f", "#140d2b", "#07050f"], lotus: ["#c2417a", "#7c2d74", "#2b0f35"], ember: ["#b4361c", "#6b1d1d", "#1f0a0a"],
};

/** Public web address, so links shared from the iPhone app open for anyone. */
export const WEB_URL = "https://jinenmodi810.github.io/amrut-vachanamrut/";
const base = () => (location.protocol.startsWith("http") ? `${location.origin}${location.pathname}` : WEB_URL);
export const reelLink = (r: Pick<Reel, "key">) => `${base()}?r=${encodeURIComponent(r.key)}`;
export const inviteLink = (code: string) => `${base()}?join=${encodeURIComponent(code)}`;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/), lines: string[] = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/** 1080×1920 image of a reel for Instagram/WhatsApp Stories. */
export async function storyImage(r: Reel): Promise<Blob> {
  const W = 1080, H = 1920, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const [a, b, d] = THEME_COLORS[r.theme] ?? THEME_COLORS.night;
  const g = ctx.createLinearGradient(0, 0, W * 0.6, H);
  g.addColorStop(0, a); g.addColorStop(0.6, b); g.addColorStop(1, d);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.2, H * 0.15, 0, W * 0.2, H * 0.15, 600);
  glow.addColorStop(0, "rgba(255,255,255,.22)"); glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

  const sys = '-apple-system, "SF Pro Display", "Helvetica Neue", sans-serif';
  const guj = '"Noto Sans Gujarati", "Gujarati Sangam MN", sans-serif';
  let y = 300;
  ctx.font = `140px ${sys}`; ctx.fillText(r.emoji || "🪔", 90, y); y += 120;
  ctx.fillStyle = "#fff"; ctx.font = `800 84px ${sys}`;
  for (const l of wrap(ctx, r.hook, 900)) { ctx.fillText(l, 90, y + 84); y += 100; }
  y += 60;
  ctx.font = `600 50px ${guj}`;
  const gl = wrap(ctx, `“${r.gujarati}”`, 860);
  ctx.font = `38px ${sys}`;
  const tl = wrap(ctx, r.translation, 860);
  const boxH = gl.length * 70 + tl.length * 52 + 100;
  ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.roundRect(70, y, 940, boxH, 40); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = `600 50px ${guj}`; let by = y + 90;
  for (const l of gl) { ctx.fillText(l, 110, by); by += 70; }
  ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.font = `38px ${sys}`; by += 10;
  for (const l of tl) { ctx.fillText(l, 110, by); by += 52; }
  y += boxH + 70;
  ctx.fillStyle = "rgba(255,255,255,.18)";
  ctx.font = `600 40px ${sys}`;
  const al = wrap(ctx, `🎯 ${r.action}`, 840);
  ctx.beginPath(); ctx.roundRect(70, y, 940, al.length * 56 + 60, 32); ctx.fill();
  ctx.fillStyle = "#fff"; let ay = y + 72;
  for (const l of al) { ctx.fillText(l, 110, ay); ay += 56; }
  ctx.font = `600 40px ${sys}`; ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.fillText(`Vachanamrut · ${r.name}`, 90, H - 230);
  ctx.font = `800 48px ${sys}`; ctx.fillText("🪔 Vachanamrut Sathi", 90, H - 150);
  ctx.font = `34px ${sys}`; ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillText("Find the vachan for your life", 90, H - 98);
  return new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
}

/** Native share sheet with the story image + link; falls back to copying the link. */
export async function shareReel(r: Reel): Promise<"shared" | "copied" | "cancelled"> {
  const url = reelLink(r);
  const text = `${r.hook}\n\n“${r.gujarati}”\n${r.translation}\n\n— Vachanamrut, ${r.name}`;
  let file: File | null = null;
  try {
    const blob = await storyImage(r);
    file = new File([blob], `amrut-${r.key}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: `${text}\n${url}` }); return "shared"; }
    if (navigator.share) { await navigator.share({ text, url }); return "shared"; }
  } catch (e) {
    const name = (e as Error).name;
    if (name === "AbortError") return "cancelled";
    // iOS Safari: making the image took too long after the tap, so ask for one more tap.
    if (name === "NotAllowedError" && file) { window.dispatchEvent(new CustomEvent("amrut:share-ready", { detail: { file, text: `${text}\n${url}` } })); return "shared"; }
  }
  await navigator.clipboard?.writeText(`${text}\n${url}`);
  return "copied";
}
