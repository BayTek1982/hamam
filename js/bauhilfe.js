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
const MIT_FASER = new Set(['altholz']), MIT_MUV = new Set(['ziegel']);

export class Sammler {
  constructor() { this.t = {}; }
  // nimmt eine Geometrie, bringt sie mit der Matrix an ihren Platz, kantig = harte Kanten
  plus(stoff, geo, matrix = null, kantig = false) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (MIT_FASER.has(stoff) && !g.getAttribute('faser')) faserSetzen(g);   // vor dem Drehen: Faser läuft längs des Bretts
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
  const prof = [[0.001, 0.0], [0.2, 0.0], [0.33, 0.07], [0.38, 0.25], [0.37, 0.29], [0.34, 0.29], [0.31, 0.12], [0.2, 0.07], [0.001, 0.06]].map(v => new THREE.Vector2(v[0], v[1]));
  const lage = an(0.4, y + 0.2), dreh = Math.atan2(lage.elements[2], lage.elements[0]);
  S.plus('kurna', mitMitte(new THREE.LatheGeometry(prof, 40), (a, b, c) => [a, b, c]), an(0.4, y));
  S.plus('kurnaWasser', mitMitte(new THREE.CircleGeometry(0.327, 32).rotateX(-Math.PI / 2), (a, b, c) => [a, c, dreh]), lage);
  for (const s of [-0.11, 0.11]) {
    S.plus('messing', new THREE.CylinderGeometry(0.016, 0.02, 0.2, 10).rotateX(Math.PI / 2), an(0.1, y + 0.51, s));
    S.plus('messing', new THREE.CylinderGeometry(0.014, 0.014, 0.07, 10), an(0.19, y + 0.48, s));
    S.plus('messing', new THREE.SphereGeometry(0.03, 12, 8), an(0.12, y + 0.55, s));
    S.plus('messing', new THREE.CylinderGeometry(0.045, 0.045, 0.012, 14).rotateX(Math.PI / 2), an(0.006, y + 0.51, s));
  }
}

// Hängelaterne: m = Lage am Boden, y = Höhe der Flamme, decke = Höhe der Aufhängung
export function laterne(S, m, y, decke) {
  S.plus('messing', new THREE.CylinderGeometry(0.006, 0.006, decke - y - 0.2, 6), mal(m, schieb(0, (decke + y + 0.2) / 2, 0)));
  S.plus('messing', new THREE.CylinderGeometry(0.05, 0.13, 0.1, 8), mal(m, schieb(0, y + 0.2, 0)));
  S.plus('messing', new THREE.CylinderGeometry(0.13, 0.09, 0.06, 8), mal(m, schieb(0, y - 0.17, 0)));
  for (let i = 0; i < 8; i++) {
    const w = i / 8 * Math.PI * 2;
    S.plus('messing', new THREE.CylinderGeometry(0.006, 0.006, 0.3, 5), mal(m, schieb(Math.cos(w) * 0.125, y, Math.sin(w) * 0.125)));
  }
  S.plus('flamme', new THREE.SphereGeometry(0.05, 12, 8).scale(1, 1.5, 1), mal(m, schieb(0, y - 0.02, 0)));
}

export function schale(S, m) {
  const prof = [[0.001, 0], [0.07, 0.0], [0.115, 0.045], [0.12, 0.05], [0.11, 0.05], [0.065, 0.012], [0.001, 0.012]].map(v => new THREE.Vector2(v[0], v[1]));
  S.plus('kupfer', new THREE.LatheGeometry(prof, 24), m);
}
export function gefaltetesTuch(S, m, z) {
  const tuch = new THREE.BoxGeometry(0.42, 0.05, 0.3, 6, 1, 4), tp = tuch.getAttribute('position');
  for (let i = 0; i < tp.count; i++) if (tp.getY(i) > 0) tp.setY(i, tp.getY(i) + (z() - 0.5) * 0.012);
  tuch.computeVertexNormals();
  S.plus('tuch', tuch, m);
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
