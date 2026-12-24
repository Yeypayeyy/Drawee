// The hero as a small Three.js world: the payer's desk at night. One camera flight into the laptop screen, and at the
// end of "How it works" a step back while the laptop shuts. The laptop's screen is the real HTML of "How it works"
// ([data-screen]), pinned every frame onto the glass, so the flight ends inside the page with no hand-over. Every value
// is a function of the scroll position s (lib/story/config.ts).
import {
  AmbientLight,
  Box3,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MirroredRepeatWrapping,
  CanvasTexture,
  MeshStandardMaterial,
  MeshBasicMaterial,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  SRGBColorSpace,
  Scene,
  Texture,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { isWhite } from "@/lib/lamp";
import { CLOSE, FPS_WINDOW, LENGTH, MIN_FPS, flight, screenBox, smooth } from "./config";
import { GLASS_H, GLASS_W, LAMP_W, LAPTOP_W, makeLamp, makeLaptop, makePatch } from "./desk";

const FOV = 38;
const TAN = Math.tan((FOV * Math.PI) / 360);
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
const DESK = { p: v3(0, 0, 10), look: v3(0, -0.4, 0) };

/** The empty room (public/story/desk-room.webp): its shape, how far back it hangs, and how much wider than the view.
 *  Things are placed on its desk by pixel, in this 1376x768 image. */
const ROOM = { w: 1376, h: 768, d: 16, margin: 1.1 };
const ROOM_ASPECT = ROOM.w / ROOM.h;
/** The desk's surface, this far below the camera. */
const DESK_Y = -3.8;
/** Share of the picture that a narrow window cuts from the right; the rest goes on the left. */
const LEAN = 0.35;
const OPEN = 104; // how far the lid stands open, in degrees

export type World = { scroll(s: number): void; pause(p: boolean): void; stop(): void };

/** CSS matrix3d that lays a w x h box (origin top left) onto four points: top left, top right, bottom left, bottom right. */
function onto(w: number, h: number, [a, b, c, d]: { x: number; y: number }[]) {
  const dx1 = b.x - d.x, dx2 = c.x - d.x, sx = a.x - b.x + d.x - c.x;
  const dy1 = b.y - d.y, dy2 = c.y - d.y, sy = a.y - b.y + d.y - c.y;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det, k = (dx1 * sy - sx * dy1) / det;
  const m = [
    (b.x - a.x + g * b.x) / w, (b.y - a.y + g * b.y) / w, 0, g / w,
    (c.x - a.x + k * c.x) / h, (c.y - a.y + k * c.y) / h, 0, k / h,
    0, 0, 1, 0,
    a.x, a.y, 0, 1,
  ];
  return `matrix3d(${m.map((n) => n.toFixed(9)).join()})`;
}

export function startWorld(host: HTMLElement, o: { ready(): void; fail(reason: string): void }): World | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch {
    o.fail("webgl");
    return null;
  }
  renderer.setClearColor("#070b18");
  const canvas = renderer.domElement;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);
  canvas.addEventListener("webglcontextlost", () => o.fail("context lost"));

  const scene = new Scene();
  const cam = new PerspectiveCamera(FOV, 1, 0.05, 600);
  // Something for the metal to reflect; dim, it is night.
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();
  scene.add(new AmbientLight("#8fa2ff", 0.25));
  const moon = new DirectionalLight("#8fa2ff", 0.35); // from the window, behind on the right
  moon.position.set(5, 6, -4);
  scene.add(moon);

  const loader = new TextureLoader();
  const load = (src: string) =>
    new Promise<Texture>((res, rej) =>
      loader.load(src, (t) => {
        t.colorSpace = SRGBColorSpace;
        t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        res(t);
      }, undefined, rej),
    );

  // The room hangs square to the resting camera. Wider windows narrow the lens, so it always covers the view.
  const roomH = 2 * ROOM.d * TAN * ROOM.margin;
  // Past its sides the picture's last column carries on, for when the camera moves over to the laptop.
  const wall = new PlaneGeometry(roomH * ROOM_ASPECT, roomH, 3, 1);
  for (let i = 0; i < 8; i++) {
    const side = [-1, -0.5, 0.5, 1][i % 4];
    wall.attributes.position.setX(i, side * roomH * ROOM_ASPECT);
    wall.attributes.uv.setX(i, side < 0 ? 0.002 : 0.998);
  }
  const room = new Mesh(wall, new MeshBasicMaterial({ transparent: true, depthWrite: false }));
  room.position.copy(DESK.look).sub(DESK.p).normalize().multiplyScalar(ROOM.d).add(DESK.p);
  room.lookAt(DESK.p);
  room.material.color.set("#d6d6d6");
  room.renderOrder = -2;
  room.updateMatrixWorld();
  scene.add(room);
  // The desk top as a real surface. From the front the picture has its own; this one takes over as the camera rises.
  const desk = new Mesh(new PlaneGeometry(26, 20), new MeshStandardMaterial({ color: "#d9c3b0", roughness: 0.75, transparent: true, opacity: 0, depthWrite: false }));
  desk.rotation.x = -Math.PI / 2;
  desk.position.set(2, DESK_Y - 0.002, -1);
  desk.renderOrder = -1.2;
  scene.add(desk);
  /** Stands `m` (built `w` wide, front to +z) on the desk at a pixel of the room image, `pw` pixels wide. */
  const place = (m: Group, px: number, py: number, pw: number, w: number, turn: number) => {
    const ray = room.localToWorld(v3((px / ROOM.w - 0.5) * roomH * ROOM_ASPECT, (0.5 - py / ROOM.h) * roomH, 0)).sub(DESK.p);
    const t = DESK_Y / ray.y;
    m.position.copy(DESK.p).addScaledVector(ray, t);
    m.scale.setScalar(((pw / ROOM.w) * roomH * ROOM_ASPECT * t) / w);
    m.rotation.y = turn;
    scene.add(m);
    m.updateMatrixWorld();
    return m.scale.x;
  };

  const laptop = makeLaptop();
  const size = place(laptop.group, 1052, 672, 378, LAPTOP_W, -0.16);
  laptop.open(OPEN);
  laptop.group.updateMatrixWorld();
  const lamp = makeLamp();
  const lampSize = place(lamp.group, 727, 664, 172, LAMP_W, 0);

  // Contact shadows, and the pools of light on the desk from the lamp and the screen.
  const patch = (under: Group, w: number, d: number, y: number, stops: [number, string][], x = 0, z = 0) => {
    const m = makePatch(stops);
    m.scale.set(w, d, 1);
    m.position.set(x, y, z);
    m.renderOrder = -1;
    under.add(m);
    return m;
  };
  const SHADE: [number, string][] = [[0, "rgb(4 5 12 / 0.95)"], [0.55, "rgb(4 5 12 / 0.75)"], [1, "rgb(4 5 12 / 0)"]];
  const POOL: [number, string][] = [[0, "rgb(255 190 110 / 0.5)"], [0.4, "rgb(255 170 90 / 0.2)"], [1, "rgb(255 170 90 / 0)"]];
  const pool = patch(lamp.group, 9, 5, 0.002, POOL);
  patch(lamp.group, 2.1, 1.9, 0.004, SHADE);
  patch(laptop.group, LAPTOP_W * 1.22, laptop.depth * 1.35, 0.004, SHADE);

  const bulb = new PointLight("#ffb35c", 0, 0, 1.6);
  bulb.position.copy(lamp.group.position).add(v3(0, (lamp.bulbY - 0.25) * lampSize, 0));
  scene.add(bulb);
  const glow = new PointLight("#fff0d2", 0, 0, 1.8); // the screen, on its own keyboard
  glow.position.set(0, 1.3, 0.9);
  laptop.group.add(glow);

  const screen = host.querySelector<HTMLElement>("[data-screen]");
  const lampButton = host.querySelector<HTMLElement>("[data-lamp-button]");

  // The white light: the room has a white-lit copy lying exactly on it, faded in by `white` (0 warm, 1 white); the
  // models just change lamp colour. The copy loads on the first switch, or at the start when white was saved.
  let flick = 1; // Seconds since the last switch; the bulb stutters in the first half second.
  let wasWhite = isWhite();
  let white = Number(wasWhite);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let copy: Mesh<PlaneGeometry, MeshBasicMaterial> | undefined;
  const loadCopy = async () => {
    copy = new Mesh(room.geometry, new MeshBasicMaterial({ map: await load("/story/desk-room-white.webp"), transparent: true, depthWrite: false, opacity: 0 }));
    copy.renderOrder = -1.5;
    copy.material.color.copy(room.material.color);
    room.add(copy);
    dirty = true;
  };
  let loadingCopy: Promise<void> | undefined;
  let ready = false;
  let dirty = true; // Something other than scroll, cursor or lamp changed: draw once more.

  // The page beside the scrollbar, not innerWidth: the canvas and the HTML screen are both laid out in it.
  const pageW = () => host.clientWidth;

  function layout() {
    dirty = true;
    const w = pageW();
    const h = innerHeight;
    cam.aspect = w / h;
    cam.fov = (Math.atan(TAN * Math.min(1, ROOM_ASPECT / cam.aspect)) * 360) / Math.PI;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75, Math.sqrt(2_400_000 / (w * h))));
    renderer.setSize(w, h, false);
  }

  async function build() {
    layout();
    const map = await load("/story/desk-room.webp");
    room.material.map = map;
    room.material.needsUpdate = true;
    // The same wood for the real desk top, cut from the picture and mirrored on.
    const img = map.image as HTMLImageElement;
    const c = document.createElement("canvas");
    c.width = 1440;
    c.height = 96;
    c.getContext("2d")!.drawImage(img, img.width * 0.34, img.height * 0.858, img.width * 0.66, img.height * 0.088, 0, 0, c.width, c.height);
    const wood = new CanvasTexture(c);
    wood.colorSpace = SRGBColorSpace;
    wood.wrapS = wood.wrapT = MirroredRepeatWrapping;
    wood.repeat.set(1.6, 7);
    wood.anisotropy = 8;
    desk.material.map = wood;
    desk.material.needsUpdate = true;
    if (wasWhite) await (loadingCopy = loadCopy());
    ready = true;
    o.ready();
  }

  // Where the camera lands (square on to the glass) and where it watches the laptop shut from.
  const glassAt = laptop.glass.getWorldPosition(v3(0, 0, 0));
  const turned = laptop.glass.matrixWorld;
  const out = v3(0, 0, 1).transformDirection(turned), up = v3(0, 1, 0).transformDirection(turned);
  const shut = {
    look: laptop.group.localToWorld(v3(0, 0.2, 0.15)),
    p: laptop.group.localToWorld(v3(0.4, 5.9, 5.3)),
  };
  const lampBox = new Box3().setFromObject(lamp.group.children[2]);
  for (const part of lamp.group.children) if (part instanceof Mesh && part.renderOrder !== -1) lampBox.expandByObject(part);

  // ---------- input ----------
  let s = 0;
  let paused = false;
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    mouse.tx = e.clientX / innerWidth - 0.5;
    mouse.ty = e.clientY / innerHeight - 0.5;
  };
  addEventListener("pointermove", onMove);
  addEventListener("resize", layout);

  // ---------- frame ----------
  let time = 0;
  let last = performance.now();
  let frames = 0;
  let measured = 0;
  let drawn = -1; // the scroll position of the last frame
  const p = v3(0, 0, 0);
  const look = v3(0, 0, 0);
  const tmp = v3(0, 0, 0);
  const tint = new Color();
  const CORNERS = [[-1, 1], [1, 1], [-1, -1], [1, -1]];
  /** World to page pixels. */
  const toPx = (v: Vector3) => {
    v.project(cam);
    return { x: ((v.x + 1) / 2) * pageW(), y: ((1 - v.y) / 2) * innerHeight };
  };

  renderer.setAnimationLoop((now) => {
    // Nothing to draw once the next section covers the stage.
    if (document.hidden || !ready || s > LENGTH - 0.9) return void (last = now);
    // Nothing moved: keep the picture. At the desk the idle breath goes on, at 30 frames a second.
    const landed = flight(s) === 1;
    const moving = s !== drawn || dirty || flick < 1 || isWhite() !== wasWhite || Math.abs(Number(wasWhite) - white) > 0.002
      || (!landed && Math.hypot(mouse.tx - mouse.x, mouse.ty - mouse.y) > 0.001);
    if (!moving && measured >= FPS_WINDOW[1] && (landed || paused || now - last < 30)) return;
    drawn = s;
    dirty = false;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused) time += dt;
    if (measured < FPS_WINDOW[1]) {
      measured += dt;
      if (measured > FPS_WINDOW[0]) frames++;
      const fps = frames / (measured - FPS_WINDOW[0]);
      if (measured >= FPS_WINDOW[1] && fps < MIN_FPS) return o.fail(`${fps.toFixed(1)} fps`);
    }
    const u = flight(s);
    const c = smooth(s, ...CLOSE);

    // Fly past the lamp until the glass sits square on, exactly over the HTML box of "How it works", which
    // then takes over.
    const w = pageW(), h = innerHeight;
    const box = screenBox(innerWidth, h); // sized in vw, like its CSS
    const tan = Math.tan((cam.fov * Math.PI) / 360);
    const end = (GLASS_H * size * h) / box.height / (2 * tan);
    const lift = ((h / 2 - box.top - box.height / 2) / h) * 2 * end * tan;
    const k = smooth(u, 0, 1);
    p.copy(DESK.p).lerp(tmp.copy(glassAt).addScaledVector(out, end).addScaledVector(up, -lift), k);
    look.copy(DESK.look).lerp(tmp.copy(glassAt).addScaledVector(up, -lift), smooth(k, 0, 0.7));
    // The end: step back and up while the lid comes down.
    p.lerp(shut.p, c);
    look.lerp(shut.look, c);
    const span = CLOSE[1] - CLOSE[0];
    const fold = smooth(s, CLOSE[0] + span * 0.12, CLOSE[1] - span * 0.08);
    laptop.open(OPEN * (1 - fold));
    // Idle: a slow breath and a little cursor parallax, gone by the time we reach the glass.
    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;
    const calm = 1 - k;
    const breathe = paused ? 0 : Math.sin(time * 0.6) * 0.04 * calm;
    cam.position.set(p.x + mouse.x * 0.3 * calm, p.y - mouse.y * 0.2 * calm + breathe, p.z);
    cam.lookAt(look.x + mouse.x * 0.1 * calm, look.y - mouse.y * 0.06 * calm, look.z);
    // Narrow windows look a little to the right and wide ones at the desk, not at the middle of the wall (.poster-frame
    // in globals.css does the same), and both let go on the way in.
    const lean = Math.max(0, ROOM_ASPECT - cam.aspect) * (0.5 - LEAN) * h;
    const drop = (Math.max(0, cam.aspect / ROOM_ASPECT - 1) / 2) * h;
    cam.setViewOffset(w, h, lean * calm, drop * calm, w, h);
    cam.updateMatrixWorld();

    const on = isWhite();
    if (on !== wasWhite) {
      wasWhite = on;
      flick = 0;
    }
    if (on) loadingCopy ??= loadCopy().catch((e) => console.error("[story] white light:", e));
    flick += dt;
    white = still ? Number(on) : white + (Number(on) - white) * Math.min(1, dt * 6);
    // Off, on, off, on: two short dips of the lamp as it switches.
    const dip = !still && (flick < 0.09 || (flick > 0.17 && flick < 0.24)) ? 0.45 : 1;
    lamp.light(white, dip);
    bulb.color.set("#ffb35c").lerp(tint.set("#dfe8ff"), white);
    bulb.intensity = 14 * dip;
    glow.color.set("#ffe9c4").lerp(tint.set("#ffffff"), white);
    glow.intensity = 1.6 * (1 - fold);
    pool.material.opacity = dip * (1 - 0.75 * white);
    // The flat room only holds from the front: as the camera rises it goes, and the real desk top stays.
    const flatRoom = 1 - smooth(c, 0.1, 0.55);
    room.material.opacity = flatRoom;
    if (copy) copy.material.opacity = white * flatRoom;
    desk.material.opacity = smooth(c, 0, 0.3);
    renderer.render(scene, cam);

    if (lampButton) {
      // Only while the desk is in view: once the camera moves the hero is over.
      const near = u < 0.02;
      lampButton.style.visibility = near ? "visible" : "hidden";
      if (near) {
        const a = toPx(tmp.set(lampBox.min.x, lampBox.max.y, lamp.group.position.z));
        const b = toPx(tmp.set(lampBox.max.x, lampBox.min.y, lamp.group.position.z));
        lampButton.style.cssText = `visibility:visible;left:${a.x}px;top:${a.y}px;width:${b.x - a.x}px;height:${b.y - a.y}px`;
      }
    }

    // The HTML screen lies on the glass: project its corners and move the box (laid out at its landed size, SCREEN_BOX)
    // onto them. Landed, it is exactly in place already.
    if (screen) {
      // The light in it goes out as the lid comes down.
      const seen = 1 - smooth(fold, 0.3, 0.62);
      screen.style.opacity = String(seen);
      screen.style.visibility = seen ? "" : "hidden";
      laptop.glass.updateWorldMatrix(true, false);
      const x = (w - box.width) / 2;
      const corners = CORNERS.map(([dx, dy]) => {
        const at = toPx(laptop.glass.localToWorld(tmp.set((dx * GLASS_W) / 2, (dy * GLASS_H) / 2, 0)));
        return { x: at.x - x, y: at.y - box.top };
      });
      screen.style.transform = landed && c === 0 ? "none" : onto(box.width, box.height, corners);
    }
  });

  build().catch((e) => o.fail(String(e)));

  return {
    scroll(v) {
      s = v;
    },
    pause(v) {
      paused = v;
      dirty = true;
    },
    stop() {
      renderer.setAnimationLoop(null);
      removeEventListener("pointermove", onMove);
      removeEventListener("resize", layout);
      scene.traverse((m) => {
        if (!(m instanceof Mesh)) return;
        m.geometry.dispose();
        m.material.map?.dispose();
        m.material.dispose();
      });
      scene.environment?.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
