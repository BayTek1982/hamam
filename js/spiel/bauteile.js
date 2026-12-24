// Baut alle Spieldinge als 3D-Formen: Zettel, Schlüssel, Taschenlampe, Handrad, Holz, Zündhölzer,
// Ofentür mit Glut und Flammen, Wasserstrahlen, Einlauf ins Becken, Laternenflammen, Dampf.
import * as THREE from 'three';
import { M, W, V, K } from '../masse.js';
import { Sammler, mal, scheitForm, schieb, drehX, drehY, drehZ, feld, anWandVon, schale, rohr, zufall, mitMitte } from '../bauhilfe.js';
import { tropfen, funken } from '../teilchen.js';
import { REGLER } from './regler.js';
import { STELLEN, NEHMBAR } from './orte.js';

export const RADIUS_RAD = 0.15;
// Handrad um die z-Achse (liegt in der x-y-Ebene), Nabe in der Mitte
export function handrad(S, stoff = 'lack') {
  S.plus(stoff, new THREE.TorusGeometry(RADIUS_RAD, 0.015, 12, 40));
  S.plus('messing', new THREE.CylinderGeometry(0.03, 0.03, 0.034, 16), drehX(Math.PI / 2));
  for (let k = 0; k < 5; k++) S.plus(stoff, new THREE.CylinderGeometry(0.009, 0.009, RADIUS_RAD, 8), mal(drehZ(k / 5 * Math.PI * 2), schieb(0, RADIUS_RAD / 2, 0)));
}
// ein Holzscheit entlang der x-Achse, fertig in Welt-Koordinaten (das Holzmuster braucht das)
function scheit(S, x, y, z, r, l, seiten, kipp = 0, stoff = 'scheit') {
  const g = scheitForm(r, l, seiten < 7, zufall(Math.round(Math.abs(x * 911 + y * 577 + z * 313)) + 3));
  g.applyMatrix4(drehZ(Math.PI / 2));
  g.applyMatrix4(mal(schieb(x, y, z), drehZ(kipp)));
  const m = new Float32Array(g.getAttribute('position').count * 3); for (let i = 0; i < m.length; i += 3) { m[i] = x; m[i + 1] = y; m[i + 2] = z; }
  g.setAttribute('mitte', new THREE.BufferAttribute(m, 3)); S.plus(stoff, g);
}
function papierGeo(b = 0.15, h = 0.21, biege = 0.012) {
  const g = new THREE.PlaneGeometry(b, h, 8, 10), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / b, y = p.getY(i) / h; p.setZ(i, 0.003 + biege * (Math.max(0, x - 0.1) ** 2 * 3 + Math.max(0, -y - 0.15) ** 2 * 4 + Math.sin(x * 5 + y * 3) * 0.08 + 0.08)); }
  g.computeVertexNormals(); return g;
}

