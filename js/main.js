// Hamam. Hauptprogramm: Bild, Licht, Steuerung, Anzeige.
import * as THREE from 'three';
import {
  Fn, pass, mrt, normalView, velocity, velocityViewZ, vec2, vec3, vec4, float, packNormalToRGB, unpackRGBToNormal,
  sample, screenUV, rtt, builtinAOContext, uniform, length, smoothstep, mix, convertToTexture, lights,
  interleavedGradientNoise, screenCoordinate, time, texture, luminance, renderOutput,
} from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { reprojectedBeauty } from 'three/addons/tsl/display/ReprojectedBeautyNode.js';
import { bilateralBlur } from 'three/addons/tsl/display/BilateralBlurNode.js';
import { depthAwareBlend } from 'three/addons/tsl/display/depthAwareBlend.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { M, W, V, K, TUEREN, begrenze, frei, bodenHoehe, raumVon, sichtbar, sonnenRichtung } from './masse.js';
import { baueRaum } from './raum.js';
import { baueWarmraum } from './raeume/warmraum.js';
import { baueVorraum } from './raeume/vorraum.js';
import { baueKeller } from './raeume/keller.js';
import { baueTueren } from './raeume/tueren.js';
import { RaumStrahlen } from './strahlen.js';
import { baueStoffe, baueWasser, baueBrunnenWasser, baueStrahlWasser, baueBeckenWasser, NASS, WASSER, wasserStand, himmelTon } from './stoffe.js';
import { baueSpielStoffe, REGLER } from './spiel/spielstoffe.js';
import { baueSpiegelung, spiegelAn, bildNr } from './spiegelung.js';
import { ladeRaumlicht, mitRaumlicht } from './licht.js';
import { OHNE_KARTE } from './lichtkarte.js';
import { ladeFotos } from './fotostoffe.js';
import { baueBauteile } from './spiel/bauteile.js';
import { baueSpiel } from './spiel/spiel.js';
import { START } from './spiel/orte.js';
import { HANDY, FINGER, baueBeruehrung } from './spiel/beruehrung.js';

const fehlerFeld = document.getElementById('fehler');
const melde = (t) => { fehlerFeld.textContent += t + '\n'; console.error(t); };
window.addEventListener('error', (e) => melde('Fehler: ' + e.message));
window.addEventListener('unhandledrejection', (e) => melde('Fehler: ' + (e.reason && e.reason.message || e.reason)));

const frage = new URLSearchParams(location.search);
// Gebackenes Licht (siehe werkzeug/licht). Lädt schon, während alles andere entsteht. Fehlt die Datei, bleibt das einfache alte Licht.
const gebacken = frage.has('ohnelicht') ? null : ladeRaumlicht('./daten/licht.bin').catch((e) => { console.warn('Ohne gebackenes Licht: ' + e.message); return null; });
const STUFEN = {
  // Handy: Auflösung nach Bildfläche (siehe bildpunkte), kleine Schattenkarten. voll = Spiegelungen aus dem Bild und Kantenglättung über mehrere Bilder
  handy: { name: 'HANDY', aufl: 1, schatten: 1024, voll: false, strahlen: 22 },
  einfach: { name: 'EINFACH', aufl: 0.7, schatten: 2048, voll: false, strahlen: 28 },
  mittel: { name: 'MITTEL', aufl: 0.75, schatten: 4096, voll: true, spiegel: 10, strahlen: 30 },
  hoch: { name: 'HOCH', aufl: 1.0, schatten: 4096, voll: true, spiegel: 12, strahlen: 40, ecken: 0.5 },
  maximal: { name: 'MAXIMAL', aufl: 1.25, schatten: 4096, voll: true, spiegel: 20, strahlen: 80, ecken: 0.5 },
};
// Ohne WebGPU weicht three.js von selbst auf WebGL 2 aus. Hier schon vorher nachsehen, damit die Stufe dazu passt.
const adapter = navigator.gpu && !frage.has('webgl') ? await navigator.gpu.requestAdapter({ featureLevel: 'compatibility' }).catch(() => null) : null;
const ohneWebGPU = !adapter;
const LAEDT = 'hamam-laedt';
let stufenName = frage.get('q') || localStorage.getItem('hamam-stufe') || (HANDY ? 'handy' : ohneWebGPU ? 'einfach' : 'mittel'), hinweisStart = '';
if (!STUFEN[stufenName]) stufenName = HANDY ? 'handy' : 'mittel';
if (ohneWebGPU) {
  if (STUFEN[stufenName].voll) stufenName = HANDY ? 'handy' : 'einfach';      // die Spiegelungen aus dem Bild sind nur mit WebGPU geprüft
  hinweisStart = 'Dieser Browser kann nur die einfache Grafik zeigen. Schöner wird es mit Chrome auf Android, einem aktuellen iPhone oder iPad, oder am PC mit Chrome oder Edge.';
} else if (HANDY && stufenName !== 'handy' && localStorage.getItem(LAEDT) && !frage.has('q')) {
  // Beim letzten Mal ist das Laden nicht fertig geworden: Die Stufe war wohl zu schwer für das Gerät
  stufenName = 'handy'; localStorage.setItem('hamam-stufe', 'handy'); hinweisStart = 'Die Qualität war für dieses Gerät wohl zu hoch. Sie steht jetzt wieder auf HANDY.';
}
if (HANDY) localStorage.setItem(LAEDT, '1');
const Q = STUFEN[stufenName];
const fotos = frage.has('ohnefoto') ? null : ladeFotos({ sparsam: Q === STUFEN.handy });
// Die Stufe HANDY gibt es am PC nur, wenn sie über die Adresse gewählt wurde
const auswahl = Object.keys(STUFEN).filter((s) => (s !== 'handy' || HANDY || stufenName === 'handy') && !(ohneWebGPU && STUFEN[s].voll));
// Rundgang: nur das Gebäude ansehen, ohne Menü und Spiel (alle Türen offen, Becken voll, Laternen an)
const rundgang = frage.has('ohnestart');

const renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL: ohneWebGPU });
// Bildpunkte je Seitenpunkt. HANDY: höchstens 1 und nie mehr als etwa 520.000 Punkte im ganzen Bild (wichtig für
// Tablets); ist das Gerät trotzdem zu langsam, wird `sparen` von selbst kleiner (siehe passeAn).
let sparen = 1;
const bildpunkte = () => (Q === STUFEN.handy ? Math.min(1, Math.sqrt(520000 / (window.innerWidth * window.innerHeight))) * sparen : Math.min(window.devicePixelRatio, 2) * Q.aufl);
renderer.setPixelRatio(bildpunkte());
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const szene = new THREE.Scene();
szene.background = new THREE.Color(0.55, 0.72, 1.0);
szene.backgroundIntensity = 7;

// Handys sind quer sehr breit und hochkant sehr schmal: Sichtfeld so wählen, dass es quer so breit ist wie am PC (16:9)
const sichtfeld = () => { const b = window.innerWidth / window.innerHeight; return !HANDY ? 72 : b < 1 ? 84 : b > 16 / 9 ? 2 * Math.atan(Math.tan(36 * Math.PI / 180) * 16 / 9 / b) * 180 / Math.PI : 72; };
const kamera = new THREE.PerspectiveCamera(sichtfeld(), window.innerWidth / window.innerHeight, 0.08, 60);
kamera.rotation.order = 'YXZ';

// ---------------------------------------------------------------- Licht
// Jeder Raum hat seine eigene Lichterliste. Ein Raum rechnet nur seine Lichter (schnell) und
// kein Licht scheint durch Wände in den Nachbarraum. Es gibt drei Sonnenlichter mit je eigener
// Schattenkarte, damit die Karte des Kuppelraums so scharf bleibt wie vorher (±9,5 m, 4096).
// Da sich nichts bewegt außer den Türen, werden die Schattenkarten nur beim Start und bei
// Türbewegungen neu gezeichnet.
function baueSonne(name, hoehe, azimut, farbe, staerke, ziel, halb, karte) {
  const r = sonnenRichtung(hoehe, azimut), l = new THREE.DirectionalLight(farbe, staerke);
  l.name = name;
  l.target.position.set(...ziel);
  l.position.set(ziel[0] + r[0] * 30, ziel[1] + r[1] * 30, ziel[2] + r[2] * 30);
  l.castShadow = true;
  l.shadow.mapSize.set(karte, karte);
  Object.assign(l.shadow.camera, { left: -halb, right: halb, top: halb, bottom: -halb, near: 8, far: 52 });
  l.shadow.bias = -0.0006; l.shadow.normalBias = 0.025; l.shadow.radius = 1.6;
  l.shadow.autoUpdate = false; l.shadow.needsUpdate = true;
  szene.add(l, l.target);
  return l;
}
const sonne = baueSonne('sonne', Number(frage.get('sonne') || 52), Number(frage.get('azimut') || 205), new THREE.Color(1.0, 0.92, 0.80), 34, [0, 2.5, 0], 9.5, Q.schatten);
{ const r = sonnenRichtung(Number(frage.get('sonne') || 52), Number(frage.get('azimut') || 205)); sonne.position.set(r[0] * 30, r[1] * 30, r[2] * 30); }   // genau wie in der Grafik-Probe
const sonneVor = baueSonne('sonneVor', 60, 205, new THREE.Color(1.0, 0.91, 0.76), 13, [-16.5, 3.0, 0], 10.6, Q.schatten);
const sonneKeller = baueSonne('sonneKeller', 29, 249, new THREE.Color(1.0, 0.93, 0.82), 26, [-10.6, -0.6, -11.6], 7.4, Math.min(2048, Q.schatten));
const sonnen = [sonne, sonneVor, sonneKeller];

