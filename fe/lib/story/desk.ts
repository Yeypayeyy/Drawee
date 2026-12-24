// The two things on the hero's desk, built from code: a thin aluminium laptop whose lid really turns on its hinge, and
// a round table lamp, opal glass on an aluminium stem. Both stand on y = 0, front towards +z. world.ts places and lights them.
import {
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Vector2,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { MARK } from "@/lib/mark";
import { SCREEN_ASPECT } from "./config";

const metal = (color: string, roughness = 0.38) => new MeshStandardMaterial({ color, metalness: 0.9, roughness });

/** A rounded rectangle, centred on (0, 0). */
const rounded = (w: number, h: number, r: number) => {
  const s = new Shape();
  const x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
};
/** A slab of it, `t` thick from z = 0 up, with softened edges. */
const slab = (w: number, h: number, t: number, r: number, bevel: number) =>
  new ExtrudeGeometry(rounded(w - 2 * bevel, h - 2 * bevel, r - bevel), {
    depth: t - 2 * bevel,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 12,
  }).translate(0, 0, bevel);
const flat = (w: number, h: number, r: number) => new ShapeGeometry(rounded(w, h, r), 10);

export const LAPTOP_W = 4.4;
const RIM = 0.03, BEZEL = 0.075, CHIN = 0.14;
export const GLASS_W = LAPTOP_W - 2 * (RIM + BEZEL);
export const GLASS_H = GLASS_W / SCREEN_ASPECT;
const DEPTH = GLASS_H + 2 * RIM + BEZEL + CHIN;
const BASE = 0.15, LID = 0.065;
const GLASS_Y = RIM + CHIN + GLASS_H / 2;

/** Key widths per row, in units; every row is stretched to the same length. */
const KEYS = [
  Array(14).fill(1),
  [...Array(13).fill(1), 1.5],
  [1.5, ...Array(13).fill(1)],
  [1.8, ...Array(11).fill(1), 1.7],
  [2.3, ...Array(10).fill(1), 2.2],
  [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1, 1],
];

/** What is printed on rows 2 to 5; the wide keys stay blank. */
const LETTERS = [[..."`1234567890-="], ["", ..."QWERTYUIOP[]\\"], ["", ..."ASDFGHJKL;'"], ["", ..."ZXCVBNM,./"]];

export function makeLaptop() {
  const group = new Group();
  const alu = metal("#c3c8d4");
  const dark = new MeshStandardMaterial({ color: "#0a0c14", roughness: 0.6, metalness: 0.2 });

  const base = new Mesh(slab(LAPTOP_W, DEPTH, BASE, 0.17, 0.035), alu);
  base.rotation.x = -Math.PI / 2;
  group.add(base);

  const top = (g: ShapeGeometry, m: MeshStandardMaterial, z: number, lift = 0.002) => {
    const mesh = new Mesh(g, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, BASE + lift, z);
    group.add(mesh);
  };
  const kw = LAPTOP_W * 0.86, kd = DEPTH * 0.46, kz = -DEPTH * 0.17;
  top(flat(kw, kd, 0.06), dark, kz);
  top(flat(LAPTOP_W * 0.4, DEPTH * 0.33, 0.07), metal("#8d93a3", 0.5), DEPTH * 0.28);
  top(flat(LAPTOP_W * 0.4 - 0.016, DEPTH * 0.33 - 0.016, 0.064), metal("#b9bfcc", 0.42), DEPTH * 0.28, 0.004);

  const keyMat = new MeshStandardMaterial({ color: "#1d202c", roughness: 0.65, metalness: 0.1 });
  const keys = new InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.12), keyMat, KEYS.flat().length);
  const pad = 0.05, gap = 0.035;
  const rowH = (kd - 2 * pad) / (KEYS.length - 0.4);
  let n = 0, z = kz - kd / 2 + pad;
  KEYS.forEach((row, i) => {
    const h = i ? rowH : rowH * 0.6; // the function row is shorter
    const unit = (kw - 2 * pad) / row.reduce((a, b) => a + b, 0);
    let x = -kw / 2 + pad;
    for (const u of row) {
      const w = u * unit;
      keys.setMatrixAt(n++, new Matrix4().makeScale(w - gap, 0.05, h - gap).setPosition(x + w / 2, BASE + 0.012, z + h / 2));
      x += w;
    }
    z += h;
  });
  group.add(keys);
  // The letters, printed on one clear sheet just above the keys.
  const ink = document.createElement("canvas");
  ink.width = 1536;
  ink.height = Math.round((ink.width * kd) / kw);
  const pen = ink.getContext("2d")!;
  pen.fillStyle = "#cfd5ea";
  pen.font = `500 ${Math.round(ink.width / 58)}px system-ui, sans-serif`;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const px = ink.width / kw;
  LETTERS.forEach((row, i) => {
    const h = (kd - 2 * pad) / (KEYS.length - 0.4);
    const unit = (kw - 2 * pad) / KEYS[i + 1].reduce((a, b) => a + b, 0);
    let x = pad;
    KEYS[i + 1].forEach((u, j) => {
      pen.fillText(row[j] ?? "", (x + (u * unit) / 2) * px, (pad + (i + 1.1) * h) * px);
      x += u * unit;
    });
  });
  const inkMap = new CanvasTexture(ink);
  inkMap.colorSpace = SRGBColorSpace;
  inkMap.anisotropy = 8;
  const print = new Mesh(new PlaneGeometry(kw, kd), new MeshBasicMaterial({ map: inkMap, transparent: true, depthWrite: false, opacity: 0.75 }));
  print.rotation.x = -Math.PI / 2;
  print.position.set(0, BASE + 0.0385, kz);
  group.add(print);
  // The finger notch in the front edge.
  const notch = new Mesh(new RoundedBoxGeometry(0.62, 0.035, 0.03, 3, 0.012), metal("#6d7385", 0.5));
  notch.position.set(0, BASE - 0.015, DEPTH / 2 - 0.008);
  group.add(notch);

  const lid = new Group();
  lid.position.set(0, BASE + 0.012, -DEPTH / 2 + 0.03);
  group.add(lid);
  const barrel = new Mesh(new CylinderGeometry(0.05, 0.05, LAPTOP_W * 0.8, 20), dark);
  barrel.rotation.z = Math.PI / 2;
  barrel.position.copy(lid.position).setY(BASE);
  group.add(barrel);
  const shell = new Mesh(slab(LAPTOP_W, DEPTH, LID, 0.17, 0.02), alu);
  shell.position.set(0, DEPTH / 2, -LID);
  lid.add(shell);
  const face = new Mesh(flat(LAPTOP_W - 2 * RIM, DEPTH - 2 * RIM, 0.145), new MeshStandardMaterial({ color: "#020308", roughness: 0.3, metalness: 0, envMapIntensity: 0.25 }));
  face.position.set(0, DEPTH / 2, 0.002);
  lid.add(face);
  const glass = new Group(); // where the page's own HTML goes
  glass.position.set(0, GLASS_Y, 0.004);
  lid.add(glass);

  // Our nib on the lid, upright for whoever closes it.
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.translate(256, 256);
  g.scale(5, 5);
  g.translate(-53, -50);
  g.fillStyle = "#fff";
  g.fill(new Path2D(MARK));
  const logoMap = new CanvasTexture(c);
  logoMap.anisotropy = 4;
  const logo = new Mesh(
    new PlaneGeometry(0.95, 0.95),
    new MeshStandardMaterial({ color: "#fff4dc", alphaMap: logoMap, transparent: true, metalness: 0.35, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  logo.position.set(0, DEPTH / 2, -LID - 0.003);
  logo.rotation.set(0, Math.PI, Math.PI);
  lid.add(logo);

  return {
    group,
    glass,
    depth: DEPTH,
    /** 0 shut, 90 upright, more leans back. */
    open(deg: number) {
      lid.rotation.x = ((90 - deg) * Math.PI) / 180;
    },
  };
}

export const LAMP_W = 2.3;
export const LAMP_H = 3.45;

export function makeLamp() {
  const group = new Group();
  const alu = metal("#c3c8d4", 0.34);
  alu.side = DoubleSide;
  const turn = (pts: [number, number][], m: MeshStandardMaterial) => {
    const mesh = new Mesh(new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), 72), m);
    group.add(mesh);
    return mesh;
  };
  turn([[0, 0], [0.72, 0], [0.75, 0.02], [0.75, 0.07], [0.72, 0.1], [0.12, 0.115], [0.075, 0.15], [0.07, 0.3]], alu);
  const stem = new Mesh(new CylinderGeometry(0.07, 0.07, 2.5, 28), alu);
  stem.position.y = 1.45;
  group.add(stem);
  // The dome: a little flatter than a half ball, with a rolled edge.
  const R = LAMP_W / 2, rise = 0.95, y0 = LAMP_H - rise;
  const dome = Array.from({ length: 25 }, (_, i) => {
    const a = (i / 24) * (Math.PI / 2);
    return [R * Math.cos(a) + 1e-4, y0 + rise * Math.sin(a)] as [number, number];
  });
  // Opal glass, lit from inside: brightest near the rim, where the bulb is.
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 128;
  const g = c.getContext("2d")!;
  const fade = g.createLinearGradient(0, 128, 0, 0);
  for (const [at, v] of [[0, 205], [0.12, 255], [0.45, 215], [1, 120]]) fade.addColorStop(at, `rgb(${v} ${v} ${v})`);
  g.fillStyle = fade;
  g.fillRect(0, 0, 4, 128);
  const glassMap = new CanvasTexture(c);
  glassMap.colorSpace = SRGBColorSpace;
  const opal = new MeshStandardMaterial({ color: "#8d8578", emissive: "#ffb35c", emissiveMap: glassMap, roughness: 0.28, side: DoubleSide });
  turn([[R - 0.045, y0 - 0.012], [R - 0.012, y0 - 0.03], ...dome], opal);
  // The metal seat that holds the glass on the stem.
  turn([[0.07, y0 - 0.1], [0.26, y0 - 0.06], [0.28, y0 - 0.02], [0.28, y0 + 0.02]], alu);

  const warm = new Color("#ffb765"), cold = new Color("#e8eeff");
  return {
    group,
    bulbY: y0,
    /** `white` 0..1 picks the light's colour, `on` its strength. */
    light(white: number, on: number) {
      opal.emissive.lerpColors(warm, cold, white);
      opal.emissiveIntensity = 0.95 * on;
    },
  };
}

/** A soft round patch: black for a contact shadow, coloured for a pool of light. */
export function makePatch(stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const fill = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, colour] of stops) fill.addColorStop(at, colour);
  g.fillStyle = fill;
  g.fillRect(0, 0, 256, 256);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  const m = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}
