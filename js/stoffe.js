// Oberflächen. Alles wird im Bildpunkt gerechnet (keine Bilddateien), darum
// wiederholt sich nichts und es bleibt aus jeder Nähe scharf.
import * as THREE from 'three';
import {
  Fn, vec2, vec3, vec4, float, positionWorld, normalWorldGeometry, mix, smoothstep, abs, fract, floor,
  max, min, sin, cos, pow, clamp, length, atan, dot, step, time, hash, screenUV, cameraViewMatrix, positionView, normalView, positionLocal, normalLocal, exp, round, normalize,
  mx_fractal_noise_float, mx_worley_noise_float, mx_noise_float, mx_noise_vec3,
  viewportSharedTexture, viewportLinearDepth, viewportDepthTexture, linearDepth, cameraNear, cameraFar, uniform, attribute,
} from 'three/tsl';
import { M, V } from './masse.js';
import { relief } from './relief.js';
import { REGLER } from './spiel/regler.js';

// Höhe des Wasserspiegels im Becken (das Spiel füllt das Becken) und Farbe des Himmels in den Lichtlöchern
export const wasserStand = uniform(M.wasser), himmelTon = uniform(new THREE.Color(1, 1, 1));

// Koordinaten auf einer Fläche in Metern: waagerechte Flächen x/z, senkrechte „entlang“/Höhe.
const flaechenUV = Fn(() => {
  const n = normalWorldGeometry, p = positionWorld;
  const liegend = abs(n.y).greaterThan(0.6);
  const entlang = p.x.mul(n.z).sub(p.z.mul(n.x));
  return liegend.select(p.xz, vec2(entlang, p.y));
});

// Marmor: wolkiger Grund, lange schräge Adern mit weichem grauem Hof und dünnem, an- und abschwellendem Kern,
// dazu ein feines zweites Netz. versatz verschiebt das Muster je Platte.
const marmor = Fn(([p, hell, dunkel, ader]) => {
  const q = vec3(p.x.add(p.y.mul(0.6)), p.y.mul(0.9), p.z.add(p.y.mul(0.3)));
  const zug = mx_noise_vec3(q.mul(0.9)).toVar(), fein = mx_noise_float(q.mul(6.1).add(3.1)).toVar();
  // quer zur Ader dicht, längs gestreckt: So entstehen Züge und keine Kringel
  const r = vec3(q.x.mul(0.78).add(q.z.mul(0.62)).mul(1.45), q.z.mul(0.78).sub(q.x.mul(0.62)).mul(0.4), q.y.mul(0.9)).add(zug.mul(0.62)).add(fein.mul(0.055)).toVar();
  const n1 = abs(mx_noise_float(r)).toVar(), n2 = abs(mx_noise_float(r.mul(2.9).add(zug.mul(0.5)).add(19.0))).toVar();
  const stark = smoothstep(-0.3, 0.4, zug.z).toVar();                                          // Adern nur stellenweise
  const kern = smoothstep(mix(0.008, 0.034, stark), 0.0, n1).mul(stark.mul(0.75).add(0.1));
  const netz = smoothstep(0.02, 0.0, n2).mul(smoothstep(0.35, -0.15, zug.x)).mul(0.3);
  const hof = exp(n1.mul(-9)).mul(stark).mul(0.6);
  const wolke = mx_noise_float(p.mul(1.1).add(zug.mul(0.8)).add(11.3)).mul(0.5).add(0.5);
  const grund = mix(hell, dunkel, clamp(wolke.mul(0.6).add(hof), 0, 1));
  return mix(grund, ader, clamp(kern.add(netz), 0, 1).mul(0.6)).mul(fein.mul(0.05).add(1));
});
// Schmutz, der sich an Fugen sammelt: breiter, unruhiger dunkler Rand
const fugenSchmutz = Fn(([uv, groesse, p]) => {
  const f = abs(fract(uv.div(groesse)).sub(0.5)).mul(groesse), rand = min(groesse.x.mul(0.5).sub(f.x), groesse.y.mul(0.5).sub(f.y));
  const n = mx_noise_float(p.mul(5.3)).mul(0.5).add(0.5);
  return smoothstep(n.mul(0.055).add(0.01), 0.0, rand).mul(n.mul(0.3).add(0.03)).oneMinus();
});

const zelle = (uv, groesse) => floor(uv.div(groesse));
// Zufallszahl je Zelle, die auch bei negativen Koordinaten verschieden ist (hash() rechnet mit positiven ganzen Zahlen)
const streu = (v) => fract(sin(dot(v, vec2(127.1, 311.7))).mul(43758.5453));
const fugenMaske = Fn(([uv, groesse, breite]) => {            // 1 in der Fuge, 0 auf der Platte
  const f = abs(fract(uv.div(groesse)).sub(0.5)).mul(groesse);   // Abstand von der Plattenmitte
  const rand = min(groesse.x.mul(0.5).sub(f.x), groesse.y.mul(0.5).sub(f.y));
  return smoothstep(breite, breite.mul(0.35), rand);
});

// Iznik-artige Fliese: weiße Glasur, Kobalt, Türkis, etwas Rot.
const fliesenBild = Fn(([uv, groesse]) => {
  const z = zelle(uv, vec2(groesse, groesse));
  const f = fract(uv.div(groesse)).sub(0.5);
  const r = length(f), w = atan(f.y, f.x);
  const weiss = vec3(0.80, 0.81, 0.77), kobalt = vec3(0.035, 0.085, 0.36), tuerkis = vec3(0.03, 0.36, 0.38), rot = vec3(0.50, 0.075, 0.045);
  const stern = cos(w.mul(8)).mul(0.055).add(0.25);
  let farbe = mix(weiss, kobalt, smoothstep(0.012, 0.0, abs(r.sub(stern)).sub(0.018)));
  farbe = mix(farbe, tuerkis, smoothstep(0.01, 0.0, r.sub(cos(w.mul(8).add(3.1416)).mul(0.03).add(0.13))));
  farbe = mix(farbe, rot, smoothstep(0.008, 0.0, r.sub(0.05)));
  const ecke = length(abs(f).sub(0.5));
  farbe = mix(farbe, tuerkis, smoothstep(0.01, 0.0, ecke.sub(0.2)));
  farbe = mix(farbe, kobalt, smoothstep(0.008, 0.0, abs(ecke.sub(0.2)).sub(0.012)));
  farbe = mix(farbe, weiss, smoothstep(0.008, 0.0, ecke.sub(0.07)));
  const ton = streu(z).mul(0.2).add(0.88);
  return farbe.mul(ton);
});

