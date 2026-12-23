// Alle Geräusche, im Code erzeugt (Web Audio, keine Tondateien). Die Klasse arbeitet mit jedem
// AudioContext, auch mit einem OfflineAudioContext – so lässt sich jeder Klang ohne Lautsprecher messen.
import { V, W, K, M } from '../masse.js';
import { GERAEUSCHE } from './texte.js';

const zuf = (a = 0, b = 1) => a + Math.random() * (b - a);
// Nachhall je Raum: Länge (s), Dämpfung der Höhen, Anteil, frühe Rückwürfe
export const HALL = {
  vorraum: { lang: 1.7, dumpf: 3800, anteil: 0.28, frueh: 0.022 },
  warmraum: { lang: 1.5, dumpf: 4600, anteil: 0.38, frueh: 0.012 },
  kuppelraum: { lang: 4.2, dumpf: 3400, anteil: 0.55, frueh: 0.026 },
  keller: { lang: 0.9, dumpf: 1900, anteil: 0.24, frueh: 0.009 },
};
// Raumton: tiefes Rauschen, je Raum anders gefiltert
const RAUMTON = { vorraum: [420, 0.016], warmraum: [260, 0.018], kuppelraum: [190, 0.026], keller: [120, 0.034] };
const TROPFEN = { vorraum: [9, 18], warmraum: [2.5, 7], kuppelraum: [1.6, 5], keller: [4, 11] };
const OX = (K.ofen.x0 + K.ofen.x1) / 2;
// Dauergeräusche mit festem Ort: [x, y, z], Lautstärke, Abstand, ab dem es leiser wird
const QUELLEN = {
  brunnen: { ort: [V.cx, 0.9, V.cz], laut: 0.5, nah: 1.6, raum: 'vorraum' },
  feuer: { ort: [OX, K.boden + 0.6, K.ofen.z1], laut: 0.95, nah: 1.1, raum: 'keller' },
  kessel: { ort: [OX, K.boden + 1.7, -17], laut: 0.085, nah: 2.2, raum: 'keller' },
  hahnWarm: { ort: [W.x0 + 0.5, 0.8, 0], laut: 0.2, nah: 1, raum: 'warmraum' },
  hahnWarm2: { ort: [-10.65, 1, W.z1 - 0.4], laut: 0.2, nah: 1, raum: 'warmraum' },
  becken: { ort: [2.5, 0.2, 0], laut: 0.5, nah: 2, raum: 'kuppelraum' },
  rohre: { ort: [K.x1 - 0.2, -1.6, -13], laut: 0.16, nah: 1.4, raum: 'keller' },
};

