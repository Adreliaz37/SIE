/* How lit each part is: `far` goes from 0 at the heart to 1 at the tip of the wings and the tail. */
export const glow = (v, far) => { const x = Math.min(1, Math.max(0, v * 1.45 + 0.04 * (v > 0) - far * 0.49)); return 0.12 + 0.88 * x; };
