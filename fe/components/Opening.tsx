import { MARK } from "@/lib/mark";

/** The opening screen, once per full page load: a drop of ink falls, the nib grows around it, the name rises, and the
 *  screen fades. CSS only (globals.css), so it always ends by itself. Off with reduced motion. */
export const Opening = () => (
  <div className="opening" aria-hidden="true">
    <span className="opening-mark">
      <svg viewBox="10 10 86 80" fill="currentColor">
        <path d={MARK} />
      </svg>
      <i />
    </span>
    <span className="opening-word">
      {Array.from("Drawee", (c, i) => (
        <b key={i} style={{ "--i": i } as React.CSSProperties}>
          {c}
        </b>
      ))}
    </span>
  </div>
);