const [raumlicht] = await Promise.all([gebacken, fotos]);
const LICHT = {
  kuppelraum: { himmel: 0.24, oben: [0.80, 0.82, 0.92], unten: [0.95, 0.68, 0.46], belichtung: 2.7, weiss: [0.95, 0.99, 1.09], sonne, ort: [0, 1.5, 0], kasten: [[-7.2, 0, -7.2], [7.2, 9.0, 7.2]] },
  warmraum: { himmel: 0.22, oben: [0.85, 0.8, 0.8], unten: [0.95, 0.62, 0.38], belichtung: 3.7, weiss: [0.86, 0.97, 1.36], sonne: sonneVor, ort: [-10.6, 1.6, 0.3], kasten: [[W.x0, 0, W.z0], [W.x1, 4.1, W.z1]] },
  vorraum: { himmel: 0.6, belichtung: 2.7, weiss: [0.94, 0.99, 1.12], sonne: sonneVor, ort: [V.cx + 2.3, 1.7, -1.6], kasten: [[V.x0, 0, V.z0], [V.x1, 7.6, V.z1]] },
  keller: { himmel: 0.17, oben: [0.72, 0.74, 0.85], unten: [0.75, 0.55, 0.4], belichtung: 6.2, weiss: [0.80, 1.0, 1.34], sonne: sonneKeller, ort: [-10.4, K.boden + 1.4, -13.2], kasten: [[K.x0, K.boden, K.z0], [K.x1, 0, K.z1]] },
};
if (raumlicht) for (const n in LICHT) raumlicht[n].kasten = { a: LICHT[n].kasten[0], b: LICHT[n].kasten[1], ort: LICHT[n].ort };
const lampen = {};
// Taschenlampe: sitzt an der Kamera, darum braucht sie keinen Schatten (was sie anstrahlt, sieht man auch)
const spot = new THREE.SpotLight(new THREE.Color(1.0, 0.86, 0.66), 0, 18, 0.5, 0.95, 1.1);
spot.name = 'taschenlampe'; szene.add(spot, spot.target);
function lichterFuer(name, liste) {
  const L = LICHT[name];
  L.himmelLicht = raumlicht ? null : new THREE.HemisphereLight(new THREE.Color(...(L.oben || [0.75, 0.82, 1.0])), new THREE.Color(...(L.unten || [0.5, 0.42, 0.32])), L.himmel);
  lampen[name] = liste.map((o) => {
    const l = new THREE.PointLight(new THREE.Color(...o.farbe), o.staerke, o.weite, 2);
    l.position.set(...o.ort); l.userData.nurGlanz = !!raumlicht; return l;
  });
  szene.add(...lampen[name]); if (L.himmelLicht) szene.add(L.himmelLicht);
  L.knoten = lights([L.sonne, ...(L.himmelLicht ? [L.himmelLicht] : []), ...lampen[name], spot]);
}

// ---------------------------------------------------------------- Räume
const stoffe = { ...baueStoffe(), ...baueSpielStoffe() };
// Vorlauf und voriges Bild müssen schon hier stehen: Nasse Böden und Wasser spiegeln daraus
const vorPass = Q.voll ? pass(szene, kamera, { type: THREE.UnsignedByteType }) : null, schoenPass = pass(szene, kamera);
const vorigesBild = Q.voll ? rtt(reprojectedBeauty(schoenPass, vorPass).min(vec4(12, 12, 12, 1))) : null;
const spiegelt = Q.voll && frage.get('spiegel') !== '0' ? baueSpiegelung({ tiefe: texture(vorPass.renderTarget.depthTexture), farbe: texture(vorigesBild.value), kamera, schritte: Number(frage.get('spiegel') || Q.spiegel) }) : null;
const raumStoffe = {};
// derselbe Stoff mit dem Licht und dem Spiegelbild eines bestimmten Raums. art: wie die Stelle ihr gebackenes Licht findet (siehe licht.js)
function mitLicht(raumName, m, art = 'frei', nass = null) {
  if (!m.isMeshStandardNodeMaterial) return m;
  m.lightsNode = LICHT[raumName].knoten;
  if (raumlicht) mitRaumlicht(m, raumlicht[raumName].knoten(art, m.userData.spiegel ?? 1, spiegelt && nass !== null ? spiegelt(nass) : null));
  if (frage.has('frisch') && m.colorNode) m.colorNode = m.colorNode.mul(1 + Number(frage.get('frisch')) * 1e-7);   // nur zum Messen: erzwingt neu gebaute Shader
  (raumStoffe[raumName] ||= new Set()).add(m);
  return m;
}
const vorrat = {};
function stoffFuer(raumName, name, art = 'frei') {
  if (!stoffe[name]) throw new Error('Stoff fehlt: ' + name);
  return vorrat[raumName + '/' + name + '/' + art] ||= mitLicht(raumName, stoffe[name].isMeshStandardNodeMaterial ? stoffe[name].clone() : stoffe[name], art, art !== 'frei' ? NASS[name] ?? null : null);
}
const raeume = {}, netze = {};
function stelleRaum(name, bau) {
  const gruppe = new THREE.Group(); gruppe.name = name; netze[name] = {};
  for (const st in bau.teile) {
    const art = raumlicht && !OHNE_KARTE.has(st) ? (raumlicht[name].gibOrte(st, bau.teile[st]) ? raumlicht[name].artVon(st) : (console.warn(`Gebackenes Licht passt nicht: ${name}/${st}. Neu backen!`), 'frei')) : 'frei';
    const netz = new THREE.Mesh(bau.teile[st], stoffFuer(name, st, art));
    netz.name = `${name}-${st}`;
    const leuchtet = st === 'glas' || st === 'glasVor' || st === 'flamme';
    netz.castShadow = !leuchtet; netz.receiveShadow = !leuchtet;
    if (st === 'laternenGlas') { netz.layers.set(1); netz.castShadow = false; netz.renderOrder = 2; }      // durchsichtig wie das Wasser
    gruppe.add(netz); netze[name][st] = netz;
  }
  szene.add(gruppe); raeume[name] = gruppe;
}
const bau = { kuppelraum: baueRaum(), warmraum: baueWarmraum(), vorraum: baueVorraum(), keller: baueKeller() };
const beckenWasser = {}; for (const n in bau) if (bau[n].teile.kurnaWasser) { beckenWasser[n] = bau[n].teile.kurnaWasser; delete bau[n].teile.kurnaWasser; }
bau.kuppelraum.lichter = bau.kuppelraum.laternen.map((o) => ({ ort: o.toArray(), farbe: [1.0, 0.55, 0.22], staerke: 1.3, weite: 11 }));
for (const name in bau) { lichterFuer(name, bau[name].lichter); stelleRaum(name, bau[name]); }
// Wasser liegt auf einer eigenen Ebene: zählt nicht für das indirekte Licht
const durchsichtig = [];
function stelleWasser(name, raumName, geo, stoff) {
  const n = new THREE.Mesh(geo, mitLicht(raumName, stoff, 'frei', WASSER.includes(stoff) ? 1 : null)); n.name = name; n.layers.set(1); n.receiveShadow = true;      // sonst schiene die Sonne durch Wände auf das Wasser
  raeume[raumName].add(n); durchsichtig.push(n); return n;
}
const wasser = stelleWasser('wasser', 'kuppelraum', bau.kuppelraum.wasser, baueWasser());
for (const n in beckenWasser) stelleWasser('beckenwasser-' + n, n, beckenWasser[n], baueBeckenWasser());
stelleWasser('brunnenwasser', 'vorraum', bau.vorraum.wasser, baueBrunnenWasser(bau.vorraum.auftreff));
stelleWasser('brunnenstrahl', 'vorraum', bau.vorraum.strahl, baueStrahlWasser()).renderOrder = 1;

