// The landing as one Three.js world. The camera travels: payer's desk -> into the laptop screen -> a GLEIF map
// on a table -> dives through the Bristol pin into the harbour at night -> a terminal tape rises into the control
// room -> pans down to the test bench -> a receipt flies past into the harbour at dusk.
// The cheque is the guide: the same card in every chapter, only its stamp (and side) changes.
// Every value is a function of the scroll position s (lib/story/config.ts), so scrolling back plays it in reverse.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Scene,
  Texture,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from "three";
import { LAND, MIN_FPS, smooth, travel } from "./config";
import { chequeTexture, type Face, H as CH, W as CW } from "./cheque";
import dots from "./worlddots.json";

const FOV = 38;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
const rand = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Camera rest pose per chapter: where it stands and what it looks at. */
const HOLD = [
  { p: v3(0, 0, 10), look: v3(0, -0.4, 0) }, // desk
  { p: v3(0, 0, -100), look: v3(0, 0, -110) }, // inside the screen
  { p: v3(0, 4, -100), look: v3(0, -6, -112) }, // map on the table
  { p: v3(0, -40, -100), look: v3(0, -40, -160) }, // harbour at night
  { p: v3(300, 0, 0), look: v3(300, 0, -10) }, // control room
  { p: v3(300, -26, 0), look: v3(300, -26, -10) }, // test bench
  { p: v3(600, 0, 0), look: v3(600, 0, -10) }, // harbour at dusk
];

// ponytail: hand-placed spots in the generated art (u, v from top-left). Tune here if an image changes.
const LAPTOP_SCREEN = [0.486, 0.305];
const SHIP = [0.74, 0.62];

export type World = { scroll(s: number): void; pause(p: boolean): void; guide(face: Face, payee?: string): void; stop(): void };

