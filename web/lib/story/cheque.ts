// The guide of the story: one cheque, drawn on a canvas so the 3D world can carry it.
// Same look as components/Cheque.tsx and the "Kartu cek" board in design/drawee.pen.
import { CanvasTexture, SRGBColorSpace } from "three";
import { DEMO } from "@/lib/demo";

export type Face = "plain" | "swapped" | "verified" | "pending" | "frozen" | "lapsed" | "back";

export const W = 1200;
export const H = 560;

const C = { card: "#0e1433", line: "#3a4380", ink: "#f2f4ff", ink2: "#c3c9ef", ink3: "#8a93c4", accent: "#5cf2a6", danger: "#ff7a7a", warn: "#fbbf24" };

const font = (v: string, fallback: string) => getComputedStyle(document.body).getPropertyValue(v).trim() || fallback;

export function chequeTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  let drawn = "";

  const display = font("--font-fraunces", "serif");
  const sans = font("--font-inter", "sans-serif");
  const mono = font("--font-plex-mono", "monospace");

  function paper() {
    g.fillStyle = C.card;
    g.beginPath();
    g.roundRect(0, 0, W, H, 18);
    g.fill();
    // Guilloche: interlaced sine waves across the paper.
    g.strokeStyle = "#1e2656";
    g.lineWidth = 1.2;
    for (let k = 0; k < 26; k++) {
      g.beginPath();
      for (let x = 0; x <= W; x += 8) {
        const y = 40 + k * 19 + Math.sin(x / 70 + k * 0.6) * 14 + Math.sin(x / 23 + k) * 3;
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
    g.strokeStyle = C.line;
    g.lineWidth = 2;
    g.strokeRect(10, 10, W - 20, H - 20);
    // Stub
    g.setLineDash([6, 8]);
    g.beginPath();
    g.moveTo(250, 24);
    g.lineTo(250, H - 24);
    g.stroke();
    g.setLineDash([]);
  }

  function text(s: string, x: number, y: number, size: number, family: string, color = C.ink, weight = "400") {
    g.font = `${weight} ${size}px ${family}`;
    g.fillStyle = color;
    g.fillText(s, x, y);
  }

  function stamp(label: string, sub: string, color: string, x: number, y: number) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.06);
    g.strokeStyle = color;
    g.lineWidth = 4;
    g.font = `700 40px ${display}`;
    const w = Math.max(g.measureText(label).width, 260) + 50;
    g.strokeRect(-w / 2, -42, w, 84);
    g.fillStyle = color;
    g.textAlign = "center";
    g.fillText(label, 0, 6);
    g.font = `500 15px ${sans}`;
    g.fillText(sub, 0, 30);
    g.restore();
  }

  function front(face: Exclude<Face, "back">, name?: string) {
    const payee = name ?? (face === "plain" ? DEMO.vendor.address : face === "swapped" ? DEMO.attacker : DEMO.vendor.name);
    const isAddr = /^[GC][A-Z0-9]{55}$/.test(payee);
    // Stub
    text("No. 000231", 34, 70, 18, mono, C.ink3);
    text("20 Dec 2026", 34, 110, 18, mono, C.ink3);
    text("INV-2026-0438", 34, 150, 18, mono, C.ink3);
    text("12,400.00 USDC", 34, 470, 20, sans, C.ink2, "600");
    // Body
    text("Drawee Registry", 290, 80, 38, display);
    text("Stellar testnet · pays in USDC", 290, 110, 17, sans, C.ink3);
    text("20 Dec 2026", 990, 80, 20, mono, C.ink2);
    text("Pay to the order of", 290, 175, 18, sans, C.ink2);
    if (isAddr) text(`${payee.slice(0, 10)}…${payee.slice(-10)}`, 290, 228, 38, mono, face === "swapped" ? C.danger : C.ink, "500");
    else {
      // Long legal names shrink to fit before the amount box.
      let size = 50;
      g.font = `400 ${size}px ${display}`;
      while (size > 26 && g.measureText(payee).width > 610) g.font = `400 ${--size}px ${display}`;
      text(payee, 290, 230, size, display);
    }
    g.fillStyle = C.ink3;
    g.fillRect(290, 250, 600, 2);
    g.strokeStyle = C.ink;
    g.lineWidth = 2;
    g.strokeRect(930, 180, 230, 74);
    text("12,400.00", 950, 232, 40, display);
    text("Twelve thousand four hundred and 00/100", 290, 300, 20, display, C.ink2);
    text(face !== "plain" && face !== "swapped" ? "2 of 2 signed on Stellar" : "No verifier signature", 290, 400, 20, sans, C.ink2, "600");
    text(`⑈${face !== "plain" && face !== "swapped" ? "648800H9FY4X3GLNAR55" : "no LEI"}⑈  CDDR3H…5OZY  ⑆ 000231`, 290, 500, 18, mono, C.ink3);
    if (face === "swapped") stamp("NOT REGISTERED", "payment blocked", C.danger, 900, 410);
    if (face === "pending") stamp("CHANGE PENDING", "old address can still cancel", C.warn, 900, 410);
    if (face === "frozen") stamp("FROZEN", "second claim on this LEI · payments refused", C.danger, 900, 410);
    if (face === "lapsed") stamp("NOT RENEWED", "GLEIF record lapsed · check another way", C.warn, 900, 410);
    if (face === "verified") {
      g.save();
      g.translate(1010, 410);
      g.rotate(-0.25);
      g.strokeStyle = C.accent;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(0, 0, 62, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = C.accent;
      g.textAlign = "center";
      g.font = `600 14px ${sans}`;
      g.fillText("VERIFIED", 0, -22);
      g.font = `700 30px ${display}`;
      g.fillText("GLEIF", 0, 12);
      g.font = `500 11px ${sans}`;
      g.fillText("renews 13 Oct 2027", 0, 34);
      g.restore();
    }
  }

  function back() {
    text("Endorsements", 290, 90, 40, display);
    text("Every change to this LEI is signed and public. Nobody edits it quietly, not even the verifier.", 290, 125, 17, sans, C.ink2);
    const rows: [string, string, string, string][] = [
      ["19 Dec 21:55", "Bound to GDOX…3U23", "verifier and owner signed", C.accent],
      ["20 Dec 09:12", "Change requested to GDXH…JCV2", "waits 72 hours in public", C.warn],
      ["20 Dec 09:40", "Change cancelled", "by the current owner", C.ink2],
      ["20 Dec 10:02", "Second claim on this LEI", "LEI frozen, payments refused", C.danger],
    ];
    rows.forEach(([d, what, why, color], i) => {
      const y = 190 + i * 70;
      text(d, 290, y, 17, mono, C.ink3);
      g.fillStyle = color;
      g.fillRect(450, y - 24, 4, 34);
      text(what, 470, y, 24, display);
      text(why, 880, y, 17, sans, C.ink3);
    });
    text("⑈648800H9FY4X3GLNAR55⑈  CDDR3H…5OZY  ⑆ 000231", 290, 500, 18, mono, C.ink3);
  }

  return {
    texture: tex,
    /** `payee` overrides the demo payee: a company name or a G/C address. */
    show(face: Face, payee?: string) {
      const key = `${face}|${payee ?? ""}`;
      if (key === drawn) return;
      drawn = key;
      g.clearRect(0, 0, W, H);
      g.textAlign = "left";
      paper();
      if (face === "back") back();
      else front(face, payee);
      tex.needsUpdate = true;
    },
  };
}