// ---------------------------------------------------------------- Spieldinge
// Durchsichtiges (Flammen, Wasserstrahlen, Dampf, Schimmer) liegt wie das Wasser auf der Ebene 1
function stelleFein(name, raumName, o) { o.name = name; o.layers.set(1); o.receiveShadow = true; durchsichtig.push(o); if (raumName) raeume[raumName].add(o); return o; }
function strahlStoff(raumName, dicht = 0.7) { const m = baueStrahlWasser(); m.opacityNode = m.opacityNode.mul(REGLER.fliesst).mul(dicht); return mitLicht(raumName, m); }
const ding = baueBauteile({ raeume, stoffFuer, stelleFein, strahlStoff, stoffe, bau, netze, mitLicht: (raum, n) => { mitLicht(raum, n.material); return n; } });

// ---------------------------------------------------------------- Türen
const tueren = baueTueren(szene, stoffFuer);
// öffnet oder schließt eine Tür. Gibt false zurück, wenn jemand in der Öffnung steht.
function tuer(name, offen = true, sofort = false) {
  const t = tueren[name], d = TUEREN[name];
  if (!t) throw new Error('Tür gibt es nicht: ' + name + ' (' + Object.keys(tueren).join(', ') + ')');
  if (!offen) {
    const [l, q] = d.achse === 'x' ? [spieler.x, spieler.z] : [spieler.z, spieler.x];
    const tief = name === 'keller' ? 1.2 : 0.35;               // die Kellertür schwenkt in den warmen Raum
    if (l > d.von - 0.35 && l < d.bis + tief && Math.abs(q - d.mitte) < d.breite / 2 + 0.3) return false;
  }
  t.ziel = offen ? 1 : 0; d.zu = !offen;
  if (sofort) t.stelle(t.ziel);
  schattenNeu();
  return true;
}
function bewegeTueren(dt) {
  for (const n in tueren) {
    const t = tueren[n], o = TUEREN[n].offen;
    if (o === t.ziel) continue;
    t.stelle(t.ziel > o ? Math.min(t.ziel, o + dt / 1.6) : Math.max(t.ziel, o - dt / 1.6));
    schattenNeu();
  }
}
function schattenNeu() { for (const l of sonnen) l.shadow.needsUpdate = true; }

// Blendet Räume aus, die man durch keine Tür sehen kann. Solange eine Schattenkarte
// neu gezeichnet werden muss, bleibt alles sichtbar (sonst fehlten Wände im Schatten).
function blende() {
  const alle = HM.alleRaeume || sonnen.some((l) => l.shadow.needsUpdate), s = alle ? null : sichtbar(spieler.x, spieler.z);
  for (const n in raeume) raeume[n].visible = alle || s.has(n);
}

// ---------------------------------------------------------------- Bildaufbau
const ebenenAlles = new THREE.Layers(); ebenenAlles.enable(1);
const ebenenFest = new THREE.Layers();

const belichtung = uniform(1.0), helligkeit = uniform(1.0);
const linse = uniform(Number(frage.get('linse') ?? 1));
const pipeline = new THREE.RenderPipeline(renderer);

schoenPass.setLayers(ebenenAlles);
const schoenFarbe = schoenPass.getTextureNode('output');
let tiefe, strom = null, eckenPass = null, bild;

