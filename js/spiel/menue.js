// Alles, was als Schrift über dem Bild liegt: Startbild, Pause, Einstellungen, Hilfe, Notizbuch,
// Zettel, Abspann, Hinweise, Meldungen und Untertitel.
import { ZETTEL, UNTERSCHRIFT, ANFANG, ABSPANN } from './texte.js';
import { ZETTEL_ZAHL } from './zustand.js';
import { FINGER, HANDY, ZEICHEN, vollbild } from './beruehrung.js';

const $ = (id) => document.getElementById(id);
const el = (art, klasse, text) => { const e = document.createElement(art); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; };
export const TASTEN = [
  ['W A S D', 'gehen (oder Pfeiltasten vor und zurück)'], ['Maus', 'umsehen'], ['Umschalt', 'schneller gehen'], ['E', 'benutzen, aufheben, lesen'], ['Tab oder N', 'Notizbuch'], ['L', 'Taschenlampe an und aus'],
  ['F', 'Foto speichern'], ['Esc', 'Pause'], ['H', 'Bildrate und Ort anzeigen'], ['G', 'Bildqualität wechseln (lädt neu)'],
];

// am Handy: Zeichen oder Wort, was man damit tut
const GRIFFE = [
  ['Linker Daumen', 'irgendwo links aufsetzen und schieben: gehen. Ganz nach außen: schneller'], ['Rechter Daumen', 'rechts wischen: umsehen'], ['Benutzen', 'aufheben, öffnen, lesen. Der Knopf leuchtet, wenn etwas da ist'],
  [ZEICHEN.lampe, 'Taschenlampe an und aus'], [ZEICHEN.foto, 'Foto speichern'], [ZEICHEN.buch, 'Notizbuch'], [ZEICHEN.pause, 'Pause'],
];

