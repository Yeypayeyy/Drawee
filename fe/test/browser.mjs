// Shared by the browser tests. Uses the Chrome already on the machine (GitHub's runners have it), so nothing is downloaded.
import { chromium } from "playwright-core";

export const SITE = process.env.SITE ?? "http://localhost:3000";
export const launch = () => chromium.launch({ channel: "chrome" });
export const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" };
export const LAPTOP = { viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" };
