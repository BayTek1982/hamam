// Gemeinsame Bauhilfen für alle Räume: Sammler, Matrizen, Bögen, Wände mit Öffnungen,
// Bretter, Waschbecken, Laternen. Alle Maße in Metern, alle Lagen in Weltkoordinaten.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function zufall(saat) {     // kleine feste Zufallsfolge, damit der Raum immer gleich aussieht
  let s = saat >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const mal = (a, b) => new THREE.Matrix4().multiplyMatrices(a, b);
export const schieb = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
export const drehX = (w) => new THREE.Matrix4().makeRotationX(w);
export const drehY = (w) => new THREE.Matrix4().makeRotationY(w);
export const drehZ = (w) => new THREE.Matrix4().makeRotationZ(w);

let saatZaehler = 1;
// Stoffe, die ein eigenes Muster-Merkmal je Punkt brauchen
const MIT_FASER = new Set(['altholz']), MIT_MUV = new Set(['ziegel']), MIT_MITTE = new Set(['tuch', 'flamme', 'wachs']);

export class Sammler {
  constructor() { this.t = {}; }
  // nimmt eine Geometrie, bringt sie mit der Matrix an ihren Platz, kantig = harte Kanten
  plus(stoff, geo, matrix = null, kantig = false) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (MIT_FASER.has(stoff) && !g.getAttribute('faser')) faserSetzen(g);   // vor dem Drehen: Faser läuft längs des Bretts
    if (MIT_MITTE.has(stoff) && !g.getAttribute('mitte')) mitMitte(g, (x, y, z) => [x, y, z]);
    if (matrix) g.applyMatrix4(matrix);
    if (kantig) g.computeVertexNormals();
    if (MIT_MUV.has(stoff) && !g.getAttribute('muv')) muvSetzen(g);
    const rein = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'faser', 'muv', 'mitte']) if (g.getAttribute(name)) rein.setAttribute(name, g.getAttribute(name));
    (this.t[stoff] ||= []).push(rein);
  }
  // Quader aus Grenzen
  kasten(stoff, x0, x1, y0, y1, z0, z1) {
    if (stoff === 'marmor' && Math.min(x1 - x0, y1 - y0, z1 - z0) > 0.05) { this.plus(stoff, fasenKasten(x1 - x0, y1 - y0, z1 - z0), schieb((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); return; }
    this.plus(stoff, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), schieb((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  }
  fertig() {
    const aus = {};
    for (const k in this.t) aus[k] = mergeGeometries(this.t[k], false);
    return aus;
  }
}

// Quader mit schmal abgeschrägten Kanten: Die Fasen fangen Licht, so sieht Stein bearbeitet aus statt wie aus Papier
// Querschnitt eines Holzscheits entlang der y-Achse: rund und krumm gewachsen oder gespalten (Viertel mit Rinde am Bogen)
export function scheitForm(r, l, gespalten, z) {
  let g; const a0 = z() * 6.28, a1 = z() * 6.28;
  if (gespalten) {
    const w = 1.25 + z() * 0.9, R = r * (w > 1.7 ? 1.35 : 1.6), p = [new THREE.Vector2(0, 0)];
    for (let i = 0; i <= 6; i++) { const a = -w / 2 + w * i / 6, q = R * (1 + 0.05 * Math.sin(a * 5 + a0)); p.push(new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q)); }
    const f = new THREE.Shape(p); g = new THREE.ExtrudeGeometry(f, { depth: l, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1, steps: 1 });
    g.translate(-R * 0.62, 0, -l / 2); g.rotateX(Math.PI / 2); g.rotateY(a1); for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    return g;
  }
  g = new THREE.CylinderGeometry(r, r, l, 14, 2); const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), q = p.getZ(i), a = Math.atan2(q, x), f = 1 + 0.07 * Math.sin(2 * a + a0) + 0.045 * Math.sin(3 * a + a1) + 0.02 * Math.sin(7 * a + a0 * 3), bieg = r * 0.12 * (1 - (2 * y / l) ** 2); p.setXYZ(i, x * f + bieg * Math.cos(a1), y, q * f + bieg * Math.sin(a1)); }
  g.computeVertexNormals(); return g.toNonIndexed();
}
export function fasenKasten(b, h, t, f = 0.007) {
  const x = b / 2 - f, y = h / 2 - f, u = new THREE.Shape([new THREE.Vector2(-x, -y), new THREE.Vector2(x, -y), new THREE.Vector2(x, y), new THREE.Vector2(-x, y)]);
  return new THREE.ExtrudeGeometry(u, { depth: t - 2 * f, bevelEnabled: true, bevelThickness: f, bevelSize: f, bevelSegments: 1, steps: 1 }).translate(0, 0, -t / 2 + f);
}
// gibt jedem Punkt ein Merkmal „mitte“ (drei Zahlen); f(x, y, z) bekommt die Lage vor dem Verschieben
export function mitMitte(g, f) {
  const p = g.getAttribute('position'), m = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) m.set(f(p.getX(i), p.getY(i), p.getZ(i), i), i * 3);
  g.setAttribute('mitte', new THREE.BufferAttribute(m, 3)); return g;
}