// h: { stufen: {schlüssel: Name}, stufe, ruf: { neu, weiter, fortsetzen, setze(name, wert), stufe(schlüssel) }, hole: () => ({ zustand, aufgabe, dinge, zettel, fotos, einst, gespeichert }) }
export function baueMenue(h) {
  let offen = 'start', zurueck = null, neuGefragt = false;
  const boden = $('tafel');
  const knopf = (text, f, klasse = '') => { const k = el('button', 'knopf ' + klasse, text); k.type = 'button'; k.addEventListener('click', (e) => { e.stopPropagation(); f(k); }); return k; };
  const kopf = (t, u) => { const d = el('div', 'kopf'); d.append(el('h1', '', t)); if (u) d.append(el('div', 'unter', u)); return d; };

  // Vollbild-Knopf nur am Handy und nur, wo der Browser es erlaubt
  const mitVollbild = (liste) => { if (!HANDY || !vollbild.geht()) return; const t = () => (vollbild.an() ? 'Vollbild beenden' : 'Vollbild'); liste.append(knopf(t(), async (k) => { await vollbild.wechsle(); k.textContent = t(); })); };

  const SEITEN = {
    start() {
      const d = el('div', 'mitte'), i = h.hole(), liste = el('div', 'liste');
      d.append(kopf('Hamam', 'Ein letztes Mal Feuer, Wasser, Dampf'));
      if (!h.bereit) { d.append(el('div', 'lade', h.ladetext || 'Das Bad wird gebaut …')); return d; }
      neuGefragt = false;
      if (i.gespeichert) liste.append(knopf('Weiterspielen', h.ruf.weiter, 'haupt'));
      liste.append(knopf('Neues Spiel', (k) => { if (i.gespeichert && !neuGefragt) { neuGefragt = true; k.textContent = 'Von vorn beginnen? Der alte Stand geht verloren'; return; } h.ruf.neu(); }, i.gespeichert ? '' : 'haupt'));
      liste.append(knopf('Einstellungen', () => zeige('einstellungen', 'start')), knopf('Hilfe', () => zeige('hilfe', 'start'))); mitVollbild(liste);
      if (h.warnung) d.append(el('p', 'warnung', h.warnung));
      d.append(liste, el('p', 'anfang', ANFANG)); return d;
    },
    pause() {
      const d = el('div', 'mitte'), liste = el('div', 'liste'), i = h.hole(); neuGefragt = false;
      d.append(kopf('Pause', i.aufgabe));
      liste.append(knopf('Weiter', h.ruf.fortsetzen, 'haupt'), knopf('Notizbuch', () => zeige('notizbuch', 'pause')), knopf('Einstellungen', () => zeige('einstellungen', 'pause')), knopf('Hilfe', () => zeige('hilfe', 'pause')),
        knopf('Neues Spiel', (k) => { if (!neuGefragt) { neuGefragt = true; k.textContent = 'Von vorn beginnen? Der alte Stand geht verloren'; return; } h.ruf.neu(); })); mitVollbild(liste);
      d.append(liste, el('div', 'klein', 'Dein Stand wird von selbst gespeichert.')); return d;
    },
    einstellungen() {
      const d = el('div', 'mitte'), t = el('div', 'regler'), { einst } = h.hole(); d.append(kopf('Einstellungen'));
      const zeile = (name, ding, dazu) => { const z = el('label', 'zeile'); z.append(el('span', '', name), ding); if (dazu) z.append(dazu); t.append(z); };
      const wahl = el('select'); wahl.id = 'wahl-stufe'; for (const s in h.stufen) { const o = el('option', '', h.stufen[s]); o.value = s; o.selected = s === h.stufe; wahl.append(o); } wahl.addEventListener('change', () => h.ruf.stufe(wahl.value)); zeile('Qualität (lädt neu)', wahl);
      const schieber = (name, k, a, b, s, f) => { const r = el('input'); r.type = 'range'; r.min = a; r.max = b; r.step = s; r.value = einst[k]; r.id = 'regler-' + k; const w = el('output', '', f(einst[k])); r.addEventListener('input', () => { w.textContent = f(Number(r.value)); h.ruf.setze(k, Number(r.value)); }); zeile(name, r, w); };
      const pr = (v) => Math.round(v * 100) + ' %';
      if (FINGER.an) schieber('Wisch-Empfindlichkeit', 'finger', 0.3, 2.5, 0.1, pr); else schieber('Maus-Empfindlichkeit', 'maus', 0.3, 2.5, 0.1, pr); schieber('Lautstärke', 'laut', 0, 1, 0.05, pr); schieber('Helligkeit', 'hell', 0.6, 1.8, 0.05, pr);
      const haken = (name, k) => { const c = el('input'); c.type = 'checkbox'; c.checked = einst[k]; c.id = 'haken-' + k; c.addEventListener('change', () => h.ruf.setze(k, c.checked)); zeile(name, c); };
      haken('Kamera-Linse (gewölbtes Bild, dunkle Ecken)', 'linse'); haken('Untertitel für Geräusche', 'untertitel');
      d.append(t, knopf('Zurück', geh)); return d;
    },
    hilfe() {
      const d = el('div', 'mitte'), t = el('table', 'tasten'); d.append(kopf('Hilfe'));
      for (const [a, b] of FINGER.an ? GRIFFE : TASTEN) { const r = el('tr'), l = el('th', '', a); if (a.startsWith('<svg')) l.innerHTML = a; r.append(l, el('td', '', b)); t.append(r); }
      d.append(t, el('p', 'klein', 'Geh nah an Dinge heran und sieh sie an. ' + (FINGER.an ? 'Wenn man etwas tun kann, steht es auf dem Knopf unten rechts.' : 'Wenn man etwas tun kann, steht es unter dem Punkt in der Bildmitte.')), knopf('Zurück', geh)); return d;
    },
    notizbuch() {
      const d = el('div', 'buch'), i = h.hole(), links = el('div', 'seite'), rechts = el('div', 'seite');
      links.append(el('h2', '', 'Aufgabe'), el('p', 'aufgabe', i.aufgabe), el('h2', '', 'Bei mir'));
      const l = el('ul'); for (const x of i.dinge.length ? i.dinge : ['Noch nichts']) l.append(el('li', '', x)); links.append(l);
      links.append(el('h2', '', 'Fotos')); const f = el('div', 'fotos'); for (const b of i.fotos) { const m = el('img'); m.src = b; m.alt = 'Foto'; f.append(m); } if (!i.fotos.length) f.append(el('p', 'klein', FINGER.an ? 'Mit dem Kamera-Knopf machst du ein Foto.' : 'Mit F machst du ein Foto.')); links.append(f);
      rechts.append(el('h2', '', `Zettel (${i.zettel.length} von ${ZETTEL_ZAHL})`));
      for (const n of i.zettel) rechts.append(knopf(ZETTEL[n].titel, () => { zeigeZettel(n, 'notizbuch'); }, 'zettelknopf'));
      if (!i.zettel.length) rechts.append(el('p', 'klein', 'Du hast noch keinen Zettel gefunden.'));
      const unten = el('div', 'fuss'); unten.append(knopf('Zuklappen', geh)); d.append(links, rechts, unten); return d;
    },
    zettel() {
      const d = el('div', 'papier'), z = ZETTEL[nr]; d.append(el('h2', '', z.titel)); for (const a of z.text.split('\n\n')) d.append(el('p', '', a)); d.append(el('p', 'name', UNTERSCHRIFT));
      const k = knopf(FINGER.an ? 'Weglegen' : 'Weglegen (E)', geh); k.classList.add('dunkel'); d.append(k); return d;
    },
    abspann() {
      const d = el('div', 'mitte abspann'); for (const a of ABSPANN) d.append(el('p', '', a)); d.append(kopf('Hamam', 'Danke fürs Anheizen.'));
      const i = h.hole(); d.append(el('p', 'klein', i.zettel.length < ZETTEL_ZAHL ? `Du hast ${i.zettel.length} von ${ZETTEL_ZAHL} Zetteln gefunden. Die anderen liegen noch da.` : 'Du hast alle Zettel von Yusuf gefunden.'), knopf('Noch ein wenig bleiben', h.ruf.fortsetzen, 'haupt')); return d;
    },
  };
  let nr = 1;
  function zeige(name, von = null) {
    offen = name; zurueck = von; boden.replaceChildren(); boden.className = name ? 'an ' + name : '';
    if (name) { boden.append(SEITEN[name]()); boden.scrollTop = 0; }
    $('punkt').classList.toggle('weg', !!name); if (name) { hinweis(null); $('meldung').classList.remove('an'); $('untertitel').classList.remove('an'); }
  }
  function geh() { if (zurueck) zeige(zurueck); else h.ruf.fortsetzen(); }
  function zeigeZettel(n, von = null) { nr = n; zeige('zettel', von); }

  let hinweisText = null, mUhr = 0, uUhr = 0;
  function hinweis(t) { if (t === hinweisText) return; hinweisText = t; $('hinweis').textContent = t || ''; $('hinweis').classList.toggle('an', !!t); $('punkt').classList.toggle('nah', !!t); }
  function melde(t, sek = 4.5) { $('meldung').textContent = t; $('meldung').classList.add('an'); clearTimeout(mUhr); mUhr = setTimeout(() => $('meldung').classList.remove('an'), sek * 1000); }
  function untertitel(t) { if (offen) return; $('untertitel').textContent = `[ ${t} ]`; $('untertitel').classList.add('an'); clearTimeout(uUhr); uUhr = setTimeout(() => $('untertitel').classList.remove('an'), 3000); }
  function ladetext(t) { h.ladetext = t; const e = boden.querySelector('.lade'); if (e) e.textContent = t; }
  function fertigGeladen() { h.bereit = true; if (offen === 'start') zeige('start'); }
  zeige('start');
  return { zeige, geh, zeigeZettel, hinweis, melde, untertitel, ladetext, fertigGeladen, get offen() { return offen; }, get hinweisText() { return hinweisText; } };
}