export class Ton {
  constructor(ctx, { ziel = null, untertitel = () => {} } = {}) {
    this.ctx = ctx; this.untertitel = untertitel; this.raum = null; this.naechsterTropfen = 0; this.quellen = {}; this.zuletzt = {};
    const deckel = ctx.createDynamicsCompressor(); deckel.threshold.value = -10; deckel.ratio.value = 8; deckel.attack.value = 0.004; deckel.release.value = 0.2;
    this.haupt = ctx.createGain(); this.haupt.gain.value = 0.8; this.haupt.connect(deckel); deckel.connect(ziel || ctx.destination);
    this.trocken = ctx.createGain(); this.trocken.connect(this.haupt);
    this.rausch = this.puffer(4, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
    this.braun = this.puffer(5, (d) => { let b = 0; for (let i = 0; i < d.length; i++) { b = (b + (Math.random() * 2 - 1) * 0.02) / 1.02; d[i] = b * 3.5; } return naht(d, ctx.sampleRate * 0.2); });
    this.hall = {}; this.boden = {};
    for (const r in HALL) {
      const ein = ctx.createGain(), k = ctx.createConvolver(), aus = ctx.createGain(); ein.gain.value = 0; aus.gain.value = HALL[r].anteil;
      k.buffer = this.impuls(HALL[r]); this.trocken.connect(ein); ein.connect(k); k.connect(aus); aus.connect(this.haupt); this.hall[r] = ein;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = this.braun; s.loop = true; s.loopEnd = this.braun.duration - this.braun.naht; f.type = 'lowpass'; f.frequency.value = RAUMTON[r][0]; g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(this.haupt); s.start(0, zuf(0, 3)); this.boden[r] = g;
    }
  }
  get t() { return this.ctx.currentTime; }
  puffer(sek, f, kanaele = 1) { const sr = this.ctx.sampleRate, b = this.ctx.createBuffer(kanaele, Math.round(sek * sr), sr); for (let k = 0; k < kanaele; k++) b.naht = (f(b.getChannelData(k), k, sr) || 0) / sr; return b; }
  // Impulsantwort eines Raums: frühe Rückwürfe, dann dichter Nachhall, der nach und nach dumpfer wird
  impuls(h) {
    return this.puffer(h.lang * 1.15, (d, k, sr) => {
      let tief = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr, a = Math.pow(10, -3 * t / h.lang) * Math.min(1, t / (h.frueh * 1.6)), g = Math.exp(-2 * Math.PI * h.dumpf * Math.pow(0.25, t / h.lang) / sr);
        tief = tief * g + (Math.random() * 2 - 1) * (1 - g); d[i] = tief * a * 1.6;
      }
      for (let n = 1; n < 7; n++) { const i = Math.round((h.frueh * n * (1 + 0.21 * Math.sin(n * 2.3 + k * 1.7))) * sr); if (i < d.length) d[i] += 0.5 * Math.pow(0.72, n) * (n % 2 ? 1 : -1); }
      let e = 0; for (let i = 0; i < d.length; i++) e += d[i] * d[i]; e = 1 / Math.sqrt(e); for (let i = 0; i < d.length; i++) d[i] *= e;      // gleiche Lautheit für alle Räume
    }, 2);
  }
  // ---- Bausteine
  huelle(g, t, spitze, an, ab) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, spitze), t + an); g.gain.exponentialRampToValueAtTime(0.0001, t + an + ab); }
  nach(pan = 0) { if (!pan) return this.trocken; const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(this.trocken); return p; }
  sinus(t, f0, f1, dauer, laut, { an = 0.003, art = 'sine', pan = 0 } = {}) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = art; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dauer);
    this.huelle(g, t, laut, an, dauer); o.connect(g); g.connect(this.nach(pan)); o.start(t); o.stop(t + an + dauer + 0.05);
  }
  zisch(t, dauer, laut, { f0 = 1000, f1 = f0, q = 1, an = 0.003, art = 'bandpass', pan = 0 } = {}) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); s.buffer = this.rausch; s.loop = true; f.type = art; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + an + dauer); this.huelle(g, t, laut, an, dauer);
    s.connect(f); f.connect(g); g.connect(this.nach(pan)); s.start(t, zuf(0, 3)); s.stop(t + an + dauer + 0.05);
  }
  metall(t, grund, laut, dauer, pan = 0) { for (const [v, a] of [[1, 1], [2.76, 0.6], [5.4, 0.35], [8.93, 0.18]]) if (grund * v < 16000) this.sinus(t, grund * v, grund * v * 0.998, dauer / Math.sqrt(v), laut * a, { an: 0.001, pan }); }
  // Knarren und Quietschen: ein Haften und Rutschen, viele kurze Stöße durch enge Filter
  knarr(t, dauer, { stoesse0 = 25, stoesse1 = 60, filter = [420, 980, 1750], laut = 0.4, q = 12 }) {
    const b = this.puffer(dauer, (d, k, sr) => { let ph = 0, naechst = 1; for (let i = 0; i < d.length; i++) { const u = i / d.length, r = stoesse0 + (stoesse1 - stoesse0) * Math.sin(u * Math.PI) ** 2 * (0.75 + 0.25 * Math.sin(u * 23)); ph += r / sr; if (ph >= naechst) { d[i] = 0.7 + Math.random() * 0.3; naechst += 0.8 + Math.random() * 0.4; } } });
    for (const [i, f] of filter.entries()) {
      const s = this.ctx.createBufferSource(), bp = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); s.buffer = b; bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f, t); bp.frequency.linearRampToValueAtTime(f * 1.13, t + dauer * 0.5); bp.frequency.linearRampToValueAtTime(f * 0.94, t + dauer);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(laut * 9 / (1 + i * 0.7), t + dauer * 0.12); g.gain.setValueAtTime(laut * 9 / (1 + i * 0.7), t + dauer * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + dauer);
      s.connect(bp); bp.connect(g); g.connect(this.trocken); s.start(t);
    }
  }
  // gezupfte Saite (Karplus-Strong)
  saite(t, f, laut, dauer = 2.6) {
    const b = this.puffer(dauer, (d, k, sr) => { const n = Math.round(sr / f), r = new Float32Array(n); for (let i = 0; i < n; i++) r[i] = Math.random() * 2 - 1; for (let i = 1; i < n; i++) r[i] = r[i] * 0.45 + r[i - 1] * 0.55; for (let i = 0; i < d.length; i++) { const j = i % n; d[i] = r[j] * Math.min(1, (d.length - i) / 2000); r[j] = (r[j] + r[(j + 1) % n]) * 0.4985; } });
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = laut; s.connect(g); g.connect(this.trocken); s.start(t);
  }

  // ---- einzelne Geräusche
  spiele(name, ab = 0) {
    const t = this.t + 0.01 + ab, k = KLAENGE[name]; if (!k) throw new Error('Klang fehlt: ' + name);
    k(this, t); this.sage(name);
  }
  sage(name, pause = 0) { if (!GERAEUSCHE[name]) return; const j = this.t; if (pause && this.zuletzt[name] !== undefined && j - this.zuletzt[name] < pause) return; this.zuletzt[name] = j; this.untertitel(GERAEUSCHE[name]); }
  schritt(art, schnell = false, nass = 0) {
    const t = this.t + 0.005, l = schnell ? 2.7 : 2.1, p = zuf(-0.12, 0.12), v = zuf(0.88, 1.12);
    if (art === 'holz') { this.sinus(t, 150 * v, 70, 0.11, 0.3 * l, { pan: p }); this.zisch(t, 0.05, 0.13 * l, { f0: 620 * v, q: 1.4, pan: p }); this.sinus(t + 0.012, 310 * v, 240, 0.06, 0.07 * l, { pan: p }); }
    else if (art === 'ziegel') { this.sinus(t, 95 * v, 55, 0.08, 0.2 * l, { pan: p }); this.zisch(t, 0.09, 0.16 * l, { f0: 1500 * v, f1: 700, q: 0.7, pan: p }); this.zisch(t + 0.035, 0.07, 0.06 * l, { f0: 3600 * v, q: 0.8, pan: p }); }
    else { this.sinus(t, 120 * v, 62, 0.06, 0.18 * l, { pan: p }); this.zisch(t, 0.03, 0.17 * l, { f0: 2300 * v, q: 1.1, pan: p }); this.zisch(t + 0.06, 0.045, 0.05 * l, { f0: 3000 * v, q: 1, pan: p }); }
    if (nass) this.zisch(t + 0.01, 0.13, 0.09 * nass * l, { f0: 1300 * v, f1: 3400, q: 1.6, an: 0.02, pan: p });
  }
  tropfen(pan = zuf(-0.8, 0.8), laut = zuf(0.05, 0.15)) { const t = this.t + 0.01, f = zuf(620, 1500); this.sinus(t, f, f * zuf(1.5, 2.2), 0.05, laut, { an: 0.002, pan }); this.sinus(t + 0.045, f * 1.3, f * 1.9, 0.07, laut * 0.45, { pan }); this.zisch(t, 0.012, laut * 0.5, { f0: 4200, pan }); }

  // ---- Dauergeräusche an festen Orten
  dauer(name, an, blende = 2) {
    if (an && !this.quellen[name]) {
      const Q = QUELLEN[name], g = this.ctx.createGain(), p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = Q.nah; p.rolloffFactor = 1.5; p.positionX.value = Q.ort[0]; p.positionY.value = Q.ort[1]; p.positionZ.value = Q.ort[2];
      g.gain.value = 0.0001; g.connect(p); const wand = this.ctx.createGain(); wand.gain.value = 1; p.connect(wand); wand.connect(this.trocken); const stop = DAUER[name.replace(/2$/, '')](this, g); this.quellen[name] = { g, wand, stop, Q };
      g.gain.setTargetAtTime(Q.laut, this.t, Math.max(0.05, blende / 3));
    } else if (!an && this.quellen[name]) { const q = this.quellen[name]; delete this.quellen[name]; q.g.gain.setTargetAtTime(0, this.t, 0.3); setTimeout(() => { for (const s of q.stop) try { s.stop(); } catch { /* läuft nicht mehr */ } q.wand.disconnect(); }, 1500); }
  }
  schleife(b, ziel, { rate = 1, laut = 1 } = {}) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.loop = true; if (b.naht) s.loopEnd = b.duration - b.naht; s.playbackRate.value = rate; g.gain.value = laut; s.connect(g); g.connect(ziel); s.start(0, zuf(0, b.duration * 0.9)); return s; }
  // plätscherndes Wasser: Rauschen plus sehr viele kleine Blasentöne
  wasserPuffer(blasen, tief) {
    return this.puffer(5, (d, k, sr) => {
      let a = 0, b = 0; const grenze = Math.exp(-2 * Math.PI * (tief ? 900 : 2600) / sr);
      for (let i = 0; i < d.length; i++) { const r = Math.random() * 2 - 1; a = a * grenze + r * (1 - grenze); b = b * 0.985 + a * 0.015; d[i] = (a - b) * (tief ? 0.75 : 0.32); }
      for (let n = 0; n < blasen * 5; n++) { const i0 = Math.floor(Math.random() * d.length), f = tief ? zuf(180, 900) : zuf(500, 2600), l = Math.floor(zuf(0.012, 0.05) * sr), v = zuf(0.02, 0.13), st = zuf(0.2, 1.1); let ph = 0; for (let i = 0; i < l; i++) { ph += 2 * Math.PI * f * (1 + st * i / l) / sr; d[(i0 + i) % d.length] += Math.sin(ph) * v * Math.min(1, i / 40) * Math.exp(-4.5 * i / l); } }
      return naht(d, sr * 0.15);
    });
  }
  // ---- jedes Bild: Ohr mitführen, Hall und Raumton des Raums einblenden, Tropfen
  bild(ort, kursGrad, raum) {
    const t = this.t, L = this.ctx.listener, k = kursGrad * Math.PI / 180, fx = -Math.sin(k), fz = -Math.cos(k);
    if (L.positionX) { L.positionX.setTargetAtTime(ort[0], t, 0.03); L.positionY.setTargetAtTime(ort[1], t, 0.03); L.positionZ.setTargetAtTime(ort[2], t, 0.03); L.forwardX.setTargetAtTime(fx, t, 0.03); L.forwardY.setTargetAtTime(0, t, 0.03); L.forwardZ.setTargetAtTime(fz, t, 0.03); L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else { L.setPosition(...ort); L.setOrientation(fx, 0, fz, 0, 1, 0); }
    if (raum !== this.raum) { this.raum = raum; for (const r in HALL) { this.hall[r].gain.setTargetAtTime(r === raum ? 1 : 0, t, 0.25); this.boden[r].gain.setTargetAtTime(r === raum ? RAUMTON[r][1] * 6 : 0, t, 0.5); } this.naechsterTropfen = t + zuf(0.5, 2); this.neuerRaum = true; }
    // hinter einer Wand ist eine Quelle viel leiser
    for (const n in this.quellen) { const q = this.quellen[n]; q.wand.gain.setTargetAtTime(q.Q.raum === raum ? 1 : 0.22, t, 0.3); }
    if (this.neuerRaum) { this.neuerRaum = false; if (raum === 'vorraum') this.sage('brunnen', 40); if (raum === 'keller' && this.quellen.feuer) this.sage('feuer', 40); if (raum === 'kuppelraum' && this.quellen.becken) this.sage('becken', 40); }
    if (t > this.naechsterTropfen) { this.tropfen(); this.sage('tropfen', 45); this.naechsterTropfen = t + zuf(...TROPFEN[raum]); }
  }
  laut(v) { this.haupt.gain.setTargetAtTime(v, this.t, 0.05); }
}
// Weicher Übergang: Das Ende wird in den Anfang geblendet, die Schleife hört vor dem Ende auf.
function naht(d, n) { n = Math.floor(n); const e = d.length - n; for (let i = 0; i < n; i++) { const u = i / n; d[i] = d[i] * Math.sqrt(u) + d[e + i] * Math.sqrt(1 - u); } return n; }

