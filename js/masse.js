// Maße aller Räume in Metern und Daten zum Gehen. Reine Zahlen, kein Zeichnen
// (darum auch ohne Browser prüfbar: werkzeug/pruefung.mjs).
// Kuppelraum: Y zeigt nach oben, der Boden liegt bei y = 0,
// die Mitte des Beckens ist der Nullpunkt. Alles Achteckige hat seine Ecken bei
// 22,5° + k · 45°, die Flächen zeigen also nach 0°, 45°, 90° …
export const C8 = Math.cos(Math.PI / 8);
export const T8 = Math.tan(Math.PI / 8);

export const M = {
  wand: 7.4,        // Abstand der Außenwände von der Mitte
  wandH: 4.6,       // Höhe des Umgangs (flache Decke)
  bank: 0.7,        // Tiefe der Marmorbank an der Wand
  bankH: 0.42,
  saeule: 4.3,      // Abstand der acht Säulen von der Mitte
  saeuleR: 0.24,
  kaempfer: 2.7,    // Oberkante der Kapitelle, dort setzen die Bögen an
  bogenB: 1.25,     // halbe lichte Weite eines Bogens
  bogenH: 1.35,     // Stich des Spitzbogens
  bogenWand: 0.5,   // Dicke der Bogenwand
  trommel: 5.6,     // Oberkante der Bogenwand, dort beginnt die Kuppel
  becken: 2.75,     // Abstand der Beckenwände von der Mitte
  rand: 3.1,        // Außenkante des Beckenrands
  randH: 0.18,
  wasser: -0.08,    // Höhe des Wasserspiegels
  grund: -1.2,      // Beckenboden
  auge: 1.65,       // Augenhöhe
  tuer: 4,          // Wandfeld mit der Tür (Richtung 180°)
};
M.bogenApo = M.saeule * C8;                 // Mitte der Bogenwand
M.kuppelR = M.bogenApo - M.bogenWand / 2;   // Radius der Kuppel = Innenseite der Bogenwand

// Lichtlöcher der Kuppel: Ringe mit Winkel vom Scheitel, Anzahl und Lochradius.
export const RINGE = [
  { von: 9, bis: 27, n: 6, r: 0.18 },
  { von: 27, bis: 45, n: 10, r: 0.2 },
  { von: 45, bis: 62, n: 14, r: 0.2 },
  { von: 62, bis: 79, n: 16, r: 0.17 },
];
export const SCHEITEL = { bis: 9, r: 0.3 };
export const LOCHTIEFE = 0.3;

// Richtung, aus der die Sonne kommt (Einheitsvektor zur Sonne hin).
export function sonnenRichtung(hoeheGrad = 52, azimutGrad = 205) {
  const h = hoeheGrad * Math.PI / 180, a = azimutGrad * Math.PI / 180;
  return [Math.cos(h) * Math.cos(a), Math.sin(h), Math.cos(h) * Math.sin(a)];
}

// Abstand eines Punktes von der Mitte, gemessen wie bei einem Achteck
// (größter Abstand in Richtung einer der acht Flächen).
export function achteck(x, z) {
  let m = -1e9, bestK = 0;
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    const d = x * Math.cos(a) + z * Math.sin(a);
    if (d > m) { m = d; bestK = k; }
  }
  return { d: m, k: bestK };
}


// ================================================================= weitere Räume
// Warmer Raum (Ilıklık), schließt westlich (−x) an den Kuppelraum an
export const W = {
  x0: -13.15, x1: -8.15, z0: -4.5, z1: 4.5, h: 3.6,
  kuppeln: [-3, 0, 3], kuppelR: 1.2, kuppelStich: 0.6,   // drei flache Kuppeln: Lage in z, Fußradius, Stich
  bank: 0.65, bankH: 0.42, bankBis: 1.2,                 // Bank an der Westwand von z0 bis bankBis
  bank2Von: 1.72,                                        // zweite Bank an der Ostwand von hier bis z1
  pfeiler: [-1.5, 1.5], pfeilerT: 0.28, pfeilerB: 0.36,  // Wandpfeiler unter den Gurtbögen
};
// Vorraum (Camekân) mit Brunnen
export const V = {
  x0: -24.85, x1: -13.85, z0: -5.5, z1: 5.5, h: 7, cx: -19.35, cz: 0,
  podest: 1.9, podestH: 0.45,                            // erhöhtes Holzpodest ringsum: Tiefe, Höhe
  frei: 3.6,                                             // halbe Breite der freien Mitte
  galerie: 3.1, brunnen: 1.2, brunnenH: 0.75, brunnenStufe: 1.42,
  laterne: 2.5, laterneH: 1.9,                           // Oberlicht: halbe Weite, Höhe des Tambours
};
// Treppe vom warmen Raum hinunter zum Heizkeller
export const T = { x: -10.6, b: 1.1, z0: -5.0, oben: -5.7, unten: -9.6, stufen: 15 };
// Heizkeller (Külhan)
export const K = { x0: -13.6, x1: -7.6, z0: -17.8, z1: -10.1, boden: -2.6, kaempfer: -1.5, stich: 1.4, ofen: { x0: -11.5, x1: -8.9, z1: -16.1, h: 1.25 } };