// Holzfaser je Punkt: (Länge entlang des Bretts, quer, quer, Kennzahl des Bretts)
export function faserSetzen(g) {
  g.computeBoundingBox();
  const b = g.boundingBox, d = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z];
  const l = d.indexOf(Math.max(...d)), q = [0, 1, 2].filter(i => i !== l);
  const p = g.getAttribute('position'), a = new Float32Array(p.count * 4), kenn = (saatZaehler = (saatZaehler * 16807) % 2147483647) / 2147483647 * 50;
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)];
    a[i * 4] = v[l]; a[i * 4 + 1] = v[q[0]]; a[i * 4 + 2] = v[q[1]]; a[i * 4 + 3] = kenn;
  }
  g.setAttribute('faser', new THREE.BufferAttribute(a, 4));
}

// Mauerwerk-Koordinaten in Metern (Lagen immer waagerecht), je Dreieck nach seiner Richtung
function muvSetzen(g) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), m = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)), nz = Math.abs(n.getZ(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ny > 0.75) { m[i * 2] = x; m[i * 2 + 1] = z; }
    else if (nx > nz) { m[i * 2] = z; m[i * 2 + 1] = y; }
    else { m[i * 2] = x; m[i * 2 + 1] = y; }
  }
  g.setAttribute('muv', new THREE.BufferAttribute(m, 2));
}

// Matrix für ein Wandfeld k des Achtecks: lokal x = entlang der Wand, y = oben, z = zur Raummitte.
export function feld(k, abstand, y = 0, seitlich = 0) {
  const a = k * Math.PI / 4;
  const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
  const tan = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
  const m = new THREE.Matrix4().makeBasis(tan, new THREE.Vector3(0, 1, 0), dir.clone().negate());
  m.setPosition(dir.multiplyScalar(abstand).addScaledVector(tan, seitlich).setY(y));
  return m;
}
// Dasselbe für eine gerade Wand: Punkt (x, z) auf der Wand, (nx, nz) zeigt in den Raum.
// Ergebnis ist eine Funktion (Abstand von der Wand, Höhe, seitlich) → Matrix.
export function anWandVon(x, z, nx, nz, y0 = 0) {
  return (t, y = 0, seit = 0) => {
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz));
    return m.setPosition(x + nx * t + nz * seit, y0 + y, z + nz * t - nx * seit);
  };
}

// Umriss eines Spitzbogens (Punkte von links unten über den Scheitel nach rechts unten).
export function spitzbogen(halb, fuss, stich, n = 14) {
  const cx = (stich * stich - halb * halb) / (2 * halb), r = halb + cx;
  const p = [];
  const wScheitel = Math.atan2(stich, -cx);
  for (let i = 0; i <= n; i++) {
    const w = Math.PI + (wScheitel - Math.PI) * (i / n);
    p.push(new THREE.Vector2(cx + r * Math.cos(w), fuss + r * Math.sin(w)));
  }
  for (let i = n - 1; i >= 0; i--) p.push(new THREE.Vector2(-p[i].x, p[i].y));
  return p;
}
// Umriss eines flachen Bogens (halbe Ellipse) von links nach rechts
export function korbbogen(halb, fuss, stich, n = 24) {
  const p = [];
  for (let i = 0; i <= n; i++) { const w = Math.PI * (1 - i / n); p.push(new THREE.Vector2(Math.cos(w) * halb, fuss + Math.sin(w) * stich)); }
  return p;
}

