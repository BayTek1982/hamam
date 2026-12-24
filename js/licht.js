// Das gebackene Licht im Spiel: liest daten/licht.bin, gibt jeder festen Fläche ihren Ort in der Lichtkarte und
// mischt die Schichten (Tag, Laternen, Feuer …) nach dem Spielstand. Bewegliche Dinge fragen das Sondengitter.
import * as THREE from 'three';
import { LightingNode, PhysicalLightingModel } from 'three/webgpu';
import {
  attribute, varying, vec3, uniform, texture, texture3D, positionWorld, positionViewDirection, normalView, normalWorld, normalWorldGeometry, cameraWorldMatrix, roughness, pmremTexture,
  max, min, clamp, dot, mix, smoothstep, pow4, luminance,
} from 'three/tsl';
import { ladeLicht, liesReihe, entpackeEbene, vonLog, rgb9e5, ortImFeld } from './lichtkarte.js';

const L8 = 1 / 20;
export async function ladeRaumlicht(adresse, { grob = false } = {}) {
  const { kopf, stueck } = await ladeLicht(adresse); if (kopf.v !== 2) throw new Error('Die Lichtdatei hat ein altes Format. Neu backen!');
  const raeume = {}, log = new Float32Array(4096); for (let i = 0; i < 4096; i++) log[i] = vonLog(i);
  const farb = new Float32Array(256); for (let i = 0; i < 256; i++) farb[i] = 2 ** ((i - 128) * L8);
  for (const n in kopf.raeume) {
    const o = kopf.raeume[n], { b, h } = o, lagen = {};
    for (const l in o.lagen) {
      const q = o.lagen[l]; let t;
      if (q.art === 'farbe') {
        const y = entpackeEbene(stueck(q.hell), b, h), r = entpackeEbene(stueck(q.rot), b, h), bl = entpackeEbene(stueck(q.blau), b, h), d = new Uint32Array(b * h);
        for (let i = 0; i < d.length; i++) { const w = log[y[i]]; if (w) d[i] = rgb9e5(w * farb[r[i] + 128], w, w * farb[bl[i] + 128]); }
        t = new THREE.DataTexture(d, b, h, THREE.RGBFormat, THREE.UnsignedInt5999Type);
      } else {
        const d = new Uint16Array(b * h * 4), half = new Uint16Array(4096); for (let i = 0; i < 4096; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(6e4, log[i]));
        q.e.forEach((e, k) => { const y = entpackeEbene(stueck(e), b, h); for (let i = 0; i < y.length; i++) d[i * 4 + k] = half[y[i]]; });
        t = new THREE.DataTexture(d, b, h, THREE.RGBAFormat, THREE.HalfFloatType);
      }
      t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; t.name = `licht-${n}-${l}`; lagen[l] = t;
    }
    raeume[n] = new Raumlicht(n, o, stueck, lagen);
  }
  return raeume;
}

