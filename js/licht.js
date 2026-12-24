// Vorberechnetes Licht: Lichtkarte für große Flächen, Lichtgitter für alles andere, Himmel und Glanz.
import * as THREE from 'three';
import { vorbereiten } from './vorbereiten.js';
import { Fn, vec3, vec4, float, uniform, texture, texture3D, uv, positionWorld, normalWorld, normalWorldGeometry, pmremTexture, select, mix, smoothstep, vec2, pow, max, dot } from 'three/tsl';
import { M } from './masse.js';
import { LICHT, GITTER, LICHTKARTE } from './stoffe.js';

export const zurSonne = new THREE.Vector3(M.sonne.x, M.sonne.y, M.sonne.z).normalize();
export const himmel = Fn(([d]) => {   // genau wie in werkzeug/licht_blender.py
  const hoch = pow(max(d.y, 0), 0.5), s = max(dot(d, vec3(...zurSonne.toArray())), 0);
  return vec3(...LICHT.zenit).mul(hoch).add(vec3(...LICHT.horizont).mul(hoch.oneMinus())).mul(LICHT.himmel).add(vec3(...LICHT.schein).mul(pow(s, 6)).mul(LICHT.scheinStaerke));
});

export async function lichtLaden() {
  const hol = async n => { const a = await fetch('licht/' + n); if (!a.ok) throw new Error('Licht fehlt: ' + n); return a; };
  const [info, uvs, karte, gitter] = await Promise.all([hol('licht.json').then(a => a.json()), ...['karte-uv.bin', 'karte.bin', 'gitter.bin'].map(n => n === 'karte-uv.bin' ? hol(n).then(a => a.arrayBuffer()) : hol(n + '.gz').then(a => new Response(a.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()))]);
  const k = new THREE.DataTexture(new Uint32Array(karte), info.groesse, info.groesse, THREE.RGBFormat, THREE.UnsignedInt5999Type); k.minFilter = k.magFilter = THREE.LinearFilter; k.channel = 1; k.needsUpdate = true;
  const [nx, ny, nz] = info.gitter.zahl, g = new THREE.Data3DTexture(new Uint16Array(gitter), nx, ny, nz * 6); g.format = THREE.RGBAFormat; g.type = THREE.HalfFloatType; g.minFilter = g.magFilter = THREE.LinearFilter; g.needsUpdate = true;
  return { info, uv: new Float32Array(uvs), karte: k, gitter: g };
}

const PI = Math.PI;
export const indirekt = uniform(1);
const seiten = l => {   // Licht aus sechs Richtungen an diesem Ort, für eine beliebige Blickrichtung n abfragbar
  const [nx, ny, nz] = GITTER.zahl, von = vec3(...GITTER.von), weite = vec3(...GITTER.bis.map((b, i) => b - GITTER.von[i]));
  const p = positionWorld.add(normalWorldGeometry.mul(0.2)).sub(von).div(weite).clamp(0, 1).mul(vec3(nx - 1, ny - 1, nz - 1)).add(0.5).toVar();
  return seite => texture3D(l.gitter, vec3(p.x.div(nx), p.y.div(ny), p.z.add(seite.mul(nz)).div(nz * 6))).level(0).rgb;
};
export const gitterLicht = l => Fn(() => {
  const n = normalWorld, lies = seiten(l), q = n.mul(n);
  return lies(select(n.x.greaterThan(0), float(0), float(1))).mul(q.x).add(lies(select(n.y.greaterThan(0), float(2), float(3))).mul(q.y)).add(lies(select(n.z.greaterThan(0), float(4), float(5))).mul(q.z)).mul(PI).mul(indirekt);
})();
// Die Karte kennt nur glatte Flächen. Damit Fugen und Steine auch im Schatten Form haben, verschiebt das Gitter die Helligkeit nach der Neigung;
// auf einer ebenen Stelle ist der Faktor genau 1, das abgenommene Licht bleibt also gleich.
export const karteLicht = l => Fn(() => {
  const lies = seiten(l), hell = v => dot(v, vec3(0.2126, 0.7152, 0.0722)), L = [0, 1, 2, 3, 4, 5].map(i => hell(lies(float(i))).toVar());
  const fuer = n => { const q = n.mul(n); return select(n.x.greaterThan(0), L[0], L[1]).mul(q.x).add(select(n.y.greaterThan(0), L[2], L[3]).mul(q.y)).add(select(n.z.greaterThan(0), L[4], L[5]).mul(q.z)); };
  return texture(l.karte, uv(1)).rgb.mul(PI).mul(indirekt).mul(fuer(normalWorld).add(0.004).div(fuer(normalWorldGeometry).add(0.004)).clamp(0.4, 2));
})();

// Spiegelbild der Halle nur für den Glanz; das weiche Licht kommt schon aus Karte und Gitter
export function lichtAnlegen(materialien, l) {
  for (const [n, m] of Object.entries(materialien)) m.lightMapNode = LICHTKARTE.includes(n) ? karteLicht(l) : gitterLicht(l);
}
export async function glanzAnlegen(materialien, renderer, szene, melden) {
  const pm = new THREE.PMREMGenerator(renderer), rund = () => pm.fromScene(szene, 0, 0.1, 400, { size: 256, position: new THREE.Vector3(14, 2.6, -40) });
  await vorbereiten(renderer, szene, () => rund().dispose(), melden); const ziel = rund();
  for (const m of Object.values(materialien)) {
    m.envNode = pmremTexture(ziel.texture); const vorher = m.setupEnvironment.bind(m);
    m.setupEnvironment = b => { const n = vorher(b), setup = n.setup.bind(n); n.setup = builder => { const i = builder.context.irradiance; builder.context.irradiance = vec3(0).toVar(); setup(builder); builder.context.irradiance = i; }; return n; };
    m.needsUpdate = true;
  }
}
