// Türflügel: je Tür eine Gruppe „tuer-<name>“ mit drehbaren Flügeln (Drehpunkt = Angel).
import * as THREE from 'three';
import { TUEREN, bodenHoehe } from '../masse.js';
import { Sammler, mal, schieb, drehX, drehZ } from '../bauhilfe.js';

const DICK = 0.05;
// Ein Flügel: x von 0 (Angel) bis b, y von 0 bis h, z um 0. Alte Bretter, Rahmen, Eisenbänder, Ziehring.
function fluegel(b, h, nagel) {
  const S = new Sammler(), k = (st, x0, x1, y0, y1, z0, z1) => S.kasten(st, x0, x1, y0, y1, z0, z1), r = 0.085, d = DICK / 2;
  const n = Math.max(2, Math.round(b / 0.17)), u = 0.018;
  for (let i = 0; i < n; i++) k('altholz', 0.01 + (b - 0.02) * i / n, 0.008 + (b - 0.02) * (i + 1) / n, u + 0.02, h - 0.02, -d * 0.45, d * 0.45);
  k('altholz', 0, r, u, h, -d, d); k('altholz', b - r, b - 0.004, u, h, -d, d);
  for (const [y0, y1] of [[u, u + 0.17], [h * 0.42, h * 0.42 + 0.12], [h - 0.12, h]]) k('altholz', r - 0.005, b - r + 0.005, y0, y1, -d + 0.001, d - 0.001);
  // Füllung: gekreuzte Leisten im oberen Feld, auf beiden Seiten
  const y0 = h * 0.42 + 0.12, y1 = h - 0.12, w = b - 2 * r, hh = y1 - y0, l = Math.hypot(w, hh), a = Math.atan2(hh, w);
  for (const s of [-1, 1]) for (const v of [-1, 1]) S.plus('altholz', new THREE.BoxGeometry(l - 0.03, 0.035, 0.012), mal(schieb(b / 2, (y0 + y1) / 2, s * (d * 0.45 + 0.004 + (v > 0 ? 0.002 : 0))), drehZ(v * a)));
  for (const y of [0.28, h * 0.42 + 0.06, h - 0.2]) for (const s of [-1, 1]) {
    k('eisen', 0.0, b * 0.72, y - 0.02, y + 0.02, s * d - 0.004, s * d + 0.004);
    for (let i = 0; i < 4; i++) S.plus('eisen', new THREE.SphereGeometry(nagel, 8, 6), schieb(0.05 + i * b * 0.2, y, s * (d + 0.003)));
  }
  for (const s of [-1, 1]) {
    S.plus('messing', new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16), mal(schieb(b - 0.05, h * 0.42 + 0.06, s * (d + 0.006)), drehX(Math.PI / 2)));
    S.plus('messing', new THREE.TorusGeometry(0.05, 0.008, 8, 22), mal(schieb(b - 0.05, h * 0.42 + 0.015, s * (d + 0.017)), drehX(s * 0.12)));
  }
  return S.fertig();
}

// lage: Angel-Achse entlang der Gehrichtung, wohin = Winkel (Grad), um den der Flügel aufgeht
const BAU = {
  kuppelraum: { lage: -7.47, zwei: true, seite: -1, winkel: 89, raum: 'warmraum' },      // schlägt in die Mauer zum warmen Raum hin auf
  vorraum: { lage: -13.78, zwei: true, seite: 1, winkel: 89, raum: 'vorraum' },
  keller: { lage: -4.4, zwei: false, seite: 1, winkel: 168, raum: 'warmraum' },          // legt sich an die Wand des warmen Raums
  eingang: { lage: -24.95, zwei: true, seite: 1, winkel: 80, raum: 'vorraum' },
};

// stoffFuer(raum, stoffname) liefert den Stoff mit dem Licht dieses Raums
export function baueTueren(szene, stoffFuer) {
  const tueren = {};
  for (const name in BAU) {
    const t = TUEREN[name], B = BAU[name], gruppe = new THREE.Group(), fl = [];
    gruppe.name = 'tuer-' + name;
    const b = (B.zwei ? t.breite / 2 : t.breite) - 0.006, teile = fluegel(b, t.hoehe - 0.012, name === 'eingang' ? 0.014 : 0.009);
    for (const s of B.zwei ? [-1, 1] : [-1]) {
      const angel = new THREE.Group(); angel.name = `fluegel-${s < 0 ? 'a' : 'b'}`;
      const quer = t.mitte + s * (t.breite / 2 - 0.003);
      if (t.achse === 'x') angel.position.set(B.lage, bodenHoehe(B.lage, quer), quer); else angel.position.set(quer, 0, B.lage);
      // Flügel zeigt geschlossen von der Angel zur Mitte der Öffnung
      const zu = t.achse === 'x' ? (s < 0 ? -Math.PI / 2 : Math.PI / 2) : (s < 0 ? 0 : Math.PI);
      const auf = -B.seite * s * (t.achse === 'x' ? 1 : -1) * B.winkel * Math.PI / 180;
      angel.userData = { zu, auf };
      for (const st in teile) { const n = new THREE.Mesh(teile[st], stoffFuer(B.raum, st)); n.name = `${gruppe.name}-${st}`; n.castShadow = n.receiveShadow = true; angel.add(n); }
      gruppe.add(angel); fl.push(angel);
    }
    szene.add(gruppe);
    tueren[name] = { gruppe, fl, ziel: t.offen, stelle(o) { t.offen = o; const e = o * o * (3 - 2 * o); for (const a of fl) a.rotation.y = a.userData.zu + a.userData.auf * e; } };
    tueren[name].stelle(t.offen);
  }
  return tueren;
}
