// The one timeline of the landing story. Everything (camera, HTML chapters, loading) reads these.
// Units: screens of scroll from the top of the story. The story is only the hero and "How it works";
// the sections after it are plain static sections.

/** Where each chapter's content is fully visible. */
export const LAND = [0, 1.9];
/** Extra screens a chapter stays on after landing, for steps played by scroll (How it works: four steps). */
export const STAY = [0, 4];
/** After the last step the camera steps back and the laptop shuts, from and to (in screens). */
export const CLOSE: [number, number] = [LAND[1] + STAY[1] + 0.1, LAND[1] + STAY[1] + 1.9];
/** Total scroll length of the story, in screens. The stage stays pinned for one more screen while the next section
 * slides over it (globals.css pulls that section up by a screen). */
export const LENGTH = CLOSE[1] + 2;

/** Text leaves before the camera moves and comes back once it has landed. */
export const TEXT_IN: [number, number] = [-0.3, -0.08];
export const TEXT_OUT: [number, number] = [0.32, 0.48];
/** The camera travels from LAND[0] + TRAVEL[0] to LAND[1] + TRAVEL[1]. */
export const TRAVEL: [number, number] = [0.5, -0.12];

/** The first step of "How it works", in % of the screen: [left, top, width, height]. */
export const EMAIL = {
  letter: [22, 7, 46, 58],
  envelope: [17, 50, 56, 40],
  invoice: [70, 18, 20, 30],
} as const;
/** Height of the envelope's front V, in % of the envelope. */
export const FLAP = 38;
/** Width / height of the laptop glass (desk.ts builds the laptop around it). */
export const SCREEN_ASPECT = 1.82;
/** "How it works" box above the captions, in px (the header hides on the way down). In 3D it is the laptop screen, and the
 * camera lands with the glass exactly on it. */
export const SCREEN_BOX = { top: 30, bottom: 136, side: 64 };
export const screenBox = (w: number, h: number) => {
  const width = Math.min(w - 2 * SCREEN_BOX.side, (h - SCREEN_BOX.top - SCREEN_BOX.bottom) * SCREEN_ASPECT);
  return { width, height: width / SCREEN_ASPECT, top: SCREEN_BOX.top };
};
/** Dunes along the bottom of the screen, as [top %, colour], and the height of one at x (both in %). */
export const DUNES = [[74, "var(--sand)"], [82, "var(--sand-2)"], [90, "var(--sand-3)"]] as const;
export const dune = (x: number, top: number) => top + Math.sin(x / 9 + top) * 2.2;

/** Give up on 3D and keep the poster after this long, or below this frame rate over FPS_WINDOW (seconds after
 * the first 3D frame). The first second is page start-up, not the scene. 24, not 30: battery savers cap at 30. */
export const LOAD_LIMIT_MS = 8000;
export const MIN_FPS = 24;
export const FPS_WINDOW = [1, 3];

export const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Opacity of chapter i's HTML at scroll s. */
export const textAlpha = (i: number, s: number) => {
  const d = s - LAND[i];
  if (i === 0 && d < 0) return 1;
  if (i === LAND.length - 1 && d > 0) return 1;
  return d < 0 ? smooth(d, ...TEXT_IN) : 1 - smooth(d - STAY[i], ...TEXT_OUT);
};

/** Progress 0..1 through a chapter's own steps (its STAY). Chapters without steps sit at 1. */
export const stepOf = (i: number, s: number) => (STAY[i] ? Math.min(1, Math.max(0, (s - LAND[i]) / STAY[i])) : 1);

/** How far (0..1) the camera is on its one flight, desk -> into the laptop screen. */
export const flight = (s: number) => smooth(s, LAND[0] + TRAVEL[0], LAND[1] + TRAVEL[1]);
