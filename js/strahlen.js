// Lichtstrahlen im Dampf für mehrere Räume in EINEM Durchgang. Grundlage ist der GodraysNode
// von three.js (MIT); neu ist: Jeder Punkt entlang des Blicks fragt die Schattenkarte der
// Sonne, die zu seinem Raum gehört. So kostet ein zweiter Raum keinen zweiten Durchgang und
// keine Sonne leuchtet in einen fremden Raum hinein.
import GodraysNode from 'three/addons/tsl/display/GodraysNode.js';
import {
  Fn, If, Loop, uv, vec3, vec4, float, uint, uniform, texture, lightShadowMatrix, getViewPosition, projectionDepth, sin, time,
  round, mix, exp, clamp, context, distance, min, normalize,
} from 'three/tsl';
import { zeitKorn } from './spiegelung.js';

// langsam treibende Schwaden: dichtere und dünnere Stellen aus ein paar verschlungenen Wellen (viel billiger als Rauschen)
const schwaden = (p) => {
  const t = time.mul(0.16), a = p.x.mul(1.25).add(sin(p.y.mul(1.5).sub(t.mul(2.1))).mul(1.3)).add(t), b = p.z.mul(1.15).add(sin(p.x.mul(1.7).add(t.mul(1.3))).mul(1.1)).sub(t.mul(0.7));
  const n = sin(a).mul(sin(b)).add(sin(a.mul(2.3).add(p.y.mul(2.6)).sub(t.mul(3))).mul(sin(b.mul(2.1).add(1.7))).mul(0.5));
  return clamp(n.mul(0.6).add(0.78), 0.1, 1.4);      // nicht dichter, sonst steht man mitten in Milch
};

export class RaumStrahlen extends GodraysNode {
  // zonen: [{ sonne, dichte, wo: (p) => Bedingung }], die letzte gilt für den Rest
  constructor(tiefe, kamera, zonen) {
    super(tiefe, kamera, zonen[0].sonne);
    this.zonen = zonen.map((z) => ({ ...z, dichte: uniform(z.dichte) }));
    this.weit = uniform(26);      // so weit wird höchstens abgetastet (m)
  }

  setup(builder) {
    const uvNode = uv();
    const licht = Fn(([p]) => {   // 1 = Punkt liegt in der Sonne, mal Dichte des Raums
      const aus = float(0).toVar();
      const frage = (z) => () => {
        const s = lightShadowMatrix(z.sonne).mul(vec4(p, 1)).toConst();
        const c = vec3(s.x, s.y.oneMinus(), s.z).toConst();
        const drin = c.x.greaterThanEqual(0).and(c.x.lessThanEqual(1)).and(c.y.greaterThanEqual(0)).and(c.y.lessThanEqual(1)).and(c.z.greaterThanEqual(0)).and(c.z.lessThanEqual(1));
        If(drin, () => { aus.assign(texture(z.sonne.shadow.map.depthTexture, c.xy).compare(c.z).r.mul(z.dichte).mul(z.schwaden ? schwaden(p) : 1)); });
      };
      let kette = null;
      this.zonen.forEach((z, i) => {
        if (i === 0) kette = If(z.wo(p), frage(z));
        else if (i < this.zonen.length - 1) kette = kette.ElseIf(z.wo(p), frage(z));
        else kette.Else(frage(z));
      });
      return aus;
    });

    const strahlen = Fn(() => {
      const tiefe = projectionDepth(this.depthNode.sample(uvNode).r, this._cameraNear, this._cameraFar).toConst();
      const sicht = getViewPosition(uvNode, tiefe, this._cameraProjectionMatrixInverse).toConst();
      const ziel = this._cameraMatrixWorld.mul(vec4(sicht.xyz, 1)).xyz.toConst();
      const start = this._cameraPosition.toConst();
      const lang = min(distance(start, ziel), this.weit).toConst();
      const ende = start.add(normalize(ziel.sub(start)).mul(lang)).toConst();
      const summe = float(0).toVar();
      const rausch = zeitKorn().toConst();        // wechselt von Bild zu Bild, darum mittelt sich der Treppenrand der Strahlen weg
      const anzahlF = round(this.raymarchSteps.toFloat().add(float(this.raymarchSteps).div(8).add(2).mul(rausch))).toConst();
      Loop(uint(anzahlF), ({ i }) => {
        summe.addAssign(licht(mix(start, ende, float(i).div(anzahlF))));
      });
      const hell = summe.mul(lang).mul(this.density.div(100)).div(anzahlF);
      return vec4(vec3(clamp(exp(hell.negate()).oneMinus(), 0, this.maxDensity)), tiefe);
    });

    this._material.contextNode = context(builder.getSharedContext());
    this._material.fragmentNode = strahlen();
    this._material.needsUpdate = true;
    return this._textureNode;
  }
}
