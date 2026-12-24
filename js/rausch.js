// Zufallsmuster aus einem einmal berechneten, nahtlos kachelnden Würfel. Früher wurde jedes Rauschen in jedem Bildpunkt
// neu gerechnet (acht Ecken mit Zufallsrichtungen); ein Griff in den Würfel ist um ein Vielfaches schneller und sieht gleich aus.
import * as THREE from 'three';
import { texture3D, vec3 } from 'three/tsl';

const N = 16;                                  // so viele Muster-Einheiten, dann wiederholt es sich
const GROSS = typeof location !== 'undefined' && (/[?&]handy|[?&]q=handy/.test(location.search) || matchMedia('(pointer: coarse)').matches) ? 64 : 128;      // Handys: kleiner Würfel
function wuerfel(n) {
  const h = THREE.DataUtils.toHalfFloat, d = new Uint16Array(n * n * n * 4), je = n / N, G = [];
  let s = 90137; const z = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let c = 0; c < 4; c++) { const g = new Float32Array(N * N * N * 3); for (let i = 0; i < g.length; i += 3) { const a = z() * 6.283185, y = z() * 2 - 1, r = Math.sqrt(1 - y * y); g[i] = r * Math.cos(a) * 1.35; g[i + 1] = y * 1.35; g[i + 2] = r * Math.sin(a) * 1.35; } G.push(g); }
  const F = new Float32Array(je), W = new Float32Array(je); for (let i = 0; i < je; i++) { const t = F[i] = (i + 0.5) / je; W[i] = t * t * t * (t * (t * 6 - 15) + 10); }
  for (let zz = 0; zz < n; zz++) for (let y = 0; y < n; y++) {
    const cz = Math.floor(zz / je), cy = Math.floor(y / je), fz = F[zz % je], fy = F[y % je], wz = W[zz % je], wy = W[y % je], cz1 = (cz + 1) % N, cy1 = (cy + 1) % N;
    for (let cx = 0; cx < N; cx++) {
      const cx1 = (cx + 1) % N, o = [(cz * N + cy) * N + cx, (cz * N + cy) * N + cx1, (cz * N + cy1) * N + cx, (cz * N + cy1) * N + cx1, (cz1 * N + cy) * N + cx, (cz1 * N + cy) * N + cx1, (cz1 * N + cy1) * N + cx, (cz1 * N + cy1) * N + cx1];
      for (let c = 0; c < 4; c++) {
        // in x ist jede Ecke eine Gerade: Achsenabschnitt und Steigung, erst in y und z gemischt
        const g = G[c]; let a0 = 0, s0 = 0, a1 = 0, s1 = 0;
        for (let k = 0; k < 8; k++) { const i = o[k] * 3, ky = (k >> 1) & 1, kz = k >> 2, w = (ky ? wy : 1 - wy) * (kz ? wz : 1 - wz), v = g[i + 1] * (fy - ky) + g[i + 2] * (fz - kz); if (k & 1) { a1 += w * (v - g[i]); s1 += w * g[i]; } else { a0 += w * v; s0 += w * g[i]; } }
        for (let i = 0; i < je; i++) { const f = F[i], w = W[i]; d[((zz * n + y) * n + cx * je + i) * 4 + c] = h((a0 + s0 * f) * (1 - w) + (a1 + s1 * f) * w); }
      }
    }
  }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; t.name = 'rauschwuerfel'; return t;
}
let W3 = null; const w3 = () => (W3 ||= wuerfel(GROSS));
const an = (p) => texture3D(w3(), vec3(p).div(N)).level(0);
// gleiche Bedeutung wie mx_noise_float, mx_noise_vec3 und mx_fractal_noise_float (etwa −1 … 1)
export const rauschen = (p) => an(p).a;
export const rauschen3 = (p) => an(p).rgb;
export function fraktal(p, n = 3) {
  const q = vec3(p).toVar(); let s = an(q).a;
  for (let i = 1, a = 0.5, f = 2; i < n; i++, a *= 0.5, f *= 2) { const t = an(q.mul(f * 1.013).add(vec3(3.7 * i, 7.1 * i, 1.9 * i))); s = s.add((i & 1 ? t.r : t.g).mul(a)); }
  return s;
}
