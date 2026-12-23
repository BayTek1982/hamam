// Unebenheit aus einer gerechneten Höhe (in Metern). Das bumpMap von three.js liest die Höhe an drei
// Texturstellen ab; bei Mustern, die aus der Lage im Raum gerechnet werden, kommt dreimal dasselbe heraus
// und die Fläche bleibt glatt. Hier wird die Höhe einmal gerechnet und ihre Änderung zum Nachbar-Bildpunkt benutzt.
import { Fn, float, positionView, normalView, max } from 'three/tsl';

// h = Höhe in Metern; fein = ab dieser Größe eines Bildpunkts (Meter) wird die Unebenheit schwächer,
// damit weit entfernte Fugen nicht flimmern
export const relief = (h, fein = 0.009) => Fn(() => {
  const hoch = float(h).toVar(), n = normalView.toConst();
  const sx = positionView.dFdx().toConst(), sy = positionView.dFdy().toConst();
  const r1 = sy.cross(n).toConst(), r2 = n.cross(sx).toConst(), det = sx.dot(r1).toConst();
  const punkt = max(sx.length(), sy.length()).div(fein);
  const grad = r1.mul(hoch.dFdx()).add(r2.mul(hoch.dFdy())).mul(det.sign()).div(punkt.mul(punkt).add(1));
  return n.mul(det.abs().max(1e-12)).sub(grad).normalize();
})();
