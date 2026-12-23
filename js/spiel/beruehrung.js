// Bedienung mit dem Finger: links ein Steuerknüppel zum Gehen, rechts wischen zum Umsehen, am rechten
// Rand die Knöpfe. Am PC ohne Berührung passiert hier nichts.
const frage = new URLSearchParams(location.search);
// Handy oder Tablet: Der Finger ist das wichtigste Zeigegerät (?handy=1 oder ?handy=0 erzwingt es zum Prüfen)
export const HANDY = frage.has('handy') ? frage.get('handy') !== '0' : navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches;
// an = gerade wird mit dem Finger gespielt. x, y = Richtung des Knüppels (Länge 1), tempo in m/s
export const FINGER = { an: false, x: 0, y: 0, tempo: 0 };

const WEIT = 58, TOT = 0.14;                 // Weg des Knüppels in Pixeln, tote Mitte
const GEHEN = 1.5, SCHNELL = 3.0;            // wie am PC ohne und mit Umschalt
const GRAD = 0.3;                            // Drehung je Pixel Wischen bei 100 %

const bild = (innen) => `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${innen}</svg>`;
export const ZEICHEN = {
  pause: bild('<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="2.4"/>'),
  buch: bild('<path d="M12 6.5C10 5 7 4.6 3.5 5v13c3.500-.4 6.500 0 8.500 1.500 2-1.500 5-1.900 8.500-1.500V5C17 4.600 14 5 12 6.500zM12 6.500v13"/>'),
  foto: bild('<path d="M3.500 8h4l1.600-2.500h5.800L16.500 8h4v10.500h-17z"/><circle cx="12" cy="13" r="3.300"/>'),
  lampe: bild('<path d="M4 9.500h9l3-2.500v10l-3-2.500H4zM18.500 12h2.500M18.300 8.200l2-1.200M18.300 15.800l2 1.200"/>'),
  quer: bild('<rect x="4" y="3" width="8" height="14" rx="1.500" opacity=".5"/><rect x="8" y="13" width="13" height="8" rx="1.500"/><path d="M15 4.500c2.600.3 4 1.800 4.200 4.300M17.400 7.300l1.800 1.800 1.700-1.900"/>'),
};

// Vollbild, wo der Browser es erlaubt (am iPhone in Safari meist nicht, dann gibt es keinen Knopf)
export const vollbild = {
  geht: () => !!(document.fullscreenEnabled && document.documentElement.requestFullscreen),
  an: () => !!document.fullscreenElement,
  async wechsle() {
    try {
      if (document.fullscreenElement) { await document.exitFullscreen(); return; }
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation?.lock?.('landscape');      // dreht das Bild quer, wo das geht
    } catch { /* geht hier nicht */ }
  },
};

