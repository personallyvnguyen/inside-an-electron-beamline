// How large a screen is, and how much of a beam is on it.
//
// 25.4 mm from the middle to the edge: the measure that the laboratory's public control program of 2021 names for a screen near the
// end of the line (github.com/roussel-ryan/AcceleratorControl). We assume the same for every screen and that it stands in the middle.
export const EDGE_MM = 25.4;

// The part of the particles {x, y [mm]} that is on the screen, 0 to 1
export function onScreen({ x, y }) { let n = 0; for (let i = 0; i < x.length; i++) if (x[i] * x[i] + y[i] * y[i] < EDGE_MM * EDGE_MM) n++; return x.length ? n / x.length : 0; }

// How far out a beam with the numbers `n` reaches, over the screen's edge: it fits below 1. Two and a half rms hold an evenly filled
// round spot whole and 95 of 100 electrons of a bell-shaped one
export const reachOn = (n) => (Math.hypot(n.x_mm, n.y_mm) + 2.5 * Math.max(n.rms_x_mm, n.rms_y_mm)) / EDGE_MM;
