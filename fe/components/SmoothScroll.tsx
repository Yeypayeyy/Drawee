"use client";
import { ReactLenis } from "lenis/react";
import "lenis/dist/lenis.css";

/** Smooths wheel scrolling site-wide. Off when the visitor asks for reduced motion. */
export function SmoothScroll() {
  if (typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  return <ReactLenis root options={{ lerp: 0.1, anchors: false }} />;
}
