// Der Spielverlauf als reine Daten. Kein Browser, kein Zeichnen – darum in Node prüfbar.
// Der Zustand ist ein einfaches Objekt: { v, getan: {handlung: true}, glut, fuellung, schluss, laternen, abspann }.
//   glut      0 … 1  wie heiß der Ofen ist (steigt, sobald das Feuer brennt)
//   fuellung  0 … 1  wie voll das Becken ist (steigt, sobald Wasser läuft)
//   schluss   Sekunden seit Beginn des Schlusses (−1 = noch nicht)
//   laternen  wie viele Laternen unter der Kuppel brennen (0 … 4)

export const VERSION = 1;
export const ZETTEL_ZAHL = 7;
export const FUELLZEIT = 75;            // Sekunden, bis das Becken voll ist (nachdem die Tür offen ist)
export const LATERNEN_BEI = [2, 4.5, 7, 9.5];
export const ABSPANN_BEI = 13.5;

// braucht: [Handlung, Hinweis, wenn sie noch fehlt]
export const HANDLUNGEN = {
  zettel1: { text: 'Zettel nehmen' },
  zettel2: { text: 'Zettel nehmen' },
  zettel3: { text: 'Zettel nehmen' },
  zettel4: { text: 'Zettel nehmen', braucht: [['kellertuer', 'Der Keller ist noch verschlossen.']] },
  zettel5: { text: 'Zettel nehmen', braucht: [['kellertuer', 'Der Keller ist noch verschlossen.']] },
  zettel6: { text: 'Zettel nehmen', braucht: [['kuppeltuer', 'Der Kuppelraum ist noch verschlossen.']] },
  zettel7: { text: 'Letzten Zettel nehmen', braucht: [['kuppeltuer', 'Der Kuppelraum ist noch verschlossen.']] },
  lampe: { text: 'Taschenlampe nehmen', ding: 'Taschenlampe', meldung: 'Taschenlampe. Mit L geht sie an und aus.' },
  schluessel: { text: 'Schlüssel nehmen', ding: 'Kellerschlüssel', meldung: 'Der Kellerschlüssel. Schwer und kalt.' },
  kellertuer: { text: 'Kellertür aufschließen', braucht: [['schluessel', 'Verschlossen. Irgendwo muss der Kellerschlüssel hängen.']], meldung: 'Der Schlüssel dreht sich. Die Kellertür ist offen.' },
  holz: { text: 'Brennholz nehmen', ding: 'Drei Holzscheite', braucht: [['kellertuer', 'Der Keller ist noch verschlossen.']], meldung: 'Drei trockene Scheite. Mehr braucht es nicht.' },
  hoelzer: { text: 'Zündhölzer nehmen', ding: 'Zündhölzer', braucht: [['kellertuer', 'Der Keller ist noch verschlossen.']], meldung: 'Eine Schachtel Zündhölzer. Noch trocken.' },
  holzRein: { text: 'Holz in den Ofen legen', braucht: [['holz', 'Der Ofen ist leer und kalt. Es fehlt Holz.']], meldung: 'Das Holz liegt im Ofen.' },
  feuer: { text: 'Feuer anzünden', braucht: [['holzRein', 'Erst muss Holz in den Ofen.'], ['hoelzer', 'Das Holz liegt bereit. Es fehlen Zündhölzer.']], meldung: 'Das Feuer brennt. Der Kessel fängt an zu summen.' },
  rad: { text: 'Rotes Handrad nehmen', ding: 'Rotes Handrad', meldung: 'Ein rotes Handrad. Es gehört auf ein Ventil.' },
  radDran: { text: 'Handrad aufstecken', braucht: [['kellertuer', 'Der Keller ist noch verschlossen.'], ['rad', 'An diesem Ventil fehlt das Handrad. So lässt es sich nicht drehen.']], meldung: 'Das Handrad sitzt.' },
  wasser: { text: 'Ventil aufdrehen', braucht: [['radDran', 'An diesem Ventil fehlt das Handrad.'], ['feuer', 'Der Kessel ist noch kalt. Erst das Feuer, dann das Wasser.']], meldung: 'Das Wasser läuft! Oben klackt ein Riegel.' },
  kuppeltuer: { text: 'Tür öffnen', braucht: [['wasser', 'Der Riegel sitzt fest. Er hebt sich erst, wenn Wasser läuft.']], meldung: 'Der Riegel ist oben. Die Tür zum Kuppelraum geht auf.' },
};
const LEBT_WEITER = { holz: 'holzRein', rad: 'radDran' };      // Ding ist nach dieser Handlung verbraucht

export const neuerZustand = () => ({ v: VERSION, getan: {}, glut: 0, fuellung: 0, schluss: -1, laternen: 0, abspann: false });

export function moeglich(z, name) {
  const h = HANDLUNGEN[name];
  if (!h) return { ok: false, grund: 'Das gibt es nicht: ' + name };
  if (z.getan[name]) return { ok: false, grund: 'Das ist schon erledigt.' };
  for (const [b, grund] of h.braucht || []) if (!z.getan[b]) return { ok: false, grund };
  return { ok: true, grund: '' };
}
// führt eine Handlung aus; ändert den Zustand nur, wenn sie erlaubt ist
export function tue(z, name) {
  const m = moeglich(z, name);
  if (m.ok) z.getan[name] = true;
  return m;
}
// was gerade überhaupt geht
export const alleMoeglichen = (z) => Object.keys(HANDLUNGEN).filter((n) => moeglich(z, n).ok);

