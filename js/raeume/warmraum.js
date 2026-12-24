// Warmer Raum (Ilıklık): enger Durchgangsraum mit drei flachen Kuppeln, Bank, zwei Wandbecken.
import * as THREE from 'three';
import { W, TUEREN } from '../masse.js';
import { Sammler, mal, schieb, drehY, zufall, anWandVon, korbbogen, rechteckMitLoch, flaeche, tuerRahmen, nischeMass, kurna, laterne, schale, gefaltetesTuch, pantinen, seife, eimer } from '../bauhilfe.js';
import { baueKuppel } from '../raum.js';

export function baueWarmraum() {
  const S = new Sammler(), z = zufall(1207), mx = (W.x0 + W.x1) / 2, lichter = [];
  const { kuppelraum, vorraum, keller } = TUEREN;

  // Boden (reicht unter die Wände)
  flaeche(S, 'bodenWarm', rechteckMitLoch(W.x0 - 0.05, W.x1 + 0.05, W.z0 - 0.05, W.z1 + 0.05), (u, v) => [u, 0, v], [0, 1, 0]);

  // Wände mit Türöffnungen; dahinter Mauern mit Dicke, die sich überlappen
  const loch = (t) => ({ mitte: t.mitte, breite: t.breite + 0.1, y0: 0, y1: t.hoehe + 0.05 });
  const lx = [(u, v) => [W.x1, v, u], [-1, 0, 0]], lw = [(u, v) => [W.x0, v, u], [1, 0, 0]];
  flaeche(S, 'wandWarm', rechteckMitLoch(W.z0 - 0.01, W.z1 + 0.01, 0, W.h + 0.02, [loch(kuppelraum)]), ...lx);
  flaeche(S, 'wandWarm', rechteckMitLoch(W.z0 - 0.01, W.z1 + 0.01, 0, W.h + 0.02, [loch(vorraum)]), ...lw);
  flaeche(S, 'wandWarm', rechteckMitLoch(W.x0 - 0.01, W.x1 + 0.01, 0, W.h + 0.02, [loch(keller)]), (u, v) => [u, v, W.z0], [0, 0, 1]);
  flaeche(S, 'wandWarm', rechteckMitLoch(W.x0 - 0.01, W.x1 + 0.01, 0, W.h + 0.02), (u, v) => [u, v, W.z1], [0, 0, -1]);
  const o = 4.4;                                                     // Oberkante der Mauern
  S.kasten('mauer', W.x1 + 0.02, W.x1 + 0.42, -0.5, o, -5.2, -0.79); S.kasten('mauer', W.x1 + 0.02, W.x1 + 0.42, -0.5, o, 0.79, 5.2);
  S.kasten('mauer', W.x1 + 0.02, W.x1 + 0.42, 2.37, o, -0.9, 0.9);
  S.kasten('mauer', W.x0 - 0.6, W.x1 + 0.6, -0.5, o, W.z1 + 0.02, W.z1 + 0.6);
  const kb = keller.breite / 2 + 0.05;
  S.kasten('mauer', W.x0 - 0.6, keller.mitte - kb, -3.4, o, keller.von + 0.02, W.z0 - 0.02); S.kasten('mauer', keller.mitte + kb, W.x1 + 0.6, -3.4, o, keller.von + 0.02, W.z0 - 0.02);
  S.kasten('mauer', keller.mitte - kb - 0.1, keller.mitte + kb + 0.1, keller.hoehe + 0.06, o, keller.von + 0.02, W.z0 - 0.02);
  tuerRahmen(S, kuppelraum, 'marmor', { teil: 'a' }); tuerRahmen(S, vorraum, 'marmor', { teil: 'b' }); tuerRahmen(S, keller, 'marmor', { sims: 0.14, teil: 'b' });

  // Decke mit drei runden Öffnungen, darüber die flachen Kuppeln
  {
    const f = rechteckMitLoch(W.x0 - 0.05, W.x1 + 0.05, W.z0 - 0.05, W.z1 + 0.05);
    for (const kz of W.kuppeln) {
      const kreis = []; for (let i = 0; i < 64; i++) { const a = -i / 64 * Math.PI * 2; kreis.push(new THREE.Vector2(mx + Math.cos(a) * (W.kuppelR - 0.03), kz + Math.sin(a) * (W.kuppelR - 0.03))); }
      f.holes.push(new THREE.Path(kreis));
    }
    const g = new THREE.ExtrudeGeometry(f, { depth: 0.35, bevelEnabled: false, curveSegments: 4 });
    // Umriss (x, z) → Welt: Tiefe zeigt nach oben. Das spiegelt, darum die Reihenfolge umdrehen.
    const p = g.getAttribute('position'), n = p.count, pp = [];
    for (let i = 0; i < n; i += 3) for (const k of [0, 2, 1]) pp.push(p.getX(i + k), W.h + p.getZ(i + k), p.getY(i + k));
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); h.computeVertexNormals();
    S.plus('putz', h);
    const R = (W.kuppelR ** 2 + W.kuppelStich ** 2) / (2 * W.kuppelStich), rand = Math.asin(W.kuppelR / R) * 180 / Math.PI;
    for (const kz of W.kuppeln) {
      baueKuppel(S, { R, cx: mx, cy: W.h + W.kuppelStich - R, cz: kz, scheitel: { bis: 11, r: 0.13 }, ringe: [{ von: 11, bis: 36, n: 6, r: 0.1 }, { von: 36, bis: rand + 0.6, n: 12, r: 0 }] });
      // Mauerring außen über der Fuge zwischen Kuppel und Decke (sonst scheint die Sonne hinein)
      const ring = new THREE.Shape(); ring.absarc(0, 0, W.kuppelR + 0.2, 0, Math.PI * 2); const innen = new THREE.Path(); innen.absarc(0, 0, W.kuppelR - 0.31, 0, Math.PI * 2, true); ring.holes.push(innen);
      S.plus('mauer', new THREE.ExtrudeGeometry(ring, { depth: 0.08, bevelEnabled: false, curveSegments: 32 }).rotateX(-Math.PI / 2), schieb(mx, W.h + 0.33, kz));
      S.plus('putz', new THREE.TorusGeometry(W.kuppelR - 0.02, 0.045, 8, 72).rotateX(Math.PI / 2), schieb(mx, W.h + 0.005, kz));
    }
  }

  // Zwei Gurtbögen auf Wandpfeilern teilen den Raum in drei Joche
  for (const pz of W.pfeiler) {
    const b2 = W.pfeilerB / 2, breit = (W.x1 - W.x0) / 2, halb = breit - W.pfeilerT, fuss = 2.25;
    for (const s of [-1, 1]) {
      const a = mx + s * halb, w = mx + s * (breit + 0.02), x0 = Math.min(a, w), x1 = Math.max(a, w);
      S.kasten('marmor', x0, x1, 0, fuss - 0.1, pz - b2, pz + b2);
      S.kasten('marmor', x0 - (s > 0 ? 0.05 : 0), x1 + (s < 0 ? 0.05 : 0), fuss - 0.1, fuss, pz - b2 - 0.05, pz + b2 + 0.05);
      S.kasten('marmor', x0 - (s > 0 ? 0.04 : 0), x1 + (s < 0 ? 0.04 : 0), 0, 0.14, pz - b2 - 0.04, pz + b2 + 0.04);
    }
    const pts = [new THREE.Vector2(-breit - 0.02, fuss), ...korbbogen(halb, fuss, 1.12), new THREE.Vector2(breit + 0.02, fuss), new THREE.Vector2(breit + 0.02, W.h + 0.02), new THREE.Vector2(-breit - 0.02, W.h + 0.02)];
    S.plus('putz', new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: W.pfeilerB, bevelEnabled: false }), schieb(mx, 0, pz - b2));
    // Marmorkante am Bogen
    const band = new THREE.Shape([...korbbogen(halb - 0.004, fuss, 1.116), ...korbbogen(halb + 0.1, fuss, 1.21).reverse()]);
    S.plus('marmor', new THREE.ExtrudeGeometry(band, { depth: W.pfeilerB + 0.05, bevelEnabled: false }), schieb(mx, 0, pz - b2 - 0.025));
  }

  // Bänke
  const bank = (x0, x1, z0, z1) => {
    S.kasten('marmor', x0, x1, 0, W.bankH, z0, z1);
    const ueb = x0 < mx - 1 ? [x0, x1 + 0.04] : [x0 - 0.04, x1];
    S.kasten('marmor', ueb[0], ueb[1], W.bankH, W.bankH + 0.05, z0, z1 + (z1 < W.z1 ? 0.03 : 0));
  };
  bank(W.x0, W.x0 + W.bank, W.z0, W.bankBis);
  bank(W.x1 - W.bank, W.x1, W.bank2Von, W.z1);

  // Wandbecken 1: gegenüber der Tür zum Kuppelraum, mit Fliesenfeld im Spitzbogen
  const an1 = anWandVon(W.x0, 0.0, 1, 0);
  nischeMass(S, an1, 0.75, 0.72, 0.9, 1.1);
  kurna(S, an1, W.bankH + 0.05);
  // Wandbecken 2: an der Südwand auf einem Marmorfuß
  const an2 = anWandVon(-10.65, W.z1, 0, -1);
  nischeMass(S, an2, 0.95, 0.8, 1.0, 1.05);
  S.plus('marmor', new THREE.CylinderGeometry(0.17, 0.24, 0.6, 8), an2(0.4, 0.3), true);
  S.plus('marmor', new THREE.CylinderGeometry(0.28, 0.2, 0.08, 8), an2(0.4, 0.63), true);
  kurna(S, an2, 0.66);

  // Kleinigkeiten
  schale(S, schieb(W.x0 + 0.34, W.bankH + 0.05, -0.75)); schale(S, schieb(W.x1 - 0.3, W.bankH + 0.05, 3.5));
  for (const [x, zz, w] of [[W.x0 + 0.32, -3.5, 1.5], [W.x0 + 0.33, -2.75, 1.7], [W.x1 - 0.32, 2.5, 1.62]]) gefaltetesTuch(S, mal(schieb(x, W.bankH + 0.075, zz), drehY(w)), z);
  gefaltetesTuch(S, mal(schieb(W.x1 - 0.33, W.bankH + 0.133, 2.51), drehY(1.5)), z);

  seife(S, mal(schieb(W.x0 + 0.42, W.bankH + 0.05, -0.5), drehY(0.7))); eimer(S, mal(schieb(W.x0 + W.bank + 0.2, 0, -0.62), drehY(0.8)));
  pantinen(S, mal(schieb(W.x0 + W.bank + 0.24, 0, -3.3), drehY(1.35)), z); pantinen(S, mal(schieb(W.x1 - W.bank - 0.26, 0, 3.1), drehY(-1.9)), z);

  // Zwei Laternen, vom Scheitel der Gurtbögen abgehängt
  for (const pz of W.pfeiler) {
    laterne(S, schieb(mx, 0, pz), 2.62, 3.36);
    lichter.push({ ort: [mx, 2.6, pz], farbe: [1.0, 0.6, 0.29], staerke: 0.75, weite: 9 });
  }
  return { teile: S.fertig(), lichter };
}
