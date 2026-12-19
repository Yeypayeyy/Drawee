// One Three.js world behind the landing. Scroll moves the camera forward through it; one cloud of dots
// changes shape from chapter to chapter (address letters -> world map -> harbour lights -> payment flow).
// Positions come from the 1440 x 900 desktop frames in design/drawee.pen.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Scene,
  TextureLoader,
  WebGLRenderer,
} from "three";
import dots from "./worlddots.json";

/** Chapter spacing in viewport heights. Chapter i holds around s = i * SEG. */
export const SEG = 1.6;
export const CHAPTERS = 7;

const FOV = 40;
const DEPTH = 8; // dots sit this far in front of the camera at each chapter
const STEP = 6; // camera travel per chapter
const N = dots.pts.length;
// ponytail: hand-measured spot of the laptop screen in hero.jpg (u, v from top-left). Tune if the image changes.
const SCREEN = [0.88, 0.57];
const MAP = { x: 440, y: 220, w: 1040, h: 540 }; // map frame in the Resolve desktop frame
const PIN = [dots.pin[0] - MAP.x, dots.pin[1] - MAP.y];
const ADDRESS = "GDXHVLW3CTZQPYJMV3VDRU3VUSIHW73EZEF";

const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rand = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** A round, soft dot for the point sprites. */
function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.beginPath();
  g.arc(32, 32, 26, 0, Math.PI * 2);
  g.fill();
  return new CanvasTexture(c);
}

/** Pixel positions of the attacker address, as drawn in chapter 2 (x 4.5%..67%, baseline ~65%). */
function textPoints(): [number, number][] {
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 60;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.font = "500 52px monospace";
  g.fillText(ADDRESS.slice(0, 24) + "…", 0, 50);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const lit: [number, number][] = [];
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (data[(y * c.width + x) * 4 + 3] > 128) lit.push([x, y]);
  const w = Math.max(...lit.map((p) => p[0]));
  return Array.from({ length: N }, (_, i) => {
    const [x, y] = lit[Math.floor(rand(i + 7) * lit.length)];
    return [0.045 + (x / w) * 0.62, 0.6 + (y / 60) * 0.07];
  });
}

