// CSS for steps played by scroll. A section sets --p (0..1); these turn ranges of it into CSS expressions,
// so the browser does the animation work and nothing re-renders. `fallback` is what --p reads as when unset.
export function steps(fallback: number) {
  const P = `var(--p, ${fallback})`;
  /** 0 before a, 1 after b, linear between. */
  const r = (a: number, b: number) => `clamp(0, (${P} - ${a}) / ${b - a}, 1)`;
  /** Visible only between two points of --p. */
  const between = (a: number, b: number) => `min(${r(a - 0.04, a)}, calc(1 - ${r(b - 0.04, b)}))`;
  return { r, between };
}