export const LATERNENFARBE = [1.0, 0.55, 0.22];
class Raumlicht {
  constructor(name, o, stueck, lagen) {
    Object.assign(this, { name, o, stueck, lagen, felder: stueck(o.felder) });
    // Stärke je Schicht; main.js und das Spiel verstellen sie
    this.staerke = { tag: uniform(new THREE.Color(1, 1, 1)), lampe: uniform(1), feuer: uniform(0), spalt: uniform(0), k4: uniform(new THREE.Vector4(0, 0, 0, 0)) };
    const s = o.sonden, n = s.zahl[0] * s.zahl[1] * s.zahl[2], mach = () => { const t = new THREE.Data3DTexture(new Uint16Array(n * 4), ...s.zahl); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
    this.sonden = { n, zahl: s.zahl, a: s.a, b: s.b, richtung: mach(), farbe: mach(), werte: { tag: stueck(s.tag), lampe: s.lampe && stueck(s.lampe), feuer: s.feuer && stueck(s.feuer), k4: s.k4 && s.k4.map(stueck) } };
    this.bezug = uniform(1); this.global = uniform(1); this.mische(true);
    this.spiegel = null; this.kasten = null; this.spiegelKnoten = []; this.vorrat = {};
  }
  // Spiegelbild des Raums austauschen; bezug = Helligkeit am Ort der Aufnahme
  setzeSpiegel(t) { this.spiegel = t; for (const k of this.spiegelKnoten) k.value = t; }
  aufnahme() { this.mische(true); this.mittel0 = this.mittel; this.global.value = 1; this.bezug.value = this.hellBei(...this.kasten.ort); }
  hellBei(x, y, z) { const { a, b, zahl: n, richtung } = this.sonden, i = [x, y, z].map((v, k) => Math.round(Math.max(0, Math.min(1, (v - a[k]) / (b[k] - a[k]))) * (n[k] - 1))); return THREE.DataUtils.fromHalfFloat(richtung.image.data[((i[2] * n[1] + i[1]) * n[0] + i[0]) * 4 + 3]); }
  // art: 'karte' (Fläche), 'ecke' (Kleinteile), 'beide', 'frei' (bewegliche Dinge)
  knoten(art, spiegel, nass) { const k = art + '/' + spiegel; if (nass) return new RaumlichtKnoten(this, art, spiegel, nass); return this.vorrat[k] ||= new RaumlichtKnoten(this, art, spiegel, null); }
  artVon(stoff) { const s = this.o.stoffe[stoff]; return !s.ecken ? 'karte' : s.ecken === s.n * 3 ? 'ecke' : 'beide'; }
  // Orte in der Lichtkarte für ein Netz (gleiche Dreiecke wie beim Backen). false, wenn die Form nicht passt
  gibOrte(stoff, geo) {
    const s = this.o.stoffe[stoff], p = geo.getAttribute('position'); if (!s || s.n * 3 !== p.count) return false;
    const feld = liesReihe(this.stueck(s.feld), s.n), e = s.eck ? liesReihe(this.stueck(s.eck), s.ecken) : null, L = new Float32Array(p.count * 3), a = p.array, aus = [0, 0], { b, h, punktY } = this.o; let f = 0, m = -1, q = 0;
    for (let t = 0; t < s.n; t++) {
      f += feld[t];
      for (let k = 0; k < 3; k++) {
        const i = t * 3 + k;
        if (f >= 0) { ortImFeld(this.felder, f * 9, a[i * 3], a[i * 3 + 1], a[i * 3 + 2], aus); L[i * 3] = aus[0] / b; L[i * 3 + 1] = aus[1] / h; }
        else if (f === -2) { const w = m - e[q++]; if (w > m) m = w; L[i * 3] = (w % b + 0.5) / b; L[i * 3 + 1] = (punktY + Math.floor(w / b) + 0.5) / h; L[i * 3 + 2] = 1; }
      }
    }
    geo.setAttribute('licht', new THREE.BufferAttribute(L, 3)); return true;
  }
  // Sonden nach dem Spielstand neu mischen (wenige Tausend Zahlen, geht nebenbei)
  mische(immer = false) {
    const S = this.staerke, k = [S.tag.value.r, S.tag.value.g, S.tag.value.b, S.lampe.value, S.feuer.value, S.k4.value.x, S.k4.value.y, S.k4.value.z, S.k4.value.w];
    if (!immer && this._alt && k.every((v, i) => Math.abs(v - this._alt[i]) < 0.012)) return; this._alt = k;
    const { n, werte: W, richtung, farbe } = this.sonden, R = richtung.image.data, F = farbe.image.data, H = THREE.DataUtils.toHalfFloat, tl = k[0] * 0.3 + k[1] * 0.6 + k[2] * 0.1, LF = LATERNENFARBE, ll = 0.3 * LF[0] + 0.6 * LF[1] + 0.1 * LF[2];
    let summe = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 6, T = W.tag; let r = T[o] * k[0], g = T[o + 1] * k[1], b = T[o + 2] * k[2], x = T[o + 3] * tl, y = T[o + 4] * tl, z = T[o + 5] * tl;
      if (W.lampe && k[3]) { const L = W.lampe, w = k[3]; r += L[o] * w; g += L[o + 1] * w; b += L[o + 2] * w; x += L[o + 3] * w; y += L[o + 4] * w; z += L[o + 5] * w; }
      if (W.feuer && k[4]) { const L = W.feuer, w = k[4]; r += L[o] * w; g += L[o + 1] * w; b += L[o + 2] * w; x += L[o + 3] * w; y += L[o + 4] * w; z += L[o + 5] * w; }
      if (W.k4) for (let j = 0; j < 4; j++) { const w = k[5 + j]; if (!w) continue; const L = W.k4[j], c = i * 4; r += L[c] * w * LF[0]; g += L[c] * w * LF[1]; b += L[c] * w * LF[2]; x += L[c + 1] * w * ll; y += L[c + 2] * w * ll; z += L[c + 3] * w * ll; }
      const hell = 0.3 * r + 0.6 * g + 0.1 * b, q = i * 4, t = 1 / Math.max(hell, 1e-4); summe += hell;
      R[q] = H(x * t); R[q + 1] = H(y * t); R[q + 2] = H(z * t); R[q + 3] = H(hell); F[q] = H(r); F[q + 1] = H(g); F[q + 2] = H(b); F[q + 3] = H(1);
    }
    this.mittel = summe / n; richtung.needsUpdate = true; farbe.needsUpdate = true; if (this.mittel0) this.global.value = this.mittel / this.mittel0;
  }
  sondenOrt(p = positionWorld) { const { a, b, zahl: z } = this.sonden, g = [0, 1, 2].map((i) => (z[i] - 1) / z[i] / (b[i] - a[i])); return clamp(p.sub(vec3(...a)).mul(vec3(...g)).add(vec3(0.5 / z[0], 0.5 / z[1], 0.5 / z[2])), 0, 1); }
  // Summe der Schichten an einem Ort der Karte
  karte(uv) {
    const S = this.staerke, L = this.lagen; let e = texture(L.tag, uv).level(0).rgb.mul(S.tag);
    if (L.lampe) e = e.add(texture(L.lampe, uv).level(0).rgb.mul(S.lampe));
    if (L.feuer) e = e.add(texture(L.feuer, uv).level(0).rgb.mul(S.feuer));
    if (L.spalt) e = e.add(texture(L.spalt, uv).level(0).rgb.mul(S.spalt));
    if (L.k4) e = e.add(vec3(...LATERNENFARBE).mul(dot(texture(L.k4, uv).level(0), S.k4)));
    return e;
  }
}