// h: { aktion(name), sieh(gradSeite, gradHoch), empfindlich(), offen() }
export function baueBeruehrung(h) {
  const el = (id, klasse, innen = '') => { const e = document.createElement('div'); if (id) e.id = id; if (klasse) e.className = klasse; e.innerHTML = innen; return e; };
  const feld = el('fingerfeld'), ring = el('ring', '', '<i></i>'), griff = ring.firstChild, leiste = el('knopfleiste');
  const zeiger = new Map();                  // je Finger: was er tut und wo er zuletzt war

  function schalte(an) {
    if (an === FINGER.an) return; FINGER.an = an; document.body.classList.toggle('finger', an); leere();
  }
  function leere() { zeiger.clear(); FINGER.x = FINGER.y = FINGER.tempo = 0; ring.classList.remove('an'); ring.style.left = ring.style.top = ''; griff.style.transform = ''; }

  // ---- Knüppel und Wischen
  function knueppel(z, x, y) {
    let dx = x - z.x0, dy = y - z.y0; const l = Math.hypot(dx, dy), a = Math.min(1, l / WEIT);
    if (l > WEIT) { dx *= WEIT / l; dy *= WEIT / l; }
    griff.style.transform = `translate(${dx}px, ${dy}px)`;
    if (a < TOT) { FINGER.tempo = 0; return; }
    const k = (a - TOT) / (1 - TOT); FINGER.x = dx / (WEIT * a); FINGER.y = dy / (WEIT * a);
    FINGER.tempo = k < 0.7 ? GEHEN * k / 0.7 : GEHEN + (SCHNELL - GEHEN) * (k - 0.7) / 0.3;      // ganz außen = schnell
    ring.classList.toggle('schnell', k > 0.85);
  }
  feld.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return; e.preventDefault();
    const tut = e.clientX < window.innerWidth / 2 ? 'gehen' : 'sehen';
    for (const z of zeiger.values()) if (z.tut === tut) return;      // je Seite zählt nur der erste Finger
    const z = { tut, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; zeiger.set(e.pointerId, z);
    if (tut === 'gehen') { ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px'; ring.classList.add('an'); knueppel(z, e.clientX, e.clientY); }
  });
  window.addEventListener('pointermove', (e) => {
    const z = zeiger.get(e.pointerId); if (!z) return;
    if (z.tut === 'gehen') knueppel(z, e.clientX, e.clientY);
    else { const f = GRAD * h.empfindlich(); h.sieh((e.clientX - z.x) * f, (e.clientY - z.y) * f); }
    z.x = e.clientX; z.y = e.clientY;
  });
  const hoch = (e) => {
    const z = zeiger.get(e.pointerId); if (!z) return; zeiger.delete(e.pointerId);
    if (z.tut === 'gehen') { FINGER.x = FINGER.y = FINGER.tempo = 0; ring.classList.remove('an', 'schnell'); ring.style.left = ring.style.top = ''; griff.style.transform = ''; }
  };
  window.addEventListener('pointerup', hoch); window.addEventListener('pointercancel', hoch); window.addEventListener('blur', leere);

  // ---- Knöpfe. Sie reagieren auf jeden Finger einzeln, auch während ein anderer den Knüppel hält
  // (ein gewöhnlicher Klick käme dann nicht an).
  const ohneKlick = (e) => { if (e.cancelable) e.preventDefault(); };      // sonst träfe ein nachgereichter Klick das frisch geöffnete Menü
  function knopf(name, text, innen, beimLoslassen = false) {
    const k = document.createElement('button'); k.type = 'button'; k.id = 'k-' + name; k.setAttribute('aria-label', text); k.innerHTML = innen;
    const tu = () => h.aktion(name); let unten = null;
    k.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); k.classList.add('gedrueckt'); unten = e.pointerId; if (!beimLoslassen) tu(); });
    k.addEventListener('pointerup', (e) => { k.classList.remove('gedrueckt'); if (unten === e.pointerId && beimLoslassen) tu(); unten = null; });
    k.addEventListener('pointercancel', () => { k.classList.remove('gedrueckt'); unten = null; });
    k.addEventListener('touchend', ohneKlick, { passive: false });
    k.addEventListener('click', (e) => { if (e.detail === 0) tu(); });      // Tastatur und Vorlesehilfen
    leiste.append(k); return k;
  }
  knopf('pause', 'Pause', ZEICHEN.pause); knopf('notizbuch', 'Notizbuch', ZEICHEN.buch);
  knopf('foto', 'Foto', ZEICHEN.foto, true);      // erst beim Loslassen: Vorher lassen Browser kein Speichern zu
  const kLampe = knopf('lampe', 'Taschenlampe', ZEICHEN.lampe), kNutz = knopf('benutzen', 'Benutzen', '<span>Benutzen</span>'), nutzText = kNutz.firstChild;

  const quer = el('quer', '', ZEICHEN.quer + '<span>Bitte das Handy quer halten</span>');
  quer.addEventListener('click', () => quer.remove());      // antippen blendet den Hinweis aus

  document.body.append(feld, ring, leiste, quer);

  // ---- Seite ruhig halten: kein Zoomen, Rollen, Markieren, Menü bei langem Druck
  for (const art of ['gesturestart', 'contextmenu']) document.addEventListener(art, (e) => { if (FINGER.an) e.preventDefault(); });
  feld.addEventListener('touchmove', ohneKlick, { passive: false }); feld.addEventListener('touchend', ohneKlick, { passive: false });

  // Geräte mit Maus UND Berührung (manche Laptops): Es gilt, was zuletzt benutzt wurde
  if (HANDY) schalte(true);
  else window.addEventListener('pointerdown', (e) => schalte(e.pointerType === 'touch'), true);

  let warOffen = null, warText = null, warLampe = null;
  return {
    // jedes Bild: Knöpfe an den Stand anpassen. lampe: 0 = noch keine, 1 = aus, 2 = an
    bild(text, lampe) {
      if (!FINGER.an) return;
      const offen = h.offen(); if (offen !== warOffen) { warOffen = offen; document.body.classList.toggle('im-spiel', !offen); if (offen) leere(); }
      if (text !== warText) { warText = text; nutzText.textContent = text || 'Benutzen'; kNutz.classList.toggle('nah', !!text); kNutz.setAttribute('aria-label', text || 'Benutzen'); }
      if (lampe !== warLampe) { warLampe = lampe; kLampe.classList.toggle('fehlt', lampe === 0); kLampe.classList.toggle('leuchtet', lampe === 2); }
    },
  };
}
