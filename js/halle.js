// Das Gebäude: Wände mit Fenstern, Fliesensockel, Pfeiler, Dach, Kranbahn mit Kran, Stahlbühne mit Treppen, Schaltwarte.
import * as THREE from 'three';
import { M, dachHoehe, bogenHoehe, dachLoch, zufall } from './masse.js';
import { werkzeug, stirnUV } from './maschinen.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const B = M.breite, L = M.laenge;
const loch = (u0, u1, v0, vk, vs) => { const p = new THREE.Path(); p.moveTo(u0, v0); p.lineTo(u1, v0); p.lineTo(u1, vk); p.quadraticCurveTo((u0 + u1) / 2, 2 * vs - vk, u0, vk); p.closePath(); return p; };
const eckig = (u0, u1, v0, v1) => { const p = new THREE.Path(); p.moveTo(u0, v0); p.lineTo(u1, v0); p.lineTo(u1, v1); p.lineTo(u0, v1); p.closePath(); return p; };
const flaeche = punkte => { const s = new THREE.Shape(); punkte.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); s.closePath(); return s; };

// Sprossenfenster mit Bogen. ort(ab, y) gibt den Punkt in der Fensterebene, ab = Abstand von der Fenstermitte.
function fenster(bau, f, ort, rz) {
  const spalten = 5, zeilen = 9, bx = f.breite / spalten, by = (f.kaempfer - f.bruestung) / zeilen, h = f.breite / 2;
  for (let i = 0; i <= spalten; i++) { const a = -h + i * bx; bau.stab('eisen', ort(a, f.bruestung), ort(a, bogenHoehe(f, a) + 0.02), 0.05, 0.05); }
  for (let j = 0; j <= zeilen; j++) bau.stab('eisen', ort(-h, f.bruestung + j * by), ort(h, f.bruestung + j * by), 0.05, 0.05);
  for (let i = 0; i < spalten; i++) {
    const a = -h + i * bx, c = a + bx;
    for (let j = 0; j < zeilen; j++) if (rz() > 0.28) { const y = f.bruestung + j * by; bau.viereck('glas', [ort(a, y), ort(c, y), ort(c, y + by), ort(a, y + by)]); }
    if (rz() > 0.4) bau.viereck('glas', [ort(a, f.kaempfer), ort(c, f.kaempfer), ort(c, bogenHoehe(f, c)), ort(a, bogenHoehe(f, a))]);
  }
}

// Geländer von a nach b (auch schräg): Pfosten, Handlauf, Knieleiste
function gelaender(bau, a, b, hoch = 1.1) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(len / 1.5)), p = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], auf = (q, d) => [q[0], q[1] + d, q[2]];
  for (let i = 0; i <= n; i++) bau.rohr('eisen', p(i / n), auf(p(i / n), hoch), 0.02, 0.02, 6);
  bau.rohr('eisen', auf(a, hoch), auf(b, hoch), 0.024, 0.024, 6); bau.rohr('eisen', auf(a, hoch * 0.5), auf(b, hoch * 0.5), 0.016, 0.016, 6);
}