// Dreht die Dreiecke um, wenn die Fläche in die falsche Richtung zeigt.
export function wendeWennNoetig(geo, pruefe) {
  const p = geo.getAttribute('position'), n = geo.getAttribute('normal');
  let falsch = 0, gesamt = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    nn.subVectors(b, a).cross(c.clone().sub(a));
    const mitte = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    const soll = pruefe(mitte, nn);
    if (soll === 0) continue;
    gesamt++; if (soll < 0) falsch++;
  }
  if (falsch > gesamt / 2) {
    for (let i = 0; i < p.count; i += 3) {
      for (const att of [p, n]) {
        const x = att.getX(i + 1), y = att.getY(i + 1), z = att.getZ(i + 1);
        att.setXYZ(i + 1, att.getX(i + 2), att.getY(i + 2), att.getZ(i + 2));
        att.setXYZ(i + 2, x, y, z);
      }
    }
    geo.computeVertexNormals();
  }
  return geo;
}

// Rechteck (u0…u1, v0…v1) mit Öffnungen {mitte, breite, y0, y1, bogen} als Umriss
export function rechteckMitLoch(u0, u1, v0, v1, loecher = []) {
  // Öffnungen, die bis zum Boden gehen, werden in den Umriss eingearbeitet
  const unten = loecher.filter(l => l.y0 <= v0 + 1e-6).sort((a, b) => a.mitte - b.mitte);
  const V = (x, y) => new THREE.Vector2(x, y);
  const pts = [V(u0, v0)];
  for (const l of unten) {
    const a = l.mitte - l.breite / 2, b = l.mitte + l.breite / 2;
    pts.push(V(a, v0), V(a, l.y1));
    if (l.bogen) for (const q of korbbogen(l.breite / 2, l.y1, l.bogen, 14).slice(1, -1)) pts.push(V(l.mitte + q.x, q.y));
    pts.push(V(b, l.y1), V(b, v0));
  }
  pts.push(V(u1, v0), V(u1, v1), V(u0, v1));
  const f = new THREE.Shape(pts);
  for (const l of loecher) if (!unten.includes(l)) {
    const a = l.mitte - l.breite / 2, b = l.mitte + l.breite / 2, h = [V(a, l.y0), V(b, l.y0), V(b, l.y1)];
    if (l.bogen) for (const q of korbbogen(l.breite / 2, l.y1, l.bogen, 14).slice(1, -1).reverse()) h.push(V(l.mitte + q.x, q.y));
    h.push(V(a, l.y1));
    f.holes.push(new THREE.Path(h.reverse()));
  }
  return f;
}
// Ebene Fläche aus einem Umriss; abbild(u, v) → [x, y, z], n = Richtung, in die sie zeigen soll
export function flaeche(S, stoff, umriss, abbild, n) {
  const g = new THREE.ShapeGeometry(umriss, 12).toNonIndexed(), p = g.getAttribute('position'), nn = g.getAttribute('normal');
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...abbild(p.getX(i), p.getY(i)));
  const N = new THREE.Vector3(...n);
  wendeWennNoetig(g, (_, d) => Math.sign(d.dot(N)));
  for (let i = 0; i < p.count; i++) nn.setXYZ(i, ...n);
  g.deleteAttribute('uv');
  S.plus(stoff, g);
}

