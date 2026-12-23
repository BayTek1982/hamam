// Zusätzliche Oberflächen für die Spieldinge: beschriebenes Papier, roter Lack, Glut, Feuer, Schimmer, Dampf.
import * as THREE from 'three';
import {
  uv, vec2, vec3, float, positionWorld, mix, smoothstep, abs, fract, floor, max, sin, pow, clamp, length, step, time,
  attribute, mx_noise_float, mx_noise_vec3, mx_worley_noise_float, mx_fractal_noise_float, viewportLinearDepth, linearDepth, cameraNear, cameraFar, materialOpacity, hash,
} from 'three/tsl';
import { REGLER } from './regler.js';
import { relief } from '../relief.js';

export { REGLER };

// Farbe nach Hitze: 0 schwarz, dunkelrot, orange, 1 gelbweiß
const GLUTFARBE = (h) => mix(mix(vec3(0.0), vec3(0.26, 0.022, 0.0), smoothstep(0.0, 0.35, h)), mix(vec3(0.80, 0.19, 0.004), vec3(1.9, 0.92, 0.09), smoothstep(0.65, 1.0, h)), smoothstep(0.3, 0.75, h));

export function baueSpielStoffe() {
  const S = {}, p = positionWorld;
  {   // Papier mit Handschrift: Zeilen aus kurzen, wackligen Strichen
    const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), u = uv();
    const zeilen = 13, zy = u.y.mul(zeilen), z = floor(zy), f = fract(zy).sub(0.5);
    const wellen = sin(u.x.mul(150).add(z.mul(9))).mul(0.16).add(sin(u.x.mul(67).add(z.mul(4))).mul(0.14));
    const wort = step(0.36, mx_noise_float(vec2(u.x.mul(13).add(z.mul(7.7)), z.mul(3.1))).mul(0.5).add(0.68));
    const ende = step(u.x, hash(z.add(3)).mul(0.22).add(0.7)), rand = step(0.1, u.x).mul(step(0.09, u.y)).mul(step(u.y, 0.92));
    const tinte = smoothstep(0.17, 0.05, abs(f.sub(wellen))).mul(wort).mul(ende).mul(rand);
    const alt = mx_fractal_noise_float(vec3(u.mul(4), 2), 3).mul(0.5).add(0.5), kante = smoothstep(0.42, 0.52, max(abs(u.x.sub(0.5)), abs(u.y.sub(0.5))));
    const grund = mix(vec3(0.80, 0.72, 0.55), vec3(0.60, 0.48, 0.31), clamp(alt.mul(0.6).add(kante.mul(0.5)), 0, 1));
    m.colorNode = mix(grund, vec3(0.05, 0.045, 0.09), tinte.mul(0.8));
    m.roughnessNode = float(0.95); m.metalnessNode = float(0);
    S.papier = m;
  }
  {   // roter, abgegriffener Lack auf Eisen (Handrad, Zündholzschachtel)
    const m = new THREE.MeshStandardNodeMaterial(), ab = smoothstep(0.28, 0.42, mx_fractal_noise_float(p.mul(26), 3));
    m.colorNode = mix(vec3(0.46, 0.035, 0.022), vec3(0.11, 0.09, 0.08), ab); m.roughnessNode = mix(0.34, 0.75, ab); m.metalnessNode = ab.mul(0.6);
    S.lack = m;
  }
  {   // Glutbett: dunkle Kohlestücke, zwischen denen es glüht. Die Hitze wandert langsam und pulsiert.
    const m = new THREE.MeshStandardNodeMaterial();
    const zug = mx_noise_vec3(p.mul(9)).mul(0.25), stueck = mx_worley_noise_float(p.mul(19).add(zug)).toVar();          // 0 in der Mitte eines Stücks, groß am Rand
    const hitze = mx_noise_float(vec3(p.x.mul(5), time.mul(0.32), p.z.mul(5))).mul(0.5).add(mx_noise_float(vec3(p.x.mul(16), time.mul(0.9), p.z.mul(16))).mul(0.3)).add(0.55).toVar();
    const glueh = clamp(smoothstep(0.25, 0.8, stueck).mul(hitze.mul(1.25)).add(hitze.sub(0.72).mul(0.7)), 0, 1).mul(REGLER.glut).mul(sin(time.mul(1.7)).mul(0.07).add(0.93)).toVar();
    m.colorNode = mix(vec3(0.03, 0.028, 0.028), vec3(0.08, 0.075, 0.07), smoothstep(0.35, 0.1, stueck).mul(smoothstep(0.2, 0.6, mx_noise_float(p.mul(40)).mul(0.5).add(0.5))).mul(REGLER.glut).mul(0.5)); // helle Asche
    m.roughnessNode = float(0.95); m.metalnessNode = float(0);
    m.normalNode = relief(stueck.mul(-0.014));
    m.emissiveNode = GLUTFARBE(glueh);
    S.glut = m;
  }
  {   // brennende Scheite: verkohlte Rinde mit glühenden Rissen (kalt sieht man das Holz)
    const m = new THREE.MeshStandardNodeMaterial(), l = p.sub(attribute('mitte', 'vec3'));
    const riss = mx_worley_noise_float(vec3(p.x.mul(13), p.y.mul(30), p.z.mul(30)).add(mx_noise_vec3(p.mul(12)).mul(0.3))).toVar(), b = mx_fractal_noise_float(vec3(p.x.mul(5), p.y.mul(38), p.z.mul(38)), 2).mul(0.5).add(0.5);
    const kohle = smoothstep(0.05, 0.6, REGLER.glut), hitze = mx_noise_float(vec3(p.x.mul(6), p.y.mul(6).sub(time.mul(0.5)), p.z.mul(6))).mul(0.5).add(0.5);
    m.colorNode = mix(mix(vec3(0.075, 0.055, 0.04), vec3(0.25, 0.19, 0.14), b), vec3(0.018, 0.016, 0.016).mul(b.add(0.6)), kohle);
    m.roughnessNode = float(0.92); m.metalnessNode = float(0); m.normalNode = relief(b.mul(0.004).sub(smoothstep(0.35, 0.7, riss).mul(0.006).mul(kohle)));
    const unten = smoothstep(0.05, -0.06, l.y);                                                                                // von unten glüht es stärker
    m.emissiveNode = GLUTFARBE(clamp(smoothstep(0.5, 0.9, riss).mul(hitze.mul(0.9).add(0.15)).add(unten.mul(hitze).mul(0.4)), 0, 1).mul(kohle).mul(0.85));
    S.brandholz = m;
  }
  {   // Flammen auf stehenden Flächen; uv.x quer, uv.y nach oben. Merkmal „kenn“ macht jede Fläche anders.
    const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), u = uv(), t = time, v = attribute('kenn', 'float').mul(7.3);
    const x = u.x.sub(0.5).mul(2), y = u.y;
    const zug = mx_noise_vec3(vec3(u.x.mul(2.6).add(v), y.mul(1.5).sub(t.mul(1.35)), t.mul(0.35).add(v))).toVar();                     // großes Schlängeln
    const zunge = mx_noise_float(vec3(u.x.mul(6.5).add(zug.x.mul(1.3)).add(v.mul(2)), y.mul(2.6).sub(t.mul(2.7)), t.mul(0.7))).toVar();       // einzelne Zungen
    const hoehe = mx_noise_float(vec2(u.x.mul(3.1).add(v), t.mul(0.9))).mul(0.42).add(0.86).mul(REGLER.glut.mul(0.75).add(0.25));
    const schmal = smoothstep(1.0, 0.35, abs(x.add(zug.y.mul(0.5).mul(y))).add(y.mul(0.28)));
    const hitze = clamp(y.div(hoehe).oneMinus().mul(1.15).add(zug.z.mul(0.55)).add(zunge.mul(0.55)), 0, 1).mul(schmal).mul(smoothstep(0, 0.05, y)).toVar();
    m.colorNode = mix(mix(vec3(0.42, 0.045, 0.0), vec3(1.25, 0.38, 0.012), smoothstep(0.08, 0.42, hitze)), vec3(2.6, 1.55, 0.24), smoothstep(0.45, 0.95, hitze));
    m.opacityNode = smoothstep(0.05, 0.5, hitze).mul(0.95).mul(smoothstep(0, 0.2, REGLER.glut));
    S.feuer = m;
  }
  {   // kleiner Schimmer an Dingen, die man nehmen kann
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), q = uv().sub(0.5).mul(2);
    const r = length(q), kreuz = smoothstep(0.045, 0.0, abs(q.x)).mul(smoothstep(0.9, 0.0, abs(q.y))).add(smoothstep(0.045, 0.0, abs(q.y)).mul(smoothstep(0.9, 0.0, abs(q.x))));
    m.colorNode = vec3(1.6, 1.15, 0.6).mul(smoothstep(0.5, 0.0, r).pow(2).mul(0.55).add(kreuz.mul(0.7))).mul(materialOpacity);
    S.schimmer = m;
  }
  {   // Dampfschwaden über dem Becken; laufen weich aus, wo etwas dahinter steht
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }), u = uv(), q = u.sub(0.5).mul(2);
    const n = mx_fractal_noise_float(vec3(u.mul(2.3).add(p.xz.mul(0.35)), time.mul(0.13)).sub(vec3(0, time.mul(0.16), 0)), 3).mul(0.5).add(0.5);
    const weich = smoothstep(0, 0.9, viewportLinearDepth.sub(linearDepth()).mul(cameraFar.sub(cameraNear)));
    const nah = smoothstep(0.6, 2.4, linearDepth().mul(cameraFar.sub(cameraNear)));
    m.colorNode = vec3(0.42, 0.40, 0.37);
    m.opacityNode = smoothstep(0.3, 0.85, n).mul(smoothstep(1.0, 0.15, length(q))).mul(weich).mul(nah).mul(REGLER.dampf).mul(materialOpacity).mul(0.34);
    S.schwaden = m;
  }
  return S;
}
