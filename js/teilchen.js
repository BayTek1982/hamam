// Kleine Teilchen ohne Bilddateien: Wassertropfen an den Auftreffstellen und Funken über der Glut.
// Alle Bahnen rechnet die Grafikkarte aus der Zeit; es wird nichts einzeln verschoben.
import * as THREE from 'three';
import { attribute, vec3, float, fract, floor, sin, cos, time, smoothstep, step, length, mix, hash, cameraWorldMatrix } from 'three/tsl';
import { zufall } from './bauhilfe.js';

// quellen: [[x, y, z, Stärke], …], je = Teilchen je Quelle
function vierecke(quellen, je, saat) {
  const z = zufall(saat), pos = [], ecke = [], kenn = [], ind = []; let n = 0;
  for (const q of quellen) for (let i = 0; i < je; i++) {
    const k = [z(), z(), z(), q[3] ?? 1];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(q[0], q[1], q[2]); ecke.push(a, b); kenn.push(...k); }
    ind.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('ecke', new THREE.Float32BufferAttribute(ecke, 2)); g.setAttribute('kenn', new THREE.Float32BufferAttribute(kenn, 4)); g.setIndex(ind);
  g.computeBoundingSphere(); g.boundingSphere.radius += 0.7;
  return g;
}
const e = attribute('ecke', 'vec2'), k = attribute('kenn', 'vec4');
const zumBlick = (mitte, b, h) => mitte.add(cameraWorldMatrix.element(0).xyz.mul(e.x.mul(b))).add(cameraWorldMatrix.element(1).xyz.mul(e.y.mul(h)));

// Tropfen, die an der Auftreffstelle hochspringen und zurückfallen. da = Regler 0 … 1, hebung = Höhe der Wasserfläche (Knoten) dazu
export function tropfen(quellen, je, { da = float(1), hebung = float(0), saat = 71, hoch = 1 } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const dauer = k.y.mul(0.17).add(0.19), lauf = time.div(dauer).add(k.x.mul(17)), t = fract(lauf).mul(dauer), w = k.z.mul(6.283).add(floor(lauf).mul(2.399));
  const weit = fract(k.x.mul(7.7).add(floor(lauf).mul(0.37))).mul(0.34).add(0.06).mul(k.w), y = dauer.mul(4.905).mul(t).sub(t.mul(t).mul(4.905)).mul(k.w.mul(hoch));
  const gr = k.x.mul(0.0024).add(0.0021);
  m.positionNode = zumBlick(attribute('position', 'vec3').add(vec3(cos(w).mul(weit).mul(t), y.add(hebung).add(0.003), sin(w).mul(weit).mul(t))), gr, gr.mul(1.5));
  m.userData.spiegel = 1.2;
  m.colorNode = vec3(0.86, 0.9, 0.92); m.roughnessNode = float(0.15); m.metalnessNode = float(0);
  m.opacityNode = smoothstep(1, 0.35, length(e)).mul(0.42).mul(da);
  return new THREE.Mesh(vierecke(quellen, je, saat), m);
}

// Funken steigen aus der Glut, taumeln und verglühen. kiste = [Mitte x, y, z, halbe Breite, halbe Tiefe]
export function funken([x, y, z, b, t0], anzahl, glut) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const dauer = k.y.mul(0.9).add(0.7), lauf = time.div(dauer).add(k.x.mul(23)), u = fract(lauf), nr = floor(lauf), t = u.mul(dauer);
  const zuf = (s) => hash(nr.mul(7).add(k.z.mul(900)).add(s));
  // manche ziehen durch die Ofenöffnung nach vorn heraus
  const raus = step(0.6, zuf(5)), ort = vec3(zuf(1).sub(0.5).mul(2 * b).add(x), y, zuf(2).sub(0.5).mul(2 * t0).add(z));
  const flug = vec3(sin(t.mul(9).add(k.x.mul(30))).mul(0.03).mul(u), t.mul(zuf(3).mul(0.25).add(0.22)), cos(t.mul(7).add(k.y.mul(30))).mul(0.025).add(raus.mul(t).mul(0.42)));
  const gr = zuf(4).mul(0.0022).add(0.0016);
  m.positionNode = zumBlick(ort.add(flug), gr, gr.mul(1.6));
  m.colorNode = mix(vec3(3.2, 1.3, 0.25), vec3(1.3, 0.16, 0.01), u).mul(smoothstep(1, 0.2, length(e))).mul(smoothstep(1, 0.6, u)).mul(step(0.35, zuf(6))).mul(glut);
  return new THREE.Mesh(vierecke([[x, y, z, 1]], anzahl, 9), m);
}
