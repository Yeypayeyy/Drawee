"use client";
import { toggleLamp } from "@/lib/lamp";

/** Clickable area over the lamp. In 3D, world.ts moves the one marked data-lamp-button onto the lamp every frame. */
export function LampButton({ style, tracked = false }: { style?: React.CSSProperties; tracked?: boolean }) {
  return (
    <button type="button" onClick={toggleLamp} data-lamp-button={tracked || undefined} className="lamp-button" style={style}>
      <span>Switch the light</span>
    </button>
  );
}

/** The same switch as plain text, for the footer. */
export function LightSwitch() {
  return (
    <button type="button" onClick={toggleLamp} className="text-[var(--cream)] underline underline-offset-4 hover:text-primary">
      <span className="warm-only">Switch to white light</span>
      <span className="white-only">Switch to warm light</span>
    </button>
  );
}