if (Q.voll) {
  // Vorlauf mit einem ganz einfachen Stoff: Tiefe, Flächenrichtung und Bewegung für Spiegelungen, Ecken und Kantenglättung
  vorPass.setLayers(ebenenFest);
  vorPass.overrideMaterial = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  vorPass.setMRT(mrt({ output: packNormalToRGB(normalView), velocity: vec3(velocity, velocityViewZ) }));
  tiefe = vorPass.getTextureNode('depth');
  const vorNormal = vorPass.getTextureNode();
  strom = vorPass.getTextureNode('velocity');
  vorPass.getTexture('velocity').type = THREE.HalfFloatType;
  // Kleine Schatten in Ecken und unter Dingen, die feiner sind als die Lichtkarte (nur obere Stufen)
  if (Q.ecken && frage.get('ecken') !== '0') {
    eckenPass = ao(tiefe, sample((uv) => unpackRGBToNormal(vorNormal.sample(uv))), kamera);
    eckenPass.resolutionScale = Q.ecken; eckenPass.samples.value = 12; eckenPass.radius.value = 0.22; eckenPass.thickness.value = 0.5; eckenPass.useTemporalFiltering = true;
    schoenPass.contextNode = builtinAOContext(eckenPass.getTextureNode().sample(screenUV).r);
  }
} else {
  tiefe = schoenPass.getTextureNode('depth');
}

// Lichtstrahlen im Dampf
const strahlTon = uniform(new THREE.Color(1.0, 0.93, 0.8));
const strahlen = new RaumStrahlen(tiefe, kamera, [
  { sonne, dichte: 1, schwaden: true, wo: (p) => p.x.greaterThan(-7.78) },
  { sonne: sonneKeller, dichte: 0.45, wo: (p) => p.z.lessThan(-4.8).and(p.x.greaterThan(-14.0)) },
  { sonne: sonneVor, dichte: 0.024 },
]);
strahlen.raymarchSteps.value = Q.strahlen;
strahlen.density.value = Number(frage.get('dampf') || 20);
strahlen.maxDensity.value = 0.85;
const strahlenWeich = bilateralBlur(strahlen.getTextureNode());
bild = depthAwareBlend(schoenFarbe, strahlenWeich.getTextureNode(), tiefe, kamera, { blendColor: strahlTon, edgeRadius: 2, edgeStrength: 2 });

if (Q.voll) bild = traa(bild, tiefe, strom, kamera);

// Überstrahlen heller Stellen
const bildT = convertToTexture(bild);
const glanz = bloom(bildT, 0.16, 0.65, 1.6);

// Kamerabild wie bei einer guten Architekturaufnahme: Weißabgleich und Belichtung je Raum, etwas Kontrast;
// Verzeichnung, Farbsaum, dunkle Ecken und Korn nur angedeutet
const weissabgleich = uniform(new THREE.Color(1, 1, 1)), kontrast = uniform(Number(frage.get('kontrast') || 1.1)), farbkraft = uniform(1.05);
const kameraBild = Fn(() => {
  const m = screenUV.sub(0.5);
  const r2 = m.dot(m);
  const k = linse.mul(0.035);
  const uvL = m.mul(r2.mul(k).add(1).sub(k.mul(0.5))).add(0.5);
  const saum = m.mul(r2).mul(linse.mul(0.0016));
  const rr = bildT.sample(uvL.add(saum)).r;
  const gg = bildT.sample(uvL).g;
  const bb = bildT.sample(uvL.sub(saum)).b;
  let farbe = vec3(rr, gg, bb).add(glanz.sample(uvL).rgb).max(0);
  farbe = farbe.mul(mix(1.0, smoothstep(1.15, 0.2, length(m.mul(vec2(1.0, 1.05)))), linse.mul(0.3))).mul(belichtung).mul(helligkeit).mul(weissabgleich);
  farbe = mix(vec3(luminance(farbe)), farbe, farbkraft).max(0).div(0.18).pow(kontrast).mul(0.18);
  const korn = interleavedGradientNoise(screenCoordinate.add(time.mul(61.0))).sub(0.5).mul(0.014);
  return vec4(farbe.mul(korn.add(1.0)), 1);
});
// Ohne Kantenglättung über mehrere Bilder (HANDY, EINFACH, WebGL) glättet ein einfacher Filter das fertige Bild
if (Q.voll) pipeline.outputNode = kameraBild(); else { pipeline.outputColorTransform = false; pipeline.outputNode = fxaa(renderOutput(kameraBild())); }

