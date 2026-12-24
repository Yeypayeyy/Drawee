// The hero as a small Three.js world: the payer's desk at night, and one camera flight into the laptop screen.
// The laptop's screen is the real HTML of "How it works" ([data-screen]), pinned every frame onto where the glass
// lands on screen, so the flight ends inside the page with no hand-over. Every value is a function of the scroll
// position s (lib/story/config.ts).
import {
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  Texture,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from "three";
import { isWhite } from "@/lib/lamp";
import { FPS_WINDOW, MIN_FPS, flight, screenBox, smooth } from "./config";

const FOV = 38;
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z);
const DESK = { p: v3(0, 0, 10), look: v3(0, -0.4, 0) };

// ponytail: hand-measured glass of public/story/desk-laptop.webp (u, v from top-left). Tune here if the image changes.
const GLASS = { u0: 0.17, u1: 0.796, v0: 0.082, v1: 0.531 };

export type World = { scroll(s: number): void; pause(p: boolean): void; stop(): void };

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

  const loader = new TextureLoader();
  const load = (src: string) =>
    new Promise<Texture>((res, rej) =>
      loader.load(src, (t) => {
        t.colorSpace = SRGBColorSpace;
        t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        res(t);
      }, undefined, rej),
    );
  const picture = (t: Texture, w: number) => {
    const img = t.image as { width: number; height: number };
    const m = new Mesh(new PlaneGeometry(w, (w * img.height) / img.width), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    scene.add(m);
    return m;
  };

  let room: Mesh | undefined, lamp: Mesh | undefined, laptop: Mesh | undefined;
  const screen = host.querySelector<HTMLElement>("[data-screen]");
  const lampButton = host.querySelector<HTMLElement>("[data-lamp-button]");

  // The white light: each picture has a white-lit copy lying exactly on it, faded in by `white` (0 warm, 1 white).
  // The copies load on the first switch, or at the start when white was saved.
  let white = 0;
  let flick = 1; // Seconds since the last switch; the bulb stutters in the first half second.
  let wasWhite = isWhite();
  let copies: Mesh[] | undefined;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const loadCopies = async () => {
    const from = [room!, lamp!, laptop!];
    const maps = await Promise.all(["desk-room", "desk-lamp", "desk-laptop"].map((n) => load(`/story/${n}-white.webp`)));
    copies = from.map((m, i) => {
      const c = new Mesh(m.geometry, new MeshBasicMaterial({ map: maps[i], transparent: true, depthWrite: false, opacity: 0 }));
      c.renderOrder = m.renderOrder + 0.5;
      m.add(c);
      return c;
    });
    (copies[0].material as MeshBasicMaterial).color.set("#d6d6d6");
  };
  let loadingCopies: Promise<void> | undefined;
  let ready = false;
  let glassW = 1, glassH = 1;

  /** Centre of the laptop glass in world space. */
  const glass = () => {
    if (!laptop) return v3(5.6, -1.5, -1.5);
    const g = (laptop.geometry as PlaneGeometry).parameters;
    const k = laptop.scale.x;
    const u = (GLASS.u0 + GLASS.u1) / 2, v = (GLASS.v0 + GLASS.v1) / 2;
    return laptop.position.clone().add(v3((u - 0.5) * g.width * k, (0.5 - v) * g.height * k, 0.001));
  };

  const fit = (m: Mesh, d: number, margin: number) => {
    const img = (m.material as MeshBasicMaterial).map!.image as { width: number; height: number };
    const h = viewH(d) * margin;
    const w = Math.max(h * aspect, (h * img.width) / img.height);
    const g = m.geometry as PlaneGeometry;
    m.scale.set(w / g.parameters.width, (w * img.height) / img.width / g.parameters.height, 1);
  };

  function layout() {
    const w = innerWidth;
    const h = innerHeight;
    aspect = w / h;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75, Math.sqrt(2_400_000 / (w * h))));
    renderer.setSize(w, h, false);
    if (room) fit(room, 16, 1.1);
  }

  async function build() {
    const [roomT, lampT, laptopT] = await Promise.all(["/story/desk-room.webp", "/story/desk-lamp.webp", "/story/desk-laptop.webp"].map(load));
    layout();
    room = picture(roomT, 1);
    fit(room, 16, 1.1);
    room.position.copy(DESK.p).add(DESK.look.clone().sub(DESK.p).normalize().multiplyScalar(16));
    room.lookAt(DESK.p);
    room.renderOrder = -1;
    (room.material as MeshBasicMaterial).color.set("#d6d6d6");
    // Lamp and laptop stand where public/story/hero-hd.webp (the poster) has them, but nearer the camera, so they
    // look the same at rest and move apart as the camera flies in. Pixel spots are in the 1376x768 room image.
    const rw = (room.geometry as PlaneGeometry).parameters.width * room.scale.x;
    const rh = (room.geometry as PlaneGeometry).parameters.height * room.scale.y;
    const onDesk = (m: Mesh, px: number, py: number, pw: number, d: number) => {
      const spot = room!.position.clone().add(v3((px / 1376 - 0.5) * rw, (0.5 - py / 768) * rh, 0));
      m.position.copy(DESK.p).lerp(spot, d / 16);
      m.scale.setScalar(((pw / 1376) * rw * (d / 16)) / (m.geometry as PlaneGeometry).parameters.width);
    };
    lamp = picture(lampT, 1);
    onDesk(lamp, 669.5, 525, 219, 9);
    laptop = picture(laptopT, 1);
    onDesk(laptop, 1020, 532, 440, 12.5);
    const lg = (laptop.geometry as PlaneGeometry).parameters;
    glassW = (GLASS.u1 - GLASS.u0) * lg.width * laptop.scale.x;
    glassH = (GLASS.v1 - GLASS.v0) * lg.height * laptop.scale.x;
    lamp.renderOrder = 2;
    if (wasWhite) {
      await (loadingCopies = loadCopies());
      white = 1;
    }
    ready = true;
    o.ready();
  }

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
  const p = v3(0, 0, 0);
  const look = v3(0, 0, 0);
  const tmp = v3(0, 0, 0);

  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (document.hidden || !ready) return;
    if (!paused) time += dt;
    if (measured < FPS_WINDOW[1]) {
      measured += dt;
      if (measured > FPS_WINDOW[0]) frames++;
      const fps = frames / (measured - FPS_WINDOW[0]);
      if (measured >= FPS_WINDOW[1] && fps < MIN_FPS) return o.fail(`${fps.toFixed(1)} fps`);
    }
    const u = flight(s);

    // Fly past the lamp until the glass sits square on, exactly over the HTML box of "How it works", which
    // then takes over.
    const g = glass();
    const box = screenBox(innerWidth, innerHeight);
    const end = (glassH * innerHeight) / box.height / (2 * Math.tan((FOV * Math.PI) / 360));
    const lift = ((innerHeight / 2 - box.top - box.height / 2) / innerHeight) * viewH(end);
    const k = smooth(u, 0, 1);
    p.copy(DESK.p).lerp(tmp.copy(g).add(v3(0, -lift, end)), k);
    look.copy(DESK.look).lerp(tmp.copy(g).add(v3(0, -lift, 0)), smooth(k, 0, 0.7));
    // Idle: a slow breath and a little cursor parallax, gone by the time we reach the glass.
    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;
    const calm = 1 - k;
    const breathe = paused ? 0 : Math.sin(time * 0.6) * 0.04 * calm;
    cam.position.set(p.x + mouse.x * 0.3 * calm, p.y - mouse.y * 0.2 * calm + breathe, p.z);
    cam.lookAt(look.x + mouse.x * 0.1 * calm, look.y - mouse.y * 0.06 * calm, look.z);

    const on = isWhite();
    if (on !== wasWhite) {
      wasWhite = on;
      flick = 0;
    }
    if (on) loadingCopies ??= loadCopies().catch((e) => console.error("[story] white light:", e));
    flick += dt;
    if (copies) {
      white = still ? Number(on) : white + (Number(on) - white) * Math.min(1, dt * 6);
      for (const c of copies) (c.material as MeshBasicMaterial).opacity = white;
    }
    // Off, on, off, on: two short dips of the lamp as it switches.
    const dip = !still && (flick < 0.09 || (flick > 0.17 && flick < 0.24)) ? 0.45 : 1;
    for (const m of [lamp, copies?.[1]]) if (m) (m.material as MeshBasicMaterial).color.setScalar(dip);
    renderer.render(scene, cam);

    if (lampButton && lamp) {
      // Only while the desk is in view: once the camera moves the hero is over.
      const near = u < 0.02;
      lampButton.style.visibility = near ? "visible" : "hidden";
      if (near) {
        cam.updateMatrixWorld();
        const lg = (lamp.geometry as PlaneGeometry).parameters;
        const w = lg.width * lamp.scale.x, h = lg.height * lamp.scale.y;
        tmp.copy(lamp.position).add(v3(-w / 2, h / 2, 0)).project(cam);
        const x = ((tmp.x + 1) / 2) * innerWidth, y = ((1 - tmp.y) / 2) * innerHeight;
        tmp.copy(lamp.position).add(v3(w / 2, -h / 2, 0)).project(cam);
        lampButton.style.cssText = `visibility:visible;left:${x}px;top:${y}px;width:${((tmp.x + 1) / 2) * innerWidth - x}px;height:${((1 - tmp.y) / 2) * innerHeight - y}px`;
      }
    }

    // The HTML screen follows the glass: project its corners and move the box (laid out at its landed size,
    // SCREEN_BOX) onto them. The camera ends square on, so at landing this is the identity.
    if (screen) {
      cam.updateMatrixWorld();
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [dx, dy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
        tmp.copy(g).add(v3((dx * glassW) / 2, (dy * glassH) / 2, 0)).project(cam);
        const x = ((tmp.x + 1) / 2) * innerWidth, y = ((1 - tmp.y) / 2) * innerHeight;
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
      const at = (innerWidth - box.width) / 2;
      // Width and height separately: seen from above in the hero, the glass is not quite the box's aspect.
      screen.style.transform = `translate(${x0 - at}px, ${y0 - box.top}px) scale(${(x1 - x0) / box.width}, ${(y1 - y0) / box.height})`;
    }
  });

  build().catch((e) => o.fail(String(e)));

  return {
    scroll(v) {
      s = v;
    },
    pause(v) {
      paused = v;
    },
    stop() {
      renderer.setAnimationLoop(null);
      removeEventListener("pointermove", onMove);
      removeEventListener("resize", layout);
      scene.traverse((m) => {
        if (m instanceof Mesh) {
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
