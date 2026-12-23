// Wo man etwas benutzen kann (Welt-Koordinaten in Metern) und welche Handlung dort gerade dran ist.
// Reine Daten: werkzeug/pruefung.mjs prüft, ob der Spieler jede Stelle erreicht.
import { M, W, V, K, TUEREN, frei, bodenHoehe, raumVon } from '../masse.js';

export const GREIFWEITE = 1.8;           // so weit reicht der Arm im Spiel (geprüft wird mit höchstens 1,6 m)
const B = K.boden, ox = (K.ofen.x0 + K.ofen.x1) / 2;

// ort: Mitte zum Hinsehen · raum: von dort aus erreichbar · r: Größe · tut: Handlungen der Reihe nach
export const STELLEN = {
  zettel1: { ort: [V.cx - 1.165, V.brunnenH + 0.012, 0.2], raum: 'vorraum', r: 0.12, tut: ['zettel1'] },
  lampe: { ort: [V.cx - 1.165, V.brunnenH + 0.03, -0.17], raum: 'vorraum', r: 0.12, tut: ['lampe'] },
  schluessel: { ort: [V.x0 + 0.5, 1.42, 1.0], raum: 'vorraum', r: 0.12, tut: ['schluessel'] },
  zettel2: { ort: [V.x1 - V.podest - 0.006, 1.5, -1.2], raum: 'vorraum', r: 0.13, tut: ['zettel2'] },
  zettel3: { ort: [W.x0 + 0.42, W.bankH + 0.06, -2.0], raum: 'warmraum', r: 0.13, tut: ['zettel3'] },
  rad: { ort: [-10.65, 0.93, W.z1 - 0.4], raum: 'warmraum', r: 0.2, tut: ['rad'] },
  kellertuer: { ort: [TUEREN.keller.mitte + 0.4, 0.92, -4.4], raum: 'warmraum', r: 0.4, tut: ['kellertuer'] },
  kuppeltuer: { ort: [-7.5, 1.05, 0], raum: 'warmraum', r: 0.55, tut: ['kuppeltuer'] },
  holz: { ort: [K.x0 + 0.42, B + 1.0, -13.3], raum: 'keller', r: 0.25, tut: ['holz'] },
  hoelzer: { ort: [-11.1, B + K.ofen.h + 0.17, -16.24], raum: 'keller', r: 0.12, tut: ['hoelzer'] },
  zettel4: { ort: [-9.55, B + 0.98, K.ofen.z1 + 0.008], raum: 'keller', r: 0.13, tut: ['zettel4'] },
  ofen: { ort: [ox, B + 0.66, K.ofen.z1], raum: 'keller', r: 0.4, tut: ['holzRein', 'feuer'] },
  ventil: { ort: [K.x1 - 0.4, -1.62, -14.25], raum: 'keller', r: 0.22, tut: ['radDran', 'wasser'] },
  zettel5: { ort: [K.x1 - 0.2, -1.4, -12.35], raum: 'keller', r: 0.13, tut: ['zettel5'] },
  zettel6: { ort: [1.25, M.bankH + 0.06, -M.wand + 0.42], raum: 'kuppelraum', r: 0.13, tut: ['zettel6'] },
  zettel7: { ort: [-2.94, M.randH + 0.012, 0.1], raum: 'kuppelraum', r: 0.15, tut: ['zettel7'] },
};
// Dinge, die verschwinden, wenn man sie genommen hat (bekommen einen kleinen Schimmer)
export const NEHMBAR = ['zettel1', 'zettel2', 'zettel3', 'zettel4', 'zettel5', 'zettel6', 'zettel7', 'lampe', 'schluessel', 'rad', 'holz', 'hoelzer'];

export const START = { x: -23.2, z: 0.45, kurs: -81, neig: -4 };

// die nächste offene Handlung an dieser Stelle (null = hier ist nichts mehr zu tun)
export const handlungAn = (z, name) => STELLEN[name].tut.find((h) => !z.getan[h]) || null;

export const abstand = (name, x, z) => { const o = STELLEN[name].ort; return Math.hypot(o[0] - x, o[1] - bodenHoehe(x, z) - M.auge, o[2] - z); };

// Worauf schaut der Spieler? auge = [x, y, z], blick = Einheitsvektor
export function angesehen(z, auge, blick, raum) {
  let best = null, bw = 1e9;
  for (const n in STELLEN) {
    const s = STELLEN[n]; if (s.raum !== raum || !handlungAn(z, n)) continue;
    const d = [s.ort[0] - auge[0], s.ort[1] - auge[1], s.ort[2] - auge[2]], l = Math.hypot(...d);
    if (l > GREIFWEITE) continue;
    const w = Math.acos(Math.max(-1, Math.min(1, (d[0] * blick[0] + d[1] * blick[1] + d[2] * blick[2]) / l))) - Math.atan(s.r / l);
    if (w < 0.09 && w < bw) { bw = w; best = n; }
  }
  return best;
}

// Alle Punkte (Raster 0,1 m), die man von (x, z) aus zu Fuß erreicht, bei jetzigem Stand der Türen
export function erreichbar(x, z, raster = 0.1) {
  const i0 = Math.round(x / raster), k0 = Math.round(z / raster), da = new Set([i0 + ',' + k0]), q = [[i0, k0]];
  while (q.length) {
    const [i, k] = q.pop();
    for (const [a, b] of [[i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]]) {
      const s = a + ',' + b; if (da.has(s) || !frei(a * raster, b * raster)) continue;
      da.add(s); q.push([a, b]);
    }
  }
  return [...da].map((s) => s.split(',').map((v) => Number(v) * raster));
}
// guter Standort vor einer Stelle samt Blickrichtung
export function standort(name, punkte = null) {
  const s = STELLEN[name], [ox, oy, oz] = s.ort; let best = null, bw = 1e9;
  const liste = punkte || Array.from({ length: 961 }, (_, i) => [ox + (i % 31 - 15) * 0.1, oz + (Math.floor(i / 31) - 15) * 0.1]);
  for (const [x, z] of liste) {
    if (!frei(x, z) || raumVon(x, z) !== s.raum) continue;
    const d = abstand(name, x, z); if (d > 1.6) continue;
    const w = Math.abs(Math.hypot(ox - x, oz - z) - 0.7) + d * 0.2; if (w < bw) { bw = w; best = { x, z, d }; }
  }
  if (!best) return null;
  const dx = ox - best.x, dz = oz - best.z, dy = oy - bodenHoehe(best.x, best.z) - M.auge;
  return { ...best, kurs: Math.atan2(-dx, -dz) * 180 / Math.PI, neig: Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI };
}

// Woraus ist der Boden? (für die Schritte)
export function bodenArt(x, z) {
  if (raumVon(x, z) === 'keller') return 'ziegel';
  if (raumVon(x, z) === 'vorraum' && Math.abs(x - V.cx) < 0.55 && Math.abs(z) > 3.0) return 'holz';   // Holzstufen vor den Podesten
  return 'marmor';
}
