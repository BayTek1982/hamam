// Spiegelungen für nassen Boden und Wasser aus dem Bild selbst: Von der Fläche aus wird der gespiegelte
// Blick in wenigen Schritten durch das Tiefenbild verfolgt. Was außerhalb des Bildes liegt, kommt weiter
// aus dem einmal berechneten Spiegelbild des Raums.
import { Fn, If, Loop, Break, float, vec3, vec4, uint, uniform, positionView, normalView, normalize, reflect, min, pow, smoothstep, getScreenPosition, getViewPosition, interleavedGradientNoise, screenCoordinate } from 'three/tsl';

export const spiegelAn = uniform(0);          // 0, solange die Spiegelbilder der Räume vorberechnet werden
export const bildNr = uniform(0);             // laufende Nummer 0 … 63, damit sich das Körnen über die Zeit wegmittelt
export const zeitKorn = () => interleavedGradientNoise(screenCoordinate.add(bildNr.mul(5.588238)));

export function baueSpiegelung({ tiefe, farbe, kamera, schritte = 12 }) {
  const proj = uniform(kamera.projectionMatrix), umk = uniform(kamera.projectionMatrixInverse);
  // staerke 0 … 1 (0 = matt, dann wird nichts gerechnet). Ergebnis: gespiegelte Farbe und wie sicher sie ist (0 … 1);
  // wie stark die Fläche spiegelt, rechnet danach das Lichtmodell
  return (staerke) => Fn((bau) => {
    if (bau.renderer.getMRT()) return vec4(0);        // im Vorlauf nicht: Der schreibt gerade die Tiefe, aus der hier gelesen würde
    const aus = vec4(0).toVar(), s = float(staerke).mul(spiegelAn).toVar();
    If(s.greaterThan(0.02), () => {
      const p = positionView.toConst(), n = normalView.toConst(), v = normalize(p).toConst(), r = reflect(v, n).toConst();
      const lang = r.z.greaterThan(0.001).select(min(p.z.negate().sub(0.2).div(r.z.max(0.001)), 9), 9).toConst();
      const korn = zeitKorn().toConst(), vorher = float(0).toVar(), t = float(0).toVar();
      Loop({ start: uint(0), end: uint(schritte), type: 'uint', condition: '<' }, ({ i }) => {
        t.assign(pow(float(i).add(korn.mul(0.9)).add(0.1).div(schritte), 1.7).mul(lang));
        const o = p.add(r.mul(t)).toConst(), ort = getScreenPosition(o, proj).toConst();
        If(ort.x.lessThan(0).or(ort.y.lessThan(0)).or(ort.x.greaterThan(1)).or(ort.y.greaterThan(1)), () => { Break(); });
        const z = getViewPosition(ort, tiefe.sample(ort).r, umk).z.toConst(), hinter = z.sub(o.z).toConst();
        If(hinter.greaterThan(0.004).and(hinter.lessThan(t.sub(vorher).mul(1.3).add(0.1))), () => {
          const a = vorher.toVar(), b = t.toVar();
          for (let k = 0; k < 3; k++) {
            const m = a.add(b).mul(0.5).toConst(), q = p.add(r.mul(m)).toConst(), u = getScreenPosition(q, proj).toConst();
            const tief = getViewPosition(u, tiefe.sample(u).r, umk).z.greaterThan(q.z).toConst();
            b.assign(tief.select(m, b)); a.assign(tief.select(a, m));
          }
          const u = getScreenPosition(p.add(r.mul(b)), proj).toConst();
          const rand = smoothstep(0, 0.07, u.x).mul(smoothstep(1, 0.93, u.x)).mul(smoothstep(0, 0.07, u.y)).mul(smoothstep(1, 0.93, u.y));
          aus.assign(vec4(farbe.sample(u).rgb, rand.mul(smoothstep(9, 5, b)).mul(s)));
          Break();
        });
        vorher.assign(t);
      });
    });
    return aus;
  })();
}