// Steinerner Türrahmen, der durch die ganze Mauer reicht. t kommt aus TUEREN (masse.js):
// achse = Richtung, in der man durchgeht, von/bis = Mauer entlang dieser Achse, mitte = quer dazu.
// Jeder Raum baut nur seine Hälfte (teil 'a' = von … bei, 'b' = bei … bis): Räume werden einzeln
// ausgeblendet und haben eigenes Licht.
export function tuerRahmen(S, t, stoff, { ueber = 0.06, sims = 0.2, unten = 0, teil = null } = {}) {
  const q = (a0, a1, y0, y1, c0, c1) => t.achse === 'x' ? S.kasten(stoff, a0, a1, y0, y1, c0, c1) : S.kasten(stoff, c0, c1, y0, y1, a0, a1);
  const b = t.breite / 2, h = t.hoehe, a0 = teil === 'b' ? t.bei : t.von, a1 = teil === 'a' ? t.bei : t.bis, va = teil === 'b' ? 0 : 1, vb = teil === 'a' ? 0 : 1;
  // Laibung
  q(a0 - 0.02 * va, a1 + 0.02 * vb, unten, h + 0.07, t.mitte - b - 0.07, t.mitte - b);
  q(a0 - 0.02 * va, a1 + 0.02 * vb, unten, h + 0.07, t.mitte + b, t.mitte + b + 0.07);
  q(a0 - 0.02 * va, a1 + 0.02 * vb, h, h + 0.071, t.mitte - b - 0.06, t.mitte + b + 0.06);
  // Einfassung an der Wand
  for (const [s0, s1, da] of [[a0 - ueber, a0 + 0.01, va], [a1 - 0.01, a1 + ueber, vb]]) {
    if (!da) continue;
    q(s0, s1, unten, h + 0.02, t.mitte - b - sims, t.mitte - b - 0.004);
    q(s0, s1, unten, h + 0.02, t.mitte + b + 0.004, t.mitte + b + sims);
    q(s0, s1, h + 0.004, h + sims, t.mitte - b - sims, t.mitte + b + sims);
    const v = s0 < (a0 + a1) / 2 ? [s0 - 0.03, s1] : [s0, s1 + 0.03];
    q(v[0], v[1], h + sims, h + sims + 0.07, t.mitte - b - sims - 0.05, t.mitte + b + sims + 0.05);
  }
  // Schwelle
  q(a0 - 0.1 * va, a1 + 0.1 * vb, unten - 0.3, unten + 0.012, t.mitte - b - 0.01, t.mitte + b + 0.01);
}

// Fliesenfeld im Spitzbogen-Rahmen
export function nische(S, an) {
  const fuss = 0.95, halb = 0.95, stich = 1.25, hoch = 1.55;
  nischeMass(S, an, fuss, halb, stich, hoch);
}
export function nischeMass(S, an, fuss, halb, stich, hoch) {
  const umriss = (h, st, f) => [new THREE.Vector2(-h, f), new THREE.Vector2(-h, f + hoch), ...spitzbogen(h, f + hoch, st).slice(1, -1), new THREE.Vector2(h, f + hoch), new THREE.Vector2(h, f)];
  // Punkte laufen im Uhrzeigersinn; Shape dreht sie selbst richtig
  const innenP = umriss(halb, stich, fuss), aussenP = umriss(halb + 0.13, stich + 0.15, fuss - 0.13);
  const rahmen = new THREE.Shape(aussenP); rahmen.holes.push(new THREE.Path(innenP));
  S.plus('marmor', new THREE.ExtrudeGeometry(rahmen, { depth: 0.07, bevelEnabled: false }), an(0.001));
  S.plus('fliese', new THREE.ShapeGeometry(new THREE.Shape(innenP)), an(0.02));
}

