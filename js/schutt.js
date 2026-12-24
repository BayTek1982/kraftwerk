// Schutt: herabgefallene Dachbretter unter den Löchern, Putz- und Ziegelbrocken an den Wänden und um die Sockel. Alles flach, man läuft darüber.
import * as THREE from 'three';
import { M, dachLoch, zufall } from './masse.js';

export function schuttBauen(bau) {
  const rz = zufall(77), z01 = (a, b) => a + (b - a) * rz(), B = M.breite, L = M.laenge;
  const frei = (x, z) => !(x > M.sockel.x0 - 0.5 && x < M.sockel.x1 + 0.5 && M.saetze.some(s => z < s.z0 + 0.5 && z > s.z1 - 0.5)) && x > 0.3 && x < B - 0.3 && z < -0.3 && z > -L + 0.3 && !(x > 19.2 && x < 21.2);
  const stueck = (art, x, z, h) => {
    if (!frei(x, z)) return;
    if (art === 'holz') { const l = z01(0.5, 1.9); bau.box('holz', x, h + 0.03, z, 0.13, 0.025, l, z01(-0.12, 0.12), z01(0, 3.14), z01(-0.1, 0.1)); }
    else if (art === 'ziegelstein') { const halb = rz() < 0.4; bau.box('ziegelstein', x, h + 0.04, z, halb ? 0.12 : 0.24, 0.07, 0.115, z01(-0.3, 0.3), z01(0, 3.14), z01(-0.3, 0.3)); }
    else { const g = z01(0.05, 0.2); // unregelmäßiger Bruchstein: Zwölfflächner mit verschobenen Ecken
      const k = new THREE.DodecahedronGeometry(0.55, 0), p = k.attributes.position, sx = z01(0.7, 1.2), sy = z01(0.35, 0.75), sz = z01(0.6, 1.3), s0 = rz() * 9; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), v = 1 + 0.28 * Math.sin(a * 7.3 + s0) * Math.cos(b * 6.1 + c * 5.3 + s0); p.setXYZ(i, a * v * sx * g, b * v * sy * g, c * v * sz * g); } k.computeVertexNormals();
      bau.dazu('brocken', k, new THREE.Matrix4().compose(new THREE.Vector3(x, h + g * 0.22, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(z01(-0.4, 0.4), z01(0, 6.28), z01(-0.4, 0.4))), new THREE.Vector3(1, 1, 1))); }
  };
  const haufen = (x, z, r, n, arten, hoch = 0.18) => { for (let i = 0; i < n; i++) { const w = rz() * 6.283, d = r * Math.pow(rz(), 0.7); stueck(arten[rz() * arten.length | 0], x + Math.cos(w) * d, z + Math.sin(w) * d * 1.2, hoch * (1 - d / r) * rz()); } };
  // unter den Dachlöchern: Bretter und Putz
  for (let i = 0; i < M.joche; i++) for (let q = 0; q < 4; q++) if (dachLoch(q, i)) haufen(3 + 6 * q + z01(-0.8, 0.8), -(i + 0.5) * M.joch + z01(-1, 1), 2.1, 30, ['holz', 'holz', 'brocken', 'brocken', 'ziegelstein']);
  // am Fuß der Wände: abgefallene Fliesen, Mörtel, Ziegel
  for (let i = 0; i < M.joche; i++) { haufen(0.7, -(i + z01(0.2, 0.8)) * M.joch, 0.8, 9, ['brocken', 'brocken', 'ziegelstein'], 0.12); if (rz() < 0.6) haufen(B - 0.9, -(i + z01(0.2, 0.8)) * M.joch, 0.8, 7, ['brocken', 'ziegelstein'], 0.12); }
  // um die Sockel
  for (const s of M.saetze) for (const [x, z] of [[M.sockel.x1 + 0.9, s.z0 + 0.3], [M.sockel.x0 - 0.9, s.z1 - 0.2], [M.sockel.x1 + 1.0, (s.z0 + s.z1) / 2 + z01(-3, 3)], [M.sockel.x0 - 1.0, (s.z0 + s.z1) / 2 + z01(-3, 3)], [8.5, s.z0 + 1.2]]) haufen(x, z, 1.1, 14, ['brocken', 'brocken', 'brocken', 'ziegelstein', 'holz'], 0.14);
  // verstreut im Gang
  for (let i = 0; i < 26; i++) haufen(z01(11.8, 19), z01(-3, -93), 0.9, 5, ['brocken', 'brocken', 'ziegelstein', 'holz'], 0.08);
}

