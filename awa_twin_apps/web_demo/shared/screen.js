// How large a screen is, and how much of a beam is on it.
//
// 25 mm from the middle to the edge, as the digital twin has it for every screen (twin.py, "the YAGs' radius"); the laboratory's public
// control program of 2021 names 25.4 mm for one near the end (github.com/roussel-ryan/AcceleratorControl). It is taken to stand in the
// middle.
export const EDGE_MM = 25;

// The part of the particles {x, y [mm]} that is on the screen, 0 to 1
export function onScreen({ x, y }) { let n = 0; for (let i = 0; i < x.length; i++) if (x[i] * x[i] + y[i] * y[i] < EDGE_MM * EDGE_MM) n++; return x.length ? n / x.length : 0; }

// A beam on a screen in one plain word: "" while it fits
export const wordFor = (p) => { const on = onScreen(p); return !p.x.length || on > 0.995 ? "" : on > 0.5 ? "too wide" : on > 0.02 ? "mostly off" : "missed"; };

// How far out a beam with the numbers `n` reaches, over the screen's edge: it fits below 1. Two and a half rms hold an evenly filled
// round spot whole and 95 of 100 electrons of a bell-shaped one
export const reachOn = (n) => (Math.hypot(n.x_mm, n.y_mm) + 2.5 * Math.max(n.rms_x_mm, n.rms_y_mm)) / EDGE_MM;