// Stoffe, auf denen Wasser steht: Name → Knoten 0 … 1. main.js gibt ihnen Spiegelungen aus dem Bild.
export const NASS = {};

export function baueStoffe() {
  const S = {};
  const p = positionWorld;

  // ---- Boden: große Marmorplatten, stellenweise nass
  {
    const m = new THREE.MeshStandardNodeMaterial();
    const gr = vec2(0.8, 0.8);
    const z = zelle(p.xz, gr);
    const versatz = streu(z).mul(40);
    const stein = marmor(p.add(vec3(versatz, 0, versatz.mul(0.37))), vec3(0.74, 0.72, 0.68), vec3(0.58, 0.575, 0.565), vec3(0.33, 0.34, 0.36));
    const fuge = fugenMaske(p.xz, gr, float(0.006));
    const pfuetze = smoothstep(0.02, 0.2, mx_fractal_noise_float(p.mul(vec3(0.55, 0, 0.55)).add(3.7), 3));
    const amBecken = smoothstep(4.6, 3.2, length(p.xz));
    const nass = clamp(pfuetze.add(amBecken.mul(0.75)), 0, 1).mul(fuge.oneMinus());
    m.colorNode = mix(stein.mul(streu(z.add(9)).mul(0.12).add(0.92)).mul(fugenSchmutz(p.xz, gr, p)), vec3(0.16, 0.15, 0.14), fuge).mul(mix(1.0, 0.7, nass));
    m.roughnessNode = mix(mix(0.36, 0.045, nass), 0.85, fuge);
    NASS.boden = nass;
    m.metalnessNode = float(0);
    m.normalNode = relief(fuge.mul(-0.003).add(mx_noise_float(p.mul(2.6)).mul(0.0009)));
    S.boden = m;
  }

  // ---- allgemeiner Marmor (Bank, Rahmen, Kapitelle, Becken der Wand)
  {
    const m = new THREE.MeshStandardNodeMaterial();
    m.colorNode = marmor(p.mul(1.3).add(5), vec3(0.76, 0.74, 0.70), vec3(0.60, 0.595, 0.58), vec3(0.36, 0.37, 0.39));
    const wellig = mx_noise_float(p.mul(4)).toVar();
    m.roughnessNode = wellig.mul(0.1).add(0.33);
    m.metalnessNode = float(0);
    m.normalNode = relief(wellig.mul(0.0011).add(mx_noise_float(p.mul(37)).mul(0.00011)));     // von Hand geglättet: leicht uneben, kleine Poren
    S.marmor = m;
    S.marmorRau = m.clone(); S.marmorRau.roughnessNode = wellig.mul(0.1).add(0.82);      // stumpf: Rahmen der Kellertür, sonst spiegelt sich die Treppenlaterne als heller Streifen
    // Wechselsteine in den Bögen: rötlicher, rauerer Stein
    const w = new THREE.MeshStandardNodeMaterial();
    w.colorNode = marmor(p.mul(1.9).add(23), vec3(0.40, 0.235, 0.17), vec3(0.29, 0.165, 0.12), vec3(0.55, 0.44, 0.35));
    w.roughnessNode = wellig.mul(0.1).add(0.5); w.metalnessNode = float(0); w.normalNode = relief(wellig.mul(0.0012).add(mx_noise_float(p.mul(29)).mul(0.0002)));
    S.steinRot = w;
    // Waschbecken: Marmor mit Kalkrand oben und Rostläufern unter den Hähnen (Merkmal „mitte“ = Lage im Becken)
    const k = new THREE.MeshStandardNodeMaterial(), l = attribute('mitte', 'vec3'), kn = mx_noise_float(p.mul(vec3(17, 5, 17))).mul(0.5).add(0.5);
    const kalk = smoothstep(0.075, 0.0, abs(l.y.sub(0.215))).mul(kn.mul(0.8).add(0.2)), lauf = smoothstep(0.05, 0.0, abs(abs(l.x).sub(0.11))).mul(smoothstep(0.02, -0.12, l.z)).mul(smoothstep(0.02, 0.2, l.y)).mul(kn);
    k.colorNode = mix(mix(marmor(p.mul(1.5).add(41), vec3(0.76, 0.74, 0.70), vec3(0.60, 0.595, 0.58), vec3(0.38, 0.39, 0.41)), vec3(0.80, 0.79, 0.73), kalk.mul(0.75)), vec3(0.42, 0.29, 0.16), lauf.mul(0.65));
    k.roughnessNode = mix(wellig.mul(0.1).add(0.3), 0.8, kalk); k.metalnessNode = float(0); k.normalNode = relief(wellig.mul(0.001).add(kalk.mul(kn).mul(0.0008)));
    S.kurna = k;
  }

  // ---- Säulenschäfte: dunkelgrüner, polierter Stein
  {
    const m = new THREE.MeshStandardNodeMaterial();
    m.colorNode = marmor(p.mul(vec3(5.5, 2.2, 5.5)).add(31), vec3(0.10, 0.19, 0.15), vec3(0.035, 0.08, 0.065), vec3(0.42, 0.5, 0.44));
    m.roughnessNode = mx_noise_float(p.mul(6)).mul(0.05).add(0.15);
    m.normalNode = relief(mx_noise_float(p.mul(3.1)).mul(0.0008));
    m.metalnessNode = float(0);
    S.saeule = m;
  }

  // ---- Putz mit Flecken und Wasserläufern
  const putzFarbe = Fn(() => {
    const uv = flaechenUV();
    const fleck = mx_fractal_noise_float(p.mul(0.7), 4).mul(0.5).add(0.5);
    const lauf = mx_fractal_noise_float(vec3(uv.x.mul(5), uv.y.mul(0.35), 2.0), 3).mul(0.5).add(0.5);
    const feucht = smoothstep(0.55, 0.85, lauf).mul(smoothstep(2.0, 5.5, p.y)).mul(0.45);
    const grund = mix(vec3(0.70, 0.635, 0.52), vec3(0.56, 0.5, 0.40), clamp(fleck, 0, 1));
    return mix(grund, vec3(0.30, 0.27, 0.21), feucht);
  });
  const putzRelief = () => relief(mx_fractal_noise_float(p.mul(9), 3).mul(0.0022));
  for (const [name, seite] of [['putz', THREE.FrontSide], ['kuppel', THREE.DoubleSide], ['laibung', THREE.DoubleSide]]) {
    const m = new THREE.MeshStandardNodeMaterial({ side: seite });
    m.colorNode = name === 'putz' ? putzFarbe() : putzFarbe().mul(vec3(1.1, 1.08, 1.04));
    m.roughnessNode = float(0.93);
    m.metalnessNode = float(0);
    m.normalNode = putzRelief();
    m.shadowSide = THREE.DoubleSide;
    S[name] = m;
  }

  // ---- Außenwand: Marmorsockel, Leiste, Fliesenband, darüber Putz
  {
    const m = new THREE.MeshStandardNodeMaterial();
    const uv = flaechenUV();
    const gr = vec2(0.92, 1.5);
    const z = zelle(uv, gr);
    const versatz = streu(vec2(z.x, 3.3)).mul(50);
    const stein = marmor(p.add(vec3(versatz, versatz.mul(0.5), 0)), vec3(0.72, 0.70, 0.665), vec3(0.56, 0.555, 0.545), vec3(0.34, 0.35, 0.37)).mul(smoothstep(0.42, 0.9, p.y).mul(0.16).add(0.84));   // unten vom Wasser dunkler
    const fx = fract(uv.x.div(0.92));
    const fugeS = smoothstep(0.006, 0.002, min(fx, fx.oneMinus()).mul(0.92));
    const sockel = mix(stein, vec3(0.17, 0.16, 0.15), fugeS);
    const fl = 0.2;
    const fuv = vec2(uv.x, uv.y.sub(1.6));
    const bild = fliesenBild(fuv, float(fl));
    const fugeF = fugenMaske(fuv, vec2(fl, fl), float(0.004));
    const fliese = mix(bild, vec3(0.42, 0.40, 0.36), fugeF);
    const inSockel = step(p.y, 1.5), inLeiste = step(1.5, p.y).mul(step(p.y, 1.6)), inFliese = step(1.6, p.y).mul(step(p.y, 2.2)), inLeiste2 = step(2.2, p.y).mul(step(p.y, 2.27));
    const leiste = marmor(p.mul(2).add(77), vec3(0.3, 0.31, 0.32), vec3(0.2, 0.2, 0.21), vec3(0.6, 0.6, 0.58));
    const putz = putzFarbe();
    let farbe = putz;
    farbe = mix(farbe, fliese, inFliese);
    farbe = mix(farbe, leiste, clamp(inLeiste.add(inLeiste2), 0, 1));
    farbe = mix(farbe, sockel, inSockel);
    m.colorNode = farbe;
    const glatt = clamp(inFliese.mul(fugeF.oneMinus()), 0, 1);
    let rau = float(0.93);
    rau = mix(rau, 0.1, glatt);
    rau = mix(rau, 0.3, clamp(inLeiste.add(inLeiste2).add(inSockel), 0, 1));
    m.roughnessNode = rau;
    m.metalnessNode = float(0);
    const oben = step(2.27, p.y);
    m.normalNode = relief(mx_fractal_noise_float(p.mul(9), 3).mul(0.0022).mul(oben).add(fugeF.mul(inFliese).mul(-0.0015)).add(fugeS.mul(inSockel).mul(-0.003)).add(mx_noise_float(p.mul(3.3)).mul(0.0009).mul(oben.oneMinus())));
    S.wand = m;
  }

  // ---- Fliesenfeld in den Wandnischen
  {
    const m = new THREE.MeshStandardNodeMaterial();
    const uv = flaechenUV();
    const fl = float(0.19);
    const fuge = fugenMaske(uv, vec2(fl, fl), float(0.004));
    m.colorNode = mix(fliesenBild(uv.add(vec2(0.095, 0)), fl), vec3(0.42, 0.40, 0.36), fuge);
    m.roughnessNode = mix(0.09, 0.8, fuge);
    m.metalnessNode = float(0);
    m.normalNode = relief(fuge.mul(-0.0015).add(mx_noise_float(p.mul(14)).mul(0.00045)).add(streu(zelle(uv, vec2(fl, fl))).mul(fract(uv.x.div(fl)).sub(0.5)).mul(0.0012)));    // jede Fliese sitzt etwas schief
    S.fliese = m;
  }

  // ---- Becken: kleine türkise Fliesen, unter Wasser mit Lichtmustern (Kaustik). Die Fliesen richten sich
  // nach den acht Seiten des Beckens und nach den Stufenhöhen, darum gehen sie an jeder Kante auf.
  {
    const m = new THREE.MeshStandardNodeMaterial(), gr = vec2(0.1, 0.1);
    const w = round(atan(p.z, p.x).div(Math.PI / 4)).mul(Math.PI / 4).toVar(), ca = cos(w).toVar(), sa = sin(w).toVar();
    const entlang = p.z.mul(ca).sub(p.x.mul(sa)).add(0.05), raus = p.x.mul(ca).add(p.z.mul(sa)).sub(2.15);
    const liegend = abs(normalWorldGeometry.y).greaterThan(0.6), unten = p.y.lessThan(M.grund + 0.03);
    const uv = liegend.select(unten.select(p.xz.add(0.05), vec2(entlang, raus)), vec2(entlang, p.y)).toVar();
    const z = zelle(uv, gr), h = streu(z).toVar(), h2 = streu(z.add(31.7)).toVar();
    const glasur = mix(vec3(0.045, 0.30, 0.33), vec3(0.11, 0.46, 0.43), h.mul(0.7).add(mx_noise_float(p.mul(21)).mul(0.3)).add(0.1));
    const farbe = mix(mix(glasur, vec3(0.035, 0.14, 0.36), step(0.92, h2)), vec3(0.035, 0.12, 0.30), step(0.0, p.y).mul(liegend.oneMinus()).mul(0.8));      // blaues Band unter dem Rand
    const fuge = fugenMaske(uv, gr, float(0.004));
    // Lichtnetz: im Raum gerechnet, damit es auch über Stufen und Wände läuft statt dort Streifen zu ziehen
    const t = time.mul(0.3), zug = mx_noise_vec3(p.mul(1.7).add(vec3(0, t.mul(0.5), 0))).mul(0.16).toVar();
    const k1 = mx_worley_noise_float(p.mul(2.7).add(zug).add(vec3(t.mul(0.3), t.mul(0.55), 0))), k2 = mx_worley_noise_float(p.mul(3.7).sub(zug).add(vec3(4.1, t.mul(-0.6), t.mul(0.35))));
    const kaustik = pow(clamp(min(k1, k2).mul(1.55), 0, 1), 3.6).mul(3.4);
    const unter = smoothstep(wasserStand.add(0.02), wasserStand.sub(0.05), p.y);
    // Kalkrand, wo das Wasser jahrelang stand
    const kn = mx_noise_float(p.mul(vec3(9, 3, 9))).mul(0.5).add(0.5), kalk = smoothstep(0.06, 0.0, abs(p.y.sub(M.wasser + 0.005))).mul(kn.mul(0.9).add(0.1)).mul(liegend.oneMinus());
    m.colorNode = mix(mix(farbe, vec3(0.44, 0.45, 0.41), fuge), vec3(0.62, 0.64, 0.58), kalk.mul(0.55)).mul(mix(1.0, kaustik.add(0.5), unter));
    m.roughnessNode = mix(mix(0.12, 0.7, fuge), 0.75, kalk);
    m.metalnessNode = float(0);
    m.normalNode = relief(fuge.mul(-0.0012).add(h.sub(0.5).mul(fract(uv.x.div(gr.x)).sub(0.5)).mul(0.0014)));
    S.becken = m;
  }

  // ---- Metalle
  {
    const m = new THREE.MeshStandardNodeMaterial();
    const patina = mx_fractal_noise_float(p.mul(14), 3).mul(0.5).add(0.5);
    m.colorNode = mix(vec3(0.80, 0.58, 0.24), vec3(0.42, 0.30, 0.13), clamp(patina, 0, 1).mul(0.6));
    const kalkM = smoothstep(0.68, 0.82, mx_fractal_noise_float(p.mul(31).add(4), 2).mul(0.5).add(0.5));     // Kalk- und Grünspanflecken
    m.colorNode = mix(m.colorNode, vec3(0.42, 0.50, 0.42), kalkM.mul(0.7));
    m.roughnessNode = mix(mix(0.2, 0.5, clamp(patina, 0, 1)), 0.85, kalkM);
    m.metalnessNode = kalkM.mul(0.8).oneMinus();
    S.messing = m;
    const k = new THREE.MeshStandardNodeMaterial();
    k.colorNode = mix(vec3(0.74, 0.36, 0.22), vec3(0.36, 0.2, 0.13), clamp(patina, 0, 1).mul(0.5));
    k.roughnessNode = float(0.3);
    k.metalnessNode = float(1);
    S.kupfer = k;
  }

  // ---- Holz der Tür
  {
    const m = new THREE.MeshStandardNodeMaterial();
    const uv = flaechenUV();
    const brett = fract(uv.x.div(0.24));
    const ritze = smoothstep(0.03, 0.0, min(brett, brett.oneMinus()));
    const maser = mx_fractal_noise_float(vec3(uv.x.mul(30), uv.y.mul(1.6), 1.0), 3).mul(0.5).add(0.5);
    m.colorNode = mix(vec3(0.2, 0.11, 0.055), vec3(0.09, 0.05, 0.028), clamp(maser, 0, 1)).mul(ritze.oneMinus().mul(0.85).add(0.15));
    m.roughnessNode = float(0.55);
    m.metalnessNode = float(0);
    S.holz = m;
  }

  // ---- Tuch (Peştemal) mit roten Streifen
  {
    const m = new THREE.MeshStandardNodeMaterial();
    const s = fract(p.x.add(p.z).mul(9));
    const streifen = step(0.78, s);
    const gewebe = sin(p.x.mul(900)).mul(sin(p.z.mul(900))).mul(0.04).add(0.96);
    m.colorNode = mix(vec3(0.74, 0.70, 0.62), vec3(0.5, 0.07, 0.06), streifen).mul(gewebe);
    m.roughnessNode = float(1);
    m.metalnessNode = float(0);
    S.tuch = m;
  }

  // beide Seiten werfen Schatten: sonst zählt nur die raumseitige Fläche, und die liegt so dicht hinter
  // der Wand, dass an den Kanten feine Lichtstriche durchkommen
  S.mauer = new THREE.MeshStandardNodeMaterial({ color: 0x6b6252, roughness: 1, shadowSide: THREE.DoubleSide });

  // ---- Glasglocken der Lichtlöcher: zeigen den hellen Himmel
  S.glas = new THREE.MeshBasicNodeMaterial();
  S.glas.colorNode = vec3(5.0, 6.0, 7.3).mul(himmelTon);
  S.flamme = new THREE.MeshBasicNodeMaterial();
  S.flamme.colorNode = vec3(3.2, 1.5, 0.45);

  // ---- stehendes Wasser in den Wandbecken
  {
    const m = new THREE.MeshStandardNodeMaterial();
    m.colorNode = vec3(0.3, 0.33, 0.31);
    m.roughnessNode = float(0.02);
    m.metalnessNode = float(0);
    S.kurnaWasser = m;
  }

  // ================================================================= weitere Räume
  const stoff = (farbe, rau, metall = 0, buckel = null) => {
    const m = new THREE.MeshStandardNodeMaterial();
    m.colorNode = farbe; m.roughnessNode = typeof rau === 'number' ? float(rau) : rau; m.metalnessNode = typeof metall === 'number' ? float(metall) : metall;
    if (buckel) m.normalNode = relief(buckel);
    return m;
  };

  // ---- Boden im warmen Raum: wie der Kuppelraum, aber kleinere Platten und überall feucht
  {
    const gr = vec2(0.6, 0.6), z = zelle(p.xz, gr), h = streu(z);
    const stein = marmor(p.add(vec3(h.mul(40), 0, h.mul(17))), vec3(0.70, 0.67, 0.62), vec3(0.53, 0.52, 0.50), vec3(0.31, 0.31, 0.32));
    const fuge = fugenMaske(p.xz, gr, float(0.006));
    const nass = smoothstep(-0.12, 0.22, mx_fractal_noise_float(p.mul(vec3(0.7, 0, 0.7)).add(8.1), 3)).mul(fuge.oneMinus());
    S.bodenWarm = stoff(mix(stein.mul(h.mul(0.16).add(0.88)).mul(fugenSchmutz(p.xz, gr, p)), vec3(0.15, 0.14, 0.13), fuge).mul(mix(1.0, 0.72, nass)),
      mix(mix(0.38, 0.05, nass), 0.85, fuge), 0, fuge.mul(-0.003).add(mx_noise_float(p.mul(2.9)).mul(0.0009)));
    NASS.bodenWarm = nass;
  }

  // ---- Wand im warmen Raum: Sockel aus sechseckigen türkisen und blauen Fliesen, darüber Putz
  {
    const uv = flaechenUV(), g = 0.17;
    const sechseck = Fn(([q]) => {     // gibt (Abstand zum Rand, Zellen-Mitte) zurück
      const r = vec2(1, 1.7320508), h = r.mul(0.5);
      const a = fract(q.div(r)).mul(r).sub(h), b = fract(q.sub(h).div(r)).mul(r).sub(h);
      const c = dot(a, a).lessThan(dot(b, b)).select(a, b);
      const ab = abs(c);
      return vec3(float(0.5).sub(max(ab.x, ab.x.mul(0.5).add(ab.y.mul(0.8660254)))), q.sub(c));
    });
    const s = sechseck(uv.div(g)).toVar(), h = streu(floor(s.yz.mul(2).add(0.5)));
    const fuge = smoothstep(0.028, 0.012, s.x);
    const rand = smoothstep(0.1, 0.03, s.x);
    const tief = mx_noise_float(p.mul(16)).mul(0.5).add(0.5);
    const tuerkis = mix(vec3(0.02, 0.17, 0.22), vec3(0.045, 0.30, 0.345), tief), kobalt = mix(vec3(0.018, 0.045, 0.2), vec3(0.03, 0.10, 0.33), tief);
    let fl = mix(tuerkis, kobalt, step(0.72, h)).mul(streu(s.yz.add(3.7)).mul(0.35).add(0.75));
    fl = mix(fl, fl.mul(0.55), rand);
    fl = mix(fl, vec3(0.62, 0.6, 0.54), step(0.955, h).mul(rand.oneMinus()));                      // einzelne ausgebesserte helle Fliesen
    const leiste = marmor(p.mul(2).add(77), vec3(0.62, 0.6, 0.56), vec3(0.42, 0.41, 0.4), vec3(0.3, 0.3, 0.31));
    const inFl = step(0.14, p.y).mul(step(p.y, 1.55)), inLe = clamp(step(p.y, 0.14).add(step(1.55, p.y).mul(step(p.y, 1.66))), 0, 1), oben = step(1.66, p.y);
    let farbe = putzFarbe().mul(vec3(0.84, 0.86, 0.86));
    farbe = mix(farbe, mix(fl, vec3(0.38, 0.36, 0.32), fuge), inFl);
    farbe = mix(farbe, leiste, inLe);
    S.wandWarm = stoff(farbe, mix(mix(float(0.93), mix(0.09, 0.8, fuge), inFl), 0.3, inLe), 0,
      mx_fractal_noise_float(p.mul(9), 3).mul(0.0022).mul(oben).add(fuge.mul(inFl).mul(-0.0018)).add(mx_noise_float(p.mul(7)).mul(0.0006).mul(inFl)));
  }

  // ---- Wand im Vorraum: heller Kalkputz mit gemaltem Band, unten dunkler Anstrich
  {
    const uv = flaechenUV();
    const fleck = mx_fractal_noise_float(p.mul(0.55).add(4), 4).mul(0.5).add(0.5);
    const lauf = mx_fractal_noise_float(vec3(uv.x.mul(4), uv.y.mul(0.3), 9.0), 3).mul(0.5).add(0.5);
    const abplatz = smoothstep(0.62, 0.68, mx_fractal_noise_float(p.mul(1.1).add(31), 4).mul(0.5).add(0.5));
    let farbe = mix(vec3(0.74, 0.68, 0.57), vec3(0.60, 0.53, 0.42), clamp(fleck, 0, 1));
    farbe = mix(farbe, vec3(0.40, 0.33, 0.25), smoothstep(0.55, 0.9, lauf).mul(smoothstep(2.5, 6.8, p.y)).mul(0.5));
    // gemaltes Band unter der Decke: Rauten und Blüten in Ziegelrot, Blau und Ocker
    const b = 0.52, f = vec2(fract(uv.x.div(b)).sub(0.5), uv.y.sub(6.18).div(b)), w = atan(f.y, f.x), r = length(f);
    const raute = abs(f.x).add(abs(f.y));
    let band = mix(vec3(0.50, 0.16, 0.10), vec3(0.62, 0.42, 0.17), smoothstep(0.012, 0.0, abs(raute.sub(0.42)).sub(0.022)));
    band = mix(band, vec3(0.09, 0.17, 0.30), smoothstep(0.012, 0.0, r.sub(cos(w.mul(8)).mul(0.05).add(0.2))));
    band = mix(band, vec3(0.70, 0.60, 0.42), smoothstep(0.012, 0.0, r.sub(cos(w.mul(8).add(3.14)).mul(0.03).add(0.09))));
    const ry = abs(uv.y.sub(6.18));
    band = mix(band, vec3(0.66, 0.5, 0.24), smoothstep(0.008, 0.0, abs(ry.sub(0.285)).sub(0.014)));
    const imBand = step(ry, 0.31).mul(mix(0.88, 0.35, smoothstep(0.35, 0.75, fleck)));
    farbe = mix(farbe, band, imBand);
    farbe = mix(farbe, mix(vec3(0.30, 0.12, 0.075), vec3(0.24, 0.12, 0.085), fleck), step(p.y, 2.9).mul(0.92));
    farbe = mix(farbe, vec3(0.50, 0.42, 0.32), abplatz.mul(0.85));
    S.wandVor = stoff(farbe, 0.92, 0, mx_fractal_noise_float(p.mul(8), 3).mul(0.002).sub(abplatz.mul(0.004)));
  }

  // ---- Boden im Vorraum: große helle Platten, an den Ecken kleine dunkle Rauten eingelegt
  {
    const gr = vec2(0.92, 0.92), q = p.xz.add(vec2(0.31, 0.46)), z = zelle(q, gr), h = streu(z);
    const ecke = abs(fract(q.div(gr).add(0.5)).sub(0.5)).mul(gr), rd = ecke.x.add(ecke.y);
    const stein = marmor(p.add(vec3(h.mul(31), 0, h.mul(12))), vec3(0.72, 0.69, 0.62), vec3(0.56, 0.54, 0.49), vec3(0.36, 0.35, 0.34)).mul(h.mul(0.2).add(0.84));
    const raute = marmor(p.mul(3).add(9), vec3(0.09, 0.14, 0.12), vec3(0.05, 0.07, 0.065), vec3(0.3, 0.34, 0.31));
    const inR = smoothstep(0.155, 0.151, rd), fuge = max(fugenMaske(q, gr, float(0.006)).mul(inR.oneMinus()), smoothstep(0.006, 0.002, abs(rd.sub(0.153))));
    const tritt = mx_fractal_noise_float(p.mul(vec3(1.1, 0, 1.1)).add(2.7), 3).mul(0.5).add(0.5);
    const spritz = smoothstep(2.3, 1.45, length(p.xz.sub(vec2(V.cx, V.cz)))).mul(smoothstep(0.35, 0.6, tritt));   // nasse Stellen am Brunnen
    S.bodenVor = stoff(mix(mix(stein.mul(fugenSchmutz(q, gr, p)), raute, inR), vec3(0.2, 0.18, 0.15), fuge).mul(mix(1.0, 0.8, tritt)).mul(mix(1.0, 0.75, spritz)),
      mix(mix(mix(0.22, 0.5, tritt), 0.05, spritz), 0.9, fuge), 0, fuge.mul(-0.0025).add(mx_noise_float(p.mul(2.3)).mul(0.001)));
    NASS.bodenVor = max(spritz, smoothstep(0.55, 0.2, tritt).mul(0.45));
  }

  // ---- altes Holz: Maserung läuft durch das ganze Brett (Merkmal „faser“ aus bauhilfe.js)
  {
    const f = attribute('faser', 'vec4'), kenn = f.w, ton = fract(kenn.mul(7.13));
    const q = vec3(f.x.mul(0.9).add(kenn), f.y.mul(13), f.z.mul(13));
    const zug = mx_noise_float(q.mul(vec3(1, 0.4, 0.4)));
    const ringe = sin(length(q.yz.add(vec2(ton.mul(3).add(1.2), 0.8))).add(zug.mul(2.6)).mul(5.5)).mul(0.5).add(0.5);
    const fein = mx_noise_float(vec3(f.x.mul(3).add(kenn), f.y.mul(170), f.z.mul(170))).mul(0.5).add(0.5);
    const riss = smoothstep(0.03, 0.0, abs(mx_noise_float(vec3(f.x.mul(0.8).sub(kenn), f.y.mul(26), f.z.mul(26))))).mul(smoothstep(0.1, 0.4, mx_noise_float(q.mul(0.6).add(5))));
    let farbe = mix(vec3(0.105, 0.057, 0.031), vec3(0.27, 0.158, 0.085), ringe.mul(0.36).add(fein.mul(0.5)).add(zug.mul(0.22)));
    farbe = farbe.mul(ton.mul(0.5).add(0.72));
    farbe = mix(farbe, vec3(0.27, 0.21, 0.155), smoothstep(0.1, 0.6, mx_fractal_noise_float(p.mul(2.3), 3)).mul(0.45));       // ausgeblichen, staubig
    farbe = farbe.mul(riss.mul(0.8).oneMinus());
    S.altholz = stoff(farbe, mix(0.42, 0.75, fein), 0, fein.mul(0.00035).add(ringe.mul(0.0004)).sub(riss.mul(0.0016)));
  }

  // ---- Ziegelmauerwerk (Merkmal „muv“: Meter entlang der Lagen / quer dazu)
  {
    const uv = attribute('muv', 'vec2'), lh = 0.078, lb = 0.255;
    const reihe = floor(uv.y.div(lh)), u = uv.x.add(fract(reihe.mul(0.5)).mul(lb)).add(streu(vec2(reihe, 3.0)).mul(0.035));
    const spalte = floor(u.div(lb)), h = streu(vec2(spalte, reihe)), h2 = streu(vec2(spalte.add(41), reihe));
    const wackel = mx_noise_float(p.mul(22)).mul(0.004);
    const du = min(fract(u.div(lb)), fract(u.div(lb)).oneMinus()).mul(lb), dv = min(fract(uv.y.div(lh)), fract(uv.y.div(lh)).oneMinus()).mul(lh);
    const fuge = smoothstep(0.0095, 0.004, min(du, dv).add(wackel));
    const korn = mx_fractal_noise_float(p.mul(28), 3).mul(0.5).add(0.5);
    let stein = mix(vec3(0.27, 0.12, 0.078), vec3(0.40, 0.21, 0.135), h);
    stein = mix(stein, vec3(0.15, 0.075, 0.055), step(0.82, h2).mul(0.8));                         // hart gebrannte dunkle Steine
    stein = stein.mul(korn.mul(0.5).add(0.72));
    let farbe = mix(stein, vec3(0.33, 0.29, 0.235).mul(korn.mul(0.4).add(0.7)), fuge);
    const russ = clamp(mx_fractal_noise_float(p.mul(0.9).add(3), 3).mul(0.6).add(smoothstep(-1.9, -0.2, p.y).mul(0.75)), 0, 1).mul(step(p.y, 0.35)).mul(smoothstep(-9.0, -11.0, p.z));
    farbe = mix(farbe, vec3(0.045, 0.04, 0.037), russ.mul(0.78));                                  // Ruß, nach oben und im Keller stärker
    const salz = smoothstep(0.18, 0.5, mx_fractal_noise_float(p.mul(2.1).add(17), 4)).mul(smoothstep(-1.4, -2.5, p.y));
    farbe = mix(farbe, vec3(0.52, 0.49, 0.43), salz.mul(0.45));                                    // Salz-Ausblühung am Fuß
    S.ziegel = stoff(farbe, 0.92, 0, fuge.mul(-0.007).add(korn.mul(0.0022)).add(h2.mul(0.002)));
  }

  // ---- Kellerboden: grobe Steinplatten mit Kohlenstaub
  {
    const gr = vec2(0.62, 0.44), reihe = floor(p.z.div(gr.y)), q = vec2(p.x.add(fract(reihe.mul(0.5)).mul(gr.x)).add(streu(vec2(reihe, 1.0)).mul(0.1)), p.z);
    const h = streu(zelle(q, gr)), fuge = fugenMaske(q.add(mx_noise_float(p.mul(9)).mul(0.012)), gr, float(0.016));
    const korn = mx_fractal_noise_float(p.mul(18), 3).mul(0.5).add(0.5), staub = smoothstep(-0.15, 0.4, mx_fractal_noise_float(p.mul(0.8).add(6), 4));
    const feucht = smoothstep(0.05, 0.3, mx_fractal_noise_float(p.mul(vec3(0.6, 0, 0.6)).add(21), 3)).mul(fuge.oneMinus());
    let farbe = mix(vec3(0.27, 0.245, 0.21), vec3(0.17, 0.155, 0.14), h).mul(korn.mul(0.5).add(0.7));
    farbe = mix(farbe, vec3(0.07, 0.062, 0.055), max(fuge.mul(0.9), staub.mul(0.65)));
    S.bodenKeller = stoff(farbe.mul(mix(1.0, 0.7, feucht)), mix(0.88, 0.14, feucht.mul(0.8)), 0, fuge.mul(-0.009).add(korn.mul(0.0025).mul(feucht.oneMinus())));
  }

  // ---- Kupferkessel: gehämmert, angelaufen, mit Grünspan-Läufern
  {
    const fleck = mx_fractal_noise_float(p.mul(3.2), 4).mul(0.5).add(0.5);
    const gruen = smoothstep(0.52, 0.8, mx_fractal_noise_float(vec3(p.x.mul(6), p.y.mul(1.1), p.z.mul(6)), 3).mul(0.5).add(0.5));
    const rk = clamp(fleck, 0, 1);
    S.kessel = stoff(mix(mix(vec3(0.78, 0.37, 0.21), vec3(0.24, 0.115, 0.075), rk), vec3(0.13, 0.32, 0.25), gruen.mul(0.75)),
      mix(mix(0.24, 0.5, rk), 0.85, gruen), mix(1.0, 0.15, gruen), mx_noise_float(p.mul(19)).mul(0.0007).add(fleck.mul(0.0015)));
  }

  // ---- Eisen: schwarz mit Rost
  {
    const rost = smoothstep(0.3, 0.95, mx_fractal_noise_float(p.mul(7.5).add(2), 4).mul(0.5).add(0.5)), korn = mx_noise_float(p.mul(70));
    S.eisen = stoff(mix(vec3(0.15, 0.145, 0.14), mix(vec3(0.13, 0.06, 0.034), vec3(0.21, 0.105, 0.05), korn.mul(0.5).add(0.5)), rost.mul(0.8)),
      mix(0.42, 0.9, rost), mix(0.85, 0.05, rost), korn.mul(0.0004).mul(rost.add(0.3)));
  }

  // ---- Brennholz: Rinde außen, Jahresringe an den Schnittflächen (Merkmal „mitte“ = Achse des Scheits)
  {
    const c = attribute('mitte', 'vec3'), d = p.yz.sub(c.yz), r = length(d), h = fract(c.y.mul(91.7).add(c.z.mul(37.3)));
    const ende = smoothstep(0.7, 0.8, abs(normalWorldGeometry.x));
    const ring = sin(r.mul(620).add(mx_noise_float(p.mul(20)).mul(4))).mul(0.5).add(0.5), riss = smoothstep(0.12, 0.0, abs(sin(atan(d.y, d.x).mul(2.5).add(h.mul(6))))).mul(smoothstep(0.0, 0.05, r));
    const holz = mix(vec3(0.42, 0.28, 0.15), vec3(0.25, 0.145, 0.07), ring.mul(0.7)).mul(riss.mul(0.6).oneMinus()).mul(h.mul(0.5).add(0.6));
    const b = mx_fractal_noise_float(vec3(p.x.mul(5), p.y.mul(38), p.z.mul(38)), 3).mul(0.5).add(0.5);
    S.scheit = stoff(mix(mix(vec3(0.075, 0.055, 0.04), vec3(0.25, 0.19, 0.14), b).mul(h.mul(0.6).add(0.7)), holz, ende), 0.9, 0, mix(b.mul(0.006), ring.mul(0.0004), ende));
  }

  // ---- Kohle
  {
    const n = mx_noise_float(p.mul(24)).mul(0.5).add(0.5);
    S.kohle = stoff(vec3(0.022, 0.021, 0.023).mul(n.add(0.6)), mix(0.22, 0.8, n), 0, mx_fractal_noise_float(p.mul(45), 2).mul(0.0025));
  }

  // ---- Oberlicht des Vorraums: staubiges Glas
  {
    const m = new THREE.MeshBasicNodeMaterial();
    const schmutz = mx_fractal_noise_float(p.mul(2.4), 4).mul(0.5).add(0.5);
    m.colorNode = mix(vec3(2.5, 3.0, 3.7), vec3(1.25, 1.35, 1.35), clamp(schmutz, 0, 1)).mul(himmelTon);
    S.glasVor = m;
  }

  return S;
}

