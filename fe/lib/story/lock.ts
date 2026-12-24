// "Rules that hold" in 3D: a padlock with two keyholes, one per address that must sign a payout change.
// Scroll (p, 0..1, components/Rules.tsx) plays it: the new address's key alone, refused (the owner's hole glows red
// and the lock shakes); both keys in and turned, the shackle lifts but a ring of time holds it (the public wait);
// the keys come out and the shackle drops back (cancelled). Breakpoints match the cards in Rules.tsx.
import {
  AmbientLight,
  CanvasTexture,
  PlaneGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  BoxGeometry,
  PMREMGenerator,
  RingGeometry,
  Scene,
  TorusGeometry,
  WebGLRenderer,
} from "three";
import { isWhite } from "@/lib/lamp";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { smooth } from "./config";

export type Lock = { stop(): void; run(on: boolean): void };

// A real padlock: brushed steel body, polished shackle, a nickel key and a brass one, lit by a soft studio room
// so the metal has something to reflect.
const STEEL = "#c9ccd1", INK = "#1e2656", NICKEL = "#dfe2e6", BRASS = "#d4a64a", YELLOW = "#ffd21f", RED = "#e0715a", WHITE = "#ffffff";

export function startLock(host: HTMLElement, getP: () => number): Lock | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);

  const scene = new Scene();
  const cam = new PerspectiveCamera(30, 1, 0.1, 100);
  cam.position.set(0, 0.4, 15);
  cam.lookAt(0, 0, 0);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.add(new AmbientLight("#fff4dc", 0.4));
  const key = new DirectionalLight("#fff4dc", 1.6);
  key.position.set(-4, 6, 8);
  scene.add(key);
  const rim = new DirectionalLight("#ffe2b0", 1.0);
  rim.position.set(6, 2, -4);
  scene.add(rim);

  const mat = (color: string, o: Partial<{ metalness: number; roughness: number }> = {}) =>
    new MeshStandardMaterial({ color, metalness: o.metalness ?? 0, roughness: o.roughness ?? 0.85 });

  const lock = new Group();
  scene.add(lock);

  // Body: brushed steel, a little rounded.
  const bodyMat = mat(STEEL, { metalness: 1, roughness: 0.38 });
  lock.add(new Mesh(new RoundedBoxGeometry(2.6, 2.1, 0.9, 4, 0.18), bodyMat));
  // Shackle: a half torus with two legs into the body.
  const shackle = new Group();
  const shackleMat = mat(NICKEL, { metalness: 1, roughness: 0.18 });
  const arc = new Mesh(new TorusGeometry(0.82, 0.17, 16, 48, Math.PI), shackleMat);
  arc.position.y = 1.35;
  shackle.add(arc);
  for (const x of [-0.82, 0.82]) {
    const leg = new Mesh(new CylinderGeometry(0.17, 0.17, 0.7, 16), shackleMat);
    leg.position.set(x, 1.0, 0);
    shackle.add(leg);
  }
  lock.add(shackle);

  // Two keyholes on the face, each with a ring: red while its signature is missing.
  const holes = [-0.6, 0.6].map((x) => {
    const g = new Group();
    g.position.set(x, -0.15, 0.46);
    const ringMat = new MeshBasicMaterial({ color: "#5d6168" });
    const ring = new Mesh(new RingGeometry(0.2, 0.26, 40), ringMat);
    g.add(ring);
    const hole = new Mesh(new CylinderGeometry(0.09, 0.09, 0.02, 20), new MeshBasicMaterial({ color: INK }));
    hole.rotation.x = Math.PI / 2;
    g.add(hole);
    const slot = new Mesh(new BoxGeometry(0.06, 0.2, 0.02), new MeshBasicMaterial({ color: INK }));
    slot.position.y = -0.1;
    g.add(slot);
    lock.add(g);
    return { g, ringMat };
  });

  // Keys: a bow, a shaft into the hole, two teeth. Built pointing into the lock (-z).
  const makeKey = (color: string) => {
    const k = new Group();
    const m = mat(color, { metalness: 1, roughness: 0.25 });
    const bow = new Mesh(new TorusGeometry(0.24, 0.07, 12, 32), m);
    bow.position.z = 0.95;
    bow.rotation.y = Math.PI / 2;
    k.add(bow);
    const shaft = new Mesh(new CylinderGeometry(0.055, 0.055, 0.8, 12), m);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.4;
    k.add(shaft);
    for (const z of [0.12, 0.3]) {
      const tooth = new Mesh(new BoxGeometry(0.05, 0.16, 0.1), m);
      tooth.position.set(0, -0.1, z);
      k.add(tooth);
    }
    lock.add(k);
    return k;
  };
  const ownerKey = makeKey(NICKEL); // the current payout address
  const newKey = makeKey(BRASS); // the address asking to take over

  // A soft shadow on the floor under the lock, facing the camera.
  const shadowTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgb(90 52 12 / 0.35)");
    grd.addColorStop(1, "rgb(90 52 12 / 0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return new CanvasTexture(c);
  })();
  const shadow = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.scale.set(3.4, 0.7, 1);
  shadow.position.set(0, -1.55, -0.6);
  scene.add(shadow);

  // The public wait: a ring around the lock that fills.
  const waitMat = new MeshBasicMaterial({ color: YELLOW, transparent: true });
  const R0 = 2.25, R1 = 2.37;
  const wait = new Mesh(new RingGeometry(R0, R1, 160, 1, Math.PI / 2, 0.001), waitMat);
  // Behind the lock and kept square to the camera: inside the turning lock group it cut through the body and
  // the shackle, so only bits of it showed.
  const halo = new Group();
  halo.position.set(0, 0.25, -1.4);
  scene.add(halo);
  halo.add(wait);
  let waitLen = -1;
  const track = new Mesh(new RingGeometry(R0, R1, 160), new MeshBasicMaterial({ color: INK, transparent: true, depthWrite: false }));
  track.position.z = -0.05; // behind the fill: on the same plane the two fought and the yellow came out dashed
  halo.add(track);

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const red = new Color(RED), white = new Color("#5d6168");

  function layout() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75, Math.sqrt(2_400_000 / (w * h))));
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  }
  layout();
  addEventListener("resize", layout);

  renderer.compile(scene, cam); // now, not on its first frame in the middle of a scroll

  let running = false;
  let frame = 0;
  const t0 = performance.now();
  const loop = () => {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    const p = getP();
    const t = reduce ? 0 : (performance.now() - t0) / 1000;
    const w = host.clientWidth, h = host.clientHeight;
    // Not up yet, or behind chapter 4 from here on.
    if (host.getBoundingClientRect().top > innerHeight || (p === 1 && w >= 1024)) return;

    // Where the lock sits on screen: in the right panel at first, then left of the cards once the picture opens.
    const open = smooth(p, 0.14, 0.5);
    const stacked = w < 1024; // phones: the lock sits above the cards, sized so its ring fits the width
    const fx = stacked ? 0.5 : 0.86 - 0.7 * open;
    const fy = stacked ? (h < 620 ? 0.28 : 0.32) : 0.53;
    cam.setViewOffset(w, h, (0.5 - fx) * w, (0.5 - fy) * h, w, h);
    lock.scale.setScalar(stacked ? Math.min(h < 620 ? 0.62 : 0.76, (1.64 * w) / h) : 0.95 + 0.1 * open); // smaller in the panel, beside the first card
    halo.scale.copy(lock.scale);
    halo.position.y = 0.25 * lock.scale.y;

    // Refused: the owner's hole is red and the lock shakes now and then.
    const ownerIn = smooth(p, 0.46, 0.54) * (1 - smooth(p, 0.68, 0.76));
    const turn = smooth(p, 0.54, 0.6) * (1 - smooth(p, 0.66, 0.7));
    const newIn = 1 - smooth(p, 0.68, 0.76);
    const refused = 1 - smooth(p, 0.34, 0.42);
    const shake = refused * Math.exp(-((t % 2.6) * 4)) * Math.sin(t * 40) * 0.06;
    lock.rotation.set(0.08, -0.35 + 0.5 * open + Math.sin(t * 0.4) * 0.05, shake);

    holes[0].ringMat.color.copy(white).lerp(red, refused * (0.6 + 0.4 * Math.sin(t * 3)));
    holes[1].ringMat.color.copy(white);
    for (const [k, hole, inn] of [[ownerKey, holes[0], ownerIn], [newKey, holes[1], newIn]] as const) {
      k.position.set(hole.g.position.x, hole.g.position.y, 0.32 + (1 - inn) * 1.6);
      k.rotation.z = turn * (Math.PI / 2);
      k.visible = inn > 0.01;
    }
    // The shackle lifts once both turned, but the wait holds it; cancel drops it back.
    shackle.position.y = 0.3 * smooth(p, 0.56, 0.62) * (1 - smooth(p, 0.66, 0.72));

    const fill = smooth(p, 0.5, 0.66);
    const show = smooth(p, 0.46, 0.52) * (1 - smooth(p, 0.66, 0.74));
    waitMat.opacity = show;
    (track.material as MeshBasicMaterial).opacity = show * 0.15;
    wait.visible = track.visible = show > 0.01;
    const len = Math.max(0.001, fill * Math.PI * 2);
    if (Math.abs(len - waitLen) > 0.01) {
      wait.geometry.dispose();
      wait.geometry = new RingGeometry(R0, R1, 160, 1, Math.PI / 2 - len, len);
      waitLen = len;
    }
    // Cancelled: the body glows once.
    bodyMat.emissive.set(WHITE).multiplyScalar(0.12 * Math.sin(Math.PI * smooth(p, 0.68, 0.8)));

    // The hero lamp lights the lock too: warm, or white.
    key.color.set(isWhite() ? "#ffffff" : "#fff4dc");
    rim.color.set(isWhite() ? "#dfe8ff" : "#ffe2b0");
    renderer.render(scene, cam);
  };

  return {
    run(on) {
      if (on === running) return;
      running = on;
      if (on) loop();
      else cancelAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(frame);
      removeEventListener("resize", layout);
      scene.traverse((m) => {
        if (m instanceof Mesh) {
          m.geometry.dispose();
          (m.material as MeshStandardMaterial).dispose();
        }
      });
      scene.environment?.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