// Türen. achse = Richtung, in der man hindurchgeht; von/bis = Mauer entlang dieser Achse;
// mitte = Lage quer dazu; bei = dort wechselt der Rahmen von einem Raum zum anderen. offen: 0 = zu, 1 = ganz offen. Nur offene Türen sind begehbar.
export const TUEREN = {
  kuppelraum: { achse: 'x', von: -8.15, bis: -7.4, bei: -7.5, mitte: 0, breite: 1.44, hoehe: 2.3, offen: 1 },
  vorraum: { achse: 'x', von: -13.85, bis: -13.15, bei: -13.78, mitte: 2.6, breite: 1.44, hoehe: 2.3, offen: 1 },
  keller: { achse: 'z', von: -5.0, bis: -4.5, bei: -4.75, mitte: -10.6, breite: 0.92, hoehe: 2.0, offen: 1 },
  eingang: { achse: 'x', von: -25.45, bis: -24.85, mitte: 0, breite: 1.7, hoehe: 2.6, offen: 0, fest: true },
};

// Begehbare Bereiche. Rechtecke werden beim Prüfen ringsum um den Körperradius verkleinert,
// Durchgänge (tuer) nur quer zur Gehrichtung, damit sie in beide Räume hineinreichen.
const TB = 0.06;   // so weit stehen die geöffneten Türflügel in den Durchgang
export const BEREICHE = [
  { name: 'kuppelraum', art: 'achteck', aussen: M.wand - M.bank, boden: 0 },
  { name: 'warmraum', x0: W.x0, x1: W.x1, z0: W.z0, z1: W.z1, boden: 0 },
  { name: 'vorraum', x0: V.cx - V.frei, x1: V.cx + V.frei, z0: -V.frei, z1: V.frei, boden: 0 },
  { name: 'vorraum', x0: V.x0, x1: V.cx - V.frei + 0.9, z0: -0.8, z1: 0.8, boden: 0 },
  { name: 'keller', x0: K.x0, x1: K.x1, z0: K.z0, z1: K.z1, boden: K.boden },
  { name: 'durchgang', tuer: 'kuppelraum', quer: 'z', x0: -8.75, x1: -6.1, z0: -0.72 + TB, z1: 0.72 - TB, boden: 0 },
  { name: 'durchgang', tuer: 'vorraum', quer: 'z', x0: V.cx + V.frei - 0.5, x1: -12.6, z0: 2.6 - 0.72 + TB, z1: 2.6 + 0.72 - TB, boden: 0 },
  { name: 'durchgang', tuer: 'keller', quer: 'x', x0: T.x - 0.46, x1: T.x + 0.46, z0: -5.0, z1: -4.0, boden: 0 },
  // Die Treppe selbst hängt nicht an der Tür: Wer hinter der geschlossenen Tür steht, bleibt dort.
  { name: 'treppe', quer: 'x', x0: T.x - 0.46, x1: T.x + 0.46, z0: K.z1 - 0.6, z1: -4.8,
    rampe: { z0: T.oben, y0: 0, z1: T.unten, y1: K.boden } },
];