// ================================================================= Wasser
// Alle Wasserflächen rechnen direkt die Neigung der Oberfläche (dx, dz), nicht ihre Höhe: das ist glatt und billig.
// Mehrere Wellenzüge laufen durcheinander, ein langsames Verzerren verhindert ein sichtbares Muster.
const ZUEGE = [[0.8, 0.6, 3.1, 0.9, 0.0042], [-0.5, 0.87, 5.3, 1.35, 0.0022], [0.97, -0.26, 8.9, 2.0, 0.00105], [-0.7, -0.71, 14.7, 2.9, 0.00055], [0.2, 0.98, 24.0, 4.2, 0.00026]];
function wellen(q, massstab = 1, staerke = 1) {
  const v = q.mul(massstab).add(mx_noise_vec3(vec3(q.x.mul(0.8), time.mul(0.07), q.y.mul(0.8))).xz.mul(0.5)).toVar();
  let g = vec2(0);
  for (const [x, z, k, s, a] of ZUEGE) g = g.add(vec2(x, z).mul(cos(v.x.mul(x).add(v.y.mul(z)).mul(k).add(time.mul(s))).mul(k * a)));
  return g.add(mx_noise_vec3(vec3(q.x.mul(8), time.mul(0.6), q.y.mul(8))).xz.mul(0.007)).mul(staerke);
}
// Ringe, die von einer Auftreffstelle weglaufen. ab = Lage zur Stelle (Meter)
const ringe = (ab, weit, dicht, tempo, staerke) => { const d = length(ab).max(0.001).toVar(); return ab.div(d).mul(cos(d.mul(dicht).sub(time.mul(tempo))).mul(exp(d.mul(-3.2 / weit))).mul(smoothstep(weit * 1.6, weit * 0.6, d)).mul(staerke)); };
// Schaum: unruhige helle Flecken dicht an der Auftreffstelle
const schaumFleck = (ab, r) => smoothstep(r, r * 0.15, length(ab).add(mx_noise_float(vec3(ab.x.mul(38), time.mul(3.1), ab.y.mul(38))).mul(r * 0.75)));