// ---------------------------------------------------------------- Steuerung
const spieler = { x: START.x, z: START.z, kurs: START.kurs, neig: 1, vx: 0, vz: 0, schritt: 0, boden: 0 };
{
  const s = (frage.get('ort') || '').split(',').map(Number);
  if (s.length >= 2 && s.every(Number.isFinite)) { spieler.x = s[0]; spieler.z = s[1]; if (s[2] !== undefined) spieler.kurs = s[2]; if (s[3] !== undefined) spieler.neig = s[3]; }
}
const tasten = new Set();
let anzeigeAn = rundgang;
window.addEventListener('keydown', (e) => {
  tasten.add(e.code);
  if (e.code === 'KeyH') anzeigeAn = !anzeigeAn;
  if (e.code === 'KeyG') { const reihe = auswahl; spiel.stufe(reihe[(reihe.indexOf(stufenName) + 1) % reihe.length]); }
});
window.addEventListener('keyup', (e) => tasten.delete(e.code));
window.addEventListener('blur', () => tasten.clear());
renderer.domElement.addEventListener('click', () => { if (FINGER.an) return; try { renderer.domElement.requestPointerLock?.()?.catch?.(() => {}); } catch { /* geht hier nicht */ } });
let ziehen = false;
renderer.domElement.addEventListener('mousedown', () => { ziehen = true; });
window.addEventListener('mouseup', () => { ziehen = false; });
window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement && !ziehen) return;
  if (spiel.haelt) return;
  const f = 0.11 * spiel.einst.maus;
  spieler.kurs -= e.movementX * f;
  spieler.neig = Math.max(-85, Math.min(85, spieler.neig - e.movementY * f));
});
function neueGroesse() {
  kamera.fov = sichtfeld(); kamera.aspect = window.innerWidth / window.innerHeight;
  kamera.updateProjectionMatrix();
  if (Q === STUFEN.handy) renderer.setPixelRatio(bildpunkte());
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', neueGroesse);
if (HANDY) window.addEventListener('orientationchange', () => setTimeout(neueGroesse, 350));      // manche Handys melden die neue Größe zu spät

function bewege(dt) {
  let vor = (tasten.has('KeyW') || tasten.has('ArrowUp') ? 1 : 0) - (tasten.has('KeyS') || tasten.has('ArrowDown') ? 1 : 0);
  let seit = (tasten.has('KeyD') ? 1 : 0) - (tasten.has('KeyA') ? 1 : 0);
  let tempo = tasten.has('ShiftLeft') || tasten.has('ShiftRight') ? 3.0 : 1.5;
  if (FINGER.tempo > 0) { vor = -FINGER.y; seit = FINGER.x; tempo = FINGER.tempo; }      // Steuerknüppel am Handy
  const k = spieler.kurs * Math.PI / 180;
  // Kurs 0 blickt nach −z (zur Raummitte, wenn man an der Tür steht)
  const fx = -Math.sin(k), fz = -Math.cos(k), rx = Math.cos(k), rz = -Math.sin(k);
  let zx = fx * vor + rx * seit, zz = fz * vor + rz * seit;
  const l = Math.hypot(zx, zz); if (l > 1) { zx /= l; zz /= l; }
  const weich = 1 - Math.exp(-dt * 9);
  spieler.vx += (zx * tempo - spieler.vx) * weich;
  spieler.vz += (zz * tempo - spieler.vz) * weich;
  const neu = begrenze(spieler.x + spieler.vx * dt, spieler.z + spieler.vz * dt, 0.32, dt > 0 ? spieler : null);
  const weg = Math.hypot(neu.x - spieler.x, neu.z - spieler.z);
  spieler.x = neu.x; spieler.z = neu.z;
  spieler.schritt += weg;
  const wippen = Math.sin(spieler.schritt * 4.4) * 0.018 * Math.min(1, Math.hypot(spieler.vx, spieler.vz));
  const boden = bodenHoehe(spieler.x, spieler.z);
  spieler.boden = dt > 0 ? spieler.boden + (boden - spieler.boden) * (1 - Math.exp(-dt * 14)) : boden;
  kamera.position.set(spieler.x, spieler.boden + M.auge + wippen, spieler.z);
  kamera.rotation.set(spieler.neig * Math.PI / 180, k, Math.sin(spieler.schritt * 2.2) * 0.004);
}

// ---------------------------------------------------------------- Spiel
const tagStaerke = sonnen.map((l) => l.intensity), tagFarbe = sonnen.map((l) => l.color.clone()), abendFarbe = new THREE.Color(1.0, 0.62, 0.32), tagTon = new THREE.Color(1, 1, 1), abendTon = new THREE.Color(0.5, 0.36, 0.3);
const spiel = baueSpiel({
  ding, spieler, kamera, tuer, schattenNeu, lampen, spot, ofenlicht: lampen.keller[lampen.keller.length - 1], dampfKuppel: strahlen.zonen[0].dichte, himmelKuppel: LICHT.kuppelraum.himmelLicht || { intensity: 0 }, wasser, wasserStand, helligkeit, linse, linseFest: frage.has('linse'),
  leinwand: renderer.domElement, stufe: stufenName, stufen: Object.fromEntries(auswahl.map((k) => [k, STUFEN[k].name])), hinweisStart, rundgang, sofort: () => HM.sofort, setze: (o) => HM.setze(o),
  // 0 = Nachmittag wie immer, 1 = Abendrot (nur zum Schluss)
  abend(v) { sonnen.forEach((l, i) => { l.intensity = tagStaerke[i] * (1 - 0.45 * v); l.color.copy(tagFarbe[i]).lerp(abendFarbe, v * 0.7); }); himmelTon.value.copy(tagTon).lerp(abendTon, v); if (raumlicht) for (const n in raumlicht) raumlicht[n].staerke.tag.value.copy(himmelTon.value).multiplyScalar(1 - 0.2 * v); strahlTon.value.setRGB(1, 0.93 - 0.2 * v, 0.8 - 0.36 * v); },
});

if (!rundgang) spiel.finger = baueBeruehrung({
  aktion: spiel.aktion, offen: () => !!spiel.menue.offen, empfindlich: () => spiel.einst.finger,
  sieh(seite, hoch) { if (spiel.haelt) return; spieler.kurs -= seite; spieler.neig = Math.max(-85, Math.min(85, spieler.neig - hoch)); },
});

// gebackene Schichten nach dem Spielstand mischen: Laternen einzeln, Feuer, offene Tür zum Kuppelraum
function mischeLicht() {
  if (!raumlicht) return;
  const L = lampen.kuppelraum, R = raumlicht;
  R.kuppelraum.staerke.k4.value.set(...L.map((l) => l.intensity / 1.3));
  R.keller.staerke.feuer.value = lampen.keller[lampen.keller.length - 1].intensity / 4.6;
  R.warmraum.staerke.spalt.value = TUEREN.kuppelraum.offen;
  for (const n in R) R[n].mische();
}

// ---------------------------------------------------------------- Ablauf
const anzeige = document.getElementById('anzeige');
const RAUMNAME = { kuppelraum: 'KUPPELRAUM', warmraum: 'WARMER RAUM', vorraum: 'VORRAUM', keller: 'HEIZKELLER' };
let letzte = performance.now(), bilder = 0, bildZeit = 0, bps = 0, msBild = 0;

const alleNetze = (f) => szene.traverse((o) => { if (o.isMesh || o.isSprite) f(o); });
async function los() {
  const t0 = performance.now();
  try { await renderer.init(); } catch (e) { console.warn('Keine Grafik: ' + e.message); window.keineGrafik(); return; }
  const verloren = renderer.onDeviceLost;
  renderer.onDeviceLost = (i) => { verloren.call(renderer, i); renderer.setAnimationLoop(null); spiel.speichere(); window.keineGrafik('Die Grafik ist abgestürzt. Dein Stand ist gespeichert. Bitte lade die Seite neu.'); };
  // Je Raum ein Spiegelbild für glänzende Flächen (einmal vorberechnet, ohne Wasser). Zuerst
  // bekommen alle Stoffe ein leeres (schwarzes), damit beim Austausch nichts neu gebaut wird.
  try {
    const pmrem = new THREE.PMREMGenerator(renderer), leer = new THREE.Scene(); leer.background = new THREE.Color(0, 0, 0);
    mischeLicht();
    const schwarz = pmrem.fromScene(leer, 0, 0.1, 10, { size: 256 }).texture, staerke = Number(frage.get('umgebung') || 0.3);
    if (raumlicht) for (const n in raumlicht) raumlicht[n].setzeSpiegel(schwarz);
    else for (const n in raumStoffe) for (const m of raumStoffe[n]) { m.envMap = schwarz; m.envMapIntensity = WASSER.includes(m) ? 0.75 : m.userData.spiegel || staerke; }
    for (const n of durchsichtig) n.visible = false;
    // Alle Shader aller Räume jetzt bauen, gleichzeitig auf mehreren Prozessorkernen. Sonst
    // würde es beim ersten Blick in einen neuen Raum viele Sekunden stocken.
    HM.alleRaeume = true; blende(); alleNetze((n) => { n.frustumCulled = false; });
    const zeige = (t) => { spiel.menue.ladetext(`Das Bad wird gebaut … ${t} von 3 (beim ersten Mal kann das eine Minute dauern)`); };
    zeige(1);
    renderer.setRenderTarget(pmrem._getSourceTarget(true));
    const probe = renderer.compileAsync(szene, new THREE.PerspectiveCamera(90, 1, 0.1, 40));
    renderer.setRenderTarget(null);
    await probe; zeige(2);
    const bilder = {};
    for (const n in LICHT) bilder[n] = pmrem.fromScene(szene, 0, 0.1, 40, { size: 256, position: new THREE.Vector3(...LICHT[n].ort) }).texture;
    for (const n in LICHT) if (raumlicht) { raumlicht[n].aufnahme(); raumlicht[n].setzeSpiegel(bilder[n]); } else for (const m of raumStoffe[n]) m.envMap = bilder[n];
  } catch (e) { melde('Spiegelbild nicht gebaut: ' + e.message); }
  for (const n of durchsichtig) n.visible = true;
  bewege(0);
  try {
    if (vorPass) await vorPass.compileAsync(renderer);
    kamera.layers.enable(1); const p = schoenPass.compileAsync(renderer); kamera.layers.disable(1);
    await p;
  } catch (e) { melde('Vorbereitung unvollständig: ' + e.message); }
  spiel.menue.ladetext('Das Bad wird gebaut … 3 von 3');
  alleNetze((n) => { n.frustumCulled = true; });
  HM.alleRaeume = false; schattenNeu(); spiegelAn.value = 1;
  spiel.bereit(frage.get('spiel'));
  bildFolge(performance.now());            // erstes Bild sofort, auch wenn das Fenster gerade verdeckt ist
  // In Menüs reicht am Handy jedes dritte Bild (spart Akku und Wärme)
  let nr = 0; renderer.setAnimationLoop(Q === STUFEN.handy ? (t) => { if (spiel.haelt && nr++ % 3) return; passeAn(t); bildFolge(t); } : bildFolge);
  localStorage.removeItem(LAEDT);
  HM.ladezeit = Math.round(performance.now() - t0);
}

// Nur Stufe HANDY: Schafft das Gerät über drei Sekunden keine 27 Bilder je Sekunde, wird das Bild etwas gröber gerechnet
let messAb = 0, messBilder = 0, messLetzte = 0;
function passeAn(t) {
  if (spiel.haelt || HM.sofort || document.hidden || t - messLetzte > 400) { messAb = t; messBilder = 0; messLetzte = t; return; }
  messLetzte = t; messBilder++;
  if (t - messAb < 3000) return;
  const b = messBilder / (t - messAb) * 1000; messAb = t; messBilder = 0;
  if (b < 27 && sparen > 0.7) { sparen = Math.max(0.7, sparen * 0.85); neueGroesse(); }
}

const weissZiel = new THREE.Color();
function bildFolge(jetzt) {
  const dt = Math.min(0.05, (jetzt - letzte) / 1000); letzte = jetzt;
  if (!HM.halt && !spiel.haelt) bewege(dt);
  bewegeTueren(dt);
  spiel.bild(dt);
  mischeLicht();
  blende();
  // das Auge gewöhnt sich an hellere und dunklere Räume
  const hier = LICHT[raumVon(spieler.x, spieler.z)], ziel = hier.belichtung * (hier === LICHT.keller ? 1 - 0.5 * lampen.keller[lampen.keller.length - 1].intensity / 4.6 : hier === LICHT.kuppelraum ? 1.25 - 0.25 * Math.min(1, lampen.kuppelraum.reduce((s, l) => s + l.intensity, 0) / 5.2) : 1), w = HM.sofort ? 1 : 1 - Math.exp(-dt * 1.6);
  belichtung.value += (ziel - belichtung.value) * w; weissabgleich.value.lerp(weissZiel.setRGB(...hier.weiss), w);
  const t0 = performance.now();
  if (Q.voll) bildNr.value = (bildNr.value + 1) % 64;      // EINFACH glättet nicht über die Zeit, dort würde wechselndes Korn flimmern
  pipeline.render();
  spiel.nachBild();
  if (HM.erstesBild === 0) HM.erstesBild = Math.round(performance.now());
  msBild += performance.now() - t0;
  bilder++; bildZeit += dt;
  if (bildZeit >= 0.5) { bps = bilder / bildZeit; HM.ms = msBild / bilder; bilder = 0; bildZeit = 0; msBild = 0; }
  anzeige.textContent = anzeigeAn ? `HAMAM · ${RAUMNAME[raumVon(spieler.x, spieler.z)]}\nQualität ${Q.name} (Taste G)   ${bps.toFixed(0)} Bilder/s\nOrt ${spieler.x.toFixed(1)} / ${spieler.z.toFixed(1)}   Kurs ${((spieler.kurs % 360 + 360) % 360).toFixed(0)}°` : '';
}

// Hilfen für die Prüfung in der Konsole
const HM = window.HM = {
  halt: false, sofort: false, spiel: spiel.hilfen, ding, ms: 0, ladezeit: 0, erstesBild: 0, renderer, szene, kamera, spieler, sonne, netze, wasser, raumlicht, vorPass, schoenPass, get eckenPass() { return eckenPass; }, strahlen, belichtung, weissabgleich, kontrast, farbkraft, glanz, linse, lampen, LICHT, sonnen, raeume, tueren, tuer, frei, alleRaeume: false, ventile: bau.keller.ventile,
  // rechnet n Bilder hintereinander und gibt die Zeit je Bild in ms zurück (auch wenn das Fenster verdeckt ist)
  async rechne(n = 30) {
    // Jedes Bild muss als neues Bild gezählt werden (updateFrame), sonst rechnet three.js die
    // Durchgänge nur einmal und die gemessene Zeit ist viel zu klein.
    const gl = renderer.backend.gl, punkt = new Uint8Array(4);
    const fertig = async () => { if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, punkt); else await renderer.backend.device.queue.onSubmittedWorkDone(); };      // readPixels wartet auf die Grafikkarte
    HM.sofort = true; await fertig();
    const t = performance.now();
    for (let i = 0; i < n; i++) { renderer._animation.updateFrame(); bildFolge(performance.now()); await fertig(); }
    HM.sofort = false;
    return Math.round((performance.now() - t) / n * 10) / 10;
  },
  einBild() { bildFolge(performance.now()); }, passeAn,
  setze(o) { Object.assign(spieler, o); spieler.vx = spieler.vz = 0; bewege(0); },
  stand() { return { stufe: Q.name, bps: Math.round(bps), raum: raumVon(spieler.x, spieler.z), sichtbar: Object.keys(raeume).filter((n) => raeume[n].visible), x: spieler.x, z: spieler.z, augenhoehe: Math.round(kamera.position.y * 100) / 100, kurs: spieler.kurs, neig: spieler.neig, dreiecke: renderer.info.render.triangles, aufrufe: renderer.info.render.drawCalls, gpu: renderer.backend.isWebGPUBackend === true, bild: [renderer.domElement.width, renderer.domElement.height], finger: { ...FINGER }, sparen }; },
};

los().catch((e) => melde('Start fehlgeschlagen: ' + (e.stack || e.message)));
