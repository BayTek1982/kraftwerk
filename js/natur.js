// Efeu an den Fenstern: Ranken klettern, Blätter hängen mit der Spitze nach unten. Alles als Instanzen aus dem Material "blatt". Vom Bahnhof übernommen.
import * as THREE from 'three';
import { M, zufall, bogenHoehe } from './masse.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function naturBauen(materialien) {
  const rz = zufall(2026), z01 = (a, b) => a + (b - a) * rz(), gruppe = new THREE.Group(), blaetter = [], F = M.fenster;
  // Blattkarte: Wurzel p, Spitze zeigt nach "auf", Fläche schaut nach "vorn"
  const karte = (p, auf, vorn, gr, bx, by, ton = 1, wind = 0) => { const y = auf.clone().normalize(), x = V(0, 0, 0).crossVectors(y, vorn); if (x.lengthSq() < 1e-5) x.set(1, 0, 0); x.normalize(); const z = V(0, 0, 0).crossVectors(x, y); blaetter.push([new THREE.Matrix4().makeBasis(x.multiplyScalar(gr), y.multiplyScalar(gr), z.multiplyScalar(gr)).setPosition(p), bx, by, ton, wind]); };
  const zufallsRichtung = () => { const a = rz() * 6.283, h = z01(-1, 1), r = Math.sqrt(1 - h * h); return V(r * Math.cos(a), h, r * Math.sin(a)); };
  const efeu = (ort, start, laenge, gr = 0.115, dicht = 0.024) => { let u = start, k = 0, drift = z01(-0.3, 0.3); for (let v = 0; v < laenge; v += dicht) { drift = drift * 0.97 + z01(-0.05, 0.05); u += drift * dicht; const jung = 1 - v / laenge * 0.45, o = ort(u + z01(-0.09, 0.09), v + z01(-0.03, 0.03)); if (!o) break; const [p, n] = o; karte(p.addScaledVector(n, z01(0.005, 0.05)), V(0, -1, 0).add(zufallsRichtung().multiplyScalar(0.75)).addScaledVector(n, 0.35), n.clone().add(zufallsRichtung().multiplyScalar(0.55)), gr * jung * z01(0.6, 1.3), k++ & 1, 0, z01(0.7, 1.25), 0.1); } };
  const n = V(1, 0, 0);
  // [Joch, Menge]: am ersten Fenster am meisten, weiter hinten nur noch einzelne Ranken
  for (const [i, menge] of [[1, 1], [2, 0.55], [4, 0.2], [6, 0.35], [9, 0.25], [12, 0.4], [13, 0.15]]) {
    const zc = -(i + 0.5) * M.joch, h = F.breite / 2;
    const haengt = (u, v) => { const y = F.bruestung - v; return y < 0.06 ? null : [V(y > F.bruestung - 0.14 ? 0.12 : y > M.fliesensockel ? 0.01 : 0.045, y, zc + u), n.clone()]; };                        // von der Fensterbank herab
    const imFenster = (u, v) => { const y = F.bruestung + v; return Math.abs(u) > h - 0.05 || y > bogenHoehe(F, u) - 0.1 ? null : [V(-M.wand / 2 + 0.04, y, zc + u), n.clone()]; };                        // an den Sprossen hinauf
    const amRand = seite => (u, v) => { const y = F.bruestung - 0.3 + v, q = h + 0.12 + Math.abs(u); return y > 10.5 || q > 1.42 + h ? null : [V(0.01, y, zc + seite * q), n.clone()]; };                    // an der Wand neben dem Fenster
    for (let k = 0; k < 26 * menge; k++) efeu(haengt, z01(-h - 0.3, h + 0.3), z01(0.3, 1) ** 1.5 * 3.2);
    for (let k = 0; k < 18 * menge; k++) efeu(imFenster, z01(-h + 0.2, h - 0.2), z01(0.3, 1) ** 1.5 * 5 * Math.min(1, menge + 0.3));
    for (const seite of [-1, 1]) for (let k = 0; k < 14 * menge; k++) efeu(amRand(seite), z01(0, 0.5), z01(0.3, 1) * 5.5 * Math.min(1, menge + 0.3));
  }
  // abgefallene Blätter unter den Fenstern
  for (const [i, menge] of [[1, 1], [2, 0.6], [4, 0.3], [6, 0.5], [9, 0.3], [12, 0.5]]) for (let k = 0; k < 170 * menge; k++) { const a = rz() * 6.283; karte(V(0.1 + rz() ** 2 * 4.5, z01(0.008, 0.02), -(i + 0.5) * M.joch + z01(-1, 1) * z01(0.5, 3)), V(Math.cos(a), z01(0, 0.25), Math.sin(a)), V(z01(-0.2, 0.2), 1, z01(-0.2, 0.2)), z01(0.05, 0.11), k & 1, 0, z01(0.5, 0.9), 0); }
  const geo = new THREE.PlaneGeometry(1, 1, 2, 2), p = geo.attributes.position; geo.translate(0, 0.5, 0); for (let i = 0; i < p.count; i++) p.setZ(i, -Math.abs(p.getX(i)) * 0.22 - ((p.getY(i) - 0.5) ** 2) * 0.12); geo.computeVertexNormals();
  const m = new THREE.InstancedMesh(geo, materialien.blatt, blaetter.length), a = new Float32Array(blaetter.length * 4); blaetter.forEach((b, i) => { m.setMatrixAt(i, b[0]); a.set(b.slice(1, 5), i * 4); }); geo.setAttribute('art', new THREE.InstancedBufferAttribute(a, 4));
  m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); m.name = 'efeu'; gruppe.add(m); gruppe.userData.blaetter = blaetter.length; return gruppe;
}