// neigung = vec2 in Weltrichtung x/z · schaum 0 … 1 · schluck = wie viel Rot/Grün/Blau nach 1 m Wasser übrig ist
function wasserStoff(neigung, schaum, schluck, truebung) {
  const m = new THREE.MeshStandardNodeMaterial(), g = vec2(neigung).toVar();
  const nSicht = cameraViewMatrix.mul(vec4(g.x.negate(), 1, g.y.negate(), 0)).xyz.normalize(), eben = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz;
  m.normalNode = nSicht;
  m.colorNode = vec3(0.62, 0.68, 0.68).mul(schaum); m.roughnessNode = mix(0.04, 0.6, schaum); m.metalnessNode = float(0);
  const weite = cameraFar.sub(cameraNear), hier = linearDepth(), d0 = max(viewportLinearDepth.sub(hier).mul(weite), 0);
  // Brechung: je tiefer das Wasser, desto stärker verschiebt die geneigte Oberfläche den Blick auf den Grund
  const ab = nSicht.sub(eben).xy.mul(vec2(1, -1)).mul(min(d0, 1.3)).mul(0.5).div(positionView.z.negate().max(0.4)), uvB = screenUV.add(ab);
  const dB = linearDepth(viewportDepthTexture(uvB)).sub(hier).mul(weite), gut = dB.greaterThan(0.0);      // nichts von vor dem Wasser hereinziehen
  const dicke = max(gut.select(dB, d0), 0).toVar(), bild = viewportSharedTexture(gut.select(uvB, screenUV)).rgb;
  const durch = vec3(pow(float(schluck[0]), dicke), pow(float(schluck[1]), dicke), pow(float(schluck[2]), dicke)).toVar();
  const f = pow(clamp(dot(normalize(positionView).negate(), normalView)).oneMinus(), 5).mul(0.98).add(0.02);
  m.backdropNode = bild.mul(durch).add(vec3(...truebung).mul(durch.g.oneMinus())).mul(f.oneMinus());
  m.backdropAlphaNode = float(schaum).mul(0.85).oneMinus();
  m.transparent = true; m.depthWrite = false;
  WASSER.push(m);
  return m;
}
export const WASSER = [];          // bekommen von main.js Spiegelungen aus dem Bild und das volle Spiegelbild des Raums