export function startWorld(host: HTMLElement, o: { ready(): void; fail(reason: string): void }): World | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch {
    o.fail("webgl");
    return null;
  }
  renderer.setClearColor("#03050f");
  const canvas = renderer.domElement;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);
  canvas.addEventListener("webglcontextlost", () => o.fail("context lost"));

  const scene = new Scene();
  const cam = new PerspectiveCamera(FOV, 1, 0.05, 600);
  scene.add(cam);
  const viewH = (d: number) => 2 * d * Math.tan((FOV * Math.PI) / 360);
  let aspect = 1;

  // ---------- pictures ----------
  const loader = new TextureLoader();
  const load = (src: string) =>
    new Promise<Texture>((res, rej) =>
      loader.load(src, (t) => {
        t.colorSpace = SRGBColorSpace;
        t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        res(t);
      }, undefined, rej),
    );
  const plane = (w: number, h: number, mat: MeshBasicMaterial) => {
    const m = new Mesh(new PlaneGeometry(w, h), mat);
    scene.add(m);
    return m;
  };
  const picture = (t: Texture, w: number) => {
    const img = t.image as { width: number; height: number };
    return plane(w, (w * img.height) / img.width, new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  };
  /** A backdrop placed `d` in front of a hold pose, big enough to cover the view with margin for tilt. */
  const backdrop = (t: Texture, hold: number, d: number, margin = 1.25) => {
    const img = t.image as { width: number; height: number };
    const h = viewH(d) * margin;
    const w = Math.max(h * aspect, (h * img.width) / img.height);
    const m = picture(t, w);
    const { p, look } = HOLD[hold];
    m.position.copy(p).add(look.clone().sub(p).normalize().multiplyScalar(d));
    m.lookAt(p);
    m.renderOrder = -1;
    (m.material as MeshBasicMaterial).color.set("#d6d6d6"); // text sits on solid sheets, so the art only needs a light dim
    return m;
  };

  // ---------- the guide: one cheque, front and back ----------
  const front = chequeTexture();
  const backTex = chequeTexture();
  front.show("plain");
  backTex.show("back");
  const cheque = new Group();
  const CW3 = 2.6;
  const CH3 = (CW3 * CH) / CW;
  const faceMat = (t: CanvasTexture) => new MeshBasicMaterial({ map: t, transparent: true });
  const chequeFront = new Mesh(new PlaneGeometry(CW3, CH3), faceMat(front.texture));
  const chequeBack = new Mesh(new PlaneGeometry(CW3, CH3), faceMat(backTex.texture));
  chequeBack.rotation.y = Math.PI;
  cheque.add(chequeFront, chequeBack);
  scene.add(cheque);

  // ---------- dots: address letters -> world map -> harbour lights ----------
  const N = dots.pts.length;
  const pos = new Float32Array(N * 3);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  const dotTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(32, 32, 24, 0, Math.PI * 2);
    g.fill();
    return new CanvasTexture(c);
  })();
  const dotMat = new PointsMaterial({ size: 0.09, map: dotTex, transparent: true, depthWrite: false, blending: AdditiveBlending, color: new Color("#8fa2ff") });
  const cloud = new Points(geo, dotMat);
  cloud.frustumCulled = false;
  scene.add(cloud);

  // ---------- near objects that hide the swaps (camera space) ----------
  const veil = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: "#fff4dc", transparent: true, depthTest: false }));
  veil.renderOrder = 10;
  veil.position.z = -0.5;
  cam.add(veil);
  const paperTex = (lines: string[], w = 512, h = 1024, title = "") => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    g.fillStyle = "#eef0fa";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#0b0f24";
    g.font = `500 26px ${getComputedStyle(document.body).getPropertyValue("--font-plex-mono") || "monospace"}`;
    if (title) g.fillText(title, 36, 70);
    lines.forEach((l, i) => g.fillText(l, 36, 150 + i * 52));
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
  };
  const tape = new Mesh(
    new PlaneGeometry(1, 2),
    new MeshBasicMaterial({
      map: paperTex(["> request_change(...)", "> needs: GDOX…3U23", "  (current owner)", "> missing: refused", "", "> registry.pay(", ">   agent, LEI,", ">   124_000_000_000)", "→ Paid to the bound", "  address"]),
      depthTest: false,
      transparent: true,
    }),
  );
  tape.renderOrder = 11;
  cam.add(tape);
  const receipt = new Mesh(
    new PlaneGeometry(1, 1.5),
    new MeshBasicMaterial({
      map: paperTex(["Contract deployed", "5ec39821…4c749daf5", "", "First LEI bound", "55e1b4fa…5deef97d57", "", "Your attempt", "refused · owner did", "not sign"], 512, 768, "DRAWEE · TESTNET RECEIPT"),
      depthTest: false,
      transparent: true,
      side: DoubleSide,
    }),
  );
  receipt.renderOrder = 11;
  cam.add(receipt);

  // ---------- scene objects, filled in once their pictures arrive ----------
  let room: Mesh | undefined, lamp: Mesh | undefined, laptop: Mesh | undefined;
  let harbourNight: Mesh | undefined, control: Mesh | undefined, bench: Mesh | undefined, dusk: Mesh | undefined;
  let shapes: Float32Array[] = [];
  let ready = 0; // how many chapters can be shown; s is clamped below the first one that is not

  const screenPoint = (hold: number, u: number, v: number, d: number) => {
    const c = cam.clone();
    c.position.copy(HOLD[hold].p);
    c.lookAt(HOLD[hold].look);
    c.updateMatrixWorld();
    const dir = v3(u * 2 - 1, 1 - v * 2, 0.5).unproject(c).sub(c.position).normalize();
    return c.position.clone().add(dir.multiplyScalar(d));
  };
  const laptopScreen = () => {
    if (!laptop) return v3(5.6, -1.5, -1.5);
    const g = (laptop.geometry as PlaneGeometry).parameters;
    const k = laptop.scale.x;
    return laptop.position.clone().add(v3((LAPTOP_SCREEN[0] - 0.5) * g.width * k, (0.5 - LAPTOP_SCREEN[1]) * g.height * k, 0));
  };
  const MAP = { y: -6, z: -112, w: 18 }; // map lies flat on the table under the chapter 3 camera
  const mapPoint = (i: number) => {
    const [x, y] = dots.pts[i];
    const h = (MAP.w * 540) / 1040;
    return v3((x / 1040 - 0.5) * MAP.w + 2.5, MAP.y, MAP.z + (y / 540 - 0.5) * h);
  };
  const pinPoint = () => {
    const h = (MAP.w * 540) / 1040;
    return v3(((dots.pin[0] - 440) / 1040 - 0.5) * MAP.w + 2.5, MAP.y, MAP.z + ((dots.pin[1] - 220) / 540 - 0.5) * h);
  };

  /** Pixel positions of the attacker address, drawn like the chapter 2 HTML. */
  function addressPoints(): [number, number][] {
    const c = document.createElement("canvas");
    c.width = 1000;
    c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.font = "500 56px monospace";
    g.fillText("GDXHVLW3CTZQPYJMV3VDRU3V…", 0, 54);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const lit: [number, number][] = [];
    for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 128) lit.push([x / c.width, y / c.height]);
    return Array.from({ length: N }, (_, i) => lit[Math.floor(rand(i + 7) * lit.length)]);
  }
  const address = addressPoints();

  function layout() {
    const w = innerWidth;
    const h = innerHeight;
    aspect = w / h;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75, Math.sqrt(2_400_000 / (w * h))));
    renderer.setSize(w, h, false);
    veil.scale.set(viewH(0.5) * aspect * 1.2, viewH(0.5) * 1.2, 1);
    const tw = viewH(1) * aspect * 0.5;
    tape.scale.set(tw, tw, 1);
    receipt.scale.set(viewH(1) * 0.9, viewH(1) * 0.9, 1);

    const make = (f: (i: number) => Vector3) => {
      const a = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) f(i).toArray(a, i * 3);
      return a;
    };
    const pin = pinPoint();
    shapes = [
      // 1: under the HTML address in chapter 2 (x 4.5%..60%, y ~63%)
      make((i) => screenPoint(1, 0.09 + address[i][0] * 0.4, 0.69 + address[i][1] * 0.035, 10)), // the pasted address in the Send window
      // 2: the world map on the table
      make(mapPoint),
      // 3: harbour lights on the water, running into the distance
      make((i) => v3((rand(i + 5) - 0.5) * 90, -44 + rand(i + 11) * 1.2, -120 - rand(i + 3) * 60)),
      // the pin, for the dive
      make(() => pin),
    ];
  }

  async function build() {
    const [roomT, lampT, laptopT] = await Promise.all(["/story/desk-room.webp", "/story/desk-lamp.webp", "/story/desk-laptop.webp"].map(load));
    layout();
    room = backdrop(roomT, 0, 16, 1.1);
    // Lamp and laptop stand where public/story/hero.webp (the poster) has them, but nearer the camera, so they
    // look the same at rest and move apart as the camera flies in. Pixel spots are in the 1376x768 room image.
    const rg = (room.geometry as PlaneGeometry).parameters;
    const onDesk = (m: Mesh, px: number, py: number, pw: number, d: number) => {
      const spot = room!.position.clone().add(v3((px / 1376 - 0.5) * rg.width, (0.5 - py / 768) * rg.height, 0));
      m.position.copy(HOLD[0].p).lerp(spot, d / 16);
      m.scale.setScalar(((pw / 1376) * rg.width * (d / 16)) / (m.geometry as PlaneGeometry).parameters.width);
    };
    lamp = picture(lampT, 1);
    onDesk(lamp, 669.5, 525, 219, 9);
    laptop = picture(laptopT, 1);
    onDesk(laptop, 1020, 532, 440, 12.5);
    ready = 1;
    o.ready();
    const rest = await Promise.all(
      ["/story/harbour-night.webp", "/story/control-room.webp", "/story/test-bench.webp", "/story/harbour-dusk.webp"].map(load),
    );
    harbourNight = backdrop(rest[0], 3, 70);
    control = backdrop(rest[1], 4, 30, 1.1);
    bench = backdrop(rest[2], 5, 30, 1.1);
    dusk = backdrop(rest[3], 6, 30, 1.1);
    ready = LAND.length;
  }

  // ---------- input ----------
  let s = 0;
  let paused = false;
  let live: { face: Face; payee?: string } | null = null;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    mouse.tx = e.clientX / innerWidth - 0.5;
    mouse.ty = e.clientY / innerHeight - 0.5;
  };
  addEventListener("pointermove", onMove);
  const onResize = () => {
    layout();
    // Backdrops depend on the aspect ratio: rebuild them by reloading the scene sizes.
    for (const [m, hold, d, margin] of [[room, 0, 16, 1.1], [harbourNight, 3, 70, 1.25], [control, 4, 30, 1.1], [bench, 5, 30, 1.1], [dusk, 6, 30, 1.1]] as const) {
      if (!m) continue;
      const img = (m.material as MeshBasicMaterial).map!.image as { width: number; height: number };
      const h = viewH(d) * margin;
      const w = Math.max(h * aspect, (h * img.width) / img.height);
      const g = m.geometry as PlaneGeometry;
      m.scale.set(w / g.parameters.width, (w * img.height) / img.width / g.parameters.height, 1);
    }
  };
  addEventListener("resize", onResize);

  // ---------- frame ----------
  let time = 0;
  let last = performance.now();
  let frames = 0;
  let measured = 0;
  const p = v3(0, 0, 0);
  const look = v3(0, 0, 0);
  const tmp = v3(0, 0, 0);

  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (document.hidden || !ready) return;
    if (!paused) time += dt;
    if (measured < 2) {
      measured += dt;
      frames++;
      if (measured >= 2 && frames / measured < MIN_FPS) return o.fail("fps");
    }
    const sc = Math.min(s, ready < LAND.length ? LAND[ready] - 0.6 : s);
    const { i, u } = travel(sc);
    const A = HOLD[i], B = HOLD[i + 1];

    // Camera
    p.copy(A.p).lerp(B.p, u);
    look.copy(A.look).lerp(B.look, u);
    if (i === 0) {
      // Fly past the lamp into the laptop screen; the screen light fills the frame, then we are inside.
      const scr = laptopScreen();
      const k = smooth(u, 0, 0.82);
      p.copy(A.p).lerp(tmp.copy(scr).add(v3(0, 0, 0.35)), k ** 1.4);
      look.copy(A.look).lerp(tmp.copy(scr).add(v3(0, 0, -5)), smooth(k, 0, 0.6));
      if (u > 0.82) p.copy(B.p), look.copy(B.look);
    } else if (i === 2) {
      // Dive through the Bristol pin, then level out over the water.
      const pin = pinPoint();
      const k = smooth(u, 0, 0.55);
      p.copy(A.p).lerp(tmp.copy(pin).add(v3(0, 0.4, 0)), k);
      look.copy(A.look).lerp(tmp.copy(pin).add(v3(0, -6, -0.5)), k);
      if (u > 0.55) {
        const k2 = smooth(u, 0.55, 1);
        p.copy(pin).add(v3(0, -3, 0)).lerp(B.p, k2);
        look.copy(pin).add(v3(0, -12, -1)).lerp(B.look, k2);
      }
    } else if (i === 3 || i === 5) {
      // Hidden swaps: jump while the tape / receipt covers the view.
      if (u < 0.5) p.copy(A.p), look.copy(A.look);
      else p.copy(B.p), look.copy(B.look);
    }
    // Idle: a slow breath and a little cursor parallax.
    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;
    const breathe = paused ? 0 : Math.sin(time * 0.6) * 0.04;
    cam.position.set(p.x + mouse.x * 0.3, p.y - mouse.y * 0.2 + breathe, p.z);
    cam.lookAt(look.x + mouse.x * 0.1, look.y - mouse.y * 0.06, look.z);

    // Desk zone
    const atDesk = i === 0 && u < 0.83;
    for (const m of [room, lamp, laptop]) if (m) m.visible = atDesk;

    // Screen light (0 -> 1) and harbour backdrops
    const glow = i === 0 ? smooth(u, 0.6, 0.8) * (1 - smooth(u, 0.84, 1)) : 0;
    (veil.material as MeshBasicMaterial).opacity = glow;
    veil.visible = glow > 0.001;
    if (harbourNight) harbourNight.visible = (i === 2 && u > 0.5) || i === 3;
    if (control) control.visible = (i === 3 && u >= 0.5) || i === 4;
    if (bench) bench.visible = i === 4 || (i === 5 && u < 0.5);
    if (dusk) dusk.visible = i === 5 && u >= 0.5;
    if (harbourNight) (harbourNight.material as MeshBasicMaterial).opacity = i === 2 ? smooth(u, 0.5, 0.9) : 1;

    // Tape rises past the camera (3 -> 4); the receipt flies at the camera (5 -> 6).
    const tu = i === 3 ? u : -1;
    tape.visible = tu > 0 && tu < 1;
    tape.position.set(0.1, lerp(-1.5, 1.5, tu) * viewH(1), -1);
    tape.rotation.z = -0.05;
    const ru = i === 5 ? u : -1;
    receipt.visible = ru > 0.05 && ru < 0.98;
    receipt.position.set(lerp(0.5, -0.2, ru), lerp(-0.4, 0.15, ru), lerp(-3, -0.3, smooth(ru, 0, 0.5)) + smooth(ru, 0.5, 1) * 0.6);
    receipt.rotation.set(-0.4 + ru * 0.5, ru * 0.6, 0.2 - ru * 0.5);

    // Dots
    const ready3 = shapes.length > 0;
    cloud.visible = ready3 && (i === 1 || i === 2 || (i === 3 && u < 1)) && !(i === 1 && u === 0);
    if (ready3 && cloud.visible) {
      const [from, to, kind] =
        i === 1 ? [shapes[0], shapes[1], "fall"] : i === 2 ? [shapes[1], u < 0.5 ? shapes[3] : shapes[2], "dive"] : [shapes[2], shapes[2], "hold"];
      const uu = i === 2 ? (u < 0.5 ? smooth(u, 0.1, 0.5) : smooth(u, 0.5, 0.95)) : u;
      const src = i === 2 && u >= 0.5 ? shapes[3] : from;
      for (let k = 0; k < N * 3; k += 3) {
        const tk = kind === "fall" ? smooth(uu, rand(k) * 0.4, 0.6 + rand(k) * 0.4) : uu;
        pos[k] = lerp(src[k], to[k], tk);
        pos[k + 1] = lerp(src[k + 1], to[k + 1], tk) + (kind === "fall" ? -Math.sin(tk * Math.PI) * 1.5 : 0);
        pos[k + 2] = lerp(src[k + 2], to[k + 2], tk);
      }
      geo.attributes.position.needsUpdate = true;
      if (i === 3) dotMat.color.set("#fbbf24");
      else dotMat.color.set(i === 1 ? "#ff7a7a" : "#8fa2ff").lerp(new Color(i === 1 ? "#8fa2ff" : "#fbbf24"), i === 1 ? smooth(u, 0.4, 0.9) : smooth(u, 0.5, 0.9));
      dotMat.opacity = i === 1 ? smooth(u, 0, 0.12) : i === 3 ? 1 - smooth(u, 0, 0.3) : 1;
      if (i === 3 || (i === 2 && u > 0.6)) dotMat.opacity *= paused ? 1 : 0.8 + 0.2 * Math.sin(time * 4);
      dotMat.size = i === 3 || (i === 2 && u > 0.5) ? 0.4 : i === 2 || (i === 1 && u > 0.6) ? 0.14 : 0.09;
    }

    // The guide: where the cheque is and which face it shows, per chapter.
    placeCheque(i, u);

    renderer.render(scene, cam);
  });

  /** Cheque pose in front of a hold pose: screen (u, v), distance d. */
  const chequeAt = (hold: number, u: number, v: number, d: number) => screenPoint(hold, u, v, d);
  function placeCheque(i: number, u: number) {
    const face = (f: Face) => front.show(f);
    cheque.visible = true;
    cheque.scale.setScalar(1);
    const q = cam.quaternion;
    if (i === 0) {
      // On the desk, in front of the laptop; it rises with the camera into the screen.
      const rest = v3(1.4, -1.8, 5);
      cheque.position.copy(rest);
      cheque.rotation.set(-1.25, 0, 0.12);
      face("plain");
      cheque.visible = u < 0.8;
    } else if (i === 1) {
      // Chapter 2: swapped by the email, bottom right; then spins and lands on the map, verified.
      const a = chequeAt(1, 0.83, 0.8, 7.5); // where the HTML cheque of chapter 2 sits
      const b = chequeAt(2, 0.78, 0.55, 7);
      const k = smooth(u, 0.3, 1);
      cheque.position.copy(a).lerp(b, k);
      cheque.quaternion.copy(q);
      cheque.rotateY(k * Math.PI * 2);
      cheque.rotateZ(-0.06 + Math.sin(time * 0.8) * 0.01);
      face(k < 0.5 ? "swapped" : "verified");
      cheque.visible = u > 0; // during the hold the HTML cheque of chapter 2 is the one on screen
    } else if (i === 2) {
      // Resolve: the card shows whatever the live lookup found.
      cheque.visible = u < 0.3;
      cheque.position.copy(chequeAt(2, 0.78, 0.55, 7));
      cheque.quaternion.copy(q);
      front.show(live?.face ?? "verified", live?.payee);
    } else if (i === 3) {
      // Rules that hold: the card turns over to its Endorsements, the change request is on its back.
      cheque.position.copy(chequeAt(3, 0.8, 0.42, 6.5));
      cheque.quaternion.copy(q);
      cheque.rotateY(Math.PI * smooth(s - LAND[3], -0.4, 0) + 0.15);
      face("pending");
      cheque.visible = u < 0.45;
    } else if (i === 4) {
      // For agents: the card folds into one line of code.
      cheque.position.copy(chequeAt(4, 0.3, 0.62, 7));
      cheque.quaternion.copy(q);
      const fold = smooth(s - LAND[4], -0.3, 0.15);
      cheque.scale.set(1, 1 - fold * 0.98, 1);
      face("verified");
      cheque.visible = fold < 0.99 && u < 0.5;
    } else if (i === 5) {
      // Arrives at the Osprey ship at dusk.
      const k = smooth(u, 0.55, 1);
      const shipPos = screenPoint(6, SHIP[0], SHIP[1], 26);
      cheque.position.copy(chequeAt(6, 0.5, 0.75, 4)).lerp(shipPos, k);
      cheque.quaternion.copy(q);
      cheque.scale.setScalar(lerp(1, 0.4, k));
      face("verified");
      cheque.visible = u > 0.5;
    }
    if (i === 6 || (i === 5 && u === 1)) cheque.visible = false;
  }

  build().catch((e) => o.fail(String(e)));

  return {
    scroll(v) {
      s = v;
    },
    pause(v) {
      paused = v;
    },
    guide(face, payee) {
      live = { face, payee };
    },
    stop() {
      renderer.setAnimationLoop(null);
      removeEventListener("pointermove", onMove);
      removeEventListener("resize", onResize);
      scene.traverse((m) => {
        if (m instanceof Mesh || m instanceof Points) {
          m.geometry.dispose();
          const mat = m.material as MeshBasicMaterial;
          mat.map?.dispose();
          mat.dispose();
        }
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}
