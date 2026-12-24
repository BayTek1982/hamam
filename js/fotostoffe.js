// Echte Fotografien von Oberflächen (Poly Haven, CC0: marble_01, white_plaster_02, dark_wood, medieval_red_brick).
// Sie geben Körnung, Poren und Maserung; Farbton, Alterung und Fugen kommen weiter aus stoffe.js.
// Fehlt ein Bild, bleibt an dieser Stelle der gerechnete Stoff (foto(name) ist dann null).
import * as THREE from 'three';
import { Fn, texture, vec2, vec3, float, positionView, max } from 'three/tsl';

const BILDER = {
  marmor: ['marble_01', [0.443, 0.338, 0.194]], putz: ['white_plaster_02', [0.272, 0.246, 0.199]],
  holz: ['dark_wood', [0.114, 0.025, 0.009]], ziegel: ['medieval_red_brick', [0.228, 0.133, 0.088]],
};
const da = {};
export const foto = (name) => da[name] || null;
export async function ladeFotos({ sparsam = false, ordner = './stoffbilder/' } = {}) {
  const lader = new THREE.TextureLoader(), hol = async (n, farbe) => { const t = await lader.loadAsync(ordner + n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = sparsam ? 2 : 8; t.minFilter = THREE.LinearMipmapLinearFilter; if (farbe) t.colorSpace = THREE.SRGBColorSpace; return t; };
  await Promise.all(Object.entries(BILDER).map(async ([k, [n, mittel]]) => {
    try { const [farbe, richtung, arm] = await Promise.all([hol(n + '_diff_1k.jpg', true), hol(n + '_nor_gl_1k.jpg'), sparsam ? null : hol(n + '_arm_1k.jpg')]); da[k] = { farbe, richtung, arm, mittel }; }
    catch { console.warn('Foto-Stoff fehlt, es bleibt der gerechnete: ' + n); }
  }));
}
// Farbe im Verhältnis zum Mittel des ganzen Bilds (um 1 herum)
export const fotoTon = (F, uv) => texture(F.farbe, uv).rgb.div(vec3(...F.mittel));
// Kippt die Flächenrichtung n (Blickraum) nach dem Richtungsbild. uv darf beliebig auf der Fläche liegen:
// Die Achsen des Bilds werden aus den Nachbar-Bildpunkten bestimmt.
export const fotoRichtung = (F, uv, n, staerke = 1) => Fn(() => {
  const t = texture(F.richtung, uv).xy.mul(2).sub(1).mul(staerke).toConst(), u = vec2(uv).toConst(), N = vec3(n).toConst();
  const px = positionView.dFdx().toConst(), py = positionView.dFdy().toConst(), ux = u.dFdx().toConst(), uy = u.dFdy().toConst();
  const a = py.cross(N).toConst(), b = N.cross(px).toConst(), T = a.mul(ux.x).add(b.mul(uy.x)).toConst(), B = a.mul(ux.y).add(b.mul(uy.y)).toConst(), l = max(T.dot(T), B.dot(B)).max(1e-16).inverseSqrt().toConst();
  return N.add(T.mul(l).mul(t.x)).add(B.mul(l).mul(t.y)).normalize();
})();