// h: { szene, raeume, stoffFuer, stelleFein(name, raum, objekt), mitLicht, stoffe, strahlStoff(raum), bau, netze }
export function baueBauteile(h) {
  const ding = {}, z = zufall(515);
  const gruppe = (raum, name, ort = [0, 0, 0], matrix = null) => {
    const g = new THREE.Group(); g.name = 'ding-' + name;
    if (matrix) matrix.decompose(g.position, g.quaternion, g.scale); else g.position.set(...ort);
    h.raeume[raum].add(g); return g;
  };
  const netz = (g, raum, stoff, geo) => { const n = new THREE.Mesh(geo, h.stoffFuer(raum, stoff)); n.name = `${g.name}-${stoff}`; n.castShadow = n.receiveShadow = true; g.add(n); return n; };
  const fuelle = (g, raum, S) => { const t = S.fertig(); for (const st in t) netz(g, raum, st, t[st]); return g; };

  // ------------------------------------------------------------- Zettel
  // liegend: Blatt flach, dreh = Drehung in der Ebene; hängend: Blatt an einer Fläche, n = Richtung in den Raum
  const liegend = (name, dreh) => { const o = STELLEN[name].ort; const g = gruppe(STELLEN[name].raum, name, null, mal(schieb(o[0], o[1] - 0.01, o[2]), mal(drehY(dreh), drehX(-Math.PI / 2)))); netz(g, STELLEN[name].raum, 'papier', papierGeo()); ding[name] = g; return g; };
  const haengend = (name, w) => {
    const o = STELLEN[name].ort, g = gruppe(STELLEN[name].raum, name, null, mal(schieb(...o), mal(drehY(w), drehZ(0.05 - z() * 0.1)))), S = new Sammler();
    netz(g, STELLEN[name].raum, 'papier', papierGeo(0.15, 0.21, 0.02));
    S.plus('messing', new THREE.SphereGeometry(0.008, 10, 8), schieb(0, 0.09, 0.008)); fuelle(g, STELLEN[name].raum, S); ding[name] = g;
  };
  liegend('zettel1', -Math.PI / 2 + 0.25); haengend('zettel2', -Math.PI / 2); liegend('zettel3', Math.PI / 2 + 0.3); haengend('zettel4', 0); haengend('zettel5', -Math.PI / 2);
  liegend('zettel6', Math.PI - 0.2); liegend('zettel7', -Math.PI / 2 + 0.15);
  { const S = new Sammler(); schale(S, schieb(-2.93, M.randH, -0.2)); fuelle(gruppe('kuppelraum', 'schale'), 'kuppelraum', S); }

  // ------------------------------------------------------------- Taschenlampe (liegt entlang des Brunnenrands)
  {
    const S = new Sammler(), q = drehX(Math.PI / 2);
    S.plus('messing', new THREE.CylinderGeometry(0.019, 0.019, 0.15, 20), q);
    for (const y of [-0.055, -0.035, -0.015, 0.005]) S.plus('eisen', new THREE.TorusGeometry(0.0195, 0.002, 6, 22), schieb(0, 0, y));
    S.plus('messing', new THREE.CylinderGeometry(0.031, 0.02, 0.035, 22), mal(schieb(0, 0, 0.092), q)); S.plus('messing', new THREE.CylinderGeometry(0.033, 0.033, 0.018, 22), mal(schieb(0, 0, 0.117), q));
    S.plus('kurnaWasser', new THREE.CircleGeometry(0.029, 20), schieb(0, 0, 0.1265)); S.plus('eisen', new THREE.CylinderGeometry(0.02, 0.02, 0.012, 20), mal(schieb(0, 0, -0.08), q)); S.plus('lack', new THREE.BoxGeometry(0.01, 0.006, 0.026), schieb(0, 0.021, 0.03));
    const o = STELLEN.lampe.ort; ding.lampe = fuelle(gruppe('vorraum', 'lampe', null, mal(schieb(o[0], V.brunnenH + 0.034, o[2]), drehY(2.9))), 'vorraum', S);
  }

  // ------------------------------------------------------------- Kellerschlüssel am Haken (Wand der ersten Nische)
  {
    const o = STELLEN.schluessel.ort, H = new Sammler(), S = new Sammler();
    H.plus('messing', new THREE.CylinderGeometry(0.026, 0.026, 0.008, 18), mal(schieb(o[0], o[1] + 0.1, 1.024), drehX(Math.PI / 2))); H.plus('messing', new THREE.CylinderGeometry(0.006, 0.006, 0.06, 10), mal(schieb(o[0], o[1] + 0.1, 0.995), drehX(Math.PI / 2))); H.plus('messing', new THREE.CylinderGeometry(0.006, 0.006, 0.025, 10), schieb(o[0], o[1] + 0.11, 0.966));
    fuelle(gruppe('vorraum', 'haken'), 'vorraum', H);
    S.plus('messing', new THREE.TorusGeometry(0.026, 0.006, 10, 28), schieb(0, 0.065, 0)); S.plus('messing', new THREE.CylinderGeometry(0.0075, 0.0075, 0.125, 12), schieb(0, -0.022, 0)); S.plus('messing', new THREE.SphereGeometry(0.012, 12, 8), schieb(0, 0.036, 0));
    S.plus('messing', new THREE.BoxGeometry(0.034, 0.012, 0.006), schieb(0.02, -0.076, 0)); S.plus('messing', new THREE.BoxGeometry(0.026, 0.012, 0.006), schieb(0.016, -0.055, 0)); S.plus('messing', new THREE.BoxGeometry(0.007, 0.03, 0.006), schieb(0.034, -0.066, 0));
    S.plus('lack', new THREE.BoxGeometry(0.036, 0.05, 0.006), mal(schieb(-0.038, 0.012, 0.004), drehZ(-0.35)));      // Anhänger
    ding.schluessel = fuelle(gruppe('vorraum', 'schluessel', [o[0], o[1] + 0.012, 0.985], null), 'vorraum', S); ding.schluessel.rotation.z = 0.06;
  }

  // ------------------------------------------------------------- rotes Handrad: im Wandbecken und am Ventil
  {
    const o = STELLEN.rad.ort, a = new Sammler(); handrad(a);
    ding.rad = fuelle(gruppe('warmraum', 'rad', null, mal(schieb(o[0], o[1] + 0.02, o[2]), mal(drehX(-Math.PI / 2 + 0.42), drehZ(0.4)))), 'warmraum', a);
    const b = new Sammler(), v = h.bau.keller.ventile[0]; handrad(b);
    ding.radDran = gruppe('keller', 'radDran', null, mal(schieb(...v), drehY(Math.PI / 2))); const innen = new THREE.Group(); ding.radDran.add(innen); innen.name = 'dreht'; fuelle(innen, 'keller', b);
    ding.radDreher = innen;
  }

  // ------------------------------------------------------------- Holz, Zündhölzer, Ofen
  const O = K.ofen, ox = (O.x0 + O.x1) / 2, B = K.boden;
  {
    const S = new Sammler(), o = STELLEN.holz.ort;
    scheit(S, o[0], B + 0.985, -13.36, 0.055, 0.6, 9); scheit(S, o[0] + 0.02, B + 0.985, -13.245, 0.056, 0.58, 6); scheit(S, o[0] - 0.01, B + 1.08, -13.3, 0.054, 0.59, 9);
    for (const x of [-0.17, 0.17]) S.plus('tuch', new THREE.TorusGeometry(0.115, 0.007, 6, 28).scale(1, 0.94, 1), mal(schieb(o[0] + x, B + 1.025, -13.3), drehY(Math.PI / 2)));
    ding.holz = fuelle(gruppe('keller', 'holz'), 'keller', S);
    const T = new Sammler(); scheit(T, ox - 0.02, B + 0.505, O.z1 - 0.2, 0.05, 0.5, 9, 0, 'brandholz'); scheit(T, ox + 0.03, B + 0.505, O.z1 - 0.33, 0.052, 0.48, 6, 0, 'brandholz'); scheit(T, ox, B + 0.59, O.z1 - 0.26, 0.05, 0.5, 9, 0.12, 'brandholz');
    ding.holzRein = fuelle(gruppe('keller', 'holzRein'), 'keller', T);
  }
  {
    const S = new Sammler();
    S.plus('lack', new THREE.BoxGeometry(0.095, 0.03, 0.06)); S.plus('tuch', new THREE.BoxGeometry(0.088, 0.022, 0.064), schieb(0.008, 0, 0));
    for (let i = 0; i < 4; i++) { const m = mal(schieb(0.06 + i * 0.006, 0.004 - i * 0.003, 0.05 + i * 0.012), drehY(0.3 + i * 0.45)); S.plus('tuch', new THREE.BoxGeometry(0.05, 0.0035, 0.0035), m); S.plus('lack', new THREE.SphereGeometry(0.0035, 6, 5), mal(m, schieb(0.026, 0, 0))); }
    const o = STELLEN.hoelzer.ort; ding.hoelzer = fuelle(gruppe('keller', 'hoelzer', null, mal(schieb(o[0], B + O.h + 0.166, o[2]), drehY(0.35))), 'keller', S);
  }
  // Ofentür mit Angel links, Glutbett, Flammen
  {
    const T = h.bau.keller.ofentuer, g = gruppe('keller', 'ofentuer', T.angel); for (const st in T.teile) netz(g, 'keller', st, T.teile[st]); ding.ofentuer = g;
    const bett = new THREE.PlaneGeometry(0.64, 0.46, 32, 24).rotateX(-Math.PI / 2), p = bett.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setY(i, 0.02 + 0.03 * Math.abs(Math.sin(p.getX(i) * 31 + 1) * Math.sin(p.getZ(i) * 37 + 2)) + 0.018 * Math.sin(p.getX(i) * 71) * Math.cos(p.getZ(i) * 63));
    bett.computeVertexNormals(); const n = netz(gruppe('keller', 'glut', [ox, B + 0.42, O.z1 - 0.26]), 'keller', 'glut', bett); n.castShadow = false;
    ding.flammen = new THREE.Group(); ding.flammen.name = 'flammen'; h.raeume.keller.add(ding.flammen);
    // fünf Flammenflächen hintereinander und leicht verdreht, jede mit eigenem Muster
    [[-0.12, 0.3, 0.24, -0.1, 0.3], [-0.19, 0.46, 0.33, 0.06, -0.2], [-0.26, 0.54, 0.4, -0.02, 0.12], [-0.33, 0.5, 0.42, 0.04, -0.3], [-0.4, 0.42, 0.36, -0.05, 0.2]].forEach(([t, b, ho, x, w], i) => {
      const g = new THREE.PlaneGeometry(b, ho); g.setAttribute('kenn', new THREE.Float32BufferAttribute([1, 1, 1, 1].map((v) => v * (i + 0.37)), 1));
      const f = new THREE.Mesh(g, h.stoffe.feuer); f.position.set(ox + x, B + 0.46 + ho / 2, O.z1 + t); f.rotation.y = w; f.renderOrder = 5 - i; h.stelleFein('flamme' + i, null, f); ding.flammen.add(f);
    });
    ding.flammen.add(h.stelleFein('funken', null, funken([ox, B + 0.52, O.z1 - 0.2, 0.22, 0.14], 26, REGLER.glut)));
  }

  // ------------------------------------------------------------- Wasser aus Hähnen und Einlauf
  {
    const strahl = (S, an, y) => { for (const s of [-0.11, 0.11]) { S.plus('strahl', mitMitte(new THREE.CylinderGeometry(0.0085, 0.0058, 0.245, 10, 10, true), (a, b) => [0.5 - b / 0.245, y * 3 + s * 40, 0.245]), an(0.19, y + 0.3225, s)); auf.push(...[an(0.19, y + 0.2, s).elements].map((e) => [e[12], e[13], e[14], 0.45])); } };
    const w = new Sammler(), k = new Sammler(); let auf = [];
    strahl(w, anWandVon(W.x0, 0, 1, 0), W.bankH + 0.05); strahl(w, anWandVon(-10.65, W.z1, 0, -1), 0.66); const aufWarm = auf; auf = [];
    for (let i = 0; i < 8; i++) if (i !== M.tuer) strahl(k, (t, y, s) => feld(i, M.wand - t, y, s), M.bankH + 0.05);
    ding.strahlWarm = h.stelleFein('hahnstrahl-warm', 'warmraum', new THREE.Mesh(w.fertig().strahl, h.strahlStoff('warmraum'))); ding.strahlKuppel = h.stelleFein('hahnstrahl-kuppel', 'kuppelraum', new THREE.Mesh(k.fertig().strahl, h.strahlStoff('kuppelraum')));
    // Messingrohr über den Beckenrand gegenüber der Tür; der Strahl wird mit steigendem Wasser kürzer
    const S = new Sammler(); rohr(S, 'messing', [[2.95, M.randH - 0.01, 0], [2.95, 0.62, 0], [2.52, 0.62, 0], [2.52, 0.5, 0]], 0.034, { flansch: 99, enden: false });
    S.plus('messing', new THREE.CylinderGeometry(0.075, 0.085, 0.03, 24), schieb(2.95, M.randH + 0.012, 0)); S.plus('messing', new THREE.CylinderGeometry(0.044, 0.05, 0.05, 20, 1, true), schieb(2.52, 0.485, 0)); S.plus('messing', new THREE.TorusGeometry(0.045, 0.006, 8, 24).rotateX(Math.PI / 2), schieb(2.52, 0.46, 0));
    fuelle(gruppe('kuppelraum', 'einlauf'), 'kuppelraum', S);
    const g = mitMitte(new THREE.CylinderGeometry(0.036, 0.026, 1, 18, 24, true), (a, b) => [0.5 - b, 3.3, 1]); g.translate(0, -0.5, 0); ding.einlauf = h.stelleFein('einlaufstrahl', 'kuppelraum', new THREE.Mesh(g, h.strahlStoff('kuppelraum', 0.95))); ding.einlauf.position.set(2.52, 0.47, 0);
    // Spritzer an den Auftreffstellen
    const spritz = (name, raum, stellen, je, wahl) => h.stelleFein(name, raum, h.mitLicht(raum, tropfen(stellen, je, wahl)));
    spritz('spritzer-warm', 'warmraum', aufWarm, 7, { da: REGLER.fliesst, hoch: 0.8 }); spritz('spritzer-kuppel', 'kuppelraum', auf, 6, { da: REGLER.fliesst, hoch: 0.8 });
    ding.spritzer = spritz('spritzer-einlauf', 'kuppelraum', [[2.52, M.wasser, 0, 1]], 46, { da: REGLER.fliesst, hoch: 1.25 }); ding.spritzer.frustumCulled = false;
    spritz('spritzer-brunnen', 'vorraum', Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * Math.PI / 4, r = h.bau.vorraum.auftreff; return [V.cx + Math.cos(a) * r, h.bau.vorraum.wasserY, V.cz + Math.sin(a) * r, 0.6]; }), 9, {});
  }

  // ------------------------------------------------------------- Laternen unter der Kuppel einzeln schaltbar
  {
    const alt = h.netze.kuppelraum.flamme, pos = alt.geometry.getAttribute('position'), nor = alt.geometry.getAttribute('normal'), n = h.bau.kuppelraum.laternen.length, je = pos.count / n;
    ding.laternen = Array.from({ length: n }, (_, i) => {
      const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', pos], ['normal', nor], ['mitte', alt.geometry.getAttribute('mitte')]]) g.setAttribute(name, new THREE.BufferAttribute(a.array.slice(i * je * 3, (i + 1) * je * 3), 3));
      const m = new THREE.Mesh(g, alt.material); m.name = 'kuppelraum-flamme-' + i; h.raeume.kuppelraum.add(m); return m;
    });
    h.raeume.kuppelraum.remove(alt); h.netze.kuppelraum.flamme = null;
  }

  // ------------------------------------------------------------- Dampf über dem Becken
  ding.schwaden = [];
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Sprite(h.stoffe.schwaden.clone()), w = i * 2.4, r = 0.4 + (i % 3) * 0.85; s.userData = { w, r, phase: i / 9 };
    s.scale.set(2.6, 2.2, 1); s.position.set(Math.cos(w) * r, 0.6, Math.sin(w) * r); h.stelleFein('schwaden' + i, 'kuppelraum', s); ding.schwaden.push(s);
  }
  // Schimmer
  ding.schimmer = {};
  for (const n of NEHMBAR) {
    const s = new THREE.Sprite(h.stoffe.schimmer.clone()), o = STELLEN[n].ort; s.scale.setScalar(0.16); s.position.set(o[0], o[1] + 0.03, o[2]);
    h.stelleFein('schimmer-' + n, STELLEN[n].raum, s); ding.schimmer[n] = s;
  }
  // Schimmer hängender Zettel etwas in den Raum rücken
  ding.schimmer.zettel2.position.x -= 0.05; ding.schimmer.zettel5.position.x -= 0.05; ding.schimmer.zettel4.position.z += 0.05; ding.schimmer.schluessel.position.z -= 0.05; ding.schimmer.holz.position.set(K.x0 + 0.75, B + 1.05, -13.25); ding.schimmer.rad.position.y += 0.1; ding.schimmer.hoelzer.position.z += 0.04;
  return ding;
}