export const KLAENGE = {
  papier: (T, t) => { for (let i = 0; i < 7; i++) T.zisch(t + i * 0.05 + zuf(0, 0.03), zuf(0.03, 0.09), zuf(0.05, 0.16), { f0: zuf(2600, 6000), q: 0.8, an: 0.008 }); },
  schluessel: (T, t) => { for (const [d, f, l] of [[0, 1850, 0.09], [0.07, 2430, 0.07], [0.16, 2090, 0.05], [0.31, 2710, 0.035]]) T.metall(t + d, f, l, 0.35); },
  metall: (T, t) => { T.metall(t, 610, 0.13, 0.9); T.metall(t + 0.12, 742, 0.06, 0.6); T.zisch(t, 0.03, 0.2, { f0: 2500 }); },
  holz: (T, t) => { for (const [d, f, l] of [[0, 190, 0.34], [0.11, 240, 0.24], [0.2, 165, 0.28], [0.38, 215, 0.12]]) { T.sinus(t + d, f, f * 0.6, 0.1, l); T.zisch(t + d, 0.045, l * 0.5, { f0: 800, q: 1.2 }); } },
  schloss: (T, t) => { T.zisch(t, 0.02, 0.25, { f0: 3100, q: 2 }); T.metall(t + 0.02, 980, 0.05, 0.12); T.sinus(t + 0.34, 210, 90, 0.1, 0.36); T.zisch(t + 0.34, 0.04, 0.4, { f0: 1500, q: 1.5 }); T.metall(t + 0.35, 640, 0.07, 0.25); },
  tuer: (T, t) => { T.knarr(t, 1.55, { laut: 0.34 }); T.sinus(t + 1.55, 95, 48, 0.2, 0.36); T.zisch(t + 1.55, 0.07, 0.14, { f0: 480 }); },
  zu: (T, t) => { for (const d of [0, 0.17]) { T.sinus(t + d, 130, 72, 0.12, 0.32); T.zisch(t + d, 0.05, 0.17, { f0: 900, q: 1.6 }); T.metall(t + d + 0.01, 520, 0.035, 0.14); } },
  streich: (T, t) => { T.zisch(t, 0.16, 0.2, { f0: 2600, f1: 5200, q: 1.1, an: 0.03 }); T.zisch(t + 0.17, 0.7, 0.32, { f0: 3800, f1: 800, q: 0.6, an: 0.02 }); T.zisch(t + 0.7, 1.4, 0.24, { f0: 500, f1: 220, q: 0.6, an: 0.4 }); },
  ventil: (T, t) => { T.knarr(t, 0.95, { stoesse0: 240, stoesse1: 520, filter: [1080, 2190, 3350], laut: 0.38, q: 26 }); T.knarr(t + 1.15, 1.1, { stoesse0: 260, stoesse1: 610, filter: [1210, 2440, 3700], laut: 0.34, q: 26 }); },
  wasser: (T, t) => { T.zisch(t, 2.6, 0.3, { f0: 240, f1: 1500, q: 0.7, an: 1.2 }); for (let i = 0; i < 9; i++) T.sinus(t + 0.25 + i * 0.17 + zuf(0, 0.1), zuf(110, 240), zuf(260, 420), 0.12, 0.13); T.sinus(t + 0.1, 85, 60, 0.3, 0.3); },
  riegel: (T, t) => { T.sinus(t, 150, 70, 0.2, 0.3); T.metall(t, 390, 0.09, 0.7); T.metall(t + 0.2, 300, 0.07, 0.9); },
  laterne: (T, t) => { T.zisch(t, 0.02, 0.12, { f0: 5200, q: 2 }); T.zisch(t + 0.08, 0.5, 0.17, { f0: 900, f1: 300, q: 0.7, an: 0.05 }); T.metall(t + 0.05, 1320, 0.022, 1.6); },
  voll: (T, t) => { T.zisch(t, 2.2, 0.14, { f0: 700, f1: 1900, q: 0.8, an: 0.7 }); for (let i = 0; i < 14; i++) T.sinus(t + i * 0.15 + zuf(0, 0.1), zuf(500, 1100), zuf(900, 1900), 0.06, 0.06, { pan: zuf(-0.5, 0.5) }); },
  // kleine eigene Melodie für den Schluss
  melodie: (T, t) => { const n = [[0, 146.8], [0, 220], [0.9, 293.7], [1.5, 311.1], [2.1, 370], [2.7, 311.1], [3.6, 293.7], [4.5, 262], [5.1, 233.1], [5.7, 220], [5.7, 146.8], [7.5, 220], [8.1, 233.1], [8.7, 262], [9.3, 233.1], [10.2, 220], [11.1, 196], [11.7, 185], [12.6, 146.8], [12.6, 220], [12.7, 293.7]]; for (const [d, f] of n) T.saite(t + d, f, 0.17, 3.2); },
};
const DAUER = {
  brunnen: (T, z) => [T.schleife(T.wasserPuffer(150, false), z), T.schleife(T.wasserPuffer(50, true), z, { laut: 0.4 })],
  hahnWarm: (T, z) => [T.schleife(T.wasserPuffer(90, false), z, { rate: 1.12 })],
  becken: (T, z) => [T.schleife(T.wasserPuffer(170, true), z), T.schleife(T.wasserPuffer(80, false), z, { laut: 0.5, rate: 0.85 })],
  rohre: (T, z) => { const f = T.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 1.2; f.connect(z); return [T.schleife(T.rausch, f, { laut: 0.8 })]; },
  feuer: (T, z) => {
    const b = T.puffer(6, (d, k, sr) => {
      let a = 0; for (let i = 0; i < d.length; i++) { a = a * 0.985 + (Math.random() * 2 - 1) * 0.015; d[i] = a * 1.5 * (0.8 + 0.2 * Math.sin(i / sr * 5)); }
      for (let n = 0; n < 110; n++) { const i0 = Math.floor(Math.random() * d.length), l = Math.floor(zuf(0.002, 0.016) * sr), v = Math.random() ** 3 * 0.85 + 0.05; for (let i = 0; i < l; i++) d[(i0 + i) % d.length] += (Math.random() * 2 - 1) * v * Math.exp(-5 * i / l); }
      return naht(d, sr * 0.1);
    });
    return [T.schleife(b, z)];
  },
  kessel: (T, z) => {
    const aus = [T.schleife(T.braun, z, { laut: 0.5 })];
    for (const [f, l] of [[58, 0.42], [58.6, 0.36], [116.4, 0.2], [174.9, 0.1], [233.5, 0.05]]) { const o = T.ctx.createOscillator(), g = T.ctx.createGain(); o.frequency.value = f; g.gain.value = l; o.connect(g); g.connect(z); o.start(); aus.push(o); }
    return aus;
  },
};
export const DAUERNAMEN = Object.keys(QUELLEN);