// Waschbecken (Kurna) aus Marmor mit zwei Messinghähnen; y = Höhe, auf der es steht
export function kurna(S, an, y) {
  // runde Wandung mit Wulstrand und leichtem Fuß
  const ecken = [[0.001, 0.0], [0.17, 0.0], [0.2, 0.008], [0.205, 0.022], [0.235, 0.034], [0.3, 0.075], [0.348, 0.14], [0.368, 0.21], [0.372, 0.243], [0.386, 0.252], [0.391, 0.268], [0.386, 0.284], [0.372, 0.291], [0.353, 0.289], [0.341, 0.276], [0.333, 0.235], [0.318, 0.165], [0.275, 0.105], [0.2, 0.072], [0.1, 0.061], [0.001, 0.059]];
  const prof = new THREE.CatmullRomCurve3(ecken.map((v) => new THREE.Vector3(v[0], v[1], 0)), false, 'catmullrom', 0.35).getPoints(30).map((v) => new THREE.Vector2(Math.max(0.001, v.x), v.y));
  const lage = an(0.4, y + 0.2), dreh = Math.atan2(lage.elements[2], lage.elements[0]);
  S.plus('kurna', mitMitte(new THREE.LatheGeometry(prof, 36), (a, b, c) => [a, b, c]), an(0.4, y));
  S.plus('kurnaWasser', mitMitte(new THREE.CircleGeometry(0.327, 32).rotateX(-Math.PI / 2), (a, b, c) => [a, c, dreh]), lage);
  for (const s of [-0.11, 0.11]) hahn(S, an, y, s);
}
// Messinghahn: Rosette an der Wand, geschwungenes Rohr, Kreuzgriff mit Knopf. Das Wasser kommt bei an(0.19, y + 0.445) heraus
function hahn(S, an, y, s) {
  const V = (z, h) => new THREE.Vector3(0, h, z), kurve = new THREE.CatmullRomCurve3([V(0, 0.508), V(0.05, 0.508), V(0.1, 0.516), V(0.145, 0.52), V(0.176, 0.508), V(0.189, 0.482), V(0.19, 0.452)]);
  const g = new THREE.TubeGeometry(kurve, 22, 0.0145, 12), p = g.getAttribute('position'), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const t = Math.floor(i / 13) / 22; kurve.getPointAt(t, q); const f = 1.2 - 0.38 * t + 0.28 * Math.max(0, t - 0.86) / 0.14; p.setXYZ(i, q.x + (p.getX(i) - q.x) * f, q.y + (p.getY(i) - q.y) * f, q.z + (p.getZ(i) - q.z) * f); }
  g.computeVertexNormals(); S.plus('messing', g, an(0, y, s));
  const dreh = (prof, n = 20) => new THREE.LatheGeometry(prof.map((v) => new THREE.Vector2(v[0], v[1])), n);
  S.plus('messing', dreh([[0.05, 0], [0.05, 0.004], [0.043, 0.009], [0.03, 0.012], [0.026, 0.02], [0.019, 0.026]], 24).rotateX(Math.PI / 2), an(0.002, y + 0.508, s));
  S.plus('messing', dreh([[0.019, 0], [0.02, 0.012], [0.013, 0.02], [0.012, 0.034], [0.016, 0.038], [0.016, 0.046], [0.008, 0.052], [0.001, 0.053]]), an(0.105, y + 0.526, s));
  for (let i = 0; i < 2; i++) { S.plus('messing', dreh([[0.001, -0.036], [0.006, -0.034], [0.0075, -0.029], [0.0045, -0.022], [0.0042, 0], [0.0045, 0.022], [0.0075, 0.029], [0.006, 0.034], [0.001, 0.036]], 10), mal(an(0.105, y + 0.568, s), mal(drehY(i * Math.PI / 2 + 0.5 + s * 3), drehZ(Math.PI / 2)))); }
}

// Kerzenflamme als kleiner Tropfen (Höhe h) über einem Docht. Merkmal „mitte“: (Abstand von der Achse, Höhe 0 … 1, Kennzahl)
export function flamme(S, m, x, y, z, h = 0.042) {
  const prof = [[0.0005, 0], [0.13, 0.07], [0.2, 0.2], [0.205, 0.32], [0.17, 0.48], [0.11, 0.66], [0.055, 0.83], [0.0005, 1]].map((v) => new THREE.Vector2(v[0] * h, v[1] * h)), kenn = Math.abs(Math.sin(x * 12.9 + z * 7.7 + m.elements[12] * 3.1 + m.elements[14] * 5.3)) * 20;
  S.plus('flamme', mitMitte(new THREE.LatheGeometry(prof, 12), (a, b) => [Math.hypot(a) / h, b / h, kenn]), mal(m, schieb(x, y, z)));
}
// Hängelaterne: m = Lage am Boden, y = Höhe der Flamme, decke = Höhe der Aufhängung. Acht Glasscheiben zwischen Messingstäben,
// Haube mit Luftlöchern, kleine Bodenplatte (wirft nur einen kleinen Schatten), darin eine heruntergebrannte Kerze
export function laterne(S, m, y, decke) {
  const dreh = (prof, n = 8) => { const g = new THREE.LatheGeometry(prof.map((v) => new THREE.Vector2(v[0], v[1])), n).toNonIndexed(); if (n < 12) g.computeVertexNormals(); return g; }, r = 0.105;
  S.plus('messing', new THREE.CylinderGeometry(0.0045, 0.0045, decke - y - 0.27, 6), mal(m, schieb(0, (decke + y + 0.27) / 2, 0)));
  S.plus('messing', new THREE.TorusGeometry(0.018, 0.0035, 6, 16), mal(m, schieb(0, y + 0.285, 0)));
  S.plus('messing', dreh([[0.118, 0.142], [0.124, 0.15], [0.118, 0.158], [0.075, 0.196], [0.045, 0.21], [0.045, 0.235], [0.056, 0.24], [0.03, 0.258], [0.012, 0.268], [0.001, 0.27]]), mal(m, schieb(0, y, 0)));
  S.plus('messing', dreh([[0.112, 0.148], [0.07, 0.186], [0.001, 0.19]].reverse()), mal(m, schieb(0, y, 0)));      // Unterseite der Haube
  S.plus('messing', dreh([[0.001, -0.176], [0.02, -0.17], [0.03, -0.158], [0.095, -0.146], [0.113, -0.14], [0.113, -0.13], [0.1, -0.127], [0.001, -0.127]]), mal(m, schieb(0, y, 0)));
  for (let i = 0; i < 8; i++) {
    const w = i / 8 * Math.PI * 2, w2 = w + Math.PI / 8;
    S.plus('messing', new THREE.CylinderGeometry(0.0038, 0.0038, 0.275, 6), mal(m, schieb(Math.sin(w) * r, y + 0.008, Math.cos(w) * r)));
    S.plus('laternenGlas', new THREE.PlaneGeometry(2 * r * Math.sin(Math.PI / 8), 0.27), mal(m, mal(schieb(Math.sin(w2) * r * Math.cos(Math.PI / 8), y + 0.008, Math.cos(w2) * r * Math.cos(Math.PI / 8)), drehY(w2))));
  }
  kerze(S, m, 0, y, 0, 0.026, 0.127);
}
// Kerze, deren Flamme um y sitzt; tief = Unterkante unter y
export function kerze(S, m, x, y, z, r, tief) {
  const o = -0.03, prof = [[r * 1.5, -tief], [r * 1.25, -tief + 0.006], [r, -tief + 0.012], [r * 0.97, o - 0.012], [r * 0.93, o - 0.002], [r * 0.7, o - 0.001], [r * 0.45, o - 0.007], [0.001, o - 0.009]].map((v) => new THREE.Vector2(v[0], v[1]));
  S.plus('wachs', mitMitte(new THREE.LatheGeometry(prof, 16), (a, b) => [0, b - o, 0]), mal(m, schieb(x, y, z)));
  S.plus('kohle', new THREE.CylinderGeometry(0.0011, 0.0014, 0.014, 5), mal(m, schieb(x, y - 0.031, z)));
  flamme(S, m, x, y - 0.029, z);
}

