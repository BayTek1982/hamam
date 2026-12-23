// Baut die Geometrie des Kuppelraums. Alles entsteht im Code, es gibt keine
// fremden Modelle. Ergebnis: je Stoff (Marmor, Putz, …) ein zusammengefasstes Netz.
import * as THREE from 'three';
import { M, TUEREN, C8, T8, RINGE, SCHEITEL, LOCHTIEFE } from './masse.js';
import { Sammler, feld, mal, schieb, drehY, spitzbogen, wendeWennNoetig, zufall, nische, kurna, laterne, flaeche, rechteckMitLoch, tuerRahmen, fasenKasten } from './bauhilfe.js';

const GRAD = Math.PI / 180;

// ---------------------------------------------------------------- Kuppel
// Kuppelschale mit Lichtlöchern. R = Kugelradius, (cx, cy, cz) = Kugelmitte.
// Auch die flachen Kuppeln im warmen Raum entstehen hiermit.
export function baueKuppel(S, { R = M.kuppelR, cx = 0, cy = M.trommel, cz = 0, ringe = [...RINGE, { von: 79, bis: 90, n: 16, r: 0 }], scheitel = SCHEITEL } = {}) {
  const pos = [], nor = [];
  const loecher = [];
  const punkt = (th, ph) => new THREE.Vector3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));

  // Bänder von oben nach unten; Kreise dazwischen bekommen gemeinsame Stützstellen,
  // damit zwischen den Feldern kein Spalt bleibt (sonst fällt dort Licht durch).
  const baender = ringe;
  const raster = []; for (let g = 0; g < 360; g += 3.75) raster.push(g);
  const kanten = (band) => { const k = []; for (let i = 0; i < band.n; i++) k.push(i * 360 / band.n); return k; };
  const einzig = (arr) => arr.slice().sort((a, b) => a - b).filter((v, i, l) => i === 0 || v - l[i - 1] > 1e-5);
  const kreise = [];   // Stützstellen (Grad) auf dem Kreis oberhalb von Band i; letzter = Fußkreis
  for (let i = 0; i <= baender.length; i++) {
    let st = [...raster];
    if (i > 0) st = st.concat(kanten(baender[i - 1]));
    if (i < baender.length) st = st.concat(kanten(baender[i]));
    kreise.push(einzig(st).concat([360]));
  }

  function dreiecke(aussen2, loecher2, alle3) {
    const f = THREE.ShapeUtils.triangulateShape(aussen2, loecher2);
    for (const t of f) {
      const A = alle3[t[0]], B = alle3[t[1]], C = alle3[t[2]];
      const nn = B.clone().sub(A).cross(C.clone().sub(A));
      const innen = A.clone().add(B).add(C).negate();          // Fläche soll nach innen zeigen
      const reihe = nn.dot(innen) >= 0 ? [A, B, C] : [A, C, B];
      for (const P of reihe) { pos.push(cx + P.x * R, cy + P.y * R, cz + P.z * R); nor.push(-P.x, -P.y, -P.z); }
    }
  }
  function lochKreis(mitte, r, n = 20) {
    const rho = Math.asin(r / R);
    const e1 = new THREE.Vector3(0, 1, 0).cross(mitte); if (e1.lengthSq() < 1e-6) e1.set(1, 0, 0); e1.normalize();
    const e2 = mitte.clone().cross(e1);
    const p = [];
    for (let i = 0; i < n; i++) {
      const t = i / n * Math.PI * 2;
      p.push(mitte.clone().multiplyScalar(Math.cos(rho)).addScaledVector(e1, Math.cos(t) * Math.sin(rho)).addScaledVector(e2, Math.sin(t) * Math.sin(rho)));
    }
    return p;
  }

  // Scheitelkappe mit dem großen Loch in der Mitte
  {
    const th = scheitel.bis * GRAD;
    const a3 = kreise[0].slice(0, -1).map(g => punkt(th, g * GRAD));
    const h3 = lochKreis(new THREE.Vector3(0, 1, 0), scheitel.r, 24);
    const eben = (P) => new THREE.Vector2(P.x, P.z);
    dreiecke(a3.map(eben), [h3.map(eben)], a3.concat(h3));
    loecher.push({ dir: new THREE.Vector3(0, 1, 0), r: scheitel.r });
  }

  baender.forEach((band, bi) => {
    const th0 = band.von * GRAD, th1 = band.bis * GRAD, thm = (th0 + th1) / 2;
    const oben = kreise[bi], unten = kreise[bi + 1];
    for (let c = 0; c < band.n; c++) {
      const g0 = c * 360 / band.n, g1 = (c + 1) * 360 / band.n, gm = (g0 + g1) / 2;
      const zw = (liste) => liste.filter(g => g >= g0 - 1e-4 && g <= g1 + 1e-4);
      const a3 = [];
      for (const g of zw(unten)) a3.push(punkt(th1, g * GRAD));                       // unten, links → rechts
      for (let i = 1; i < 4; i++) a3.push(punkt(th1 + (th0 - th1) * i / 4, g1 * GRAD)); // rechts hoch
      for (const g of zw(oben).reverse()) a3.push(punkt(th0, g * GRAD));              // oben, rechts → links
      for (let i = 1; i < 4; i++) a3.push(punkt(th0 + (th1 - th0) * i / 4, g0 * GRAD)); // links runter
      // ebene Abwicklung des Feldes für die Dreiecks-Zerlegung
      const eben = (P) => {
        const th = Math.acos(Math.max(-1, Math.min(1, P.y)));
        let g = Math.atan2(P.z, P.x) / GRAD; if (g < g0 - 90) g += 360; if (g > g1 + 90) g -= 360;
        return new THREE.Vector2((g - gm) * GRAD * Math.sin(thm), th);
      };
      if (band.r > 0) {
        const mitte = punkt(thm, gm * GRAD);
        const h3 = lochKreis(mitte, band.r);
        dreiecke(a3.map(eben), [h3.map(eben)], a3.concat(h3));
        loecher.push({ dir: mitte, r: band.r });
      } else {
        dreiecke(a3.map(eben), [], a3);
      }
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  S.plus('kuppel', geo);

  // Lochlaibungen (kurze Röhren durch die Kuppelschale) und Glasglocken außen
  const oben = new THREE.Vector3(0, 1, 0), vorn = new THREE.Vector3(0, 0, 1);
  for (const L of loecher) {
    L.pos = L.dir.clone().multiplyScalar(R).add(new THREE.Vector3(cx, cy, cz));
    const q = new THREE.Quaternion().setFromUnitVectors(oben, L.dir);
    const m = new THREE.Matrix4().compose(L.dir.clone().multiplyScalar(R + LOCHTIEFE / 2 - 0.012).add(new THREE.Vector3(cx, cy, cz)), q, new THREE.Vector3(1, 1, 1));
    S.plus('laibung', new THREE.CylinderGeometry(L.r * 1.1, L.r, LOCHTIEFE, 20, 1, true), m);
    const q2 = new THREE.Quaternion().setFromUnitVectors(vorn, L.dir.clone().negate());
    const m2 = new THREE.Matrix4().compose(L.dir.clone().multiplyScalar(R + LOCHTIEFE - 0.02).add(new THREE.Vector3(cx, cy, cz)), q2, new THREE.Vector3(1, 1, 1));
    S.plus('glas', new THREE.CircleGeometry(L.r * 1.1, 20), m2);
  }
  return loecher;
}

// Kapitell mit drei Reihen hängender Zellen (Muqarnas): Jede Reihe steht weiter vor als die darunter
function kapitell(S, dr) {
  const pos = [], nor = [], N = new THREE.Vector3(), E1 = new THREE.Vector3(), E2 = new THREE.Vector3();
  const dreieck = (a, b, c, aus) => {
    N.crossVectors(E1.subVectors(b, a), E2.subVectors(c, a)).normalize(); const f = N.dot(aus) < 0; if (f) N.negate();
    for (const q of f ? [a, c, b] : [a, b, c]) { pos.push(q.x, q.y, q.z); nor.push(N.x, N.y, N.z); }
  };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), reihen = [[2.35, 2.44, 0.195, 0.25, 3], [2.44, 2.53, 0.245, 0.305, 4], [2.53, 2.62, 0.295, 0.355, 5]];
  for (const [y0, y1, r0, r1, n] of reihen) {
    S.plus('marmor', new THREE.BoxGeometry(r0 * 2, y1 - y0, r0 * 2), mal(dr, schieb(0, (y0 + y1) / 2, 0)));
    for (let s = 0; s < 4; s++) {
      const w = s * Math.PI / 2, d = (x, y, z) => V3(x * Math.cos(w) + z * Math.sin(w), y, -x * Math.sin(w) + z * Math.cos(w)), aus = d(0, -0.4, 1);
      for (let i = 0; i < n; i++) {
        const a = -r1 + 2 * r1 * i / n, b = -r1 + 2 * r1 * (i + 1) / n, m = (a + b) / 2, q = r0 / r1, h = y1 - y0;
        // unten ein Tropfen, oben eine vorspringende Spitze: zwei gekantete Zellwände, darüber eine schmale Platte
        const fuss = d(m * q, y0 - 0.012, r0 + 0.004), l = d(a, y1 - h * 0.28, r0 + 0.002), r = d(b, y1 - h * 0.28, r0 + 0.002), sp = d(m, y1 - h * 0.28, r1), lo = d(a, y1, r0 + 0.002), ro = d(b, y1, r0 + 0.002), so = d(m, y1, r1);
        dreieck(fuss, l, sp, aus); dreieck(fuss, sp, r, aus); dreieck(l, lo, so, aus); dreieck(l, so, sp, aus); dreieck(sp, so, ro, aus); dreieck(sp, ro, r, aus); dreieck(lo, ro, so, V3(0, 1, 0));
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); S.plus('marmor', g, dr);
  S.plus('marmor', fasenKasten(0.7, 0.035, 0.7, 0.008), mal(dr, schieb(0, 2.6375, 0))); S.plus('marmor', fasenKasten(0.77, 0.045, 0.77, 0.012), mal(dr, schieb(0, 2.6775, 0)));
}

// ---------------------------------------------------------------- Raum
export function baueRaum() {
  const S = new Sammler();
  const z = zufall(4711);
  const c = 1 / C8;
  const laternen = [], sterne = [];

  // Boden mit Beckenrand
  {
    const p = [[M.becken * c, M.randH], [M.rand * c, M.randH], [M.rand * c, 0], [(M.wand + 0.3) * c, 0]].map(v => new THREE.Vector2(v[0], v[1]));
    const g = new THREE.LatheGeometry(p, 8, Math.PI / 8).toNonIndexed(); g.computeVertexNormals();
    wendeWennNoetig(g, (mitte, n) => Math.abs(n.y) > Math.hypot(n.x, n.z) ? Math.sign(n.y) : Math.sign(n.x * mitte.x + n.z * mitte.z));
    S.plus('boden', g);
  }
  // Becken mit drei Stufen
  {
    const p = [[0, M.grund], [2.15 * c, M.grund], [2.15 * c, -0.9], [2.45 * c, -0.9], [2.45 * c, -0.6], [M.becken * c, -0.6], [M.becken * c, M.randH]].map(v => new THREE.Vector2(v[0], v[1]));
    const g = new THREE.LatheGeometry(p, 8, Math.PI / 8).toNonIndexed(); g.computeVertexNormals();
    wendeWennNoetig(g, (mitte, n) => Math.abs(n.y) > Math.hypot(n.x, n.z) ? Math.sign(n.y) : -Math.sign(n.x * mitte.x + n.z * mitte.z));
    S.plus('becken', g);
  }

  const wandBreite = 2 * M.wand * T8;
  for (let k = 0; k < 8; k++) {
    // Außenwand
    if (k !== M.tuer) S.plus('wand', new THREE.PlaneGeometry(wandBreite + 0.02, M.wandH), feld(k, M.wand, M.wandH / 2));
    // Mauerdicke hinter der sichtbaren Wand, damit von außen kein Sonnenlicht durch die Fugen fällt
    if (k !== M.tuer) S.plus('mauer', new THREE.BoxGeometry(wandBreite + (Math.abs(k - M.tuer) === 1 ? 0.64 : 0.7),   // neben der Tür kürzer, sonst sticht die Ecke in den warmen Raum
      M.wandH + 0.8, 0.7), feld(k, M.wand + 0.37, M.wandH / 2 - 0.2));

    // Decke des Umgangs mit einem Stern-Lichtloch
    {
      const d1 = M.bogenApo + M.bogenWand / 2 - 0.02, d2 = M.wand + 0.05;
      const f = new THREE.Shape([new THREE.Vector2(-d1 * T8 - 0.03, d1), new THREE.Vector2(d1 * T8 + 0.03, d1), new THREE.Vector2(d2 * T8 + 0.03, d2), new THREE.Vector2(-d2 * T8 - 0.03, d2)]);
      const dm = (d1 + d2) / 2 + 0.25, stern = [];
      for (let i = 0; i < 16; i++) {
        const w = -i / 16 * Math.PI * 2, r = i % 2 ? 0.11 : 0.24;
        stern.push(new THREE.Vector2(Math.cos(w) * r, dm + Math.sin(w) * r));
      }
      f.holes.push(new THREE.Path(stern));
      const g = new THREE.ExtrudeGeometry(f, { depth: 0.32, bevelEnabled: false });
      const a = k * Math.PI / 4;
      const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), tan = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
      const m = new THREE.Matrix4().makeBasis(tan, dir, new THREE.Vector3(0, 1, 0)); m.setPosition(0, M.wandH, 0);
      S.plus('putz', g, m);
      sterne.push(dir.clone().multiplyScalar(dm).setY(M.wandH));
    }

    // Bogenwand zwischen zwei Säulen
    {
      const L = (M.bogenApo + M.bogenWand / 2) * T8 + 0.03, fuss = M.kaempfer, top = M.trommel;
      const pts = [new THREE.Vector2(-L, fuss), ...spitzbogen(M.bogenB, fuss, M.bogenH), new THREE.Vector2(L, fuss), new THREE.Vector2(L, top), new THREE.Vector2(-L, top)];
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: M.bogenWand, bevelEnabled: false });
      S.plus('putz', g, feld(k, M.bogenApo + M.bogenWand / 2));
      // Bogen aus Keilsteinen, hell und rötlich im Wechsel, jeder mit gefasten Kanten; in der Mitte der Schlussstein
      const innen = spitzbogen(M.bogenB - 0.001, fuss, M.bogenH - 0.001, 15), aussen = spitzbogen(M.bogenB + 0.2, fuss, M.bogenH + 0.22, 15), f = 0.007;
      for (let i = 0; i < 15; i++) {
        const a = i * 2, vor = i === 7 ? 0.035 : 0, ring = [innen[a], innen[a + 1], innen[a + 2], aussen[a + 2], aussen[a + 1], aussen[a]];
        const mx = ring.reduce((s, q) => s + q.x, 0) / 6, my = ring.reduce((s, q) => s + q.y, 0) / 6;
        const klein = ring.map((q) => { const l = Math.hypot(q.x - mx, q.y - my); return new THREE.Vector2(q.x - (q.x - mx) / l * f * 1.3, q.y - (q.y - my) / l * f * 1.3); });
        S.plus(i % 2 ? 'marmor' : 'steinRot', new THREE.ExtrudeGeometry(new THREE.Shape(klein), { depth: M.bogenWand + 0.06 + vor * 2 - 2 * f, bevelEnabled: true, bevelThickness: f, bevelSize: f, bevelSegments: 1 }), feld(k, M.bogenApo + M.bogenWand / 2 + 0.03 + vor - f));
      }
      // schmale Zierleiste außen um den Bogen
      const l0 = spitzbogen(M.bogenB + 0.205, fuss, M.bogenH + 0.225, 15), l1 = spitzbogen(M.bogenB + 0.25, fuss, M.bogenH + 0.275, 15), leiste = new THREE.Shape([...l0, ...l1.slice().reverse()]);
      S.plus('marmor', new THREE.ExtrudeGeometry(leiste, { depth: M.bogenWand + 0.09, bevelEnabled: false }), feld(k, M.bogenApo + M.bogenWand / 2 + 0.045));
    }

    // Säule an der Ecke zwischen Feld k und k+1
    {
      const a = (k + 0.5) * Math.PI / 4;
      const ort = schieb(Math.cos(a) * M.saeule, 0, Math.sin(a) * M.saeule);
      const dr = mal(ort, drehY(-a));
      S.plus('marmor', fasenKasten(0.66, 0.12, 0.66, 0.012), mal(dr, schieb(0, 0.06, 0)));
      S.plus('marmor', fasenKasten(0.56, 0.2, 0.56, 0.02), mal(dr, schieb(0, 0.22, 0)));
      S.plus('marmor', new THREE.TorusGeometry(M.saeuleR + 0.02, 0.035, 8, 28).rotateX(Math.PI / 2), mal(ort, schieb(0, 0.34, 0)));
      S.plus('saeule', new THREE.CylinderGeometry(M.saeuleR * 0.94, M.saeuleR, 2.0, 28, 1, true), mal(ort, schieb(0, 1.35, 0)));
      S.plus('messing', new THREE.TorusGeometry(M.saeuleR * 0.96, 0.022, 8, 28).rotateX(Math.PI / 2), mal(ort, schieb(0, 2.33, 0)));
      kapitell(S, dr);
    }

    if (k === M.tuer) {
      // Türöffnung zum warmen Raum: Wand und Mauer mit Loch, Marmorrahmen (die Flügel baut raeume/tueren.js)
      const t = TUEREN.kuppelraum, w = wandBreite / 2 + 0.01, mw = wandBreite / 2 + 0.35, b = t.breite / 2 + 0.05, h = t.hoehe + 0.05;
      flaeche(S, 'wand', rechteckMitLoch(-w, w, 0, M.wandH, [{ mitte: 0, breite: t.breite + 0.1, y0: 0, y1: h }]), (u, v) => [-M.wand, v, u], [1, 0, 0]);
      const xa = -M.wand - 0.72, xb = -M.wand - 0.02;
      S.kasten('mauer', xa, xb, -0.5, 5, -mw, -b); S.kasten('mauer', xa, xb, -0.5, 5, b, mw); S.kasten('mauer', xa, xb, h, 5, -b - 0.02, b + 0.02);
      tuerRahmen(S, t, 'marmor', { teil: 'b' });
      // kurze Bankstücke links und rechts der Tür
      for (const s of [-1, 1]) S.plus('marmor', new THREE.BoxGeometry(1.85, M.bankH, M.bank), feld(k, M.wand - M.bank / 2, M.bankH / 2, s * (wandBreite / 2 - 0.9)));
      continue;
    }

    // Marmorbank
    S.plus('marmor', new THREE.BoxGeometry(wandBreite, M.bankH, M.bank), feld(k, M.wand - M.bank / 2, M.bankH / 2));
    S.plus('marmor', fasenKasten(wandBreite, 0.05, M.bank + 0.05, 0.009), feld(k, M.wand - M.bank / 2 - 0.025, M.bankH + 0.025));

    const anWand = (t, y = 0, seit = 0) => feld(k, M.wand - t, y, seit);
    nische(S, anWand);                      // Fliesenfeld im Spitzbogen-Rahmen
    kurna(S, anWand, M.bankH + 0.05);       // Waschbecken mit zwei Messinghähnen

    // Kleinigkeiten auf der Bank: Kupferschale und gefaltetes Tuch
    if (k % 2 === 1) {
      const prof = [[0.001, 0], [0.07, 0.0], [0.115, 0.045], [0.12, 0.05], [0.11, 0.05], [0.065, 0.012], [0.001, 0.012]].map(v => new THREE.Vector2(v[0], v[1]));
      S.plus('kupfer', new THREE.LatheGeometry(prof, 24), feld(k, M.wand - 0.36, M.bankH + 0.05, 1.3 + z() * 0.3));
      const tuch = new THREE.BoxGeometry(0.42, 0.05, 0.3, 6, 1, 4);
      const tp = tuch.getAttribute('position');
      for (let i = 0; i < tp.count; i++) if (tp.getY(i) > 0) tp.setY(i, tp.getY(i) + (z() - 0.5) * 0.012);
      tuch.computeVertexNormals();
      S.plus('tuch', tuch, mal(feld(k, M.wand - 0.34, M.bankH + 0.075, -1.4 - z() * 0.4), drehY((z() - 0.5) * 0.5)));
    }

    // Laterne in jedem zweiten Feld
    if (k % 2 === 1) {
      const d = 5.75, y = 3.05;
      laterne(S, feld(k, d, 0), y, M.wandH);
      const a = k * Math.PI / 4;
      laternen.push(new THREE.Vector3(Math.cos(a) * d, y - 0.02, Math.sin(a) * d));
    }
  }

  // Deckenstreifen zwischen Achteck und Kuppelkreis
  {
    const ecken = [];
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; ecken.push(new THREE.Vector2(Math.cos(a) * (M.kuppelR + 0.02) * c, Math.sin(a) * (M.kuppelR + 0.02) * c)); }
    const f = new THREE.Shape(ecken);
    const kreis = []; for (let i = 0; i < 96; i++) { const a = -i / 96 * Math.PI * 2; kreis.push(new THREE.Vector2(Math.cos(a) * M.kuppelR * 0.975, Math.sin(a) * M.kuppelR * 0.975)); }
    f.holes.push(new THREE.Path(kreis));
    S.plus('putz', new THREE.ShapeGeometry(f).rotateX(Math.PI / 2), schieb(0, M.trommel, 0));
    // Gesimsring am Kuppelfuß
    S.plus('marmor', new THREE.TorusGeometry(M.kuppelR - 0.03, 0.06, 8, 96).rotateX(Math.PI / 2), schieb(0, M.trommel + 0.02, 0));
  }

  // Mauerring außen um den Kuppelfuß: Sonst fällt durch den Spalt am Gesims ein dünner Lichtstreifen
  S.plus('mauer', new THREE.LatheGeometry([[M.kuppelR + 0.008, 0.004], [M.kuppelR + 0.9, 0.004], [M.kuppelR + 0.9, 0.42], [M.kuppelR + 0.008, 0.42], [M.kuppelR + 0.008, 0.004]].map(v => new THREE.Vector2(v[0], v[1])), 96), schieb(0, M.trommel, 0));

  const loecher = baueKuppel(S);

  // Wasserfläche des Beckens
  const wasser = new THREE.CircleGeometry(M.becken * c, 8, Math.PI / 8).rotateX(-Math.PI / 2);
  wasser.translate(0, M.wasser, 0);

  return { teile: S.fertig(), loecher, laternen, sterne, wasser };
}
