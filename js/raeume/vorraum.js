// Vorraum (Camekân): Brunnen in der Mitte, ringsum Holzpodest mit Umkleide-Nischen,
// darüber eine Holzgalerie auf Pfosten, oben ein verglastes Oberlicht.
import * as THREE from 'three';
import { V, TUEREN, C8, T8 } from '../masse.js';
import { Sammler, feld, mal, schieb, drehX, drehY, drehZ, zufall, korbbogen, rechteckMitLoch, flaeche, tuerRahmen, laterne, schale, gefaltetesTuch, haengendesTuch, pantinen, mitMitte } from '../bauhilfe.js';

export function baueVorraum() {
  const S = new Sammler(), z = zufall(3311), zt = zufall(881), lichter = [], H = V.h, halb = 5.5, c = 1 / C8;
  const { vorraum, eingang } = TUEREN, V2 = (x, y) => new THREE.Vector2(x, y), mitte = schieb(V.cx, 0, V.cz);

  // ------------------------------------------------------------- Boden, Wände, Mauern
  flaeche(S, 'bodenVor', rechteckMitLoch(V.x0 - 0.05, V.x1 + 0.05, V.z0 - 0.05, V.z1 + 0.05), (u, v) => [u, 0, v], [0, 1, 0]);
  const loch = (t) => ({ mitte: t.mitte, breite: t.breite + 0.1, y0: 0, y1: t.hoehe + 0.05 });
  flaeche(S, 'wandVor', rechteckMitLoch(V.z0 - 0.01, V.z1 + 0.01, 0, H + 0.05, [loch(vorraum)]), (u, v) => [V.x1, v, u], [-1, 0, 0]);
  flaeche(S, 'wandVor', rechteckMitLoch(V.z0 - 0.01, V.z1 + 0.01, 0, H + 0.05, [loch(eingang)]), (u, v) => [V.x0, v, u], [1, 0, 0]);
  flaeche(S, 'wandVor', rechteckMitLoch(V.x0 - 0.01, V.x1 + 0.01, 0, H + 0.05), (u, v) => [u, v, V.z0], [0, 0, 1]);
  flaeche(S, 'wandVor', rechteckMitLoch(V.x0 - 0.01, V.x1 + 0.01, 0, H + 0.05), (u, v) => [u, v, V.z1], [0, 0, -1]);
  {
    const o = H + 0.75, t = vorraum, b = t.breite / 2 + 0.05;
    S.kasten('mauer', V.x1 + 0.02, V.x1 + 0.68, -0.5, o, -6.2, t.mitte - b); S.kasten('mauer', V.x1 + 0.02, V.x1 + 0.68, -0.5, o, t.mitte + b, 6.2); S.kasten('mauer', V.x1 + 0.02, V.x1 + 0.68, t.hoehe + 0.05, o, t.mitte - b - 0.1, t.mitte + b + 0.1);
    const e = eingang, eb = e.breite / 2 + 0.05;
    S.kasten('mauer', V.x0 - 0.6, V.x0 - 0.02, -0.5, o, -6.2, -eb); S.kasten('mauer', V.x0 - 0.6, V.x0 - 0.02, -0.5, o, eb, 6.2); S.kasten('mauer', V.x0 - 0.6, V.x0 - 0.02, e.hoehe + 0.05, o, -eb - 0.1, eb + 0.1);
    S.kasten('mauer', V.x0 - 0.75, V.x0 - 0.55, -0.5, o, -1.6, 1.6);                                  // draußen ist zu
    S.kasten('mauer', V.x0 - 0.7, V.x1 + 0.7, -0.5, o, V.z0 - 0.7, V.z0 - 0.02); S.kasten('mauer', V.x0 - 0.7, V.x1 + 0.7, -0.5, o, V.z1 + 0.02, V.z1 + 0.7);
  }
  tuerRahmen(S, vorraum, 'marmor', { teil: 'a' });
  tuerRahmen(S, { ...eingang, von: V.x0 - 0.5 }, 'marmor', { sims: 0.24 });

  // Holzhelfer: Balken zwischen zwei Punkten (gleiche Höhe oder senkrecht)
  const holz = (x0, x1, y0, y1, z0, z1, st = 'altholz') => S.kasten(st, x0, x1, y0, y1, z0, z1);

  // ------------------------------------------------------------- Decke mit Achteck-Öffnung
  const L = V.laterne, eck = (d) => Array.from({ length: 8 }, (_, k) => { const a = (k + 0.5) * Math.PI / 4; return V2(Math.cos(a) * d * c, Math.sin(a) * d * c); });
  {
    // Bretter: einzelne Bohlen, an der Öffnung ausgespart
    const breit = 0.3;
    for (let i = 0; i < Math.ceil(11.1 / breit); i++) {
      const x0 = -5.55 + i * breit, x1 = x0 + breit - 0.006, xm = Math.min(Math.abs(x0), Math.abs(x1));
      const oeff = xm < L ? Math.min(L, L * c * Math.cos(Math.PI / 8) * 1.41421 - xm) - 0.0 : 0;
      const st = oeff > 0 ? [[-5.55, -oeff], [oeff, 5.55]] : [[-5.55, 0.02 + (z() - 0.5) * 3], null];
      if (!st[1]) st[1] = [st[0][1] + 0.004, 5.55];
      for (const [a, b] of st) holz(V.cx + x0, V.cx + x1, H, H + 0.045, a, b);
    }
    // Balken quer dazu
    for (let i = 0; i < 13; i++) {
      const zz = -5.28 + i * 0.88; if (Math.abs(zz) < L - 0.05) { const o = Math.min(L, L * 1.41421 - Math.abs(zz)) + 0.02; for (const s of [-1, 1]) holz(V.cx + Math.min(s * o, s * 5.55), V.cx + Math.max(s * o, s * 5.55), H - 0.2, H + 0.01, zz - 0.075, zz + 0.075); } else holz(V.cx - 5.55, V.cx + 5.55, H - 0.2, H + 0.01, zz - 0.075, zz + 0.075);
    }
    for (const s of [-1, 1]) { holz(V.cx - 5.55, V.cx + 5.55, H - 0.26, H, s * 5.4 - 0.12, s * 5.4 + 0.12); holz(V.cx + s * 5.4 - 0.12, V.cx + s * 5.4 + 0.12, H - 0.26, H, -5.5, 5.5); }
    // Dachplatte
    const f = new THREE.Shape([V2(-6.2, -6.2), V2(6.2, -6.2), V2(6.2, 6.2), V2(-6.2, 6.2)]); f.holes.push(new THREE.Path(eck(L + 0.1).reverse()));
    S.plus('mauer', new THREE.ExtrudeGeometry(f, { depth: 0.5, bevelEnabled: false }).rotateX(Math.PI / 2), schieb(V.cx, H + 0.56, 0));
  }

  // ------------------------------------------------------------- Oberlicht: Tambour mit Fenstern, Glashaube
  {
    const yo = H + V.laterneH, breit = 2 * (L + 0.12) * T8;
    for (let k = 0; k < 8; k++) {
      const an = (t, y, s = 0) => mal(mitte, feld(k, L - t, y, s));
      const f = rechteckMitLoch(-breit / 2 - 0.02, breit / 2 + 0.02, H - 0.24, yo, [{ mitte: 0, breite: 1.16, y0: H + 0.4, y1: H + 1.22, bogen: 0.34 }]);
      S.plus('putz', new THREE.ExtrudeGeometry(f, { depth: 0.24, bevelEnabled: false }), an(-0.24, 0));
      S.plus('altholz', new THREE.BoxGeometry(breit + 0.02, 0.26, 0.1), an(0.04, H - 0.12)); S.plus('altholz', new THREE.BoxGeometry(breit - 0.02, 0.1, 0.16), an(0.02, yo - 0.02));
      S.plus('altholz', new THREE.BoxGeometry(1.3, 0.05, 0.2), an(0.0, H + 0.4));
      S.plus('glasVor', new THREE.PlaneGeometry(1.2, 1.24), an(-0.17, H + 0.98));
      for (const s of [-0.29, 0, 0.29]) S.plus('altholz', new THREE.BoxGeometry(0.035, 1.2, 0.045), an(-0.12, H + 0.97, s));
      for (const y of [0.72, 1.08]) S.plus('altholz', new THREE.BoxGeometry(1.18, 0.035, 0.05), an(-0.12, H + y));
    }
    // Haube: Sparren auf den Ecken und Flächenmitten, Ringe, Glas dazwischen (Glas wirft keinen Schatten)
    const hoch = 1.35, kurve = (w) => [Math.cos(w) * (L + 0.02) + 0.02, yo + Math.sin(w) * hoch], n = 7;
    const prof = []; for (let i = 0; i <= n; i++) { const [r, y] = kurve(i / n * 1.42); prof.push(V2(r * c, y + 0.03)); }
    S.plus('glasVor', wenden(new THREE.LatheGeometry(prof, 8, Math.PI / 8).toNonIndexed()), mitte);
    for (let k = 0; k < 16; k++) {
      const a = (k + 1) * Math.PI / 8, f = k % 2 ? 1 : c, dick = k % 2 ? 0.05 : 0.085;      // gerade k: Ecke, ungerade: Flächenmitte
      for (let i = 0; i < n; i++) {
        if (k % 2 && i >= 4) continue;
        const [r0, y0] = kurve(i / n * 1.42), [r1, y1] = kurve((i + 1) / n * 1.42), dr = (r1 - r0) * f, dy = y1 - y0, l = Math.hypot(dr, dy);
        S.plus('altholz', new THREE.BoxGeometry(l + 0.03, dick, dick), mal(mitte, mal(drehY(-a), mal(schieb((r0 + r1) / 2 * f, (y0 + y1) / 2, 0), drehZ(Math.atan2(dy, dr))))));
      }
    }
    for (const i of [0, 2, 4, n]) { const [r, y] = kurve(i / n * 1.42); for (let k = 0; k < 8; k++) S.plus('altholz', new THREE.BoxGeometry(2 * r * T8 + 0.04, i ? 0.05 : 0.12, i ? 0.05 : 0.12), mal(mitte, feld(k, r, y))); }
    const [rk, yk] = kurve(1.42); S.plus('altholz', new THREE.CylinderGeometry(rk * c + 0.05, rk * c + 0.05, 0.06, 8).rotateY(Math.PI / 8), mal(mitte, schieb(0, yk + 0.03, 0)), true);
    S.plus('altholz', new THREE.SphereGeometry(0.1, 14, 10), mal(mitte, schieb(0, yk - 0.06, 0)));
  }
  function wenden(g) {       // Glas soll nach innen zeigen
    const p = g.getAttribute('position'); g.computeVertexNormals(); const n = g.getAttribute('normal');
    if (p.getX(0) * n.getX(0) + p.getZ(0) * n.getZ(0) > 0) { for (let i = 0; i < p.count; i += 3) for (const at of [p, n]) { const a = [at.getX(i + 1), at.getY(i + 1), at.getZ(i + 1)]; at.setXYZ(i + 1, at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2)); at.setXYZ(i + 2, ...a); } g.computeVertexNormals(); }
    return g;
  }

  // ------------------------------------------------------------- Podest, Nischen, Galerie
  // Jede der vier Seiten in eigenen Koordinaten: s = entlang der Wand, t = Abstand von der Wand.
  const P = V.podest, ph = V.podestH, G = V.galerie;
  const pfostenProfil = [[0.018, 0], [0.026, 0.02], [0.026, 0.07], [0.014, 0.1], [0.024, 0.2], [0.03, 0.27], [0.022, 0.36], [0.012, 0.44], [0.02, 0.5], [0.026, 0.53], [0.026, 0.6], [0.018, 0.62]].map(v => V2(v[0], v[1]));
  const doggeUrbild = new THREE.LatheGeometry(pfostenProfil, 8);
  const seiten = [
    { an: (s, y, t) => mal(schieb(V.x1 - t, y, s), drehY(Math.PI / 2)), luecke: [2.6 - 0.85, 2.6 + 0.85], nischen: [-4.5, -2.45, -0.4, 1.65] },          // Ost (Tür zum warmen Raum)
    { an: (s, y, t) => mal(schieb(V.x0 + t, y, s), drehY(Math.PI / 2)), luecke: [-0.95, 0.95], nischen: [-4.5, -2.75, -1.05, null, 1.05, 2.75, 4.5] },   // West (Eingang)
    { an: (s, y, t) => schieb(V.cx + s, y, V.z0 + t), luecke: null, stufe: 0, nischen: [-4.4, -2.2, 0, 2.2, 4.4] },                                       // Nord
    { an: (s, y, t) => schieb(V.cx + s, y, V.z1 - t), luecke: null, stufe: 0, nischen: [-4.4, -2.2, 0, 2.2, 4.4] },                                       // Süd
  ];
  seiten.forEach((q, qi) => {
    const lang = (s0, s1, y0, y1, t0, t1, st = 'altholz') => S.plus(st, new THREE.BoxGeometry(s1 - s0, y1 - y0, t1 - t0), q.an((s0 + s1) / 2, (y0 + y1) / 2, (t0 + t1) / 2));
    const voll = qi > 1, e0 = voll ? halb : halb - P;                        // Nord/Süd laufen durch, Ost/West dazwischen
    const stuecke = (rand) => (q.luecke ? [[-rand, q.luecke[0]], [q.luecke[1], rand]] : [[-rand, rand]]);
    const bohlen = (s0, s1, y0, y1, t0, t1, n) => {                          // Reihe von Bohlen, unregelmäßig gestoßen
      const b = (t1 - t0) / n;
      for (let i = 0; i < n; i++) { let s = s0; while (s < s1 - 0.01) { let l = 1.6 + z() * 1.8; if (s1 - s - l < 0.7) l = s1 - s; lang(s, s + l - 0.004, y0, y1 - z() * 0.003, t0 + i * b, t0 + (i + 1) * b - 0.005); s += l; } }
    };
    // Podest
    for (const [s0, s1] of stuecke(e0)) {
      bohlen(s0, s1, ph - 0.04, ph, 0, P + 0.03, 11);
      lang(s0, s1, 0, 0.09, P - 0.06, P, 'marmor'); lang(s0, s1, 0.09, 0.15, P - 0.045, P - 0.005); lang(s0, s1, ph - 0.11, ph - 0.04, P - 0.045, P - 0.002);
      const n = Math.max(1, Math.round((s1 - s0) / 0.55));
      for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, b = s0 + (s1 - s0) * (i + 1) / n; lang(a + 0.03, b - 0.03, 0.14, ph - 0.1, P - 0.04, P - 0.022); lang(a - 0.03, a + 0.03, 0.1, ph - 0.05, P - 0.044, P - 0.006); }
      for (const s of [s0, s1]) if (Math.abs(s) < e0 - 0.01) {                // Wangen am Durchgang
        lang(s === s0 ? s0 : s1 - 0.03, s === s0 ? s0 + 0.03 : s1, 0, ph - 0.03, 0.02, P - 0.03);
      }
    }
    // Geländer: Handlauf, Fußleiste, gedrechselte Stäbe; Öffnungen am Durchgang und an der Stufe
    const gelaender = (s0, s1, y, t) => {
      lang(s0, s1, y + 0.74, y + 0.8, t - 0.04, t + 0.04); lang(s0, s1, y + 0.8, y + 0.815, t - 0.052, t + 0.052); lang(s0, s1, y + 0.06, y + 0.11, t - 0.028, t + 0.028);
      const n = Math.round((s1 - s0) / 0.135); for (let i = 0; i < n; i++) S.plus('altholz', doggeUrbild.clone(), q.an(s0 + (s1 - s0) * (i + 0.5) / n, y + 0.115, t));
      for (const s of [s0, s1]) { lang(s - 0.04, s + 0.04, y, y + 0.86, t - 0.04, t + 0.04); S.plus('altholz', new THREE.SphereGeometry(0.045, 10, 8), q.an(s, y + 0.9, t)); }
    };
    const fr = halb - P, unterbrochen = voll ? [[-fr, -0.55], [0.55, fr]] : stuecke(fr);
    for (const [s0, s1] of unterbrochen) gelaender(s0 + (s0 === -fr ? 0.12 : 0.04), s1 - (s1 === fr ? 0.12 : 0.04), ph, P - 0.08);
    if (voll) { lang(-0.5, 0.5, 0, 0.15, P, P + 0.55); lang(-0.53, 0.53, 0.15, 0.19, P, P + 0.58); lang(-0.5, 0.5, 0.19, 0.3, P, P + 0.27); lang(-0.53, 0.53, 0.3, 0.335, P, P + 0.3); }

    // Pfosten unter der Galerie, geschnitzte Bogenbretter dazwischen, Pfosten bis zur Decke
    const pf = [-3.52, -1.2, 1.2, 3.52], tp = P - 0.08;
    for (const s of pf) {
      if (!voll && Math.abs(s) > 3) continue;                                 // Eckpfosten gehören zu Nord/Süd
      lang(s - 0.08, s + 0.08, 0.02, G - 0.12, tp - 0.08, tp + 0.08); lang(s - 0.12, s + 0.12, ph, ph + 0.16, tp - 0.12, tp + 0.12); lang(s - 0.13, s + 0.13, G - 0.28, G - 0.2, tp - 0.13, tp + 0.13);
      lang(s - 0.065, s + 0.065, G, H - 0.1, tp - 0.065, tp + 0.065); lang(s - 0.11, s + 0.11, H - 0.42, H - 0.36, tp - 0.11, tp + 0.11);
    }
    for (let i = 0; i < 3; i++) for (const [y, tief] of [[G - 0.2, 0.62], [H - 0.26, 0.5]]) {
      const a = pf[i] + 0.07, b = pf[i + 1] - 0.07, m = (a + b) / 2, h = (b - a) / 2;
      const f = new THREE.Shape([V2(-h, 0), V2(-h, -tief), ...geschweift(h - 0.05, tief), V2(h, -tief), V2(h, 0)]);
      S.plus('altholz', new THREE.ExtrudeGeometry(f, { depth: 0.045, bevelEnabled: false, curveSegments: 6 }), mal(q.an(m, y, tp), schieb(0, 0, -0.022)));
    }
    // Galerie: Randbalken, Querbalken, Bohlen, Geländer
    const gr = voll ? halb : halb - P;
    lang(-gr, gr, G - 0.2, G - 0.02, P - 0.16, P);
    lang(-gr, gr, G - 0.06, G + 0.05, P, P + 0.03);
    for (let i = 0; i <= 12; i++) { const s = -gr + 0.1 + (2 * gr - 0.2) * i / 12; lang(s - 0.045, s + 0.045, G - 0.16, G - 0.03, 0, P - 0.1); }
    bohlen(-gr, gr, G - 0.035, G + 0.01, 0, P, 9);
    for (const [a, b] of [[-3.4, -1.28], [-1.12, 1.12], [1.28, 3.4]]) gelaender(a, b, G + 0.01, P - 0.08);

    // Umkleide-Nischen: Zwischenwände, Sitzbank, Ablage, Haken
    const nt = 0.92, nh = ph + 2.0, N = q.nischen;
    N.forEach((s) => {
      if (s === null) return;
      lang(s - 0.022, s + 0.022, ph, nh, 0.0, nt - 0.03); lang(s - 0.04, s + 0.04, ph, nh + 0.04, nt - 0.08, nt); S.plus('altholz', new THREE.SphereGeometry(0.05, 10, 8), q.an(s, nh + 0.08, nt - 0.04));
    });
    for (let i = 0; i + 1 < N.length; i++) {
      const a = N[i], b = N[i + 1]; if (a === null || b === null) continue;
      if (a === -1.05 && b === 1.05) continue;
      const s0 = a + 0.022, s1 = b - 0.022;
      for (let k = 0; k < 6; k++) lang(s0 + (s1 - s0) * k / 6, s0 + (s1 - s0) * (k + 1) / 6 - 0.004, ph + 0.02, nh - 0.02, 0.0, 0.022);             // Rückwand aus Brettern
      lang(s0, s1, ph + 0.4, ph + 0.445, 0.02, 0.5); lang(s0, s1, ph + 0.445, ph + 0.45, 0.02, 0.52); lang(s0, s1, ph + 0.02, ph + 0.4, 0.44, 0.465);
      lang(s0, s1, nh - 0.32, nh - 0.29, 0.02, 0.34); lang(s0, s1, nh - 0.06, nh + 0.04, 0.0, 0.05); lang(s0, s1, nh - 0.04, nh + 0.03, nt - 0.07, nt - 0.02);
      lang(s0, s1, nh - 0.52, nh - 0.44, 0.02, 0.045);
      for (let k = 0; k < 4; k++) { const s = s0 + (s1 - s0) * (k + 0.5) / 4; S.plus('messing', new THREE.CylinderGeometry(0.008, 0.012, 0.09, 8), mal(q.an(s, nh - 0.48, 0.085), qi === 0 ? drehZ(Math.PI / 2) : qi === 1 ? drehZ(-Math.PI / 2) : drehX(qi === 2 ? Math.PI / 2 : -Math.PI / 2))); }
      const w = z(), auf = (s, y, t, d) => mal(q.an(s, y, t), drehY(d));
      if (w < 0.65) gefaltetesTuch(S, auf(s0 + 0.35 + z() * 0.4, ph + 0.475, 0.27, (z() - 0.5) * 0.3), zt);
      if (w < 0.3) gefaltetesTuch(S, auf(s0 + 0.42, ph + 0.533, 0.27, 0.12), zt);
      if (w > 0.45) gefaltetesTuch(S, auf(s1 - 0.4 - z() * 0.5, nh - 0.265, 0.18, (z() - 0.5) * 0.2), zt);
      if (w > 0.7) schale(S, q.an(s1 - 0.3, ph + 0.45, 0.26));
      // an manchem Haken hängt ein Tuch, unter mancher Bank stehen Holzpantinen
      const raus = qi === 0 || qi === 3 ? Math.PI : 0; if (w > 0.35) haengendesTuch(S, mal(q.an(s0 + (s1 - s0) * (w > 0.6 ? 0.375 : 0.875), nh - 0.485, 0.05), drehY(raus)), zt); if (w < 0.5) pantinen(S, mal(q.an(s0 + 0.5 + w * 0.5, ph, 0.66), drehY(raus + 0.2)), zt);
    }
  });
  // geschweifter Bogen (Unterkante der Bogenbretter), von links nach rechts
  function geschweift(h, tief) {
    const p = [], n = 22, k = (u) => Math.min(1, 1.12 * Math.sqrt(1 - u ** 2.4) * (1 - 0.18 * Math.cos(u * 9.4) ** 2 * (u > 0.3 ? 1 : 0)));
    for (let i = 0; i <= n; i++) { const u = -1 + 2 * i / n, a = Math.abs(u); p.push(V2(u * h, -tief + (tief - 0.1) * k(Math.min(1, a)))); }
    return p;
  }

  // ------------------------------------------------------------- Brunnen (Şadırvan)
  const wasserY = V.brunnenH - 0.11, auftreff = 0.78;
  {
    const b = V.brunnen, h = V.brunnenH;
    const achteck = (prof, st) => { const g = new THREE.LatheGeometry(prof.map(v => V2(v[0] * c, v[1])), 8, Math.PI / 8).toNonIndexed(); g.computeVertexNormals(); if (g.getAttribute('normal').getY(0) < -0.5 || prof.umkehren) { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)]; p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, ...a); } g.computeVertexNormals(); } S.plus(st, g, mitte); };
    achteck([[V.brunnenStufe, 0], [V.brunnenStufe, 0.1], [V.brunnenStufe - 0.02, 0.12], [b, 0.12], [b + 0.05, 0.12], [b + 0.05, 0.2], [b, 0.24], [b, h - 0.12], [b + 0.05, h - 0.08], [b + 0.06, h], [b - 0.13, h], [b - 0.15, h - 0.03], [b - 0.15, 0.22], [0.001, 0.22]].reverse(), 'marmor');
    // Felder mit Bogen und Rosette auf jeder Seite, Eckleisten
    for (let k = 0; k < 8; k++) {
      const an = (t, y, s = 0) => mal(mitte, feld(k, b + t, y, s).multiply(drehY(Math.PI))), br = b * T8;
      const f = new THREE.Shape([V2(-br + 0.06, 0.28), V2(br - 0.06, 0.28), V2(br - 0.06, h - 0.15), V2(-br + 0.06, h - 0.15)]);
      f.holes.push(new THREE.Path([V2(-br + 0.12, 0.33), V2(-br + 0.12, h - 0.34), ...korbbogen(br - 0.12, h - 0.34, 0.13, 12).slice(1, -1), V2(br - 0.12, h - 0.34), V2(br - 0.12, 0.33)]));
      S.plus('marmor', new THREE.ExtrudeGeometry(f, { depth: 0.022, bevelEnabled: false }), an(-0.002, 0));
      for (let i = 0; i < 8; i++) S.plus('marmor', new THREE.SphereGeometry(0.03, 8, 6).scale(1, 1.7, 0.45), mal(an(0.004, 0.44), mal(drehZ(i * Math.PI / 4), schieb(0, 0.055, 0))));
      S.plus('messing', new THREE.CylinderGeometry(0.013, 0.017, 0.12, 10).rotateX(Math.PI / 2), an(0.05, 0.44)); S.plus('messing', new THREE.CylinderGeometry(0.011, 0.011, 0.05, 8), an(0.1, 0.42));
    }
    // Säule mit zwei Schalen
    const rund = (prof, st = 'marmor', n = 40) => S.plus(st, new THREE.LatheGeometry(prof.map(v => V2(v[0], v[1])), n), mitte);
    rund([[0.24, 0.2], [0.24, 0.5], [0.2, 0.55], [0.12, 0.62], [0.1, 0.8], [0.13, 0.92], [0.17, 0.98], [0.3, 1.02], [0.5, 1.1], [0.56, 1.17], [0.565, 1.19], [0.53, 1.19], [0.48, 1.135], [0.2, 1.08], [0.11, 1.08], [0.085, 1.16], [0.07, 1.35], [0.1, 1.45], [0.2, 1.49], [0.29, 1.56], [0.295, 1.58], [0.265, 1.58], [0.2, 1.53], [0.06, 1.51], [0.045, 1.6], [0.07, 1.66], [0.06, 1.72], [0.02, 1.77], [0.001, 1.82]]);
    S.plus('kurnaWasser', mitMitte(new THREE.CircleGeometry(0.515, 40).rotateX(-Math.PI / 2), () => [9, 9, 0]), mal(mitte, schieb(0, 1.17, 0))); S.plus('kurnaWasser', mitMitte(new THREE.CircleGeometry(0.25, 32).rotateX(-Math.PI / 2), () => [9, 9, 0]), mal(mitte, schieb(0, 1.562, 0)));
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; S.plus('messing', new THREE.CylinderGeometry(0.012, 0.016, 0.09, 8), mal(mitte, mal(drehY(-a), mal(schieb(0.575, 1.175, 0), drehZ(Math.PI / 2))))); }
  }
  // fallende Strahlen: unten breiter und unruhig, eigenes Netz (durchsichtig)
  const strahlT = new Sammler();
  // Rohr mit 18 × 8 Feldern, das sich beim Fallen verjüngt; Merkmal: Weg 0 … 1, Kennzahl, Länge
  const strahlGeo = (kurve, kenn) => {
    const g = new THREE.TubeGeometry(kurve, 18, 0.0085, 8), p = g.getAttribute('position'), l = kurve.getLength(), o = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { const s = Math.floor(i / 9) / 18; kurve.getPointAt(s, o); const f = 1 - 0.38 * Math.sqrt(s); p.setXYZ(i, o.x + (p.getX(i) - o.x) * f, o.y + (p.getY(i) - o.y) * f, o.z + (p.getZ(i) - o.z) * f); }
    return mitMitte(g, (x, y, zz, i) => [Math.floor(i / 9) / 18, kenn, l]);
  };
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) * Math.PI / 4, pkt = [];
    for (let i = 0; i <= 8; i++) { const q = i / 8; pkt.push(new THREE.Vector3(0.615 + (auftreff - 0.615) * q, 1.172 - (1.172 - wasserY) * q * q, 0)); }
    strahlT.plus('strahl', strahlGeo(new THREE.CatmullRomCurve3(pkt), k), mal(mitte, drehY(-a)));
  }
  const wasser = new THREE.CircleGeometry((V.brunnen - 0.14) * c, 8, Math.PI / 8).rotateX(-Math.PI / 2); wasser.translate(V.cx, wasserY, V.cz);

  // ------------------------------------------------------------- Laternen
  for (const [x, zz] of [[V.x1 - 1.25, 0.6], [V.cx, V.z0 + 1.25], [V.x0 + 1.25, -2.3], [V.cx, V.z1 - 1.25]]) {
    laterne(S, schieb(x, 0, zz), 2.35, G - 0.04);
    lichter.push({ ort: [x, 2.33, zz], farbe: [1.0, 0.56, 0.24], staerke: 1.3, weite: 9 });
  }
  return { teile: S.fertig(), lichter, wasser, strahl: strahlT.fertig().strahl, auftreff, wasserY };
}