// Misst alle Klänge ohne Lautsprecher: Spitze, Lautheit und mittlere Tonhöhe je Geräusch, Nachhallzeit je Raum
export async function messeAlles() {
  const sr = 44100, aus = {};
  const lauf = async (sek, f) => { const c = new OfflineAudioContext(2, sr * sek, sr), T = new Ton(c); f(T, c); const b = await c.startRendering(); let sp = 0, q = 0, wechsel = 0, kaputt = 0; const d = b.getChannelData(0), e = b.getChannelData(1); for (let i = 0; i < d.length; i++) { if (!Number.isFinite(d[i])) kaputt++; sp = Math.max(sp, Math.abs(d[i]), Math.abs(e[i])); q += d[i] * d[i]; if (i && (d[i] > 0) !== (d[i - 1] > 0)) wechsel++; } return { spitze: +sp.toFixed(3), laut: +Math.sqrt(q / d.length).toFixed(4), hz: Math.round(wechsel / 2 / sek), kaputt, d }; };
  const nur = ({ spitze, laut, hz, kaputt }) => ({ spitze, laut, hz, kaputt });
  for (const n in KLAENGE) aus[n] = nur(await lauf(n === 'melodie' ? 16 : 3, (T) => { KLAENGE[n](T, 0.02); }));
  for (const a of ['marmor', 'holz', 'ziegel']) aus['schritt ' + a] = nur(await lauf(0.5, (T) => T.schritt(a)));
  for (const n of DAUERNAMEN) aus['dauer ' + n] = nur(await lauf(4, (T, c) => { T.dauer(n, true, 0.1); const o = QUELLEN[n].ort, L = c.listener; L.positionX.value = o[0]; L.positionY.value = o[1]; L.positionZ.value = o[2] + 1.5; }));
  // Brunnen nah und fern
  for (const [n, a] of [['brunnen 1,5 m', 1.5], ['brunnen 4 m', 4]]) aus[n] = nur(await lauf(4, (T, c) => { T.dauer('brunnen', true, 0.1); const L = c.listener; L.positionX.value = V.cx; L.positionY.value = 0.9; L.positionZ.value = a; }));
  for (const r in HALL) {      // Nachhall: ein Knack, dann Abfall um 30 dB messen und auf 60 dB hochrechnen
    const m = await lauf(6, (T) => { T.hall[r].gain.value = 1; T.sinus(0.01, 900, 900, 0.004, 1, { an: 0.001 }); }), f = 441, en = []; for (let i = 0; i + f < m.d.length; i += f) { let s = 0; for (let k = 0; k < f; k++) s += m.d[i + k] ** 2; en.push(s); }
    const rest = []; let s = 0; for (let i = en.length - 1; i >= 0; i--) { s += en[i]; rest[i] = 10 * Math.log10(s + 1e-12); } const i5 = rest.findIndex((v, i) => i > 6 && v < rest[6] - 5), i35 = rest.findIndex((v, i) => i > 6 && v < rest[6] - 25); aus['hall ' + r] = { sekunden: +((i35 - i5) * 0.01 * 3).toFixed(2) };
  }
  return aus;
}