// Feste Hindernisse je Raum
export const HINDERNISSE = [
  { art: 'achteck', x: 0, z: 0, d: M.rand },                          // Beckenrand
  ...Array.from({ length: 8 }, (_, k) => {                            // Säulen (Sockel 0,7 m breit)
    const w = (k + 0.5) * Math.PI / 4;
    return { art: 'kreis', x: Math.cos(w) * M.saeule, z: Math.sin(w) * M.saeule, d: 0.42 };
  }),
  { art: 'rechteck', x0: W.x0 - 1, x1: W.x0 + W.bank, z0: W.z0 - 1, z1: W.bankBis },
  { art: 'rechteck', x0: W.x1 - W.bank, x1: W.x1 + 1, z0: W.bank2Von, z1: W.z1 + 1 },
  { art: 'kreis', x: -10.65, z: W.z1 - 0.35, d: 0.42 },               // Wandbecken an der Südwand
  { art: 'rechteck', x0: W.x0 - 1, x1: W.x0 + W.pfeilerT, z0: 1.5 - W.pfeilerB / 2, z1: 1.5 + W.pfeilerB / 2 },
  { art: 'rechteck', x0: W.x1 - W.pfeilerT, x1: W.x1 + 1, z0: -1.5 - W.pfeilerB / 2, z1: -1.5 + W.pfeilerB / 2 },
  { art: 'rechteck', x0: W.x1 - W.pfeilerT, x1: W.x1 + 1, z0: 1.5 - W.pfeilerB / 2, z1: 1.5 + W.pfeilerB / 2 },
  { art: 'achteck', x: V.cx, z: V.cz, d: V.brunnenStufe },            // Brunnen
  { art: 'rechteck', x0: K.ofen.x0, x1: K.ofen.x1, z0: K.z0 - 1, z1: K.ofen.z1 },      // Ofen
  { art: 'rechteck', x0: K.x0 - 1, x1: K.x0 + 0.72, z0: -16.0, z1: -13.0 },            // Holzstapel
  { art: 'kreis', x: K.x0 + 0.75, z: -11.35, d: 0.75 },                                // Kohlenhaufen
  { art: 'rechteck', x0: K.x1 - 0.42, x1: K.x1 + 1, z0: -15.0, z1: -12.6 },            // Ventilstock
];

// ----------------------------------------------------------------- Gehen
// zu = Tür schließt gerade oder ist geschlossen: ab dem Befehl kommt niemand mehr hinein
const offen = (b) => !b.tuer || (!TUEREN[b.tuer].zu && TUEREN[b.tuer].offen > 0.6);

// nächster Punkt im (verkleinerten) Bereich
function hinein(b, x, z, r) {
  if (b.art === 'achteck') {
    const aussen = b.aussen - r;
    for (let i = 0; i < 3; i++) {
      const a = achteck(x, z);
      if (a.d <= aussen) break;
      const w = a.k * Math.PI / 4, zuviel = a.d - aussen;
      x -= Math.cos(w) * zuviel; z -= Math.sin(w) * zuviel;
    }
    return [x, z];
  }
  const rx = b.quer === 'z' ? 0 : r, rz = b.quer === 'x' ? 0 : r;
  return [Math.max(b.x0 + rx, Math.min(b.x1 - rx, x)), Math.max(b.z0 + rz, Math.min(b.z1 - rz, z))];
}

// Steht ein Kreis mit Radius r hier frei? (kein Rand, kein Hindernis)
export function frei(x, z, r = 0.32, luft = 1e-3) {
  if (!BEREICHE.some((b) => { if (!offen(b)) return false; const p = hinein(b, x, z, r); return Math.hypot(p[0] - x, p[1] - z) <= luft; })) return false;
  for (const h of HINDERNISSE) {
    if (h.art === 'kreis') { if (Math.hypot(x - h.x, z - h.z) < h.d + r - luft) return false; }
    else if (h.art === 'achteck') { if (achteck(x - h.x, z - h.z).d < h.d + r - luft) return false; }
    else if (x > h.x0 - r + luft && x < h.x1 + r - luft && z > h.z0 - r + luft && z < h.z1 + r - luft) return false;
  }
  return true;
}

// Hält den Spieler (Kreis mit Radius r) im begehbaren Bereich und gibt die berichtigte
// Lage zurück. alt = letzte gute Lage; dorthin geht es zurück, wenn nichts anderes passt.
export function begrenze(x, z, r = 0.32, alt = null) {
  for (let durchgang = 0; durchgang < 5; durchgang++) {
    let best = null, bd = 1e9;
    for (const b of BEREICHE) {
      if (!offen(b)) continue;
      const p = hinein(b, x, z, r), d = Math.hypot(p[0] - x, p[1] - z);
      if (d < bd) { bd = d; best = p; if (d === 0) break; }
    }
    [x, z] = best;
    for (const h of HINDERNISSE) {
      if (h.art === 'kreis') {
        const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz), min = h.d + r;
        if (d < min && d > 1e-6) { x = h.x + dx / d * min; z = h.z + dz / d * min; }
      } else if (h.art === 'achteck') {
        const a = achteck(x - h.x, z - h.z), min = h.d + r;
        if (a.d < min) { const w = a.k * Math.PI / 4; x += Math.cos(w) * (min - a.d); z += Math.sin(w) * (min - a.d); }
      } else {
        const l = x - (h.x0 - r), re = (h.x1 + r) - x, o = z - (h.z0 - r), u = (h.z1 + r) - z, m = Math.min(l, re, o, u);
        if (m > 0) { if (m === l) x -= l; else if (m === re) x += re; else if (m === o) z -= o; else z += u; }
      }
    }
  }
  if (alt && !frei(x, z, r)) return { x: alt.x, z: alt.z };
  return { x, z };
}