export function halleBauen(bau) {
  const { handrad, uhr, kugel } = werkzeug(bau), rz = zufall(1927), F = M.fenster, G = M.giebelfenster, P = M.pilaster, w = M.warte, d = M.wand;

  // ---- Boden und Gelände
  bau.box('boden', B / 2, -0.15, -L / 2, B, 0.3, L);
  bau.box('erde', B / 2, -0.6, -L / 2, 400, 0.4, 500);

  // ---- Längswände aus Klinker: links mit 14 hohen Fenstern, rechts mit Tür und Fensterband der Schaltwarte
  const links = flaeche([[0, -0.3], [L, -0.3], [L, M.traufe], [0, M.traufe]]);
  for (let i = F.erstes; i <= F.letztes; i++) { const u = L - (i + 0.5) * M.joch; links.holes.push(loch(u - F.breite / 2, u + F.breite / 2, F.bruestung, F.kaempfer, F.scheitel)); }
  bau.extrudiert('klinker', links, d, new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)).setPosition(0, 0, -L));
  for (let i = F.erstes; i <= F.letztes; i++) { const z = -(i + 0.5) * M.joch; fenster(bau, F, (a, y) => [-d / 2, y, z + a], rz); bau.box('beton', -d / 2 + 0.05, F.bruestung - 0.06, z, d + 0.1, 0.12, F.breite + 0.2); }
  const rechts = flaeche([[0, -0.3], [L, -0.3], [L, M.traufe], [0, M.traufe]]), t = w.tuer, wf = w.fenster;
  rechts.holes.push(eckig(-t.z - t.breite / 2, -t.z + t.breite / 2, w.boden, w.boden + t.hoehe), eckig(-wf.z0, -wf.z1, wf.y0, wf.y1));
  bau.extrudiert('klinker', rechts, d, new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)).setPosition(B, 0, 0));

  // ---- Giebelwände mit je drei Fenstern; hinten ein Stahltor, vorn eine Tür
  for (const z of [0, -L - d]) {
    const giebel = flaeche([[-d, -0.3], [B + d, -0.3], [B + d, M.traufe - 0.1], [B / 2, M.first + 0.05], [-d, M.traufe - 0.1]]);
    for (const x of G.mitten) giebel.holes.push(loch(x - G.breite / 2, x + G.breite / 2, G.bruestung, G.kaempfer, G.scheitel));
    bau.extrudiert('klinker', giebel, d, new THREE.Matrix4().makeTranslation(0, 0, z));
    for (const x of G.mitten) fenster(bau, G, (a, y) => [x + a, y, z + d / 2], rz);
  }
  bau.box('tor', M.tor.x, M.tor.hoehe / 2, -L + 0.06, M.tor.breite, M.tor.hoehe, 0.08); bau.box('eisen', M.tor.x, M.tor.hoehe + 0.1, -L + 0.08, M.tor.breite + 0.4, 0.2, 0.12);
  bau.box('tor', 4, 1.1, -0.05, 1.2, 2.2, 0.06);
  for (let i = 0; i <= 4; i++) bau.box('tor', M.tor.x - M.tor.breite / 2 + i * M.tor.breite / 4, M.tor.hoehe / 2, -L + 0.12, 0.08, M.tor.hoehe, 0.06); for (const y of [0.1, M.tor.hoehe / 2, M.tor.hoehe - 0.1]) bau.box('tor', M.tor.x, y, -L + 0.12, M.tor.breite, 0.1, 0.06);
  for (const e of [-1, 1]) bau.stab('tor', [M.tor.x + e * 0.1, 0.15, -L + 0.13], [M.tor.x + e * (M.tor.breite / 2 - 0.1), M.tor.hoehe - 0.15, -L + 0.13], 0.07, 0.04, new THREE.Vector3(0, 0, 1));

  // ---- Fliesensockel mit grünem Band, Pfeiler
  const S = M.fliesensockel;
  for (const [x, bx, z, bz] of [[0.015, 0.03, -L / 2, L], [B - 0.015, 0.03, -L / 2, L], [B / 2, B, -0.015, 0.03], [B / 2, B, -L + 0.015, 0.03]]) { bau.box('fliese', x, S / 2, z, bx, S, bz); bau.box('fliesegruen', x, S - 0.08, z, bx + 0.02, 0.16, bz + (bz < 1 ? 0.02 : 0)); }
  for (let i = 0; i <= M.joche; i++) for (const s of [0, 1]) {
    const z = -i * M.joch, x = v => s ? B - v : v;
    bau.box('klinker', x(P.tiefe / 2), M.kranbahn / 2, z, P.tiefe, M.kranbahn, P.breite);
    bau.box('fliese', x(P.tiefe / 2 + 0.015), S / 2, z, P.tiefe + 0.03, S, P.breite + 0.06); bau.box('fliesegruen', x(P.tiefe / 2 + 0.025), S - 0.08, z, P.tiefe + 0.05, 0.16, P.breite + 0.1);
    bau.box('klinker', x(0.12), (M.kranbahn + M.traufe) / 2, z, 0.24, M.traufe - M.kranbahn, 0.6);
    bau.box('beton', x(0.6), M.kranbahn - 0.15, z, 0.6, 0.3, 0.7);   // Auflager der Kranbahn
  }

  // ---- Dach: Bretter auf Stahlbindern, einzelne Felder fehlen
  const neigung = Math.atan2(M.first - M.traufe, B / 2), schraeg = Math.hypot(B / 2, M.first - M.traufe) / 2;
  for (let i = 0; i < M.joche; i++) for (let q = 0; q < 4; q++) if (!dachLoch(q, i)) { const x = 3 + 6 * q; bau.box('dach', x, dachHoehe(x) + 0.08, -(i + 0.5) * M.joch, schraeg + 0.02, 0.1, M.joch, 0, 0, q < 2 ? neigung : -neigung); }
  for (let i = 0; i <= M.joche; i++) {
    const z = -i * M.joch, u = 15.3, o = x => dachHoehe(x) - 0.12;
    bau.stab('eisen', [0.2, u, z], [B - 0.2, u, z], 0.12, 0.18); bau.stab('eisen', [0, o(0), z], [B / 2, o(B / 2), z], 0.12, 0.18); bau.stab('eisen', [B / 2, o(B / 2), z], [B, o(B), z], 0.12, 0.18);
    for (const x of [4, 8, 12, 16, 20]) bau.stab('eisen', [x, u, z], [x, o(x), z], 0.1, 0.1, new THREE.Vector3(0, 0, 1));
    for (const [a, c] of [[4, 8], [8, 12], [20, 16], [16, 12]]) bau.stab('eisen', [a, u, z], [c, o(c), z], 0.08, 0.1);
  }
  for (let x = 2; x <= 22; x += 2) bau.stab('eisen', [x, dachHoehe(x) - 0.03, 0], [x, dachHoehe(x) - 0.03, -L], 0.1, 0.14);

  // ---- Kranbahn und Laufkran
  for (const x of [0.75, B - 0.75]) { bau.box('eisen', x, M.kranbahn + 0.3, -L / 2, 0.3, 0.6, L); bau.box('eisen', x, M.kranbahn + 0.64, -L / 2, 0.06, 0.08, L); }
  const K = M.kran, ky = M.kranbahn + 0.7;
  for (const z of [K.z - 1.1, K.z + 1.1]) bau.box('kran', B / 2, ky + 0.85, z, B - 1.3, 1.1, 0.45);
  for (const x of [0.75, B - 0.75]) { bau.box('kran', x, ky + 0.3, K.z, 0.5, 0.55, 4.2); for (const z of [K.z - 1.7, K.z + 1.7]) bau.rohr('eisen', [x - 0.12, ky + 0.2, z], [x + 0.12, ky + 0.2, z], 0.22, 0.22, 16); }
  for (const z of [K.z - 1.1, K.z + 1.1]) { for (const yy of [ky + 0.3, ky + 1.4]) bau.box('kran', B / 2, yy, z, B - 1.3, 0.04, 0.58); for (let x = 1.6; x < B - 1; x += 1.3) bau.box('kran', x, ky + 0.85, z, 0.03, 1.06, 0.51); }
  { const cx = 3.4, cz = K.z, cy = ky + 0.3;   // Führerkorb unter dem Kran
    bau.box('kran', cx, cy - 2.05, cz, 1.7, 1.0, 1.7); bau.box('kran', cx, cy - 0.55, cz, 1.8, 0.06, 1.8);
    for (const dx of [-0.8, 0.8]) for (const dz of [-0.8, 0.8]) bau.stab('eisen', [cx + dx, cy - 1.55, cz + dz], [cx + dx, cy, cz + dz * 1.2], 0.06, 0.06);
    bau.stab('eisen', [cx, cy - 1.5, cz + 0.4], [cx + 0.25, cy - 1.0, cz + 0.4], 0.03, 0.03); bau.stab('eisen', [cx, cy - 1.5, cz - 0.2], [cx + 0.2, cy - 1.05, cz - 0.2], 0.03, 0.03); }
  for (const z of [K.z - 0.6, K.z + 0.6]) bau.box('eisen', K.katze, ky + 1.44, z, 2.6, 0.08, 0.1); for (const dx of [-1, 1]) for (const dz of [-0.6, 0.6]) bau.rohr('eisen', [K.katze + dx, ky + 1.5, K.z + dz - 0.06], [K.katze + dx, ky + 1.5, K.z + dz + 0.06], 0.14, 0.14, 12);
  bau.box('kran', K.katze + 0.75, ky + 2.3, K.z + 0.5, 0.7, 0.5, 0.6); bau.rohr('eisen', [K.katze + 0.75, ky + 2.3, K.z + 0.2], [K.katze + 0.75, ky + 2.3, K.z - 0.5], 0.2, 0.2, 14);
  bau.box('rost', B / 2, ky + 1.42, K.z + 1.75, B - 1.6, 0.04, 0.8); gelaender(bau, [1, ky + 1.44, K.z + 2.13], [B - 1, ky + 1.44, K.z + 2.13], 1);
  bau.box('kran', K.katze, ky + 1.75, K.z, 2.4, 0.7, 2.0); bau.rohr('eisen', [K.katze - 0.9, ky + 1.4, K.z], [K.katze + 0.9, ky + 1.4, K.z], 0.3, 0.3, 16);
  for (const [a, c] of [[-0.14, -0.1], [0.14, -0.1], [-0.14, 0.1], [0.14, 0.1]]) bau.rohr('eisen', [K.katze + a, ky + 1.3, K.z + c], [K.katze + a, K.haken + 0.85, K.z + c], 0.014, 0.014, 5);
  bau.box('kran', K.katze, K.haken + 0.62, K.z, 0.5, 0.6, 0.28); bau.rohr('eisen', [K.katze, K.haken + 0.34, K.z], [K.katze, K.haken + 0.1, K.z], 0.05, 0.05, 8);
  bau.dazu('eisen', new THREE.TorusGeometry(0.2, 0.05, 8, 18, Math.PI * 1.45), new THREE.Matrix4().makeRotationZ(-Math.PI * 0.95).setPosition(K.katze, K.haken - 0.1, K.z));

  // ---- Stahlbühne an der rechten Wand
  const b = M.buehne, bz = (b.z0 + b.z1) / 2, bl = b.z0 - b.z1, h = b.hoehe;
  bau.box('rost', (b.x0 + B) / 2, h - 0.03, bz, B - b.x0, 0.06, bl);
  for (const x of [b.stuetze, B - 0.15]) bau.box('eisen', x, h - 0.24, bz, 0.2, 0.36, bl);
  for (let z = b.z0; z >= b.z1; z -= 3) bau.box('eisen', (b.x0 + B) / 2, h - 0.2, z, B - b.x0 - 0.2, 0.28, 0.14);
  for (let z = b.z0; z >= b.z1; z -= M.joch) { bau.stab('eisen', [b.stuetze, 0, z], [b.stuetze, h - 0.4, z], 0.22, 0.22, new THREE.Vector3(0, 0, 1)); bau.box('beton', b.stuetze, 0.12, z, 0.5, 0.24, 0.5); if (z > b.z1) bau.stab('eisen', [b.stuetze, h - 1.3, z - 0.11], [b.stuetze, h - 0.42, z - 1.1], 0.08, 0.1); }
  const luecken = M.treppen.map(s => [Math.max(s.oben, s.podest), Math.min(s.oben, s.podest)]).sort((a, c) => c[0] - a[0]); let von = b.z0;
  for (const [a, e] of [...luecken, [b.z1, b.z1]]) { gelaender(bau, [b.x0, h, von], [b.x0, h, a]); von = e; }
  gelaender(bau, [b.x0, h, b.z0], [B - 0.5, h, b.z0]); gelaender(bau, [b.x0, h, b.z1], [B - 0.5, h, b.z1]);
  for (const s of M.treppen) {
    const r = Math.sign(s.oben - s.unten), stufen = 25, tritt = Math.abs(s.oben - s.unten) / stufen, xm = (s.x0 + s.x1) / 2;
    for (let i = 1; i <= stufen; i++) bau.box('rost', xm, h * i / stufen - 0.015, s.unten + r * (i - 0.5) * tritt, s.x1 - s.x0, 0.03, tritt - 0.03);
    for (const x of [s.x0 + 0.03, s.x1 - 0.03]) { bau.stab('eisen', [x, -0.05, s.unten], [x, h - 0.05, s.oben], 0.06, 0.28); gelaender(bau, [x, 0, s.unten], [x, h, s.oben]); }
    bau.box('rost', (s.x0 + b.x0) / 2, h - 0.03, (s.oben + s.podest) / 2, b.x0 - s.x0, 0.06, Math.abs(s.podest - s.oben));
    gelaender(bau, [s.x0 + 0.03, h, s.oben], [s.x0 + 0.03, h, s.podest]); gelaender(bau, [s.x0 + 0.03, h, s.podest], [b.x0, h, s.podest]);
    for (const z of [s.oben, s.podest]) bau.stab('eisen', [s.x0 + 0.1, 0, z], [s.x0 + 0.1, h - 0.06, z], 0.14, 0.14, new THREE.Vector3(0, 0, 1));
  }
  // Rohre unter der Bühne und oben an der Wand
  bau.rohr('rohr', [22.3, 3.7, b.z0 - 1], [22.3, 3.7, b.z1 + 1], 0.26); for (let z = b.z0 - 4; z > b.z1; z -= 6) bau.rohr('rohr', [22.3, 3.7, z + 0.04], [22.3, 3.7, z - 0.04], 0.33);
  bau.rohr('rohr', [22.3, 3.7, b.z0 - 1], [22.3, 0, b.z0 - 1], 0.26); bau.rohr('rohr', [22.3, 3.7, b.z1 + 1], [B, 3.7, b.z1 + 1], 0.26);
  bau.rohr('rohr', [23.0, 3.9, b.z0 - 0.5], [23.0, 3.9, b.z1 + 0.5], 0.14); bau.rohr('rohr', [23.45, 4.25, b.z0 - 0.5], [23.45, 4.25, b.z1 + 0.5], 0.08);
  bau.rohr('isolierung', [23.1, 10.5, -3], [23.1, 10.5, -L + 3], 0.3, 0.3, 16); for (const z of [-3, -L + 3]) bau.rohr('isolierung', [23.1, 10.5, z], [B, 10.5, z], 0.3, 0.3, 16);
  for (const z of M.rohrFall) { bau.rohr('isolierung', [23.1, 10.5, z], [23.1, 3.9, z], 0.26, 0.26, 16); handrad('rot', [23.1, h + 1.2, z + 0.36], 'z', 0.3, 0.028); bau.drehkoerper('rohr', [[0.27, -0.3], [0.36, -0.3], [0.36, -0.24], [0.3, -0.18], [0.36, 0], [0.3, 0.18], [0.36, 0.24], [0.36, 0.3], [0.27, 0.3]], 23.1, h + 1.2, z, 14); bau.rohr('eisen', [23.1, h + 1.2, z], [23.1, h + 1.2, z + 0.34], 0.04); }

  // Leitungen unter der Bühne mit Aufhängern, Flanschen und Abgängen; darunter Speisepumpen
  { const z0 = b.z0 - 0.7, z1 = b.z1 + 0.7, flansch = (mat, x, y, z, r) => { bau.rohr(mat, [x, y, z + 0.05], [x, y, z + 0.006], r, r, 18); bau.rohr(mat, [x, y, z - 0.006], [x, y, z - 0.05], r, r, 18); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4 + 0.2, c = Math.cos(q) * r * 0.84, d2 = Math.sin(q) * r * 0.84; bau.schraube('eisen', [x + c, y + d2, z - 0.075], [x + c, y + d2, z + 0.075], 0.014); } };
    bau.rohr('isolierung', [21.55, 4.15, z0], [21.55, 4.15, z1], 0.17, 0.17, 16); bau.rohr('isolierung', [23.6, 3.35, z0], [23.6, 3.35, z1], 0.15, 0.15, 16); bau.rohr('rohr', [22.85, 3.3, z0], [22.85, 3.3, z1], 0.09, 0.09, 12); bau.rohr('rohr', [21.95, 4.35, z0], [21.95, 4.35, z1], 0.05, 0.05, 10); bau.rohr('eisen', [23.72, 2.75, z0], [23.72, 2.75, z1], 0.035, 0.035, 8);
    for (let z = z0 - 2.3; z > z1; z -= 6) { flansch('rohr', 22.85, 3.3, z, 0.16); flansch('rohr', 22.3, 3.7, z - 1.4, 0.37); for (const [x, y] of [[21.55, 4.15], [22.3, 3.7], [22.85, 3.3], [23.6, 3.35]]) for (const e of [-0.2, 0.2]) bau.rohr('eisen', [x + e, h - 0.35, z + 0.9], [x + e, y - 0.28, z + 0.9], 0.011, 0.011, 5); bau.box('eisen', 22.6, 3.02, z + 0.9, 2.5, 0.05, 0.08); }
    for (let i = 0, z = z0 - 5.4; z > z1; z -= 12, i++) {   // Abgänge zur Wand mit Absperrventil
      bau.rohr('rohr', [22.85, 3.3, z], [22.85, 2.55, z], 0.08, 0.08, 12); kugel('rohr', [22.85, 2.55, z], 0.08); bau.rohr('rohr', [22.85, 2.55, z], [23.62, 2.55, z], 0.08, 0.08, 12); kugel('rohr', [23.62, 2.55, z], 0.08); bau.rohr('rohr', [23.62, 2.55, z], [23.62, 0, z], 0.08, 0.08, 12);
      bau.drehkoerper('rohr', [[0.08, -0.22], [0.15, -0.22], [0.15, -0.18], [0.1, -0.13], [0.15, 0], [0.1, 0.13], [0.15, 0.18], [0.15, 0.22], [0.08, 0.22]], 23.62, 1.3, z, 14); bau.rohr('rohr', [23.62, 1.3, z], [23.34, 1.3, z], 0.07, 0.045, 10); handrad('rot', [23.3, 1.3, z], 'x', 0.17, 0.017);
      uhr([23.53, 1.95, z], [-1, 0, 0], 0.08); }
    for (const z of M.pumpen) { const x = 22.6, y = 0.78;
      bau.dazu('beton', new RoundedBoxGeometry(1.1, 0.24, 2.7, 2, 0.03), new THREE.Matrix4().makeTranslation(x, 0.12, z)); bau.box('generator', x, 0.29, z, 0.8, 0.1, 2.4);
      const zylinder = (mat, p, n = 28) => { const pk = p.flatMap((q, i) => i && i < p.length - 1 ? [q, q] : [q]), g = new THREE.LatheGeometry(pk.map(q => new THREE.Vector2(q[0], q[1])), n), t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * 2.2, g.attributes.position.getY(i)); stirnUV(g, pk); g.rotateX(Math.PI / 2); bau.dazu(mat, g, new THREE.Matrix4().makeTranslation(x, y, z)); };
      zylinder('generator', [[0.001, 0.02], [0.3, 0.02], [0.36, 0.08], [0.36, 0.16], [0.31, 0.16], [0.31, 0.92], [0.36, 0.92], [0.36, 1.0], [0.3, 1.06], [0.001, 1.06]]); for (let i = 0; i < 16; i++) { const q = i * Math.PI / 8, c = Math.cos(q), d2 = Math.sin(q); if (d2 > -0.75) bau.box('generator', x + c * 0.325, y + d2 * 0.325, z + 0.54, 0.05, 0.016, 0.72, 0, 0, q); }
      bau.box('generator', x, 0.45, z + 0.54, 0.5, 0.3, 0.6); bau.box('generator', x - 0.36, y + 0.18, z + 0.5, 0.16, 0.24, 0.3); bau.rohr('welle', [x, y, z + 0.05], [x, y, z - 0.35], 0.05, 0.05, 12); bau.rohr('eisen', [x, y, z - 0.1], [x, y, z - 0.24], 0.13, 0.13, 16);
      zylinder('turbine', [[0.001, -1.05], [0.17, -1.05], [0.24, -0.98], [0.42, -0.9], [0.46, -0.78], [0.46, -0.6], [0.42, -0.48], [0.2, -0.4], [0.17, -0.32], [0.001, -0.32]]); bau.box('turbine', x, 0.45, z - 0.69, 0.5, 0.3, 0.4);
      bau.rohr('rohr', [x + 0.28, y, z - 0.69], [x + 0.28, 2.0, z - 0.69], 0.12, 0.12, 14); bau.rohr('rohr', [x + 0.28, 2.0, z - 0.69], [22.3, 3.5, z - 0.69], 0.12, 0.12, 14); kugel('rohr', [x + 0.28, 2.0, z - 0.69], 0.125); for (const yy of [1.35, 1.75]) bau.rohr('rohr', [x + 0.28, yy - 0.04, z - 0.69], [x + 0.28, yy + 0.04, z - 0.69], 0.2, 0.2, 16);
      bau.rohr('rohr', [x, y, z - 1.05], [x, y, z - 1.5], 0.13, 0.13, 14); kugel('rohr', [x, y, z - 1.5], 0.135); bau.rohr('rohr', [x, y, z - 1.5], [x, 0, z - 1.5], 0.13, 0.13, 14); uhr([x - 0.46, y + 0.1, z - 0.69], [-1, 0, 0], 0.08); }
  }

  // ---- Schaltwarte: Raum hinter der rechten Wand, 5 m über dem Hallenboden
  const xm = (w.x0 + w.x1) / 2, zm = (w.z0 + w.z1) / 2, lz = w.z0 - w.z1, lx = w.x1 - w.x0, raum = w.decke - w.boden, wy = w.boden + raum / 2, o = w.oberlicht;
  bau.box('parkett', (B + w.x1) / 2, w.boden - 0.15, zm, w.x1 - B, 0.3, lz + 0.8); bau.box('parkett', B + d / 2, w.boden - 0.01, t.z, d, 0.02, t.breite);
  bau.box('putz', w.x1 + 0.2, wy, zm, 0.4, raum + 0.6, lz + 0.8); bau.box('putz', xm, wy, w.z0 + 0.2, lx, raum + 0.6, 0.4); bau.box('putz', xm, wy, w.z1 - 0.2, lx, raum + 0.6, 0.4);
  bau.box('putz', (w.x0 + o.x0) / 2, w.decke + 0.15, zm, o.x0 - w.x0, 0.3, lz); bau.box('putz', (o.x1 + w.x1) / 2, w.decke + 0.15, zm, w.x1 - o.x1, 0.3, lz);
  bau.box('putz', (o.x0 + o.x1) / 2, w.decke + 0.15, (w.z0 + o.z0) / 2, o.x1 - o.x0, 0.3, w.z0 - o.z0); bau.box('putz', (o.x0 + o.x1) / 2, w.decke + 0.15, (o.z1 + w.z1) / 2, o.x1 - o.x0, 0.3, o.z1 - w.z1);
  const ox = 4, oz = 8, sx = (o.x1 - o.x0) / ox, sz = (o.z0 - o.z1) / oz, oy = w.decke + 0.28;   // Glasdecke
  for (let i = 0; i <= ox; i++) bau.stab('eisen', [o.x0 + i * sx, oy, o.z0], [o.x0 + i * sx, oy, o.z1], 0.05, 0.08);
  for (let j = 0; j <= oz; j++) bau.stab('eisen', [o.x0, oy, o.z0 - j * sz], [o.x1, oy, o.z0 - j * sz], 0.05, 0.08);
  for (let i = 0; i < ox; i++) for (let j = 0; j < oz; j++) if (rz() > 0.2) { const x = o.x0 + i * sx, z = o.z0 - j * sz; bau.viereck('glas', [[x, oy, z], [x + sx, oy, z], [x + sx, oy, z - sz], [x, oy, z - sz]]); }
  const felder = 12, fb = (wf.z0 - wf.z1) / felder, fx = B + d / 2;   // Fensterband zur Halle
  for (let i = 0; i <= felder; i++) bau.stab('eisen', [fx, wf.y0, wf.z0 - i * fb], [fx, wf.y1, wf.z0 - i * fb], 0.05, 0.05, new THREE.Vector3(0, 0, 1));
  for (const y of [wf.y0, (wf.y0 + wf.y1) / 2, wf.y1]) bau.stab('eisen', [fx, y, wf.z0], [fx, y, wf.z1], 0.05, 0.05);
  for (let i = 0; i < felder; i++) for (const y of [wf.y0, (wf.y0 + wf.y1) / 2]) if (rz() > 0.12) { const z = wf.z0 - i * fb; bau.viereck('glas', [[fx, y, z], [fx, y, z - fb], [fx, y + (wf.y1 - wf.y0) / 2, z - fb], [fx, y + (wf.y1 - wf.y0) / 2, z]]); }
  bau.box('moebel', w.x0 + 0.5, w.boden + t.hoehe / 2, w.z0 - 0.04, 1.0, t.hoehe, 0.05);   // offene Tür
  // Schalttafeln aus Marmor in Eisenrahmen, Zeiger und Schalter als Platzhalter
  const tx = w.x1 - w.tafel;
  bau.box('marmor', w.x1 - w.tafel / 2, w.boden + 1.35, zm, w.tafel, 2.5, lz - 0.6); bau.box('eisen', w.x1 - w.tafel / 2, w.boden + 0.05, zm, w.tafel + 0.04, 0.1, lz - 0.5); bau.box('eisen', w.x1 - w.tafel / 2, w.boden + 2.63, zm, w.tafel + 0.04, 0.08, lz - 0.5);
  for (let i = 0; i <= 10; i++) {
    const z = w.z0 - 0.3 - i * (lz - 0.6) / 10; bau.box('eisen', tx - 0.01, w.boden + 1.35, z, 0.04, 2.5, 0.06); if (i === 10) break;
    for (let k = 0; k < 3; k++) {
      const zz = z - 0.37 - k * 0.4; for (const y of [2.2, 1.75]) uhr([tx, w.boden + y, zz], [-1, 0, 0], 0.16); bau.box('messing', tx - 0.004, w.boden + 1.5, zz, 0.008, 0.045, 0.2);
      for (const y of [1.25, 0.95]) { bau.rohr('bakelit', [tx, w.boden + y, zz], [tx - 0.05, w.boden + y, zz], 0.07, 0.06, 14); const wk = rz() < 0.5 ? 0.6 : -0.6; bau.stab('bakelit', [tx - 0.06, w.boden + y - 0.05 * Math.cos(wk), zz - 0.05 * Math.sin(wk)], [tx - 0.06, w.boden + y + 0.07 * Math.cos(wk), zz + 0.07 * Math.sin(wk)], 0.03, 0.03, new THREE.Vector3(1, 0, 0)); }
      bau.rohr(k === 1 ? 'rot' : 'messing', [tx, w.boden + 0.65, zz], [tx - 0.03, w.boden + 0.65, zz], 0.028, 0.02, 8);
    }
  }
  // Innenputz an der Wand zur Halle (um Tür und Fensterband herum)
  { const px = w.x0 + 0.015, t0 = t.z + t.breite / 2, t1 = t.z - t.breite / 2, st = (y0, y1, z0, z1) => bau.box('putz', px, (y0 + y1) / 2, (z0 + z1) / 2, 0.03, y1 - y0, z0 - z1);
    st(w.boden, w.decke, w.z0, t0); st(w.boden + t.hoehe, w.decke, t0, t1); st(w.boden, w.decke, t1, wf.z0); st(w.boden, wf.y0, wf.z0, wf.z1); st(wf.y1, w.decke, wf.z0, wf.z1); st(w.boden, w.decke, wf.z1, w.z1); }
  const p = w.pult; bau.box('moebel', p.x, w.boden + 0.4, p.z, p.bx, 0.8, p.bz); bau.box('moebel', p.x, w.boden + 0.82, p.z, p.bx + 0.1, 0.04, p.bz + 0.1);
  // Auf dem Pult: Telefon, Betriebsbuch, Schalterreihe, Tischlampe
  { const py = w.boden + 0.84;
    bau.box('bakelit', p.x - 0.15, py + 0.05, p.z + 0.75, 0.2, 0.1, 0.24, 0, 0.2, 0); bau.rohr('bakelit', [p.x - 0.15, py + 0.14, p.z + 0.65], [p.x - 0.12, py + 0.14, p.z + 0.86], 0.022, 0.022, 8); for (const dz of [0.65, 0.86]) kugel('bakelit', [p.x - 0.15 + (dz - 0.65) * 0.14, py + 0.13, p.z + dz], 0.04);
    bau.box('zifferblatt', p.x - 0.1, py + 0.02, p.z + 0.1, 0.32, 0.04, 0.44, 0, 0.12, 0); bau.box('zifferblatt', p.x - 0.2, py + 0.004, p.z - 0.45, 0.21, 0.004, 0.3, 0, -0.4, 0);
    bau.box('moebel', p.x + 0.32, py + 0.08, p.z, 0.3, 0.16, p.bz - 0.2, 0, 0, -0.5); for (let i = 0; i < 8; i++) bau.rohr('bakelit', [p.x + 0.3, py + 0.14, p.z + 0.8 - i * 0.23], [p.x + 0.27, py + 0.2, p.z + 0.8 - i * 0.23], 0.03, 0.025, 8);
    bau.rohr('eisen', [p.x - 0.3, py, p.z - 0.85], [p.x - 0.3, py + 0.02, p.z - 0.85], 0.09, 0.09, 12); bau.rohr('eisen', [p.x - 0.3, py, p.z - 0.85], [p.x - 0.3, py + 0.4, p.z - 0.85], 0.012, 0.012, 6); bau.rohr('eisen', [p.x - 0.3, py + 0.4, p.z - 0.85], [p.x - 0.05, py + 0.46, p.z - 0.7], 0.012, 0.012, 6);
    bau.drehkoerper('tor', [[0.13, 0], [0.11, 0.05], [0.03, 0.12]], p.x - 0.05, py + 0.36, p.z - 0.7, 12); bau.drehkoerper('zifferblatt', [[0.03, 0.115], [0.105, 0.05], [0.125, 0]], p.x - 0.05, py + 0.36, p.z - 0.7, 12);
    // Stuhl, etwas verdreht
    const sx = w.stuhl.x, sz = w.stuhl.z, wk = 0.45, c = Math.cos(wk), sn = Math.sin(wk), o = (dx, dz) => [sx + dx * c + dz * sn, sz - dx * sn + dz * c];
    { const [x, z] = o(0, 0); bau.box('moebel', x, w.boden + 0.46, z, 0.42, 0.04, 0.42, 0, wk, 0); } for (const dx of [-0.18, 0.18]) for (const dz of [-0.18, 0.18]) { const [x, z] = o(dx, dz); bau.box('moebel', x, w.boden + (dx < 0 ? 0.47 : 0.22), z, 0.04, dx < 0 ? 0.94 : 0.44, 0.04, 0, wk, 0); }
    for (const y of [0.72, 0.9]) { const [x, z] = o(-0.18, 0); bau.box('moebel', x, w.boden + y, z, 0.025, 0.08, 0.36, 0, wk, 0); } }
  // Wandlampen an jedem zweiten Pfeiler: Ausleger mit Emailleschirm (ohne Strom)
  for (let i = 1; i < M.joche; i += 2) for (const sd of [0, 1]) {
    const z = -i * M.joch, x = v => sd ? B - v : v, ly = 8.4;
    bau.rohr('eisen', [x(P.tiefe), ly, z], [x(1.55), ly + 0.25, z], 0.022, 0.022, 6); bau.rohr('eisen', [x(P.tiefe), ly - 0.5, z], [x(1.1), ly + 0.14, z], 0.014, 0.014, 6); bau.rohr('eisen', [x(1.55), ly + 0.25, z], [x(1.55), ly + 0.05, z], 0.022, 0.022, 6);
    bau.drehkoerper('tor', [[0.34, 0], [0.31, 0.07], [0.08, 0.27], [0.04, 0.32]], x(1.55), ly - 0.26, z, 16); bau.drehkoerper('zifferblatt', [[0.035, 0.31], [0.075, 0.26], [0.3, 0.065], [0.33, 0]], x(1.55), ly - 0.26, z, 16);
  }
  // Zwei Speisewasserbehälter auf der Bühne
  for (const z of M.behaelter) { const bx = 23.25;
    bau.drehkoerper('rohr', [[0.001, 0.12], [0.3, 0.14], [0.45, 0.3], [0.45, 1.9], [0.3, 2.06], [0.001, 2.1]], bx, h, z, 20); for (const y of [0.5, 1.1, 1.7]) bau.rohr('eisen', [bx, h + y - 0.02, z], [bx, h + y + 0.02, z], 0.465, 0.465, 20);
    for (const w3 of [0.5, 2.6, 4.7]) bau.rohr('eisen', [bx + 0.36 * Math.cos(w3), h, z + 0.36 * Math.sin(w3)], [bx + 0.36 * Math.cos(w3), h + 0.3, z + 0.36 * Math.sin(w3)], 0.03, 0.03, 6);
    bau.rohr('rohr', [bx, h + 2.05, z], [bx, 3.9 + 6.3, z], 0.07, 0.07, 8); uhr([bx - 0.45, h + 1.4, z], [-1, 0, 0], 0.11); bau.rohr('rohr', [bx - 0.4, h + 0.5, z], [bx - 0.7, h + 0.5, z], 0.05, 0.05, 8); handrad('rot', [bx - 0.7, h + 0.5, z], 'x', 0.12, 0.014); }
}
