// Die Turbosätze: Betonsockel, Grundrahmen, Lager mit Regler, Hochdruck- und Niederdruckgehäuse mit Flanschen, Schrauben und Nieten,
// Ventilkasten, Frischdampfrohr mit Absperrventil, Generator, Erreger, Ölleitungen, Zeiger. Eigener Entwurf nach Zielbild 1.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, zufall } from './masse.js';

const V = THREE.Vector3;
// Stirnflächen eines Drehkörpers bekommen ein ebenes Muster, sonst läuft es strahlenförmig zur Mitte. p = Punkte mit doppelten Knicken
export function stirnUV(g, p) { const o = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < o.count; i++) { const j = i % p.length, a = p[j - j % 2], b = p[j - j % 2 + 1] ?? a; if (Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1])) t.setXY(i, o.getX(i), -o.getZ(i)); } }
// Kleine Helfer, die auch die Halle benutzt (Handräder, Zeiger, Schraubenkränze)
export function werkzeug(bau) {
  const rz = zufall(1931);
  // Drehkörper um die Längsachse z: Punkte [Radius, z]. kantig = scharfe Kanten an jedem Knick
  const dreh = (mat, x, y, pkt, seiten = 40, kantig = true) => {
    let p = pkt[0][1] > pkt[pkt.length - 1][1] ? [...pkt].reverse() : pkt; if (kantig) p = p.flatMap((q, i) => i && i < p.length - 1 ? [q, q] : [q]);
    const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(Math.max(q[0], 0.001), q[1])), seiten), l = [0]; let rm = 0;
    for (let j = 1; j < p.length; j++) l.push(l[j - 1] + Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1])); for (const q of p) rm = Math.max(rm, q[0]);
    const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * 2 * Math.PI * rm, l[i % p.length]);
    if (kantig) stirnUV(g, p);
    g.rotateX(Math.PI / 2); return bau.dazu(mat, g, new THREE.Matrix4().makeTranslation(x, y, 0));
  };
  // Schrauben auf einem Kreis um die z-Achse
  const kranz = (mat, x, y, z, r, n, rb = 0.035, len = 0.09, w0 = 0, w1 = 2 * Math.PI) => { for (let i = 0; i < n; i++) { const w = w0 + (w1 - w0) * (i + 0.5) / n, px = x + r * Math.cos(w), py = y + r * Math.sin(w); bau.schraube(mat, [px, py, z - len / 2], [px, py, z + len / 2], rb); } };
  // Nietköpfe außen auf einem Ring
  const nieten = (mat, x, y, z, r, n, w0 = -0.08, w1 = Math.PI + 0.08) => { for (let i = 0; i < n; i++) { const w = w0 + (w1 - w0) * (i + 0.5) / n; bau.dazu(mat, new THREE.SphereGeometry(0.03, 8, 3, 0, 2 * Math.PI, 0, Math.PI / 2), new THREE.Matrix4().makeRotationZ(w - Math.PI / 2).setPosition(x + (r - 0.003) * Math.cos(w), y + (r - 0.003) * Math.sin(w), z)); } };
  const handrad = (mat, p, achse, r, dick = 0.022) => {
    const m = new THREE.Matrix4(); if (achse === 'x') m.makeRotationY(Math.PI / 2); else if (achse === 'y') m.makeRotationX(Math.PI / 2); m.setPosition(...p);
    bau.dazu(mat, new THREE.TorusGeometry(r, dick, 8, 24), m);
    for (const w of [0.4, 0.4 + Math.PI / 2]) { const c = Math.cos(w) * r, s = Math.sin(w) * r, d = achse === 'x' ? [0, s, c] : achse === 'y' ? [c, 0, s] : [c, s, 0]; bau.rohr(mat, [p[0] - d[0], p[1] - d[1], p[2] - d[2]], [p[0] + d[0], p[1] + d[1], p[2] + d[2]], dick * 0.8, dick * 0.8, 6); }
  };
  // Zeigerinstrument: Messingrand, Zifferblatt, Zeiger. p = Mitte der Rückseite, n = Blickrichtung
  const uhr = (p, n, r = 0.13) => {
    const N = new V(...n).normalize(), P = new V(...p), q = d => P.clone().addScaledVector(N, d), quer = new V().crossVectors(new V(0, 1, 0), N).normalize();
    const basis = new THREE.Matrix4().makeBasis(quer, new V().crossVectors(N, quer), N);
    bau.rohr('messing', q(0).toArray(), q(0.05).toArray(), r, r, 24); bau.dazu('messing', new THREE.TorusGeometry(r * 0.94, r * 0.075, 6, 28), basis.clone().setPosition(q(0.053)));
    bau.dazu('skala', new THREE.CircleGeometry(r * 0.9, 28), basis.clone().setPosition(q(0.054)));
    const w = 3.927 - rz() ** 2 * 4,   // Zeiger: Skala von links unten (225 Grad) über oben nach rechts unten; das Werk steht, die meisten hängen nahe null
      c = q(0.062), e = c.clone().addScaledVector(quer, Math.cos(w) * r * 0.7).addScaledVector(new V(0, 1, 0), Math.sin(w) * r * 0.7); bau.stab('bakelit', c.toArray(), e.toArray(), 0.014, 0.004, N);
  };
  // Zeiger auf einem Messingröhrchen
  const uhrAmRohr = (fuss, hoch, n, r = 0.13) => { bau.rohr('messing', fuss, [fuss[0], fuss[1] + hoch, fuss[2]], 0.016, 0.016, 6); const N = new V(...n).normalize(); uhr([fuss[0] - N.x * 0.03, fuss[1] + hoch + r * 0.9, fuss[2] - N.z * 0.03], n, r); };
  const kugel = (mat, p, r) => bau.dazu(mat, new THREE.SphereGeometry(r, 14, 10), new THREE.Matrix4().makeTranslation(...p));
  return { dreh, kranz, nieten, handrad, uhr, uhrAmRohr, kugel, rz };
}

