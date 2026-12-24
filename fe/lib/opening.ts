/** When the opening screen (components/Opening.tsx) has faded: heavy work waits for it, so the logo never stutters. */
export const openingDone = () =>
  Promise.allSettled((document.querySelector(".opening")?.getAnimations() ?? []).map((a) => a.finished));
