// Keyframes shared by the picture and the sound.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (u) => u * u * (3 - 2 * u);
/** [[t, value | [values]], ...], eased between keys (or linear) */
export function keys(t, k, f = ease) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) {
    const u = f((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])), a = k[i - 1][1], b = k[i][1];
    return Array.isArray(a) ? a.map((v, j) => v + (b[j] - v) * u) : a + (b - a) * u;
  }
  return k[k.length - 1][1];
}
export const hold = (t, k) => k.reduce((v, [a, b]) => (t >= a ? b : v), k[0][1]);
