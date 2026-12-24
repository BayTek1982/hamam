// Heizkeller (Külhan) mit Treppe: Ziegelgewölbe, Ofen mit Kupferkessel, Rohre, Ventilstock,
// Brennholz, Kohlenschütte und ein vergittertes Fenster.
import * as THREE from 'three';
import { K, T, TUEREN } from '../masse.js';
import { Sammler, mal, scheitForm, schieb, drehX, drehY, drehZ, zufall, korbbogen, rechteckMitLoch, flaeche, rohr, tuerRahmen, kerze } from '../bauhilfe.js';

export const FENSTER = { x: -12.35, breite: 0.8, y0: K.boden + 1.36, hoehe: 0.56, bogen: 0.12, tiefe: 0.42 };

export function baueKeller() {
  const S = new Sammler(), z = zufall(9043), B = K.boden, mx = (K.x0 + K.x1) / 2, halb = (K.x1 - K.x0) / 2, lichter = [], ventile = []; let ofentuer = null;
  const V2 = (x, y) => new THREE.Vector2(x, y);

  // ------------------------------------------------------------- Raum
  flaeche(S, 'bodenKeller', rechteckMitLoch(K.x0 - 0.05, K.x1 + 0.05, K.z0 - 0.05, K.z1 + 0.6), (u, v) => [u, B, v], [0, 1, 0]);
  // Tonnengewölbe samt Seitenwänden als ein Zug, Ziegellagen laufen der Länge nach
  {
    const zug = [V2(-halb, B - 0.02), V2(-halb, B + 0.55), ...korbbogen(halb, K.kaempfer, K.stich, 36), V2(halb, B + 0.55), V2(halb, B - 0.02)];
    const pos = [], nor = [], muv = [], n2 = zug.map((p) => { const y = p.y - K.kaempfer; return y <= 1e-6 ? V2(-Math.sign(p.x), 0) : V2(-p.x / halb ** 2, -y / K.stich ** 2).normalize(); });
    let l = B; const laenge = zug.map((p, i) => (i ? (l += p.distanceTo(zug[i - 1])) : l));
    for (let i = 0; i + 1 < zug.length; i++) for (const [a, b] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) {
      const p = zug[i + a], zz = b ? K.z0 - 0.02 : K.z1 + 0.02;
      pos.push(mx + p.x, p.y, zz); nor.push(n2[i + a].x, n2[i + a].y, 0); muv.push(zz, laenge[i + a]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('muv', new THREE.Float32BufferAttribute(muv, 2));
    S.plus('ziegel', g);
  }
  // Stirnwände (Fenster hinten, Treppenöffnung vorn)
  const tb = T.b / 2, toh = 2.02;
  flaeche(S, 'ziegel', rechteckMitLoch(K.x0 - 0.02, K.x1 + 0.02, B, 0.05, [{ mitte: FENSTER.x, breite: FENSTER.breite, y0: FENSTER.y0, y1: FENSTER.y0 + FENSTER.hoehe, bogen: FENSTER.bogen }]), (u, v) => [u, v, K.z0], [0, 0, 1]);
  flaeche(S, 'ziegel', rechteckMitLoch(K.x0 - 0.02, K.x1 + 0.02, B, 0.05, [{ mitte: T.x, breite: T.b, y0: B, y1: B + toh, bogen: 0.2 }]), (u, v) => [u, v, K.z1], [0, 0, -1]);
  flaeche(S, 'ziegel', rechteckMitLoch(T.x - tb - 0.05, T.x + tb + 0.05, B, 0.05, [{ mitte: T.x, breite: T.b, y0: B, y1: B + toh, bogen: 0.2 }]), (u, v) => [u, v, K.z1 + 0.012], [0, 0, 1]);   // Rückseite zur Treppe
  // Gurtbögen aus Ziegeln mit Wandpfeilern
  for (const gz of [-12.35, -15.05]) {
    const t = 0.16, innen = [V2(-halb + t, B), ...korbbogen(halb - t, K.kaempfer, K.stich - t, 30), V2(halb - t, B)], aussen = [V2(halb + 0.02, B), ...korbbogen(halb + 0.02, K.kaempfer, K.stich + 0.02, 30).reverse(), V2(-halb - 0.02, B)];
    S.plus('ziegel', new THREE.ExtrudeGeometry(new THREE.Shape([...innen, ...aussen]), { depth: 0.38, bevelEnabled: false }), schieb(mx, 0, gz - 0.19));
  }
  // Mauern und Erdreich ringsum, damit kein Licht durch Fugen fällt
  {
    const a = K.x0 - 0.7, b = K.x1 + 0.7, hint = K.z0 - FENSTER.tiefe, fl = FENSTER.x - FENSTER.breite / 2 - 0.03, fr = FENSTER.x + FENSTER.breite / 2 + 0.03, fo = FENSTER.y0 + FENSTER.hoehe + FENSTER.bogen + 0.02;
    S.kasten('mauer', a, K.x0 - 0.02, B - 0.5, 0.5, hint, K.z1 + 0.3); S.kasten('mauer', K.x1 + 0.02, b, B - 0.5, 0.5, hint, K.z1 + 0.3);
    S.kasten('mauer', a, b, 0.0, 0.5, hint, K.z1 + 0.3);
    S.kasten('mauer', a, b, B - 0.5, B - 0.03, hint, K.z1 + 0.9);
    S.kasten('mauer', a, fl, B - 0.5, 0.2, hint, K.z0 - 0.02); S.kasten('mauer', fr, b, B - 0.5, 0.2, hint, K.z0 - 0.02);
    S.kasten('mauer', fl - 0.05, fr + 0.05, B - 0.5, FENSTER.y0 - 0.03, hint, K.z0 - 0.02); S.kasten('mauer', fl - 0.05, fr + 0.05, fo, 0.2, hint, K.z0 - 0.02);
    S.kasten('mauer', a, T.x - tb - 0.02, B - 0.5, 0.2, K.z1 + 0.02, K.z1 + 0.35); S.kasten('mauer', T.x + tb + 0.02, b, B - 0.5, 0.2, K.z1 + 0.02, K.z1 + 0.35);
  }

  // Kellerfenster: Laibung und Gitter
  {
    const F = FENSTER, h = F.breite / 2;
    const loch = [V2(-h, 0), ...korbbogen(h, F.hoehe, F.bogen, 14), V2(h, 0)], ring = [V2(h + 0.12, -0.12), ...korbbogen(h + 0.12, F.hoehe, F.bogen + 0.12, 14).reverse(), V2(-h - 0.12, -0.12)];
    // unten geschlossen: Umriss mit Loch
    const f = new THREE.Shape(ring); f.holes.push(new THREE.Path(loch));
    S.plus('ziegel', new THREE.ExtrudeGeometry(f, { depth: F.tiefe + 0.05, bevelEnabled: false }), schieb(F.x, F.y0, K.z0 - F.tiefe - 0.02));
    S.kasten('bodenKeller', F.x - h - 0.06, F.x + h + 0.06, F.y0 - 0.06, F.y0 + 0.004, K.z0 - F.tiefe, K.z0 + 0.06);
    for (let i = 0; i < 5; i++) S.plus('eisen', new THREE.CylinderGeometry(0.013, 0.013, F.hoehe + F.bogen + 0.1, 8), schieb(F.x - h + F.breite * (i + 0.5) / 5, F.y0 + (F.hoehe + F.bogen) / 2, K.z0 - 0.3));
    for (const y of [0.19, 0.44]) S.kasten('eisen', F.x - h - 0.03, F.x + h + 0.03, F.y0 + y - 0.018, F.y0 + y + 0.018, K.z0 - 0.309, K.z0 - 0.291);
  }

  // ------------------------------------------------------------- Treppe
  {
    const n = T.stufen, st = -B / n, tr = (T.oben - T.unten) / (n - 1), x0 = T.x - tb, x1 = T.x + tb;
    S.kasten('bodenKeller', x0 - 0.05, x1 + 0.05, -0.35, 0, T.oben, T.z0 + 0.06);
    for (let i = 1; i < n; i++) {
      const za = T.oben - i * tr, y = -i * st;
      S.kasten('bodenKeller', x0 - 0.05, x1 + 0.05, y - 0.4, y - 0.035, za, za + tr + 0.03);
      // Trittplatte: vordere Kante abgetreten (Mitte leicht ausgelaufen) und hier und da angeschlagen
      const zk = zufall(700 + i * 13), xa = x0 - 0.05, xb = x1 + 0.05, kerben = [0, 1].slice(0, zk() < 0.45 ? 2 : 1).map(() => [xa + 0.12 + zk() * (xb - xa - 0.24), 0.025 + zk() * 0.045, 0.012 + zk() * 0.02]), u = [V2(xb, za + tr + 0.035), V2(xa, za + tr + 0.035)];
      for (let k = 0; k <= 36; k++) { const x = xa + (xb - xa) * k / 36, m = (x - (xa + xb) / 2) / (xb - xa) * 2; let d = 0.009 * Math.max(0, 1 - m * m) ** 2 + zk() * 0.0015; for (const [kx, kb, kt] of kerben) { const q = Math.abs(x - kx) / kb; if (q < 1) d = Math.max(d, kt * (1 - q * q) * (0.75 + zk() * 0.4)); } u.push(V2(x, za - 0.008 + d)); }
      const platte = new THREE.ExtrudeGeometry(new THREE.Shape(u), { depth: 0.045, bevelEnabled: false }); S.plus('bodenKeller', platte, mal(schieb(0, y, 0), drehX(Math.PI / 2)));
    }
    // Decke: erst waagerecht, dann schräg mit der Treppe
    const kante = [[T.z0 + 0.05, 2.12], [T.oben + 0.1, 2.12], [K.z1 - 0.02, B + toh + 0.22]];
    for (let i = 0; i < 2; i++) {
      const [z0, y0] = kante[i], [z1, y1] = kante[i + 1], l = Math.hypot(z1 - z0, y1 - y0), ny = -(z0 - z1) / l, nz = (y0 - y1) / l;
      const g = new THREE.PlaneGeometry(1, 1).toNonIndexed(), p = g.getAttribute('position'), nn = g.getAttribute('normal'), m = [];
      for (let k = 0; k < p.count; k++) { const u = p.getX(k) + 0.5, v = p.getY(k) + 0.5; p.setXYZ(k, x0 - 0.05 + u * (T.b + 0.1), y0 + (y1 - y0) * v, z0 + (z1 - z0) * v); nn.setXYZ(k, 0, ny, nz); m.push(x0 + u * T.b, v * l); }
      // Dreiecke so drehen, dass die Unterseite sichtbar ist
      const a = new THREE.Vector3().fromBufferAttribute(p, 0), e1 = new THREE.Vector3().fromBufferAttribute(p, 1).sub(a), e2 = new THREE.Vector3().fromBufferAttribute(p, 2).sub(a);
      g.setAttribute('muv', new THREE.Float32BufferAttribute(m, 2));
      if (e1.cross(e2).y > 0) for (let k = 0; k < p.count; k += 3) for (const at of [p, g.getAttribute('muv')]) for (let c = 0; c < at.itemSize; c++) { const q = at.array[(k + 1) * at.itemSize + c]; at.array[(k + 1) * at.itemSize + c] = at.array[(k + 2) * at.itemSize + c]; at.array[(k + 2) * at.itemSize + c] = q; }
      S.plus('ziegel', g);
    }
    // Seitenwände folgen der Decke
    const seite = new THREE.Shape([V2(T.z0 + 0.05, -0.4), V2(T.z0 + 0.05, 2.14), V2(T.oben + 0.1, 2.14), V2(K.z1 - 0.05, B + toh + 0.24), V2(K.z1 - 0.05, B - 0.05), V2(T.unten, B - 0.4)]);
    flaeche(S, 'ziegel', seite, (u, v) => [x0, v, u], [1, 0, 0]); flaeche(S, 'ziegel', seite, (u, v) => [x1, v, u], [-1, 0, 0]);
    S.kasten('mauer', x0 - 0.5, x0 - 0.02, B - 0.5, 2.6, K.z1 + 0.02, T.z0 + 0.06); S.kasten('mauer', x1 + 0.02, x1 + 0.5, B - 0.5, 2.6, K.z1 + 0.02, T.z0 + 0.06);
    S.kasten('mauer', x0 - 0.5, x1 + 0.5, 2.2, 2.7, -7.6, T.z0 + 0.06); S.kasten('mauer', x0 - 0.5, x1 + 0.5, 1.16, 2.7, K.z1 + 0.02, -7.5);
    tuerRahmen(S, { ...TUEREN.keller, bei: -4.43 }, 'marmorRau', { sims: 0.1, teil: 'a' });
    // Anschlagleisten: Dahinter schließt das Türblatt, so scheint kein Licht mehr durch die Ritzen
    { const t = TUEREN.keller, b = t.breite / 2, z0 = -4.4 - 0.06, z1 = -4.4 - 0.027; for (const s of [-1, 1]) S.kasten('altholz', t.mitte + (s < 0 ? -b - 0.01 : b - 0.035), t.mitte + (s < 0 ? -b + 0.035 : b + 0.01), 0, t.hoehe, z0, z1); S.kasten('altholz', t.mitte - b, t.mitte + b, t.hoehe - 0.035, t.hoehe + 0.01, z0, z1); S.kasten('altholz', t.mitte - b, t.mitte + b, 0, 0.03, z0, z1); }
    // Handlauf aus Eisen
    const h = [[x1 - 0.06, 0.92, T.oben + 0.1], [x1 - 0.06, B + 0.92, T.unten - 0.05]];
    rohr(S, 'eisen', h, 0.017, { flansch: 99, enden: false });
    for (let i = 0; i <= 4; i++) { const v = 0.04 + i * 0.23; S.plus('eisen', new THREE.CylinderGeometry(0.009, 0.009, 0.08, 6), mal(schieb(x1 - 0.03, h[0][1] + (h[1][1] - h[0][1]) * v, h[0][2] + (h[1][2] - h[0][2]) * v), drehZ(Math.PI / 2))); }
    laterneAnWand(x0, 0.75, -7.3, 1);
    lichter.push({ ort: [x0 + 0.24, 0.75, -7.3], farbe: [1.0, 0.5, 0.19], staerke: 0.8, weite: 7 });
  }

  // kleine Stalllaterne an einem Haken; (x, y, zz) = Wand, s = Richtung in den Raum
  function laterneAnWand(x, y, zz, s) {
    const lx = x + s * 0.22;
    S.plus('eisen', new THREE.CylinderGeometry(0.009, 0.009, 0.26, 6), mal(schieb(x + s * 0.12, y + 0.3, zz), drehZ(Math.PI / 2)));
    stallLaterne(lx, y, zz, y + 0.3);
  }
  function stallLaterne(x, y, zz, oben) {
    S.plus('eisen', new THREE.CylinderGeometry(0.005, 0.005, oben - y - 0.17, 5), schieb(x, (oben + y + 0.17) / 2, zz));
    S.plus('eisen', new THREE.CylinderGeometry(0.03, 0.085, 0.07, 10), schieb(x, y + 0.14, zz));
    S.plus('eisen', new THREE.CylinderGeometry(0.075, 0.085, 0.06, 12), schieb(x, y - 0.13, zz));
    for (let i = 0; i < 4; i++) S.plus('eisen', new THREE.CylinderGeometry(0.005, 0.005, 0.22, 5), schieb(x + Math.cos(i * 1.571 + 0.7) * 0.075, y, zz + Math.sin(i * 1.571 + 0.7) * 0.075));
for (let i = 0; i < 4; i++) S.plus('laternenGlas', new THREE.PlaneGeometry(0.104, 0.205), mal(schieb(x + Math.cos((i + 0.5) * 1.571 + 0.7) * 0.053, y, zz + Math.sin((i + 0.5) * 1.571 + 0.7) * 0.053), drehY(Math.PI / 2 - (i + 0.5) * 1.571 - 0.7)));
    kerze(S, schieb(x, 0, zz), 0, y - 0.005, 0, 0.02, 0.095);
  }

  // ------------------------------------------------------------- Ofen mit Kessel
  {
    const O = K.ofen, h = B + O.h, ox = (O.x0 + O.x1) / 2, zf = O.z1, zh = K.z0 - 0.02;
    // Vorderseite mit Feueröffnung und Aschenloch, übrige Seiten als Flächen
    const feuer = { mitte: ox, breite: 0.66, y0: B + 0.42, y1: B + 0.78, bogen: 0.16 }, asche = { mitte: ox, breite: 0.44, y0: B + 0.1, y1: B + 0.27 };
    flaeche(S, 'ziegel', rechteckMitLoch(O.x0, O.x1, B - 0.02, h, [feuer, asche]), (u, v) => [u, v, zf], [0, 0, 1]);
    flaeche(S, 'ziegel', rechteckMitLoch(zh, zf, B - 0.02, h), (u, v) => [O.x0, v, u], [-1, 0, 0]); flaeche(S, 'ziegel', rechteckMitLoch(zh, zf, B - 0.02, h), (u, v) => [O.x1, v, u], [1, 0, 0]);
    // dunkles Inneres hinter den Öffnungen
    for (const l of [feuer, asche]) {
      const t = 0.5, a = l.mitte - l.breite / 2, b = l.mitte + l.breite / 2, o = l.y1 + (l.bogen || 0);
      S.kasten('kohle', a - 0.08, a, l.y0 - 0.02, o + 0.02, zf - t, zf - 0.012); S.kasten('kohle', b, b + 0.08, l.y0 - 0.02, o + 0.02, zf - t, zf - 0.012);
      S.kasten('kohle', a - 0.05, b + 0.05, l.y0 - 0.07, l.y0, zf - t, zf - 0.012); S.kasten('kohle', a - 0.05, b + 0.05, o, o + 0.06, zf - t, zf - 0.012); S.kasten('kohle', a - 0.05, b + 0.05, l.y0 - 0.05, o + 0.05, zf - t - 0.06, zf - t);
    }
    for (let i = 0; i < 6; i++) S.kasten('eisen', asche.mitte - 0.19 + i * 0.072, asche.mitte - 0.17 + i * 0.072, asche.y0, asche.y1, zf - 0.06, zf - 0.035);   // Rost
    // Abdeckung und Gesims
    S.kasten('ziegel', O.x0 - 0.05, O.x1 + 0.05, h, h + 0.08, zh, zf + 0.05); S.kasten('ziegel', O.x0 + 0.02, O.x1 - 0.02, h + 0.08, h + 0.15, zh, zf - 0.02);
    // Eisenrahmen und Ofentür mit Bändern, Riegel und Luftschlitzen
    const hb = feuer.breite / 2, bo = (r, u) => [V2(-hb - r, feuer.y0 - r * u), ...korbbogen(hb + r, feuer.y1, feuer.bogen + r, 14), V2(hb + r, feuer.y0 - r * u)];
    const rahmen = new THREE.Shape(bo(0.09, 1)); rahmen.holes.push(new THREE.Path(bo(-0.005, 1).reverse()));
    S.plus('eisen', new THREE.ExtrudeGeometry(rahmen, { depth: 0.035, bevelEnabled: false }), schieb(ox, 0, zf - 0.005));
    // Ofentür mit eigener Angel (das Spiel öffnet sie beim Einheizen)
    const OT = new Sammler();
    const blatt = new THREE.Shape(bo(-0.012, 1)); for (let i = -2; i <= 2; i++) blatt.holes.push(new THREE.Path([V2(i * 0.075 - 0.011, feuer.y0 + 0.07), V2(i * 0.075 - 0.011, feuer.y0 + 0.17), V2(i * 0.075 + 0.011, feuer.y0 + 0.17), V2(i * 0.075 + 0.011, feuer.y0 + 0.07)]));
    OT.plus('eisen', new THREE.ExtrudeGeometry(blatt, { depth: 0.024, bevelEnabled: false }), schieb(ox, 0, zf + 0.004));
    for (const y of [feuer.y0 + 0.05, feuer.y1 - 0.02]) { OT.kasten('eisen', ox - hb - 0.05, ox + hb - 0.06, y - 0.022, y + 0.022, zf + 0.026, zf + 0.038); OT.plus('eisen', new THREE.CylinderGeometry(0.018, 0.018, 0.1, 10), schieb(ox - hb - 0.04, y, zf + 0.04)); for (let i = 0; i < 4; i++) OT.plus('eisen', new THREE.SphereGeometry(0.012, 8, 6), schieb(ox - hb + 0.08 + i * 0.13, y, zf + 0.04)); }
    OT.plus('eisen', new THREE.CylinderGeometry(0.011, 0.011, 0.2, 8), mal(schieb(ox + hb - 0.07, feuer.y0 + 0.26, zf + 0.05), drehZ(0.35))); OT.plus('eisen', new THREE.TorusGeometry(0.035, 0.009, 8, 16), schieb(ox + hb - 0.105, feuer.y0 + 0.36, zf + 0.055));
    ofentuer = { angel: [ox - hb - 0.04, 0, zf + 0.04], teile: OT.fertig() };
    for (const st in ofentuer.teile) ofentuer.teile[st].translate(-ofentuer.angel[0], 0, -ofentuer.angel[2]);
    // Feuerbock-Eisen: zwei Anker über der Front
    for (const s of [-1, 1]) S.kasten('eisen', ox + s * 0.98 - 0.025, ox + s * 0.98 + 0.025, B + 0.12, h - 0.1, zf, zf + 0.014);

    // Kupferkessel
    const kz = -17.0, ky = h + 0.15, prof = [[0.8, -0.05], [0.8, 0.03], [0.77, 0.05], [0.77, 0.42], [0.75, 0.5], [0.68, 0.6], [0.55, 0.69], [0.38, 0.755], [0.2, 0.79], [0.17, 0.8], [0.17, 0.86], [0.2, 0.865], [0.2, 0.89], [0.001, 0.92]].map(v => V2(v[0], v[1]));
    S.plus('kessel', new THREE.LatheGeometry(prof, 64), schieb(ox, ky, kz));
    for (const [r, y, nn] of [[0.785, 0.09, 44], [0.785, 0.38, 44]]) {
      S.plus('kessel', new THREE.CylinderGeometry(r - 0.004, r - 0.004, 0.07, 64, 1, true), schieb(ox, ky + y, kz));
      for (let i = 0; i < nn; i++) { const w = i / nn * Math.PI * 2; S.plus('kessel', new THREE.SphereGeometry(0.011, 6, 5), schieb(ox + Math.cos(w) * r, ky + y, kz + Math.sin(w) * r)); }
    }
    // Schauglas und Hahn aus Messing an der Vorderseite
    S.plus('messing', new THREE.CylinderGeometry(0.018, 0.022, 0.2, 10), mal(schieb(ox - 0.3, ky + 0.2, kz + 0.8), drehX(Math.PI / 2))); S.plus('messing', new THREE.CylinderGeometry(0.014, 0.014, 0.1, 10), schieb(ox - 0.3, ky + 0.16, kz + 0.89)); S.plus('messing', new THREE.SphereGeometry(0.03, 12, 8), schieb(ox - 0.3, ky + 0.23, kz + 0.84));
    S.plus('messing', new THREE.CylinderGeometry(0.095, 0.095, 0.03, 24), mal(schieb(ox + 0.25, ky + 0.25, kz + 0.76), drehX(Math.PI / 2 - 0.02))); S.plus('kohle', new THREE.CylinderGeometry(0.08, 0.08, 0.032, 24), mal(schieb(ox + 0.25, ky + 0.25, kz + 0.761), drehX(Math.PI / 2 - 0.02)));
    // Rauchrohr nach hinten in die Wand
    rohr(S, 'eisen', [[O.x0 + 0.28, h + 0.1, -17.35], [O.x0 + 0.28, h + 0.55, -17.35], [O.x0 + 0.28, h + 0.55, -17.85]], 0.11, { flansch: 9, enden: false });

    // Rohre: vom Kessel zur Ostwand, dort drei Leitungen zum Ventilstock und weiter in die Wand
    const wx = K.x1 - 0.13;
    const yv = [-1.62, -2.0, -2.32], w2 = wx - 0.22, y2 = -0.95;      // w2: oben weiter innen, dort beginnt schon das Gewölbe
    rohr(S, 'kupfer', [[ox + 0.7, y2, kz], [w2, y2, kz], [w2, y2, -15.45], [w2, yv[0], -15.45], [wx, yv[0], -15.45], [wx, yv[0], -10.12]], 0.055, { flansch: 1.1 });
    rohr(S, 'eisen', [[wx, yv[1], -17.75], [wx, yv[1], -10.12]], 0.045, { flansch: 1.4 });
    rohr(S, 'eisen', [[wx, yv[2], -16.5], [wx, yv[2], -10.12]], 0.06, { flansch: 1.55 });
    // Ventilstock: Eisenplatte, drei Ventile mit Handrädern
    S.kasten('eisen', K.x1 - 0.03, K.x1 + 0.01, B + 0.1, -1.38, -14.75, -12.8);
    for (const zz of [-14.7, -12.86]) S.kasten('eisen', K.x1 - 0.3, K.x1, B, -1.42, zz - 0.03, zz + 0.03);
    [[-14.25, yv[0], 0.15], [-13.78, yv[1], 0.13], [-13.3, yv[2], 0.15]].forEach(([vz, vy, rr], i) => {
      S.plus('eisen', new THREE.SphereGeometry(0.095, 18, 12), schieb(wx, vy, vz));                                    // Ventilkörper
      S.plus('eisen', new THREE.CylinderGeometry(0.05, 0.065, 0.12, 14), mal(schieb(wx - 0.1, vy, vz), drehZ(Math.PI / 2)));
      S.plus('messing', new THREE.CylinderGeometry(0.013, 0.013, 0.2, 10), mal(schieb(wx - 0.2, vy, vz), drehZ(Math.PI / 2)));   // Spindel
      ventile.push([wx - 0.27, vy, vz]);
      if (i === 0) return;                                  // das große Ventil hat kein Handrad: Das bringt der Spieler
      const rad = mal(schieb(wx - 0.27, vy, vz), mal(drehY(Math.PI / 2), drehZ(i * 0.7)));
      S.plus('eisen', new THREE.TorusGeometry(rr, 0.013, 10, 32), rad); S.plus('messing', new THREE.CylinderGeometry(0.03, 0.03, 0.03, 14), mal(rad, drehX(Math.PI / 2)));
      for (let k = 0; k < 5; k++) S.plus('eisen', new THREE.CylinderGeometry(0.008, 0.008, rr, 6), mal(rad, mal(drehZ(k / 5 * Math.PI * 2), schieb(0, rr / 2, 0))));
    });
  }

  // ------------------------------------------------------------- Brennholz, Kohle
  const scheit = (x, y, zz, r, l, seiten, dreh = 0) => {
    const g = scheitForm(r, l, seiten < 7, z);
    g.applyMatrix4(drehZ(Math.PI / 2));
    g.applyMatrix4(mal(schieb(x, y, zz), drehY(dreh)));
    const m = new Float32Array(g.getAttribute('position').count * 3); for (let i = 0; i < m.length; i += 3) { m[i] = x; m[i + 1] = y; m[i + 2] = zz; }
    g.setAttribute('mitte', new THREE.BufferAttribute(m, 3)); S.plus('scheit', g);
  };
  for (let r = 0; r < 9; r++) {
    let zz = -15.92 + (r % 2 ? 0.07 : 0); const y = B + 0.075 + r * 0.128;
    while (zz < -13.1 - (r > 6 ? (r - 6) * 0.35 : 0)) { const rr = 0.058 + z() * 0.022; scheit(K.x0 + 0.36 + (z() - 0.5) * 0.09, y + (z() - 0.5) * 0.012, zz + rr, rr, 0.62 + z() * 0.06, z() < 0.4 ? 5 : 9); zz += rr * 2 + 0.004; }
  }
  for (const zz of [-15.98, -13.04]) S.kasten('eisen', K.x0 + 0.62, K.x0 + 0.66, B, B + 1.25, zz - 0.02, zz + 0.02);
  for (const [x, zz, w] of [[-12.55, -14.2, 1.0], [-12.45, -13.6, 0.3], [-11.95, -15.7, 1.9]]) scheit(x, B + 0.065, zz, 0.065, 0.62, 7, w);

  {   // Kohlenschütte: Eisenrinne aus der Wand, darunter der Haufen
    const m = mal(schieb(K.x0 + 0.42, B + 1.02, -11.35), drehZ(-0.86));
    S.plus('eisen', new THREE.BoxGeometry(1.35, 0.02, 0.62), m); for (const s of [-1, 1]) S.plus('eisen', new THREE.BoxGeometry(1.35, 0.16, 0.02), mal(m, schieb(0, 0.08, s * 0.31)));
    S.kasten('eisen', K.x0 - 0.01, K.x0 + 0.03, B + 1.1, B + 1.62, -11.75, -10.95);
    const haufen = new THREE.SphereGeometry(0.72, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), p = haufen.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), q = p.getZ(i), f = Math.max(0, 1 - Math.hypot(x, q) / 0.72), n = Math.sin(x * 17 + 1) * Math.sin(q * 19 + 2) * 0.03; p.setXYZ(i, x, f > 0.02 ? 0.46 * f ** 0.9 + n * f * 2 : -0.03, q); }
    haufen.computeVertexNormals(); S.plus('kohle', haufen, schieb(K.x0 + 0.7, B, -11.35));
    for (let i = 0; i < 230; i++) {
      const w = z() * 6.28, r = Math.sqrt(z()) * 0.86, f = Math.max(0, 1 - r / 0.72), g = new THREE.IcosahedronGeometry(0.022 + z() * 0.034, 0), x = K.x0 + 0.7 + Math.cos(w) * r;
      if (x < K.x0 + 0.03) continue;
      S.plus('kohle', g, mal(schieb(x, B + 0.46 * f ** 0.9 + 0.012, -11.35 + Math.sin(w) * r), mal(drehY(z() * 6), drehX(z() * 6))), true);
    }
    // Eimer
    const ex = K.x0 + 1.75, ez = -10.75, prof = [[0.001, 0.01], [0.12, 0.01], [0.16, 0.3], [0.17, 0.3], [0.13, 0], [0.001, 0]].map(v => V2(v[0], v[1]));
    S.plus('eisen', new THREE.LatheGeometry(prof, 24), schieb(ex, B, ez)); S.plus('eisen', new THREE.TorusGeometry(0.165, 0.006, 6, 24, Math.PI), mal(schieb(ex, B + 0.3, ez), drehX(-1.2)));
  }

  // schwache Laterne am Gewölbe
  S.plus('eisen', new THREE.TorusGeometry(0.03, 0.006, 6, 12), schieb(-9.75, -0.36, -13.6));
  stallLaterne(-9.75, -0.92, -13.6, -0.16);
  lichter.push({ ort: [-9.75, -0.95, -13.6], farbe: [1.0, 0.5, 0.19], staerke: 1.9, weite: 11 });
  // Feuerschein aus der Ofenöffnung; Stärke regelt das Spiel (am Anfang aus)
  lichter.push({ ort: [(K.ofen.x0 + K.ofen.x1) / 2, B + 0.74, K.ofen.z1 + 0.42], farbe: [1.0, 0.37, 0.09], staerke: 0, weite: 9 });
  return { teile: S.fertig(), lichter, ventile, ofentuer };
}