// Ein Knoten für alles, was nicht direkt von Sonne und Lampen kommt: Streulicht aus der Karte oder dem Sondengitter und
// das Spiegelbild des Raums, richtig herum verschoben (Kasten) und so abgedunkelt wie die Stelle selbst.
class RaumlichtKnoten extends LightingNode {
  static get type() { return 'RaumlichtKnoten'; }
  constructor(raum, art, spiegelStaerke, nass) { super(); Object.assign(this, { raum, art, spiegelStaerke, nass }); }
  setup(builder) {
    const R = this.raum, n = normalWorld, C = builder.context, sd = texture3D(R.sonden.richtung, R.sondenOrt()).level(0).toVar(); let E;
    if (this.art !== 'frei') {
      const l = attribute('licht', 'vec3'), ecke = this.art === 'karte' ? null : varying(R.karte(l.xy)), karte = this.art === 'ecke' ? null : R.karte(l.xy);
      E = (!ecke ? karte : !karte ? ecke : mix(karte, ecke, smoothstep(0.4, 0.6, l.z))).toVar();
      // Unebenheiten: Die Karte kennt nur die glatte Fläche, das Gitter weiß, woher das meiste Licht kommt
      // (gleiche Untergrenze für beide, sonst wird glatter Boden neben hellen Sonnenflecken fälschlich dunkel)
      const g = dot(sd.xyz, normalWorldGeometry).add(1).max(0.3), f = dot(sd.xyz, n).add(1).max(0.3); E.mulAssign(clamp(f.div(g), 0.35, 1.8));
    } else E = texture3D(R.sonden.farbe, R.sondenOrt()).level(0).rgb.mul(dot(sd.xyz, n).add(1).max(0.12)).toVar();
    if (R.name === 'keller') E.addAssign(vec3(0.0105, 0.0078, 0.0062).mul(R.staerke.lampe));       // Staub und Ruß in der Luft: ganz schwarz wird es im Keller nirgends
    C.irradiance.addAssign(E);
    if (!R.spiegel || !this.spiegelStaerke) return;
    let r = positionViewDirection.negate().reflect(normalView); r = pow4(roughness).mix(r, normalView).normalize().transformDirection(cameraWorldMatrix).toVar();
    const K = R.kasten, p = positionWorld, t1 = vec3(...K.b).sub(p).div(r), t2 = vec3(...K.a).sub(p).div(r), t = max(t1, t2), weg = min(min(t.x, t.y), t.z).max(0.05);
    const zum = p.add(r.mul(weg)).sub(vec3(...K.ort)), ort = mix(zum.normalize(), r, smoothstep(0.35, 0.8, roughness));
    const hier = luminance(E).div(R.bezug), dunkel = clamp(mix(R.global, hier, smoothstep(0.02, 0.45, roughness).mul(0.75).add(0.2)), 0.02, 2.5);
    const bild = pmremTexture(R.spiegel, ort, roughness); R.spiegelKnoten.push(bild);
    let rad = bild.rgb.mul(dunkel).mul(this.spiegelStaerke);
    if (this.nass) { const s = this.nass.toVar(); rad = mix(rad, s.rgb, s.a); }       // nasse Stellen: was im Bild zu sehen ist, spiegelt sich genau
    C.radiance.addAssign(rad);
  }
}


// Laternen liegen schon in der Karte: Sie geben hier nur noch den Glanz auf nassem Stein und Metall
class LichtModell extends PhysicalLightingModel {
  direct(ein, bau) {
    const l = ein.lightNode && ein.lightNode.light;
    if (l && l.userData.nurGlanz) super.direct({ ...ein, reflectedLight: { directDiffuse: vec3().toVar(), directSpecular: ein.reflectedLight.directSpecular } }, bau); else super.direct(ein, bau);
  }
}
export function mitRaumlicht(m, knoten) { m.lightMapNode = knoten; m.setupLightMap = () => m.lightMapNode; m.setupLightingModel = () => new LichtModell(); m.envMap = null; return m; }