export function startWorld(host: HTMLElement, onFail: () => void) {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch {
    onFail();
    return null;
  }
  renderer.setClearColor("#03050f");
  host.prepend(renderer.domElement);
  renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%";

  const scene = new Scene();
  const cam = new PerspectiveCamera(FOV, 1, 0.05, 200);
  const camZ = (c: number) => 10 - c * STEP;
  let aspect = 1;
  const viewH = (d: number) => 2 * d * Math.tan((FOV * Math.PI) / 360);

  /** Screen fraction (0..1 from top-left) at chapter c, `d` units in front of the camera, to world space. */
  const at = (u: number, v: number, c: number, d = DEPTH): [number, number, number] => [
    (u - 0.5) * viewH(d) * aspect,
    (0.5 - v) * viewH(d),
    camZ(c) - d,
  ];

  // Desk photo (chapter 1) and harbour photo (chapter 7), each covering the view like object-fit: cover.
  const loader = new TextureLoader();
  const photo = (src: string) => {
    const t = loader.load(src);
    t.colorSpace = SRGBColorSpace;
    const m = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: t, transparent: true }));
    scene.add(m);
    return m;
  };
  const desk = photo("/img/hero.jpg");
  const harbour = photo("/img/harbour.jpg");
  const IMG = 1312 / 816;

  // The dot cloud. Shapes are recomputed on resize, since they depend on the aspect ratio.
  const pos = new Float32Array(N * 3);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  const mat = new PointsMaterial({
    size: 0.06,
    map: dotTexture(),
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    color: new Color("#8fa2ff"),
  });
  const cloud = new Points(geo, mat);
  cloud.frustumCulled = false;
  scene.add(cloud);
  const text = textPoints();
  let shapes: Float32Array[] = [];

  function layout() {
    const w = host.clientWidth || innerWidth;
    const h = host.clientHeight || innerHeight;
    aspect = w / h;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.setSize(w, h, false);

    // Photos fill the view at their chapter, anchored right like the poster (object-position: right).
    const fit = (m: Mesh, c: number, d: number, right: boolean) => {
      const vh = viewH(d);
      const vw = vh * aspect;
      const [sw, sh] = vw / vh > IMG ? [vw, vw / IMG] : [vh * IMG, vh];
      m.scale.set(sw, sh, 1);
      m.position.set(right ? vw / 2 - sw / 2 : 0, 0, camZ(c) - d);
    };
    fit(desk, 0, 10, true);
    fit(harbour, 6, 14, false);

    const make = (f: (i: number) => [number, number, number]) => {
      const a = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) a.set(f(i), i * 3);
      return a;
    };
    const mapAt = (i: number, c: number) => {
      const [x, y] = dots.pts[i];
      return at((MAP.x + x) / 1440, (MAP.y + y) / 900, c);
    };
    shapes = [
      // 0: hidden inside the laptop screen of the desk photo
      make((i) => {
        const p = at(SCREEN[0], SCREEN[1], 0, 10);
        const sx = desk.scale.x, sy = desk.scale.y;
        return [desk.position.x + (SCREEN[0] - 0.5) * sx + (rand(i) - 0.5) * 0.3, (0.5 - SCREEN[1]) * sy + (rand(i + 1) - 0.5) * 0.2, p[2] + 0.01];
      }),
      // 1: the attacker's address, under the HTML text
      make((i) => at(text[i][0], text[i][1], 1)),
      // 2: world map
      make((i) => mapAt(i, 2)),
      // 3: harbour lights: rows that run into the distance
      make((i) => {
        const row = Math.floor(rand(i + 3) * 6);
        const d = 4 + row * 3 + rand(i + 9) * 2;
        return at(rand(i + 5) * 1.4 - 0.2, 0.93 + row * 0.006 + (rand(i + 11) - 0.5) * 0.01, 3, d);
      }),
      // 4: three payment lanes (moved along x every frame)
      make((i) => at(rand(i + 2), 0.86 + (i % 3) * 0.02 + (rand(i + 4) - 0.5) * 0.006, 4)),
      // 5: a faint field behind the tiles
      make((i) => at(rand(i + 6) * 1.6 - 0.3, rand(i + 8) * 1.4 - 0.2, 5, 5 + rand(i) * 20)),
      // 6: lights along the far quay of the harbour photo
      make((i) => at(rand(i + 13) * 1.2 - 0.1, 0.6 + (rand(i + 15) - 0.5) * 0.02, 6, 12 + rand(i) * 2)),
    ];
  }

  // Dot colour and brightness per chapter shape.
  const COLORS = ["#8fa2ff", "#ff7a7a", "#8fa2ff", "#fbbf24", "#5cf2a6", "#8fa2ff", "#fbbf24"].map((c) => new Color(c));
  const OPACITY = [0, 0, 0.9, 0.95, 0.8, 0.25, 0.7];
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    mouse.tx = e.clientX / innerWidth - 0.5;
    mouse.ty = e.clientY / innerHeight - 0.5;
  };
  addEventListener("pointermove", onMove);

  const resize = new ResizeObserver(layout);
  resize.observe(host);
  layout();

  let s = 0;
  let time = 0;
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    const c = Math.min(CHAPTERS - 1, Math.max(0, s / SEG));
    const i = Math.floor(c);
    // Each chapter holds, then moves on in the second half of its segment.
    const t = smooth(c - i, 0.35, 1);

    // Camera: forward through the chapters, with a dive into the laptop (0 -> 1) and to the pin (2 -> 3).
    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    let x = 0, y = 0;
    let z = camZ(i + t);
    if (i === 0) {
      const target = shapes[0].subarray(0, 3);
      const dive = smooth(t, 0, 1) ** 1.6;
      x = lerp(0, target[0], dive);
      y = lerp(0, target[1], dive);
      z = lerp(camZ(0), target[2] + 0.3, dive);
      if (t >= 0.99) z = camZ(1); // through the screen
    } else if (i === 2) {
      const pin = at((MAP.x + PIN[0]) / 1440, (MAP.y + PIN[1]) / 900, 2);
      const dive = Math.sin(t * Math.PI) * 0.8;
      x = lerp(0, pin[0], dive);
      y = lerp(0, pin[1], dive);
    }
    cam.position.set(x + mouse.x * 0.25, y - mouse.y * 0.15, z);
    cam.lookAt(x + mouse.x * 0.1, y - mouse.y * 0.05, z - 10);

    // Desk fades as the camera enters the screen; harbour comes in on the way to the last chapter.
    (desk.material as MeshBasicMaterial).opacity = 1 - smooth(c, 0.7, 0.9);
    desk.visible = c < 1;
    (harbour.material as MeshBasicMaterial).opacity = smooth(c, 5.3, 5.95);
    harbour.visible = c > 5;

    // Dots: blend from this chapter's shape to the next one.
    const a = shapes[i];
    const b = shapes[Math.min(CHAPTERS - 1, i + 1)];
    for (let k = 0; k < N * 3; k += 3) {
      // Letters break apart one by one instead of all at once.
      const tk = smooth(t, rand(k) * 0.35, 0.65 + rand(k) * 0.35);
      let ax = a[k];
      if (i === 4) {
        // Lanes flow left to right while the agents chapter holds.
        const span = viewH(DEPTH) * aspect;
        ax = ((((ax + span / 2 + time * (0.6 + (k % 3) * 0.2)) % span) + span) % span) - span / 2;
      }
      pos[k] = lerp(ax, b[k], tk);
      pos[k + 1] = lerp(a[k + 1], b[k + 1], tk) + (i === 1 ? -Math.sin(tk * Math.PI) * 0.6 : 0);
      pos[k + 2] = lerp(a[k + 2], b[k + 2], tk);
    }
    geo.attributes.position.needsUpdate = true;
    mat.color.copy(COLORS[i]).lerp(COLORS[Math.min(CHAPTERS - 1, i + 1)], t);
    // Chapter 2: the text dots light up only as the HTML address dissolves.
    mat.opacity = i === 1 ? lerp(t > 0 ? 0.9 : 0, OPACITY[2], t) : lerp(OPACITY[i], OPACITY[Math.min(CHAPTERS - 1, i + 1)], t);
    if (i === 3) mat.opacity *= 0.85 + 0.15 * Math.sin(time * 3); // lamps flicker
    mat.size = i === 3 ? lerp(0.05, 0.09, 1 - t) : 0.05;

    renderer.render(scene, cam);
  });

  return {
    scroll: (v: number) => {
      s = v;
    },
    stop() {
      renderer.setAnimationLoop(null);
      removeEventListener("pointermove", onMove);
      resize.disconnect();
      geo.dispose();
      mat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