// lässt Zeit vergehen; gibt Ereignisse zurück: beckenVoll, schluss, laterne1 … laterne4, abspann
export function schritt(z, dt) {
  const e = [];
  if (z.getan.feuer) z.glut = Math.min(1, z.glut + dt / 9);
  if (z.getan.wasser && z.fuellung < 1) {
    // vor dem Öffnen der Tür läuft nur ein wenig ein, damit man das Füllen auch sieht
    if (z.getan.kuppeltuer) z.fuellung = Math.min(1, z.fuellung + dt / FUELLZEIT);
    else if (z.fuellung < 0.12) z.fuellung = Math.min(0.12, z.fuellung + dt / 300);
    if (z.fuellung >= 1) e.push('beckenVoll');
  }
  if (z.schluss < 0 && z.fuellung >= 1 && z.getan.zettel7) { z.schluss = 0; e.push('schluss'); }
  if (z.schluss >= 0 && !z.abspann) {
    z.schluss += dt;
    while (z.laternen < 4 && z.schluss >= LATERNEN_BEI[z.laternen]) { z.laternen++; e.push('laterne' + z.laternen); }
    if (z.schluss >= ABSPANN_BEI) { z.abspann = true; e.push('abspann'); }
  }
  return e;
}

export const gefundeneZettel = (z) => Array.from({ length: ZETTEL_ZAHL }, (_, i) => i + 1).filter((i) => z.getan['zettel' + i]);
export const dinge = (z) => Object.keys(HANDLUNGEN).filter((n) => HANDLUNGEN[n].ding && z.getan[n] && !(LEBT_WEITER[n] && z.getan[LEBT_WEITER[n]])).map((n) => HANDLUNGEN[n].ding);

// die aktuelle Aufgabe in einem Satz
export function aufgabe(z) {
  const g = z.getan;
  if (z.abspann) return 'Das Bad ist wach. Bleib, solange du willst.';
  if (z.schluss >= 0) return 'Schau zu, wie die Laternen angehen.';
  if (!g.kellertuer) {
    if (g.schluessel) return 'Schließ im warmen Raum die schmale Kellertür auf.';
    return g.zettel1 ? 'Nimm den Kellerschlüssel vom Haken neben der Eingangstür.' : 'Sieh dich um. Auf dem Brunnenrand liegt ein Zettel.';
  }
  if (!g.feuer) {
    if (!g.holzRein) return g.holz ? 'Leg das Holz in den Ofen.' : 'Heiz den Ofen im Keller an. Nimm zuerst Holz vom Stapel.';
    return g.hoelzer ? 'Zünd das Feuer im Ofen an.' : 'Such Zündhölzer. Oben auf dem Ofen bleibt es trocken.';
  }
  if (!g.radDran) return g.rad ? 'Steck das rote Handrad im Keller auf das Ventil.' : 'Am Ventil im Keller fehlt das Handrad. Such es im warmen Raum in einem Wandbecken.';
  if (!g.wasser) return 'Dreh im Keller das Ventil mit dem roten Handrad auf.';
  if (!g.kuppeltuer) return 'Der Riegel ist oben. Geh vom warmen Raum in den Kuppelraum.';
  if (!g.zettel7) return 'Am Beckenrand liegt der letzte Zettel.';
  return 'Warte, bis das Becken voll ist.';
}

// ------------------------------------------------------------- Speichern und Laden
// immer in derselben Reihenfolge, egal in welcher man gespielt hat
export const alsText = (z) => JSON.stringify({ ...z, getan: Object.fromEntries(Object.keys(HANDLUNGEN).filter((n) => z.getan[n]).map((n) => [n, true])) });
const zahl = (w, a, b, sonst) => (typeof w === 'number' && Number.isFinite(w) ? Math.max(a, Math.min(b, w)) : sonst);
// liest einen gespeicherten Zustand; kaputte oder unmögliche Stände ergeben null
export function ausText(text) {
  let r; try { r = typeof text === 'string' ? JSON.parse(text) : text; } catch { return null; }
  if (!r || r.v !== VERSION || typeof r.getan !== 'object' || !r.getan) return null;
  const z = neuerZustand();
  for (const n in HANDLUNGEN) if (r.getan[n] === true) z.getan[n] = true;
  for (const n in z.getan) for (const [b] of HANDLUNGEN[n].braucht || []) if (!z.getan[b]) return null;
  z.glut = z.getan.feuer ? zahl(r.glut, 0, 1, 1) : 0;
  z.fuellung = z.getan.wasser ? zahl(r.fuellung, 0, 1, 0) : 0;
  if (z.fuellung >= 1 && z.getan.zettel7) {
    z.schluss = zahl(r.schluss, -1, 1e6, -1); if (z.schluss < 0) z.schluss = -1;
    z.laternen = z.schluss < 0 ? 0 : LATERNEN_BEI.filter((t) => z.schluss >= t).length;
    z.abspann = z.schluss >= ABSPANN_BEI;
  }
  return z;
}
