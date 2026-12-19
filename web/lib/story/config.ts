// The one timeline of the landing story. Everything (camera, HTML chapters, chapter nav, loading) reads these.
// Units: screens of scroll from the top of the story.

export const NAMES = ["The promise", "The attack", "Resolve", "Rules that hold", "For agents", "Try to break it", "Limits"];

/** Where each chapter's content is fully visible. The nav jumps here. */
export const LAND = [0, 1.9, 5.2, 7.2, 9.1, 11.0, 12.9];
/** Extra screens a chapter stays on after landing, for steps played by scroll (chapter 2: copy and paste). */
export const STAY = [0, 1.4, 0, 0, 0, 0, 0];
/** Total scroll length of the story, in screens. */
export const LENGTH = LAND[LAND.length - 1] + 1;

/** Text leaves before the camera moves and comes back once it has landed. */
export const TEXT_IN: [number, number] = [-0.3, -0.08];
export const TEXT_OUT: [number, number] = [0.32, 0.48];
/** The camera travels from LAND[i] + TRAVEL[0] to LAND[i + 1] + TRAVEL[1]. */
export const TRAVEL: [number, number] = [0.5, -0.12];

export const SKIP_TO = 5; // "Try to break it"
/** Give up on 3D and keep the poster after this long, or below this frame rate in the first 2 seconds. */
export const LOAD_LIMIT_MS = 8000;
export const MIN_FPS = 30;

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

/** Which travel the camera is in at s, and how far (0..1). Holds return u = 0 or 1. */
export function travel(s: number) {
  let i = 0;
  while (i < LAND.length - 2 && s >= LAND[i + 1] + TRAVEL[1]) i++;
  const u = smooth(s, LAND[i] + STAY[i] + TRAVEL[0], LAND[i + 1] + TRAVEL[1]);
  return { i, u };
}