// Höhe des Bodens an dieser Stelle (Treppe als Schräge, damit der Blick ruhig bleibt)
export function bodenHoehe(x, z) {
  if (z < -4.9 && x < -7 && x > -14.2) {
    const s = BEREICHE.find((b) => b.rampe).rampe, t = (z - s.z0) / (s.z1 - s.z0);
    return s.y0 + (s.y1 - s.y0) * Math.max(0, Math.min(1, t));
  }
  return 0;
}

// In welchem Raum liegt der Punkt? (Treppe zählt zum Keller, Mauern zum nächsten Raum)
export function raumVon(x, z) {
  if (z < -4.75 && x < -7 && x > -14.2) return 'keller';
  if (x < -13.5) return 'vorraum';
  if (x < -7.78) return 'warmraum';
  return 'kuppelraum';
}

// ----------------------------------------------------------------- Durchblicke
// Von welchem Raum in welchen man durch welche Tür sehen kann (Strecke a–b im Grundriss,
// etwas breiter als die Öffnung). Geschlossene Türen zählen wie offene: Alte Türen haben Ritzen,
// und dahinter soll ein Raum liegen und kein heller Himmel.
export const DURCHBLICKE = [
  { tuer: 'kuppelraum', raeume: ['kuppelraum', 'warmraum'], a: [-7.78, -1.0], b: [-7.78, 1.0] },
  { tuer: 'vorraum', raeume: ['warmraum', 'vorraum'], a: [-13.5, 1.6], b: [-13.5, 3.6] },
  { tuer: 'keller', raeume: ['warmraum', 'keller'], a: [-11.3, -4.75], b: [-9.9, -4.75] },
];
// Welche Räume sind von (x, z) aus durch die Türen zu sehen? Rechnet im Grundriss mit
// dem Winkelbereich, der durch die Türen übrig bleibt, und lässt im Zweifel zu viel stehen.
export function sichtbar(x, z) {
  const aus = new Set();
  const geh = (raum, bereich, tiefe) => {
    aus.add(raum);
    if (tiefe > 3) return;
    for (const d of DURCHBLICKE) {
      if (!d.raeume.includes(raum)) continue;
      const ziel = d.raeume[0] === raum ? d.raeume[1] : d.raeume[0];
      if (aus.has(ziel)) continue;
      const nx = Math.max(Math.min(d.a[0], d.b[0]), Math.min(Math.max(d.a[0], d.b[0]), x)), nz = Math.max(Math.min(d.a[1], d.b[1]), Math.min(Math.max(d.a[1], d.b[1]), z));
      if (Math.hypot(nx - x, nz - z) < 0.9) { geh(ziel, bereich, tiefe + 1); continue; }   // wir stehen in der Tür
      const w0 = Math.atan2(d.a[1] - z, d.a[0] - x);
      let dw = Math.atan2(d.b[1] - z, d.b[0] - x) - w0; dw = Math.atan2(Math.sin(dw), Math.cos(dw));
      let neu = dw >= 0 ? [w0, w0 + dw] : [w0 + dw, w0];
      if (bereich) {                                                   // mit dem bisherigen Bereich schneiden
        const m = (bereich[0] + bereich[1]) / 2, n = (neu[0] + neu[1]) / 2, v = Math.round((m - n) / (2 * Math.PI)) * 2 * Math.PI;
        neu = [Math.max(bereich[0], neu[0] + v), Math.min(bereich[1], neu[1] + v)];
        if (neu[1] - neu[0] < -0.02) continue;
      }
      geh(ziel, neu, tiefe + 1);
    }
  };
  geh(raumVon(x, z), null, 0);
  return aus;
}