export function schale(S, m) {
  const prof = [[0.001, 0.004], [0.03, 0.002], [0.034, 0], [0.04, 0.001], [0.043, 0.005], [0.07, 0.014], [0.098, 0.032], [0.113, 0.05], [0.119, 0.053], [0.119, 0.056], [0.112, 0.055], [0.095, 0.036], [0.068, 0.0185], [0.04, 0.0095], [0.014, 0.0085], [0.009, 0.013], [0.001, 0.014]].map(v => new THREE.Vector2(v[0], v[1]));
  S.plus('kupfer', new THREE.LatheGeometry(prof, 32), m);
}
// Weich gefaltetes Tuch: Lagen mit rundem Falz, jede etwas verschoben und wellig. Merkmal „mitte“ = Lage im Stoff (für Streifen und Fransen)
export function gefaltetesTuch(S, m, z) {
  const lagen = 3, d = 0.0188, B = 0.42, T = 0.29, a0 = z() * 6;
  for (let l = 0; l < lagen; l++) {
    const g = new THREE.BoxGeometry(1, 1, 1, 14, 2, 10), p = g.getAttribute('position'), vx = (z() - 0.5) * 0.012, vz = (z() - 0.5) * 0.012, kl = 1 - 0.012 * l + (z() - 0.5) * 0.012, dreh = (z() - 0.5) * 0.035;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2, h = p.getY(i) * 2, w = p.getZ(i) * 2, ru = Math.max(0, (Math.abs(u) - 0.85) / 0.15), rw = Math.max(0, (Math.abs(w) - 0.79) / 0.21), rund = Math.sqrt(Math.max(0, 1 - Math.min(1, Math.max(ru, rw) ** 2)));
      const eng = (v, e) => Math.sign(v) * (Math.abs(v) < e ? Math.abs(v) * 0.955 / e : 0.955 + 0.045 * Math.sin((Math.abs(v) - e) / (1 - e) * 1.5708)); let x = eng(u, 0.85) * B / 2 * kl, zz = eng(w, 0.79) * T / 2 * kl; const well = 0.0032 * (l + 0.4) * (Math.sin(x * 17 + a0 + l * 0.4) * Math.cos(zz * 13 + a0 * 2) + 0.7 * Math.sin(zz * 27 + x * 9 + a0)), haengt = -0.004 * l * (Math.max(0, Math.abs(u) - 0.7) + Math.max(0, Math.abs(w) - 0.7));
      p.setXYZ(i, x * Math.cos(dreh) - zz * Math.sin(dreh) + vx, -0.025 + d * (l + 0.5) + h * d * 0.52 * (0.25 + 0.75 * rund) + well + haengt, x * Math.sin(dreh) + zz * Math.cos(dreh) + vz);
    }
    const q = new Float32Array(p.count * 3), o = new THREE.BoxGeometry(1, 1, 1, 14, 2, 10).getAttribute('position'); for (let i = 0; i < p.count; i++) { q[i * 3] = o.getX(i) * B; q[i * 3 + 1] = l + o.getY(i); q[i * 3 + 2] = o.getZ(i) * T; }
    g.setAttribute('mitte', new THREE.BufferAttribute(q, 3)); glaetteNormalen(g); S.plus('tuch', g, m);
  }
}
// Hängendes Tuch (Peştemal) an einem Haken: m = Haken, lokal y nach unten, z in den Raum
export function haengendesTuch(S, m, z) {
  const nx = 24, ny = 12, g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.getAttribute('position'), q = new Float32Array(p.count * 3), a = z() * 6, l = 0.78 + z() * 0.14;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = 0.5 - p.getY(i), auf = 0.045 + 0.13 * v ** 0.6, falte = Math.sin(u * 9.5 + a + v * 0.8) * 0.6 + Math.sin(u * 15 + a * 2) * 0.35;
    p.setXYZ(i, u * auf * (1 + 0.04 * Math.sin(v * 7 + a)), -v * l + 0.035 * u * u * (1 - v) * -1.6 + 0.02 * Math.sin(u * 3 + a), 0.012 + 0.017 * (falte + 1) * (0.55 + 0.45 * v) + 0.02 * (1 - v) ** 3); q[i * 3] = u * 0.4; q[i * 3 + 1] = 9; q[i * 3 + 2] = v * l - l / 2;
  }
  g.setAttribute('mitte', new THREE.BufferAttribute(q, 3)); g.computeVertexNormals(); S.plus('tuch', g, m);
}
// weiche Übergänge auch über die Kanten eines Quaders: gleiche Lagen teilen sich eine Richtung
function glaetteNormalen(g) {
  g.computeVertexNormals(); const p = g.getAttribute('position'), n = g.getAttribute('normal'), k = new Map(), s = (i) => Math.round(p.getX(i) * 1e4) + ',' + Math.round(p.getY(i) * 1e4) + ',' + Math.round(p.getZ(i) * 1e4);
  for (let i = 0; i < p.count; i++) { const q = s(i), v = k.get(q) || k.set(q, [0, 0, 0]).get(q); v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); }
  for (let i = 0; i < p.count; i++) { const v = k.get(s(i)), l = Math.hypot(...v) || 1; n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); }
}
// Holzpantinen (Nalın): Sohle auf zwei Stegen, Lederriemen. m = Boden zwischen den Schuhen, Spitze nach −z
export function pantinen(S, m, z) {
  for (const s of [-1, 1]) {
    const o = mal(m, mal(schieb(s * (0.062 + z() * 0.012), 0, (z() - 0.5) * 0.07), drehY((z() - 0.5) * 0.3 - s * 0.05))), f = new THREE.Shape();
    f.moveTo(-0.028, -0.115); f.bezierCurveTo(-0.046, -0.07, -0.046, -0.03, -0.034, 0.02); f.bezierCurveTo(-0.034, 0.09, -0.03, 0.12, 0, 0.122); f.bezierCurveTo(0.03, 0.12, 0.034, 0.09, 0.034, 0.02); f.bezierCurveTo(0.046, -0.03, 0.044, -0.07, 0.03, -0.112); f.bezierCurveTo(0.012, -0.13, -0.014, -0.13, -0.028, -0.115);
    S.plus('altholz', new THREE.ExtrudeGeometry(f, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 8 }).rotateX(-Math.PI / 2).rotateY(Math.PI), mal(o, schieb(0, 0.043, 0)));
    for (const k of [-0.055, 0.06]) S.plus('altholz', fasenKasten(0.062, 0.042, 0.022, 0.003), mal(o, schieb(0, 0.021, k)));
    const r = new THREE.CylinderGeometry(0.043, 0.047, 0.045, 20, 3, true, Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.95, 1), i = new THREE.CylinderGeometry(0.0405, 0.0445, 0.045, 20, 1, true, Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 0.95, 1);
    S.plus('leder', wendeWennNoetig(r.toNonIndexed(), (q, d) => Math.sign(d.x * q.x + d.y * q.y)), mal(o, schieb(0, 0.054, -0.035))); S.plus('leder', wendeWennNoetig(i.toNonIndexed(), (q, d) => -Math.sign(d.x * q.x + d.y * q.y)), mal(o, schieb(0, 0.054, -0.035)));
  }
}
// Stück Olivenseife, rund gewaschen
export function seife(S, m) { const g = new THREE.SphereGeometry(1, 20, 14), p = g.getAttribute('position'), f = (v, e) => Math.sign(v) * Math.abs(v) ** e; for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i), 0.55) * 0.036, f(p.getY(i), 0.6) * 0.016 + 0.016, f(p.getZ(i), 0.55) * 0.026); g.computeVertexNormals(); S.plus('seife', g, m); }
// Kupfereimer mit Bügel
export function eimer(S, m, r = 0.13) {
  const prof = [[0.001, 0.006], [0.72, 0.006], [0.76, 0.0], [0.79, 0.012], [0.86, 0.3], [0.94, 0.95], [0.98, 1.55], [1.02, 1.57], [1.03, 1.6], [1.01, 1.63], [0.965, 1.62], [0.95, 1.55], [0.91, 0.95], [0.83, 0.3], [0.76, 0.05], [0.001, 0.04]].map((v) => new THREE.Vector2(v[0] * r, v[1] * r));
  S.plus('kupfer', new THREE.LatheGeometry(prof, 36), m); for (const y of [0.42, 1.3]) S.plus('kupfer', new THREE.TorusGeometry(r * (y < 1 ? 0.885 : 0.975), 0.0035, 6, 36).rotateX(Math.PI / 2), mal(m, schieb(0, y * r, 0)));
  S.plus('eisen', new THREE.TorusGeometry(r * 1.02, 0.0045, 7, 28, Math.PI).rotateX(1.25), mal(m, schieb(0, r * 1.5, 0)));
}

