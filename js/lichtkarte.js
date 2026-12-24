// Gebackenes Licht: gemeinsame Rechenregeln für das Backwerkzeug (werkzeug/licht) und das Spiel, dazu das Einlesen.
// Jede Fläche gehört zu einem „Feld“ der Lichtkarte. Ein Feld ist eine Rechenregel von der Lage im Raum zum Ort in
// der Karte (in Bildpunkten). Die Datei speichert je Dreieck nur die Nummer des Felds, nicht die Orte selbst:
// So passt sie auch dann, wenn ein anderer Browser die Formen in der letzten Nachkommastelle anders rechnet.
export const LAGEN = { kuppelraum: ['tag', 'k4'], warmraum: ['tag', 'lampe', 'spalt'], vorraum: ['tag', 'lampe'], keller: ['tag', 'lampe', 'feuer'] };
// Stoffe ohne Lichtkarte: unsichtbare Mauern, Leuchtendes, Wasser, Glas
export const OHNE_KARTE = new Set(['mauer', 'glas', 'glasVor', 'flamme', 'kurnaWasser', 'laternenGlas']);
export const FELD_ZAHLEN = 9;
// F = Feldtabelle, i = Nummer · 9. Arten: 0 eben (zwei Zeilen Abbildung), 1 Kuppel (vom Scheitel abgerollt), 2 Tonnengewölbe (abgerollt), 3 je Eckpunkt
export function ortImFeld(F, i, x, y, z, aus) {
  const a = F[i];
  if (a === 0) { aus[0] = F[i + 1] * x + F[i + 2] * y + F[i + 3] * z + F[i + 4]; aus[1] = F[i + 5] * x + F[i + 6] * y + F[i + 7] * z + F[i + 8]; }
  else if (a === 1) {       // Mitte x, y, z, Maßstab, u0, v0
    const dx = x - F[i + 1], dy = y - F[i + 2], dz = z - F[i + 3], q = Math.hypot(dx, dz), r = Math.atan2(q, dy) * F[i + 4];
    aus[0] = F[i + 5] + (q > 1e-9 ? dx / q * r : 0); aus[1] = F[i + 6] + (q > 1e-9 ? dz / q * r : 0);
  } else {                  // Mitte x, y, Halbachsen a, b, Maßstab quer, u0, Maßstab z, v0
    aus[0] = F[i + 6] + Math.atan2((x - F[i + 1]) / F[i + 3], (y - F[i + 2]) / F[i + 4]) * F[i + 5]; aus[1] = F[i + 8] + z * F[i + 7];
  }
  return aus;
}

// ------------------------------------------------------------------ Datei
// Kopf (JSON) + Zahlenreihen, zusammen mit „deflate“ gepackt. Helligkeit: 11 Bit logarithmisch, je Bildpunkt als
// Unterschied zur Vorhersage aus den Nachbarn; Farbe in halber Auflösung.
export const LOG_MIN = -12, LOG_STUFE = 1 / 48;               // 1/48 Blende je Stufe (1,5 % Helligkeit; das Spiel glättet dazwischen)
export const nachLog = (v) => (v <= 2 ** LOG_MIN ? 0 : Math.round((Math.log2(v) - LOG_MIN) / LOG_STUFE) + 1);
export const vonLog = (n) => (n === 0 ? 0 : 2 ** ((n - 1) * LOG_STUFE + LOG_MIN));

export async function ladeLicht(adresse) {
  if (typeof DecompressionStream === 'undefined') throw new Error('Dieser Browser kann die Lichtdatei nicht auspacken.');
  const r = await fetch(adresse); if (!r.ok) throw new Error('Lichtdatei fehlt (' + r.status + ')');
  const p = await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  return liesLicht(p);
}
export function liesLicht(p) {
  const d = new DataView(p), l = d.getUint32(0, true), K = JSON.parse(new TextDecoder().decode(new Uint8Array(p, 4, l)));
  const stueck = (o) => { const [von, n, art] = o, b = p.slice(4 + l + von, 4 + l + von + n); return art === 'f32' ? new Float32Array(b) : art === 'u32' ? new Uint32Array(b) : art === 'i8' ? new Int8Array(b) : art === 'u16' ? new Uint16Array(b) : new Uint8Array(b); };
  return { kopf: K, stueck };
}
// Zahlen mit wechselnder Länge (7 Bit je Byte, Vorzeichen im letzten Bit)
export function liesReihe(b, n) {
  const a = new Int32Array(n); let o = 0;
  for (let i = 0; i < n; i++) { let v = 0, s = 0, c; do { c = b[o++]; v |= (c & 127) << s; s += 7; } while (c & 128); a[i] = (v >>> 1) ^ -(v & 1); }
  return a;
}
export function schreibReihe(a) {
  const aus = []; for (const w of a) { let v = ((w << 1) ^ (w >> 31)) >>> 0; while (v > 127) { aus.push(v & 127 | 128); v >>>= 7; } aus.push(v); }
  return Uint8Array.from(aus);
}
// Vorhersage aus links, oben, links oben (wie bei PNG „Paeth“, aber glatt)
const vorher = (a, i, x, y, b) => { const l = x ? a[i - 1] : y ? a[i - b] : 0, o = y ? a[i - b] : l, lo = x && y ? a[i - b - 1] : o, s = l + o - lo, mn = l < o ? l : o, mx = l < o ? o : l; return s < mn ? mn : s > mx ? mx : s; };
export function packeEbene(a, b, h) { const d = new Int32Array(b * h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < b; x++, i++) d[i] = a[i] - vorher(a, i, x, y, b); return schreibReihe(d); }
export function entpackeEbene(bytes, b, h) { const d = liesReihe(bytes, b * h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < b; x++, i++) d[i] += vorher(d, i, x, y, b); return d; }

// RGB → gemeinsame Hochzahl (9 + 9 + 9 + 5 Bit), das können WebGPU und WebGL 2 direkt lesen und glätten
export function rgb9e5(r, g, b) {
  const m = Math.max(r, g, b); if (!(m > 1e-9)) return 0;
  let e = Math.max(-16, Math.floor(Math.log2(m))) + 16, t = 2 ** (e - 24); if (Math.round(m / t) > 511) { e++; t *= 2; }
  return ((e << 27) | (Math.min(511, Math.round(b / t)) << 18) | (Math.min(511, Math.round(g / t)) << 9) | Math.min(511, Math.round(r / t))) >>> 0;
}
