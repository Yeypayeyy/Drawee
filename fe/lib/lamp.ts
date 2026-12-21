// The lamp in the hero is the page's light switch: warm (default) or white. The state lives on <html data-lamp>, so
// CSS, the 3D desk and the lock all read the same place.
const KEY = "drawee-lamp";

export const isWhite = () => document.documentElement.dataset.lamp === "white";

export function toggleLamp() {
  const white = !isWhite();
  if (white) document.documentElement.dataset.lamp = "white";
  else delete document.documentElement.dataset.lamp;
  try {
    localStorage.setItem(KEY, white ? "white" : "warm");
  } catch {} // Storage blocked: the switch still works for this visit.
}

/** Runs in <head> before the first paint, so a saved white light never flashes cream. */
export const LAMP_SCRIPT = `try{if(localStorage.getItem("${KEY}")==="white")document.documentElement.dataset.lamp="white"}catch{}`;
