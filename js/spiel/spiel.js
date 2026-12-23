// Führt alles zusammen: Verlauf (zustand.js), Orte (orte.js), 3D-Dinge (bauteile.js), Ton, Menüs, Speichern.
import { frei, raumVon, bodenHoehe, M, TUEREN } from '../masse.js';
import { neuerZustand, tue, moeglich, schritt, aufgabe, dinge, gefundeneZettel, alsText, ausText, HANDLUNGEN, FUELLZEIT } from './zustand.js';
import { STELLEN, NEHMBAR, START, handlungAn, angesehen, standort, abstand, bodenArt } from './orte.js';
import { REGLER } from './spielstoffe.js';
import { baueMenue } from './menue.js';
import { Ton, messeAlles } from './ton.js';
import { FINGER } from './beruehrung.js';

const STAND = 'hamam-spiel', EINST = 'hamam-einstellungen', FOTOS = 'hamam-fotos', SOFORT = 'hamam-sofort';
const VORGABE = { maus: 1, finger: 1, laut: 0.8, hell: 1, linse: true, untertitel: true };
const lies = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const merke = (k, w) => { try { localStorage.setItem(k, JSON.stringify(w)); return true; } catch { return false; } };

// h: { ding, spieler, setze(o), tuer(name, offen, sofort), schattenNeu(), lampen, spot, ofenlicht, dampfKuppel, wasser, wasserStand, helligkeit, linse, abend, leinwand, stufen, stufe, rundgang, linseFest }
export function baueSpiel(h) {
  const D = h.ding, S = h.spieler, himmel0 = h.himmelKuppel.intensity;
  let Z = neuerZustand(), an = false, ton = null, ziel = null, letzterSchritt = 0, speicherUhr = 0, fotoWunsch = null, lampeAn = false, radWinkel = 0, fliesst = 0, abend = 0, uhr = 0, ofenOffen = 0, spaeter = [];
  const einst = { ...VORGABE, ...(lies(EINST) || {}) }; let fotos = lies(FOTOS); if (!Array.isArray(fotos)) fotos = [];

  // ------------------------------------------------------------- Speichern
  const gespeichert = () => { const r = lies(STAND), z = r && ausText(r.zustand); return z ? { zustand: z, ort: r.ort || {}, lampe: !!r.lampe } : null; };
  function speichere() { if (an) merke(STAND, { zustand: Z, ort: { x: S.x, z: S.z, kurs: S.kurs, neig: S.neig }, lampe: lampeAn }); }
  window.addEventListener('pagehide', speichere);

  // ------------------------------------------------------------- Maus fangen, Pause
  let ohneMaus = false;                     // nur zum Prüfen
  const fang = () => { if (ohneMaus || FINGER.an) return; try { h.leinwand.requestPointerLock?.()?.catch?.(() => {}); } catch { /* geht hier nicht, Ziehen mit der Maus geht trotzdem */ } };
  let selbst = false;                       // Maus haben wir selbst losgelassen: kein Pause-Menü
  const lass = () => { if (document.pointerLockElement) { selbst = true; document.exitPointerLock(); } };
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { if (menue.offen) lass(); return; } const s = selbst; selbst = false; if (!s && an && !menue.offen) menue.zeige('pause'); });
  window.addEventListener('blur', () => { if (an && !menue.offen && document.pointerLockElement) menue.zeige('pause'); });

  // Handy: Wer zu einer anderen App wechselt, soll danach in der Pause landen, und der Ton soll schweigen
  document.addEventListener('visibilitychange', () => { if (!document.hidden || !FINGER.an || !an || ohneMaus) return; speichere(); if (!menue.offen) menue.zeige('pause'); if (ton) ton.ctx.suspend(); });

  function weckeTon() {
    if (!ton) { try { if (FINGER.an && navigator.audioSession) navigator.audioSession.type = 'playback'; ton = new Ton(new AudioContext(), { untertitel: (t) => { if (einst.untertitel && an) menue.untertitel(t); } }); ton.laut(einst.laut); dauerTon(); } catch (e) { console.warn('Kein Ton: ' + e.message); } }
    if (ton && ton.ctx.state !== 'running') ton.ctx.resume().catch(() => {});      // am iPhone heißt der Zustand auch 'interrupted'
  }
  const klang = (n, ab = 0) => { if (ton) ton.spiele(n, ab); };

  const menue = baueMenue({
    stufen: h.stufen, stufe: h.stufe, warnung: h.hinweisStart, bereit: false,
    hole: () => ({ zustand: Z, aufgabe: aufgabe(Z), dinge: dinge(Z), zettel: gefundeneZettel(Z), fotos, einst, gespeichert: !!gespeichert() }),
    ruf: {
      neu: () => beginne(null), weiter: () => beginne(gespeichert()),
      fortsetzen: () => { menue.zeige(null); weckeTon(); fang(); },
      setze: (k, w) => { einst[k] = w; merke(EINST, einst); stelleEin(); },
      stufe: (s) => wechsleStufe(s),
    },
  });
  function wechsleStufe(s) { speichere(); localStorage.setItem('hamam-stufe', s); if (an) sessionStorage.setItem(SOFORT, '1'); const u = new URL(location.href); u.searchParams.delete('q'); u.searchParams.delete('spiel'); location.href = u.toString(); }
  function stelleEin() { h.helligkeit.value = einst.hell; if (!h.linseFest) h.linse.value = einst.linse ? 1 : 0; if (ton) ton.laut(einst.laut); }
  stelleEin();

  // ------------------------------------------------------------- Spiel beginnen oder fortsetzen
  function beginne(alt) {
    Z = alt ? alt.zustand : neuerZustand(); an = true; spaeter = []; lampeAn = !!(alt && alt.lampe && Z.getan.lampe); radWinkel = Z.getan.wasser ? 12 : 0; abend = Z.abspann ? 1 : 0; fliesst = Z.getan.wasser ? 1 : 0; ofenOffen = Z.getan.holzRein ? 1 : 0;
    h.setze({ x: START.x, z: START.z, kurs: START.kurs, neig: START.neig });
    h.tuer('vorraum', true, true); h.tuer('keller', !!Z.getan.kellertuer, true); h.tuer('kuppelraum', !!Z.getan.kuppeltuer, true);
    const o = alt && alt.ort; if (o && [o.x, o.z, o.kurs, o.neig].every(Number.isFinite) && frei(o.x, o.z)) h.setze({ x: o.x, z: o.z, kurs: o.kurs, neig: o.neig });
    letzterSchritt = Math.floor(S.schritt / 0.74);
    if (!alt) { fotos = []; merke(FOTOS, fotos); }
    zeigeDinge(); menue.zeige(null); weckeTon(); dauerTon(); fang(); speichere(); menue.melde(aufgabe(Z), 7);
  }

  // Sichtbarkeit aller Dinge nach dem Stand
  function zeigeDinge() {
    const g = Z.getan, frei_ = h.rundgang;
    for (const n of NEHMBAR) { D[n].visible = !g[n] && !(frei_ && n !== 'holz' && n !== 'hoelzer'); D.schimmer[n].visible = an && !g[n]; }
    D.radDran.visible = !!g.radDran || frei_; D.holzRein.visible = !!g.holzRein;
    h.schattenNeu();
  }
  function dauerTon() {
    if (!ton || !an) return; const g = Z.getan;
    ton.dauer('brunnen', true); for (const n of ['feuer', 'kessel']) ton.dauer(n, !!g.feuer, 5); for (const n of ['hahnWarm', 'hahnWarm2', 'becken', 'rohre']) ton.dauer(n, !!g.wasser, 4);
  }

  // ------------------------------------------------------------- Handlungen
  const KLANG = { schluessel: 'schluessel', lampe: 'metall', rad: 'metall', holz: 'holz', hoelzer: 'papier', holzRein: 'holz', radDran: 'metall', kellertuer: 'schloss' };
  function wirke(a) {
    const nummer = /^zettel(\d)$/.exec(a);
    if (nummer) klang('papier'); else if (KLANG[a]) klang(KLANG[a]);
    if (a === 'lampe') lampeAn = true;
    if (a === 'kellertuer') { spaeter.push([0.75, () => { h.tuer('keller', true); klang('tuer'); }]); }
    if (a === 'feuer') { klang('streich'); spaeter.push([1.2, () => { dauerTon(); if (ton) ton.sage('feuer'); }]); }
    if (a === 'wasser') { klang('ventil'); spaeter.push([1.9, () => { klang('wasser'); dauerTon(); }], [4.2, () => klang('riegel')]); }
    if (a === 'kuppeltuer') { h.tuer('kuppelraum', true); klang('tuer'); }
    zeigeDinge(); speichere();
    if (HANDLUNGEN[a].meldung) menue.melde(a === 'lampe' && FINGER.an ? 'Taschenlampe. Der Knopf rechts schaltet sie an und aus.' : HANDLUNGEN[a].meldung);
    if (nummer) { menue.zeigeZettel(Number(nummer[1])); lass(); }
  }
  // benutzt eine Stelle; liefert { ok, grund, handlung }
  function benutze(stelle) {
    const a = handlungAn(Z, stelle); if (!a) return { ok: false, grund: 'Hier ist nichts mehr zu tun.', handlung: null };
    const r = tue(Z, a);
    if (r.ok) wirke(a); else { menue.melde(r.grund); klang(stelle.endsWith('tuer') ? 'zu' : 'metall'); }
    return { ...r, handlung: a };
  }
  function ereignis(e) {
    if (e === 'beckenVoll') { klang('voll'); if (!Z.getan.zettel7) menue.melde('Das Becken ist voll. Am Rand liegt noch ein Zettel.', 6); }
    if (e === 'schluss') { menue.melde('Der Überlauf gluckert. Irgendwo dreht sich ein kleines Rad.', 6); klang('melodie', 1.5); }
    if (e.startsWith('laterne')) klang('laterne');
    if (e === 'abspann') { menue.zeige('abspann'); lass(); }
    speichere();
  }

  // ------------------------------------------------------------- Tasten und Knöpfe
  // name: benutzen, notizbuch, lampe, foto, pause (am PC über Tasten, am Handy über die Knöpfe am Rand)
  function aktion(name) {
    if (h.rundgang || !an || menue.offen) return;
    if (name === 'benutzen' && ziel) benutze(ziel);
    if (name === 'pause') { menue.zeige('pause'); lass(); }
    if (name === 'notizbuch') { menue.zeige('notizbuch'); klang('papier'); lass(); }
    if (name === 'lampe') { if (Z.getan.lampe) { lampeAn = !lampeAn; if (ton) ton.zisch(ton.t + 0.01, 0.015, 0.2, { f0: 2600, q: 2 }); } else menue.melde('Du hast noch keine Taschenlampe.'); }
    if (name === 'foto') foto();
  }
  window.addEventListener('keydown', (e) => {
    if (h.rundgang || !an) return;
    const o = menue.offen;
    if (e.code === 'Tab') e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape') { if (!o) aktion('pause'); else if (o !== 'start') menue.geh(); return; }
    if (o) { if ((o === 'notizbuch' && (e.code === 'Tab' || e.code === 'KeyN')) || ((o === 'zettel' || o === 'abspann') && e.code === 'KeyE')) menue.geh(); return; }
    const name = { KeyE: 'benutzen', Tab: 'notizbuch', KeyN: 'notizbuch', KeyL: 'lampe', KeyF: 'foto' }[e.code]; if (name) aktion(name);
  });

  // ------------------------------------------------------------- Fotos
  const foto = (ohneDatei = false) => new Promise((fertig) => { fotoWunsch = { ohneDatei, fertig }; });
  // direkt nach dem Zeichnen aufgerufen, sonst ist die Leinwand schon wieder leer
  function nachBild() {
    if (!fotoWunsch) return; const w = fotoWunsch; fotoWunsch = null;
    const klein = document.createElement('canvas'), b = h.leinwand.width / h.leinwand.height; klein.width = 260; klein.height = Math.round(260 / b); klein.getContext('2d').drawImage(h.leinwand, 0, 0, klein.width, klein.height);
    fotos = [klein.toDataURL('image/jpeg', 0.72), ...fotos].slice(0, 6); merke(FOTOS, fotos);
    h.leinwand.toBlob((blob) => {
      if (blob && !w.ohneDatei) { const a = document.createElement('a'), d = new Date(), z = (n) => String(n).padStart(2, '0'); a.href = URL.createObjectURL(blob); a.download = `Hamam ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}-${z(d.getMinutes())}-${z(d.getSeconds())}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
      if (blob) menue.melde(w.ohneDatei ? 'Foto gemacht.' : 'Foto gespeichert. Es liegt bei deinen Downloads und im Notizbuch.'); w.fertig(blob);
    }, 'image/jpeg', 0.93);
  }

  // ------------------------------------------------------------- jedes Bild
  const weich = (v, z, dt, t) => (h.sofort() ? z : v + (z - v) * (1 - Math.exp(-dt / t)));
  function bild(dt) {
    if (h.rundgang) return;
    const pause = !an || ['pause', 'einstellungen', 'hilfe', 'start', 'notizbuch'].includes(menue.offen);
    if (!pause) {
      uhr += dt;
      for (const p of spaeter) p[0] -= dt; const jetzt = spaeter.filter((p) => p[0] <= 0); spaeter = spaeter.filter((p) => p[0] > 0); for (const p of jetzt) p[1]();
      if (menue.offen !== 'zettel' || Z.fuellung < 1) for (const e of schritt(Z, dt)) ereignis(e);      // der Schluss wartet, bis der Zettel gelesen ist
      if ((speicherUhr += dt) > 4) { speicherUhr = 0; speichere(); }
    }
    const g = Z.getan, raum = raumVon(S.x, S.z), c = h.kamera;
    // Feuer
    const flacker = 0.84 + 0.1 * Math.sin(uhr * 9.1 + 1.7 * Math.sin(uhr * 2.3)) + 0.08 * Math.sin(uhr * 23.7 + 1) + 0.1 * Math.sin(uhr * 4.3 + 2);
    REGLER.glut.value = Z.glut; h.ofenlicht.intensity = 4.6 * Z.glut * flacker; h.ofenlicht.position.x = ofenX + 0.035 * Math.sin(uhr * 7.3); h.ofenlicht.position.y = ofenY + 0.03 * Math.sin(uhr * 11.1 + 1); D.flammen.visible = Z.glut > 0.01;
    ofenOffen = g.holzRein ? Math.min(1, ofenOffen + dt / 1.1) : 0; { const e = ofenOffen * ofenOffen * (3 - 2 * ofenOffen); D.ofentuer.rotation.y = -2.72 * e; if (ofenOffen > 0 && ofenOffen < 1) h.schattenNeu(); }
    // Ventil, Wasser, Dampf
    if (g.wasser && !pause) { radWinkel = Math.min(12, radWinkel + dt * 5); if (radWinkel >= 9) fliesst = Math.min(1, fliesst + dt / 2); }
    D.radDreher.rotation.z = radWinkel; REGLER.fliesst.value = fliesst;
    for (const n of ['strahlWarm', 'strahlKuppel', 'einlauf']) D[n].visible = fliesst > 0.02;
    const stand = M.grund + 0.07 + (M.wasser - M.grund - 0.07) * Z.fuellung; h.wasserStand.value = stand; h.wasser.position.y = stand - M.wasser; D.einlauf.scale.y = 0.47 - stand; D.spritzer.position.y = stand - M.wasser;
    h.dampfKuppel.value = 0.3 + 0.75 * Z.fuellung * Z.fuellung * (3 - 2 * Z.fuellung) + (Z.fuellung > 0 ? 0.05 : 0);
    REGLER.dampf.value = Math.min(1, Z.fuellung * 1.3) * (g.wasser ? 1 : 0);
    for (const s of D.schwaden) { const u = s.userData, p = (uhr * 0.035 + u.phase) % 1; s.visible = Z.fuellung > 0.02; s.position.set(Math.cos(u.w + p * 1.4) * (u.r + p * 0.5), stand + 0.55 + p * 1.7, Math.sin(u.w + p * 1.4) * (u.r + p * 0.5)); s.material.opacity = Math.sin(p * Math.PI) ** 1.2; }
    // Laternen und Abendlicht
    abend = weich(abend, Z.schluss >= 0 ? Math.min(1, Z.schluss / 11) : 0, dt, 0.8); h.abend(abend);
    h.himmelKuppel.intensity = himmel0 * (1 + 1.1 * (1 - Z.laternen / 4));      // solange die Laternen aus sind, etwas mehr Himmelslicht
    D.laternen.forEach((m, i) => { const ein = i < Z.laternen, l = h.lampen.kuppelraum[i], soll = ein ? (1.3 + 1.7 * abend) * (0.96 + 0.04 * Math.sin(uhr * 7 + i * 2)) : 0; m.visible = ein; l.intensity = weich(l.intensity, soll, dt, 0.35); });
    // Taschenlampe: folgt dem Blick mit kleiner Verzögerung
    h.spot.intensity = lampeAn && g.lampe ? 2.6 : 0; c.getWorldDirection(blick); const w = h.sofort() ? 1 : 1 - Math.exp(-dt * 13); traeg.lerp(blick, w).normalize();
    h.spot.position.copy(c.position).addScaledVector(rechts.set(-blick.z, 0, blick.x).normalize(), 0.12); h.spot.position.y -= 0.14; h.spot.target.position.copy(c.position).addScaledVector(traeg, 4); h.spot.target.updateMatrixWorld();
    // Schimmer: nur aus der Nähe, ruhig atmend
    for (const n of NEHMBAR) { const s = D.schimmer[n]; if (!s.visible) continue; const d = s.position.distanceTo(c.position); s.material.opacity = Math.max(0, Math.min(1, (6 - d) / 2.5)) * Math.min(1, 0.25 + Math.max(0, d - 0.8) * 0.9) * (0.35 + 0.65 * Math.sin(uhr * 1.7 + s.position.x * 3) ** 4); }
    // Hinweis unter dem Punkt
    ziel = an && !menue.offen ? angesehen(Z, c.position.toArray(), blick.toArray(), raum) : null;
    if (!menue.offen) menue.hinweis(ziel ? hinweisFuer(ziel) : null);
    raus.finger?.bild(menue.hinweisText, !g.lampe ? 0 : lampeAn ? 2 : 1);
    // Ton
    if (ton && an) {
      ton.bild(c.position.toArray(), S.kurs, raum);
      const n = Math.floor(S.schritt / 0.74); if (n !== letzterSchritt) { if (n > letzterSchritt) ton.schritt(bodenArt(S.x, S.z), Math.hypot(S.vx, S.vz) > 2, raum === 'kuppelraum' ? 1 : raum === 'warmraum' ? 0.5 : 0); letzterSchritt = n; }
    }
  }
  const ofenX = h.ofenlicht.position.x, ofenY = h.ofenlicht.position.y;
  const blick = h.kamera.position.clone(), traeg = blick.clone().set(0, 0, -1), rechts = blick.clone();
  function hinweisFuer(st) {
    const a = handlungAn(Z, st), m = moeglich(Z, a), vorn = FINGER.an ? '' : 'E · ';
    if (m.ok) return vorn + HANDLUNGEN[a].text;
    if (st === 'kellertuer' || st === 'kuppeltuer') return vorn + 'Tür öffnen';
    return vorn + (st === 'ofen' ? 'Ofen ansehen' : 'Ventil ansehen');
  }

  // ------------------------------------------------------------- nach dem Laden
  function bereit(wunsch) {
    zeigeDinge(); if (h.rundgang) { for (const n of ['strahlWarm', 'strahlKuppel', 'einlauf', 'flammen']) D[n].visible = false; for (const s of D.schwaden) s.visible = false; menue.zeige(null); document.getElementById('punkt').classList.add('weg'); return; }
    h.tuer('keller', false, true); h.tuer('kuppelraum', false, true); menue.fertigGeladen();
    const sofort = sessionStorage.getItem(SOFORT); sessionStorage.removeItem(SOFORT);
    if (wunsch === 'neu') beginne(null); else if (wunsch === 'weiter' || sofort) { const g = gespeichert(); if (g) beginne(g); }
  }
  // Browser geben Ton erst nach einem Klick, Tastendruck oder (am Handy) beim Loslassen des Fingers frei
  for (const art of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(art, () => { if (an) weckeTon(); });

  const raus = {
    finger: null, aktion, speichere,
    bild, nachBild, bereit, menue, einst, stufe: wechsleStufe,
    get haelt() { return !h.rundgang && !!menue.offen; }, get an() { return an; },
    // Hilfen zum Prüfen in der Konsole
    hilfen: {
      benutze: (name) => benutze(name), neu: () => beginne(null), weiter: () => { const g = gespeichert(); if (g) beginne(g); return !!g; }, speichere, gespeichert, foto, menue, orte: STELLEN,
      geheZu(name) { const s = standort(name); if (s) h.setze({ x: s.x, z: s.z, kurs: s.kurs, neig: s.neig }); return s; },
      stand: () => ({ zustand: JSON.parse(alsText(Z)), aufgabe: aufgabe(Z), dinge: dinge(Z), ziel, hinweis: menue.hinweisText, offen: menue.offen, lampeAn, fliesst, ton: ton ? ton.ctx.state : 'aus', tueren: Object.fromEntries(['vorraum', 'keller', 'kuppelraum'].map((n) => [n, TUEREN[n].offen])), fotos: fotos.length }),
      vor(sek) { for (let i = 0; i < sek * 10; i++) { uhr += 0.1; for (const p of spaeter) p[0] -= 0.1; const j = spaeter.filter((p) => p[0] <= 0); spaeter = spaeter.filter((p) => p[0] > 0); for (const p of j) p[1](); for (const e of schritt(Z, 0.1)) ereignis(e); if (Z.getan.wasser) { radWinkel = Math.min(12, radWinkel + 0.5); if (radWinkel >= 9) fliesst = Math.min(1, fliesst + 0.05); } } },
      ohneMaus() { ohneMaus = true; lass(); }, abstand: (n) => abstand(n, S.x, S.z), boden: () => bodenHoehe(S.x, S.z), get ton() { return ton; }, weckeTon, messeTon: messeAlles, FUELLZEIT,
    },
  };
  return raus;
}