// Rohrleitung aus geraden Stücken mit Bögen (Kugeln) und verschraubten Flanschen
export function rohr(S, stoff, punkte, r, { flansch = 1.3, enden = true } = {}) {
  const P = punkte.map(p => new THREE.Vector3(...p)), oben = new THREE.Vector3(0, 1, 0);
  const setze = (geo, ort, richtung, st = stoff) => S.plus(st, geo, new THREE.Matrix4().compose(ort, new THREE.Quaternion().setFromUnitVectors(oben, richtung), new THREE.Vector3(1, 1, 1)));
  for (let i = 0; i + 1 < P.length; i++) {
    const d = P[i + 1].clone().sub(P[i]), l = d.length(); d.normalize();
    setze(new THREE.CylinderGeometry(r, r, l, 14, 1, true), P[i].clone().lerp(P[i + 1], 0.5), d);
    if (i > 0) S.plus(stoff, new THREE.SphereGeometry(r * 1.12, 14, 10), schieb(...P[i].toArray()));
    const n = Math.floor(l / flansch), stellen = [];
    for (let k = 1; k <= n; k++) stellen.push(l * k / (n + 1));
    if (enden) { if (i === 0) stellen.push(0.05); if (i === P.length - 2) stellen.push(l - 0.05); }
    for (const s of stellen) {
      const o = P[i].clone().addScaledVector(d, s);
      setze(new THREE.CylinderGeometry(r * 1.75, r * 1.75, 0.022, 18), o.clone().addScaledVector(d, -0.013), d, 'eisen');
      setze(new THREE.CylinderGeometry(r * 1.75, r * 1.75, 0.022, 18), o.clone().addScaledVector(d, 0.013), d, 'eisen');
      const e1 = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3().crossVectors(d, oben).normalize(), e2 = new THREE.Vector3().crossVectors(d, e1);
      for (let k = 0; k < 6; k++) {
        const w = k / 6 * Math.PI * 2;
        setze(new THREE.CylinderGeometry(r * 0.17, r * 0.17, 0.07, 6), o.clone().addScaledVector(e1, Math.cos(w) * r * 1.42).addScaledVector(e2, Math.sin(w) * r * 1.42), d, 'eisen');
      }
    }
  }
}
