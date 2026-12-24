// Pfützen mit echter Spiegelung (die Halle wird gespiegelt noch einmal gezeichnet), Tropfenringe und Staub in der Sonne. Vom Bahnhof übernommen.
import * as THREE from 'three';
import { Fn, vec2, vec3, vec4, float, reflector, positionWorld, positionLocal, cameraPosition, cameraWorldMatrix, attribute, time, uv, smoothstep, length, dot, fract, floor, pow, exp, sin, clamp, select, texture, transformNormalToView } from 'three/tsl';
import { zurSonne } from './licht.js';

// x, z, halbe Breite, halbe Länge. Sie liegen im Gang und unter den Dachlöchern.
export const PFUETZEN = [[15.6, -9.5, 1.7, 1.2], [13.4, -19.5, 1.2, 1.9], [17.2, -29, 1.6, 1.1], [13.8, -41, 1.1, 1.7], [16.4, -53, 1.9, 1.3], [13.2, -67, 1.2, 1.6], [16.8, -79, 1.5, 1.1], [14.5, -90, 1.6, 1.0], [3.0, -21, 1.0, 1.6], [2.6, -49, 0.9, 1.4], [3.4, -76, 1.1, 1.5], [12.6, -5.2, 0.9, 0.6]];

export const pfuetzenMaske = (T, v) => Fn(() => {   // xy = Mitte der nächsten Pfütze, z = Tiefe (über 0 = Wasser)
  const n = texture(T.fleck, v.div(3.1).add(0.21)), f = texture(T.fleck, v.div(0.9)), q = n.w.sub(0.5).mul(1.5).add(f.x.sub(0.5).mul(0.34)).toVar(), b = vec3(0, 0, -9).toVar();
  for (const [x, z, bx, bz] of PFUETZEN) { const d = float(1).sub(length(v.sub(vec2(x, -z)).div(vec2(bx, bz)))).toVar(); b.assign(select(d.greaterThan(b.z), vec3(x, -z, d), b)); }
  return vec3(b.xy, b.z.add(q));
})();
const fresnel = (n, basis) => { const c = clamp(dot(cameraPosition.sub(positionWorld).normalize(), n), 0, 1); return basis.add(basis.oneMinus().mul(pow(c.oneMinus(), 4.2))); };

export function wasserAnlegen(S, T, szene) {
  const r = reflector({ resolutionScale: 0.5, bounces: false }); r.target.rotation.x = -Math.PI / 2; r.target.position.set(12, 0.001, -48); szene.add(r.target);
  const v = vec2(positionWorld.x, positionWorld.z.negate()), m = S.boden, p = m.pfuetze, d = v.sub(p.mitte);
  const takt = time.div(fract(p.mitte.x.mul(7.7)).mul(2.5).add(2.2)).add(fract(p.mitte.y.mul(3.3))), ph = fract(takt), versatz = vec2(sin(floor(takt).mul(12.9)), sin(floor(takt).mul(7.1))).mul(0.3), e = d.sub(versatz), le = length(e).max(0.001);
  const ring = sin(le.sub(ph.mul(0.9)).mul(75)).mul(exp(pow(le.sub(ph.mul(0.9)).div(0.075), 2).negate())).mul(ph.oneMinus()).mul(0.5);   // ab und zu fällt ein Tropfen vom Dach
  const welle = e.div(le).mul(ring).add(texture(T.fleck, v.div(1.4).add(time.mul(0.006))).yz.sub(0.5).mul(0.05)); r.uvNode = r.uvNode.add(vec2(welle.x, welle.y).mul(0.035));
  m.emissiveNode = r.rgb.mul(fresnel(vec3(0, 1, 0), float(0.05))).mul(p.nass).mul(vec3(0.95, 0.97, 1)); m.needsUpdate = true; S.spiegel1 = r;
}

export function staubAnlegen(szene) {   // Staubkörner: nur dort sichtbar, wo die Sonne hinkommt (gleicher Schatten wie die Halle)
  const zahl = 3600, g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), a = new Float32Array(zahl * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('korn', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = zahl;
  const m = new THREE.MeshLambertNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), k = attribute('korn', 'vec4'), raum = vec3(13, 6, 13);
  const zug = vec3(sin(time.mul(0.21).add(k.w.mul(40))).mul(0.25).add(time.mul(0.018)), sin(time.mul(0.17).add(k.x.mul(50))).mul(0.2).sub(time.mul(0.012)), sin(time.mul(0.19).add(k.y.mul(60))).mul(0.25));
  const mitte = fract(k.xyz.add(zug.sub(cameraPosition).div(raum))).sub(0.5).mul(raum).add(cameraPosition), gr = k.w.mul(k.w).mul(0.0075).add(0.0035);
  m.positionNode = mitte.add(cameraWorldMatrix.mul(vec4(positionLocal.xy, 0, 0)).xyz.mul(gr));
  const c = uv().sub(0.5), nah = length(positionWorld.sub(cameraPosition)); m.colorNode = vec3(0.9, 0.82, 0.7); m.opacityNode = smoothstep(0.5, 0.1, length(c)).mul(0.42).mul(smoothstep(0.35, 1.0, nah)).mul(smoothstep(6.4, 4, nah)); m.normalNode = transformNormalToView(vec3(...zurSonne.toArray()));
  const n = new THREE.Mesh(g, m); n.frustumCulled = false; n.receiveShadow = true; n.name = 'staub'; szene.add(n); return n;
}