// Splitter, Mörtelkrümel und Ziegelbröckchen: tausende kleine Steine als Instanzen, dicht an Wänden und Sockeln, dünn im Gang
export function feinSchutt(materialien) {
  const rz = zufall(313), B = M.breite, L = M.laenge, S = M.sockel, gruppe = new THREE.Group(), listen = { brocken: [], ziegelstein: [] }, normal = () => (rz() + rz() + rz() - 1.5) / 1.5;
  const imSockel = (x, z) => x > S.x0 - 0.27 && x < S.x1 + 0.27 && M.saetze.some(s => z < s.z0 + 0.27 && z > s.z1 - 0.27);
  const lege = (x, z, gr) => { if (x < 0.06 || x > B - 0.06 || z > -0.06 || z < -L + 0.06 || imSockel(x, z)) return; const g = gr * (0.35 + 1.1 * rz() ** 3), m = new THREE.Matrix4().compose(new THREE.Vector3(x, g * 0.3, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rz() * 6, rz() * 6, rz() * 6)), new THREE.Vector3(g * (0.6 + rz()), g * (0.4 + 0.5 * rz()), g * (0.6 + rz()))); listen[rz() < 0.72 ? 'brocken' : 'ziegelstein'].push([m, rz()]); };
  for (let i = 0; i < 5200; i++) { const d = Math.abs(normal()) * 1.3 + 0.05; lege(rz() < 0.6 ? d : B - d, -rz() * L, 0.035); }                                                         // Wände
  for (const s of M.saetze) for (let i = 0; i < 1500; i++) { const d = Math.abs(normal()) * 1.1 + 0.28, r = rz(); if (r < 0.7) lege(r < 0.35 ? S.x0 - d : S.x1 + d, s.z0 + 0.5 - rz() * (s.z0 - s.z1 + 1), 0.035); else lege(S.x0 - 0.4 + rz() * (S.x1 - S.x0 + 0.8), r < 0.85 ? s.z0 + d : s.z1 - d, 0.035); }
  for (let i = 0; i < M.joche; i++) for (let q = 0; q < 4; q++) if (dachLoch(q, i)) for (let k = 0; k < 420; k++) lege(3 + 6 * q + normal() * 3, -(i + 0.5) * M.joch + normal() * 3, 0.04);   // unter den Dachlöchern
  for (let k = 0; k < 70; k++) { const x = 11.8 + rz() * 8.5, z = -3 - rz() * 90; for (let i = 0; i < 34; i++) lege(x + normal() * 1.1, z + normal() * 1.1, 0.026); }
  // je 12 m Hallenlänge ein eigenes Netz: was hinter der Kamera oder weit weg liegt, wird nicht gezeichnet (nahe() in jedem Bild)
  const form = new THREE.IcosahedronGeometry(1, 0), p = form.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), v = 1 + 0.3 * Math.sin(a * 5.1 + 1) * Math.cos(b * 4.3 + c * 6.2); p.setXYZ(i, a * v, b * v, c * v); } form.computeVertexNormals();
  const ABSCHNITT = 12;
  for (const n in listen) for (let k = 0; k * ABSCHNITT < L; k++) {
    const l = listen[n].filter(([m]) => Math.floor(-m.elements[14] / ABSCHNITT) === k); if (!l.length) continue;
    const geo = form.clone(), a = new Float32Array(l.length * 2), m = new THREE.InstancedMesh(geo, materialien[n], l.length); l.forEach(([q, z], i) => { m.setMatrixAt(i, q); a[i * 2] = z; });
    geo.setAttribute('teil', new THREE.InstancedBufferAttribute(a, 2)); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.name = 'fein-' + n; m.userData.mitte = -(k + 0.5) * ABSCHNITT; gruppe.add(m);
  }
  gruppe.nahe = z => { for (const m of gruppe.children) m.visible = z === null || Math.abs(m.userData.mitte - z) < 34; };
  return gruppe;
}