export const EINLAUF = [2.52, 0];
// Becken: Wellen, dazu Ringe und Schaum unter dem Messingrohr, sobald Wasser läuft
export function baueWasser() {
  const p = positionWorld, ab = p.xz.sub(vec2(...EINLAUF)).toVar();
  const nah = ringe(ab, 0.75, 44, 12, 0.17).add(ringe(ab.add(vec2(0.05, -0.03)), 1.7, 19, 7.4, 0.055)).mul(REGLER.fliesst);
  return wasserStoff(wellen(p.xz, 1, REGLER.fliesst.mul(0.5).add(0.9)).add(nah), schaumFleck(ab, 0.15).mul(REGLER.fliesst), [0.55, 0.90, 0.86], [0.012, 0.05, 0.048]);
}
// Brunnen im Vorraum: Ringe und etwas Schaum um die acht Auftreffstellen
export function baueBrunnenWasser(auftreff) {
  const p = positionWorld, q = p.xz.sub(vec2(V.cx, V.cz)).toVar(), w8 = Math.PI / 4;
  const w = floor(atan(q.y, q.x).div(w8)).add(0.5).mul(w8), ab = q.sub(vec2(cos(w), sin(w)).mul(auftreff)).toVar();        // Lage zur nächsten Stelle
  return wasserStoff(wellen(q, 2.2, 1.9).add(ringe(ab, 0.3, 66, 13, 0.36)), schaumFleck(ab, 0.05), [0.42, 0.84, 0.80], [0.003, 0.012, 0.012]);
}
// Wandbecken und Brunnenschalen (Merkmal „mitte“: Lage im Becken x, z und Drehung des Beckens in der Welt)
export function baueBeckenWasser() {
  const l = attribute('mitte', 'vec3'), ab = vec2(abs(l.x).sub(0.11), l.y.add(0.21)).toVar(), seite = vec2(l.x.sign(), 1), c = cos(l.z), s = sin(l.z);
  const g = ringe(ab, 0.2, 88, 14, 0.22).mul(seite).mul(REGLER.fliesst);
  const welt = vec2(c.mul(g.x).sub(s.mul(g.y)), s.mul(g.x).add(c.mul(g.y)));
  return wasserStoff(wellen(positionWorld.xz, 3, 0.45).add(welt), schaumFleck(ab, 0.045).mul(REGLER.fliesst), [0.5, 0.85, 0.8], [0.004, 0.012, 0.012]);
}