export function maschinenBauen(bau) {
  const { dreh, kranz, nieten, handrad, uhr, uhrAmRohr, kugel } = werkzeug(bau);
  const S = M.sockel, ax = M.achse, sx = (S.x0 + S.x1) / 2;
  for (const t of M.saetze) {
    const zm = (t.z0 + t.z1) / 2, len = t.z0 - t.z1;
    bau.dazu('beton', new RoundedBoxGeometry(S.x1 - S.x0, S.hoehe, len, 2, 0.045), new THREE.Matrix4().makeTranslation(sx, S.hoehe / 2, zm));   // gebrochene Kanten
    bau.box('beton', sx, 0.1, zm, S.x1 - S.x0 + 0.5, 0.2, len + 0.5);
    if (t.leer) {   // abgebaute Turbine: nur Ankerbolzen und Aussparungen bleiben
      for (let z = t.z0 - 1; z > t.z1; z -= 1.6) for (const x of [ax - 1.6, ax + 1.6]) bau.schraube('eisen', [x, S.hoehe, z], [x, S.hoehe + 0.22, z], 0.03);
      bau.box('eisen', ax, S.hoehe + 0.01, zm, 1.4, 0.02, len - 5);
      continue;
    }
    const s = t.s, y = S.hoehe + 0.3 + 1.6 * s, fuss = S.hoehe + 0.3, L = len - 1.6, lagerZ = []; let z = t.z0 - 0.8;
    const teil = anteil => { const a = z; z -= L * anteil; return [a, z]; };
    // Grundrahmen mit Ankerschrauben
    bau.box('turbine', ax, S.hoehe + 0.15, zm, 3.5 * s, 0.3, L + 0.4);
    for (let q = t.z0 - 0.9; q > t.z1 + 0.8; q -= 0.7) for (const e of [-1, 1]) bau.schraube('eisen', [ax + e * (1.75 * s - 0.09), fuss, q], [ax + e * (1.75 * s - 0.09), fuss + 0.09, q], 0.045);
    // Unterteil eines Gehäuses: Kasten mit Rippen und Fußflansch
    const unter = (mat, a, b, br, top = y) => {
      const l = a - b, n = Math.max(2, Math.round(l / 0.7)); bau.box(mat, ax, (fuss + top) / 2, (a + b) / 2, br, top - fuss, l); bau.box(mat, ax, fuss + 0.05, (a + b) / 2, br + 0.3, 0.1, l + 0.1);
      for (let i = 0; i <= n; i++) bau.box(mat, ax, (fuss + top) / 2, a - 0.04 - (l - 0.08) * i / n, br + 0.16, top - fuss - 0.1, 0.06);
      for (let i = 0; i < n * 2; i++) for (const e of [-1, 1]) { const q = a - l * (i + 0.5) / (n * 2); bau.schraube('eisen', [ax + e * (br / 2 + 0.09), fuss + 0.1, q], [ax + e * (br / 2 + 0.09), fuss + 0.17, q], 0.035); }
    };
    // Waagrechte Teilfuge mit Schraubenreihe
    const fuge = (mat, a, b, r) => { bau.box(mat, ax, y, (a + b) / 2, 2 * r + 0.36, 0.16, a - b); for (let q = a - 0.14; q > b + 0.05; q -= 0.26) for (const e of [-1, 1]) bau.schraube('eisen', [ax + e * (r + 0.1), y - 0.12, q], [ax + e * (r + 0.1), y + 0.12, q], 0.04); };
    // Gehäuse als Fass: Endflansche mit Schrauben, Ringe mit Nieten
    const fass = (mat, a, b, r, f, n, ein = 0.93) => {
      const p = [[0.3 * s, a], [f, a], [f, a - 0.13], [r * ein, a - 0.13]], zs = [];
      for (let i = 1; i <= n; i++) { const q = a - (a - b) * i / (n + 1); zs.push(q); p.push([r, q + 0.07], [r + 0.055, q + 0.07], [r + 0.055, q - 0.07], [r, q - 0.07]); }
      p.push([r * ein, b + 0.13], [f, b + 0.13], [f, b], [0.3 * s, b]); dreh(mat, ax, y, p, 48);
      for (const q of zs) nieten(mat, ax, y, q, r + 0.055, Math.round(r * 20)); for (const q of [a - 0.065, b + 0.065]) kranz('eisen', ax, y, q, f - 0.07, Math.round(f * 9), 0.035, 0.21, -0.12, Math.PI + 0.12); return zs;
    };
    const lager = (a, b, hoch = 0.42) => {
      const m = (a + b) / 2, l = (a - b) * 0.72, h = hoch * s; lagerZ.push(m);
      bau.box('turbine', ax, (fuss + y) / 2, m, 1.2 * s, y - fuss, l); bau.box('turbine', ax, fuss + 0.05, m, 1.5 * s, 0.1, l + 0.16);
      dreh('turbine', ax, y, [[0.2 * s, m + l / 2 + 0.03], [h, m + l / 2 + 0.03], [h, m + l / 2 - 0.06], [h - 0.05, m + l / 2 - 0.06], [h - 0.05, m - l / 2 + 0.06], [h, m - l / 2 + 0.06], [h, m - l / 2 - 0.03], [0.2 * s, m - l / 2 - 0.03]], 24);
      bau.box('turbine', ax, y, m, 2 * h + 0.24, 0.1, l - 0.1); for (const e of [-1, 1]) for (const q of [m - l / 4, m + l / 4]) bau.schraube('eisen', [ax + e * (h + 0.07), y - 0.08, q], [ax + e * (h + 0.07), y + 0.08, q], 0.035);
      bau.rohr('welle', [ax, y, a + 0.02], [ax, y, b - 0.02], 0.19 * s, 0.19 * s, 20);
      uhr([ax + 0.6 * s, y - 0.32 * s, m], [1, 0, 0], 0.07);                                    // Ölschauglas
      bau.rohr('messing', [ax, y + h - 0.02, m], [ax, y + h + 0.2, m], 0.018, 0.018, 6); bau.rohr('messing', [ax, y + h + 0.2, m], [ax, y + h + 0.26, m], 0.045, 0.045, 8);   // Öler
      return m;
    };

    // ---- vorderes Lager mit Drehzahlregler
    let [a, b] = teil(0.09); const zv = lager(a, b, 0.46), vorn = zv + (a - b) * 0.36;
    dreh('turbine', ax, y, [[0.001, a + 0.2], [0.2 * s, a + 0.17], [0.3 * s, a + 0.06], [0.3 * s, a - 0.1]], 20, false);
    bau.drehkoerper('turbine', [[0.26 * s, 0], [0.26 * s, 0.07], [0.19 * s, 0.07], [0.19 * s, 0.5 * s], [0.23 * s, 0.56 * s], [0.21 * s, 0.72 * s], [0.1 * s, 0.84 * s], [0.001, 0.87 * s]], ax, y + 0.44 * s, zv, 16);
    bau.rohr('welle', [ax - 0.3 * s, fuss + 0.65, vorn], [ax - 0.3 * s, fuss + 0.65, vorn + 0.2], 0.025, 0.025, 6); handrad('rot', [ax - 0.3 * s, fuss + 0.65, vorn + 0.2], 'z', 0.2);
    bau.rohr('messing', [ax + 0.18 * s, y + 0.9 * s, zv], [ax + 0.5 * s, y + 0.9 * s, zv + 0.25], 0.014, 0.014, 6); uhr([ax + 0.5 * s, y + 0.9 * s, zv + 0.25], [0.5, 0, 0.85], 0.11);
    // Tafel mit vier Zeigern neben dem Lager
    { const px = ax + 1.3 * s, pz = a + 0.1; bau.box('turbine', px, fuss + 0.85, pz, 0.95, 1.0, 0.07); for (const dx of [-0.4, 0.4]) bau.stab('eisen', [px + dx, fuss, pz - 0.02], [px + dx, fuss + 1.35, pz - 0.02], 0.06, 0.05);
      for (const dx of [-0.22, 0.22]) for (const dy of [0.62, 1.08]) uhr([px + dx, fuss + dy, pz + 0.035], [0, 0, 1], 0.15); }

    // ---- Hochdruckteil mit Ventilkasten und Frischdampfrohr
    [a, b] = teil(0.19);
    { const r = 1.0 * s, zc = (a + b) / 2, lc = (a - b) * 0.6, yc = y + r + 0.14 * s, yt = yc + 0.25 * s + 0.06;
      fass('turbine', a, b, r, r + 0.13, 1); fuge('turbine', a, b, r); unter('turbine', a, b, 1.72 * r, y - 0.5 * r);
      dreh('turbine', ax, yc, [[0.001, zc + lc / 2 + 0.05], [0.42 * s, zc + lc / 2 + 0.05], [0.42 * s, zc + lc / 2 - 0.04], [0.35 * s, zc + lc / 2 - 0.04], [0.35 * s, zc - lc / 2 + 0.04], [0.42 * s, zc - lc / 2 + 0.04], [0.42 * s, zc - lc / 2 - 0.05], [0.001, zc - lc / 2 - 0.05]], 32); bau.box('turbine', ax, yc - 0.25 * s, zc, 0.6 * s, 0.4 * s, lc - 0.3); for (const e of [-1, 1]) kranz('eisen', ax, yc, zc + e * lc / 2, 0.375 * s, 12, 0.022, 0.16);
      for (let i = 0; i < 4; i++) { const q = zc + lc / 2 - lc * (i + 0.5) / 4; bau.rohr('turbine', [ax, yt, q], [ax, yt + 0.3 * s, q], 0.13 * s, 0.1 * s, 12); bau.rohr('welle', [ax, yt + 0.3 * s, q], [ax, yt + 0.5 * s, q], 0.028, 0.028, 6); bau.stab('eisen', [ax - 0.12, yt + 0.5 * s, q], [ax + 0.22, yt + 0.5 * s, q], 0.05, 0.04); }
      bau.rohr('eisen', [ax + 0.2, yt + 0.5 * s, zc + lc / 2 + 0.12], [ax + 0.2, yt + 0.5 * s, zc - lc / 2 - 0.12], 0.035, 0.035, 8);                     // Steuerwelle
      bau.stab('eisen', [ax + 0.2, yt + 0.5 * s, zc + lc / 2 + 0.1], [ax + 0.2, y + 1.05 * s, zv - 0.05], 0.03, 0.05);                                   // Gestänge zum Regler
      const xr = ax + r + 0.75, yv = fuss + 0.8;                                                                                                        // Dampf kommt aus dem Sockel
      bau.rohr('isolierung', [xr, S.hoehe, zc], [xr, yc, zc], 0.2, 0.2, 16); kugel('isolierung', [xr, yc, zc], 0.2); bau.rohr('isolierung', [xr, yc, zc], [ax + 0.5 * s, yc, zc], 0.2, 0.2, 16);
      bau.rohr('rohr', [ax + 0.55 * s + 0.1, yc, zc], [ax + 0.55 * s, yc, zc], 0.3, 0.3, 16); for (const h of [S.hoehe + 0.05, yv + 0.75]) bau.rohr('rohr', [xr, h - 0.04, zc], [xr, h + 0.04, zc], 0.29, 0.29, 16);
      bau.drehkoerper('rohr', [[0.21, -0.32], [0.31, -0.32], [0.31, -0.26], [0.24, -0.2], [0.31, 0], [0.24, 0.2], [0.31, 0.26], [0.31, 0.32], [0.21, 0.32]], xr, yv, zc, 14);
      bau.rohr('rohr', [xr, yv, zc], [xr + 0.44, yv, zc], 0.15, 0.09, 12); bau.rohr('welle', [xr + 0.44, yv, zc], [xr + 0.62, yv, zc], 0.025, 0.025, 6); handrad('rot', [xr + 0.6, yv, zc], 'x', 0.3, 0.028);
      // Entwässerung an der Gangseite: dünnes Rohr mit Flanschen und kleinem Ventil
      const xe = ax + 0.95 * r + 0.24, ye = fuss + 0.42;
      bau.rohr('rohr', [xe, ye, a - 0.15], [xe, ye, b + 0.15], 0.06, 0.06, 10); for (const q of [a - 0.15, b + 0.15]) { kugel('rohr', [xe, ye, q], 0.06); bau.rohr('rohr', [xe, ye, q], [xe, S.hoehe, q], 0.06, 0.06, 10); }
      for (const q of [a - 0.5, b + 0.5]) bau.rohr('rohr', [xe, ye, q + 0.02], [xe, ye, q - 0.02], 0.11, 0.11, 12);
      bau.rohr('rohr', [xe, ye, zc + 0.12], [xe, ye, zc - 0.12], 0.1, 0.1, 10); bau.rohr('rohr', [xe, ye, zc], [xe + 0.2, ye, zc], 0.06, 0.04, 8); handrad('rot', [xe + 0.2, ye, zc], 'x', 0.13, 0.014);
      uhrAmRohr([ax + r + 0.1, y + 0.08, a - 0.3], 0.45, [0.5, 0, 0.85]); uhrAmRohr([ax + r + 0.1, y + 0.08, a - 0.8], 0.85, [0.5, 0, 0.85]);
    }

    // ---- Niederdruckteil: großes Fass mit Rippen, oben das Sicherheitsventil
    [a, b] = teil(0.24);
    { const r = 1.45 * s, m = (a + b) / 2, l = a - b;
      fass('turbine', a, b, r, r + 0.14, 2, 0.965); fuge('turbine', a, b, r); unter('turbine', a, b, 1.72 * r, y - 0.5 * r);
      for (const g of [28, 52, 128, 152]) { const w = g * Math.PI / 180; bau.box('turbine', ax + (r + 0.03) * Math.cos(w), y + (r + 0.03) * Math.sin(w), m, 0.11, 0.05, l - 0.34, 0, 0, w); }
      bau.drehkoerper('turbine', [[0.3 * s, 0], [0.3 * s, 0.32 * s], [0.42 * s, 0.32 * s], [0.42 * s, 0.4 * s], [0.3 * s, 0.4 * s], [0.2 * s, 0.56 * s], [0.001, 0.6 * s]], ax, y + r - 0.06, m, 18);
      for (let i = 0; i < 10; i++) { const w = i * Math.PI / 5; bau.schraube('eisen', [ax + 0.37 * s * Math.cos(w), y + r - 0.06 + 0.3 * s, m + 0.37 * s * Math.sin(w)], [ax + 0.37 * s * Math.cos(w), y + r - 0.06 + 0.43 * s, m + 0.37 * s * Math.sin(w)], 0.025); }
      for (const q of [m + l * 0.3, m - l * 0.3]) bau.dazu('eisen', new THREE.TorusGeometry(0.1, 0.028, 6, 14), new THREE.Matrix4().makeTranslation(ax, y + r + 0.08, q));   // Ösen für den Kran
      uhrAmRohr([ax + r + 0.1, y + 0.08, a - 0.4], 0.6, [0.5, 0, 0.85], 0.15);
    }
    [a, b] = teil(0.07); lager(a, b);

    // ---- Generator
    [a, b] = teil(0.29);
    { const r = 1.25 * s, m = (a + b) / 2, l = a - b, p = [[0.28 * s, a], [0.62 * s, a], [0.62 * s, a - 0.06], [1.1 * s, a - 0.26], [r + 0.1, a - 0.26], [r + 0.1, a - 0.4], [r, a - 0.4]];
      for (const k of [0.3, 0.5, 0.7]) { const q = a - l * k; p.push([r, q + 0.05], [r + 0.04, q + 0.05], [r + 0.04, q - 0.05], [r, q - 0.05]); }
      p.push([r, b + 0.4], [r + 0.1, b + 0.4], [r + 0.1, b + 0.26], [1.1 * s, b + 0.26], [0.62 * s, b + 0.06], [0.62 * s, b], [0.28 * s, b]); dreh('generator', ax, y, p, 48);
      for (const q of [a - 0.33, b + 0.33]) kranz('eisen', ax, y, q, r + 0.045, Math.round(r * 16), 0.032, 0.2, -0.3, Math.PI + 0.3);
      for (const [q, e] of [[a - 0.15, 1], [b + 0.15, -1]]) kranz('eisen', ax, y, q + e * 0.02, 0.84 * s, 12, 0.03, 0.12);
      unter('generator', a - 0.45, b + 0.45, 2.1 * r, y - 0.35 * s);
      bau.box('generator', ax, y + r + 0.13, m, 1.1 * s, 0.34, l * 0.5); bau.box('generator', ax, y + r + 0.32, m, 1.1 * s + 0.1, 0.05, l * 0.5 + 0.1);                    // Lüfterhaube mit Schlitzen
      for (let i = 0; i < 12; i++) for (const e of [-1, 1]) bau.box('eisen', ax + e * 0.555 * s, y + r + 0.14, m + l * 0.23 - l * 0.46 * i / 11, 0.02, 0.2, 0.05);
      for (const q of [m + l * 0.34, m - l * 0.34]) bau.dazu('eisen', new THREE.TorusGeometry(0.1, 0.028, 6, 14), new THREE.Matrix4().makeTranslation(ax, y + r + 0.07, q));
      bau.box('messing', ax + 1.05 * r + 0.012, fuss + 0.7, m, 0.02, 0.26, 0.46);                                                                                      // Typenschild
      const xk = ax - 1.05 * r - 0.17; bau.box('generator', xk, fuss + 0.55, m, 0.34, 0.75, 0.95); bau.box('generator', xk, fuss + 0.94, m, 0.4, 0.04, 1.01);          // Klemmenkasten mit drei Isolatoren
      for (const dz of [-0.3, 0, 0.3]) { bau.rohr('zifferblatt', [xk, fuss + 0.96, m + dz], [xk, fuss + 1.2, m + dz], 0.07, 0.045, 10); bau.rohr('messing', [xk, fuss + 1.2, m + dz], [xk, fuss + 1.27, m + dz], 0.018, 0.018, 6); }
    }
    // ---- Erregermaschine mit Endlager
    [a, b] = teil(0.12);
    { const e0 = a - 0.1, e1 = b + 0.55, r = 0.5 * s;
      dreh('generator', ax, y, [[0.2 * s, e0], [r, e0], [r, e0 - 0.07], [r - 0.05, e0 - 0.07], [r - 0.05, e1 + 0.07], [r, e1 + 0.07], [r, e1], [0.2 * s, e1]], 28);
      kranz('eisen', ax, y, e0 - 0.03, r - 0.06, 10, 0.022, 0.1); bau.rohr('messing', [ax, y, e1], [ax, y, e1 - 0.13], 0.24 * s, 0.24 * s, 20);
      bau.box('generator', ax, (fuss + y - 0.2) / 2, (e0 + e1) / 2, 0.9 * s, y - 0.2 - fuss, e0 - e1 - 0.2); bau.box('generator', ax, fuss + 0.05, (e0 + e1) / 2, 1.2 * s, 0.1, e0 - e1);
      bau.rohr('welle', [ax, y, a], [ax, y, b + 0.2], 0.15 * s, 0.15 * s, 16);
      const m = b + 0.25; lagerZ.push(m); bau.box('turbine', ax, (fuss + y) / 2, m, 0.8 * s, y - fuss, 0.4); dreh('turbine', ax, y, [[0.001, m + 0.22], [0.3 * s, m + 0.22], [0.3 * s, m - 0.22], [0.001, m - 0.22]], 20);
    }
    // ---- Ölbehälter und Ölleitung zu allen Lagern (Fensterseite)
    { const xo = ax - 1.75 * s + 0.14, yo = fuss + 0.05, xt = S.x0 + 0.45, zt = t.z0 - 1.3;
      bau.box('turbine', xt, S.hoehe + 0.4, zt, 0.6, 0.8, 1.2); bau.box('turbine', xt, S.hoehe + 0.82, zt, 0.66, 0.04, 1.26); bau.rohr('messing', [xt, S.hoehe + 0.84, zt + 0.3], [xt, S.hoehe + 0.95, zt + 0.3], 0.06, 0.06, 10); uhr([xt + 0.3, S.hoehe + 0.55, zt], [1, 0, 0], 0.09);
      bau.rohr('rohr', [xo, yo, lagerZ[0] + 0.3], [xo, yo, lagerZ[lagerZ.length - 1]], 0.03, 0.03, 8); bau.rohr('rohr', [xt, S.hoehe + 0.3, zt - 0.6], [xo, yo, lagerZ[0] + 0.3], 0.03, 0.03, 8);
      for (const q of lagerZ) { bau.rohr('rohr', [xo, yo, q], [ax - 0.55 * s, yo, q], 0.025, 0.025, 8); bau.rohr('rohr', [ax - 0.62 * s, yo, q], [ax - 0.62 * s, fuss + 0.5, q], 0.025, 0.025, 8); }
    }
  }
}