// Fallende Wasserstrahlen. Merkmal „mitte“ = (Weg 0 … 1 entlang des Strahls, Kennzahl, Länge in Metern).
// Der Strahl ist durchsichtig, bricht das Bild dahinter und wird nach unten unruhiger, weißer und lückenhaft.
export function baueStrahlWasser() {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), l = attribute('mitte', 'vec3'), s = l.x, kenn = l.y, t = time;
  const lauf = s.mul(l.z), dick = mx_noise_float(vec3(kenn.mul(17), lauf.mul(26).sub(t.mul(17)), t.mul(1.3)));
  const pendel = vec3(sin(lauf.mul(19).sub(t.mul(13)).add(kenn.mul(5))), 0, cos(lauf.mul(16).sub(t.mul(11)).add(kenn.mul(3)))).mul(0.0022).mul(s);
  m.positionNode = positionLocal.add(normalLocal.mul(dick.mul(0.0026).mul(s.mul(0.8).add(0.2)))).add(pendel);
  const n = normalView, rand = pow(clamp(abs(n.z)).oneMinus(), 2).toVar();
  const fetzen = mx_noise_float(vec3(positionWorld.x.mul(120).add(kenn.mul(9)), lauf.mul(34).sub(t.mul(24)), positionWorld.z.mul(120))).toVar();
  const weiss = clamp(smoothstep(0.1, 0.6, fetzen).mul(s.mul(0.55).add(0.16)).add(rand.mul(0.3)).add(pow(s, 4).mul(0.22)).add(0.3), 0, 1);
  m.userData.spiegel = 3.2;                       // Wasser fängt viel Umgebungslicht
  m.colorNode = vec3(0.92, 0.96, 0.98); m.roughnessNode = float(0.12); m.metalnessNode = float(0);
  m.backdropNode = viewportSharedTexture(screenUV.add(n.xy.mul(vec2(0.012, -0.012)))).rgb.mul(vec3(0.93, 0.97, 0.98)).mul(rand.mul(0.5).oneMinus());
  m.backdropAlphaNode = weiss.oneMinus();
  m.opacityNode = mix(0.85, 0.6, s).mul(smoothstep(-0.75, -0.25, fetzen.sub(s.mul(s).mul(0.35))));
  m.transparent = true; m.depthWrite = false;
  return m;
}
