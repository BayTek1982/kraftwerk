// Alle Maße des Kraftwerks in Metern. Bild, Berührung und Prüfskript rechnen mit denselben Zahlen.
// x: quer (0 = Fensterwand innen, 24 = Wand zur Schaltwarte), y: hoch (0 = Hallenboden), z: längs (0 = Kopfwand, -96 = Endwand)
export const M = {
  breite: 24, laenge: 96, joch: 6, joche: 16, wand: 0.6,
  traufe: 15.5, first: 19, kranbahn: 12.6, fliesensockel: 3,
  pilaster: { breite: 0.9, tiefe: 0.45 },
  fenster: { breite: 3, bruestung: 3.4, kaempfer: 11.1, scheitel: 12, erstes: 1, letztes: 14 },   // je eines in den Jochen 1 bis 14
  giebelfenster: { breite: 3, bruestung: 6.5, kaempfer: 11.6, scheitel: 12.5, mitten: [6, 12, 18] },
  tor: { x: 12, breite: 4.6, hoehe: 4.8 },
  achse: 8.5,                                   // Wellenachse aller Maschinen
  sockel: { x0: 6, x1: 11, hoehe: 1.4 },        // Betonsockel der Maschinen
  saetze: [
    { name: 'Turbine 1', mw: 8, z0: -12, z1: -23, s: 0.85 },
    { name: 'Turbine 2', mw: 10, z0: -31, z1: -43, s: 0.92 },
    { name: 'Turbine 3', mw: 16, z0: -51, z1: -65, s: 1 },
    { name: 'leerer Sockel', z0: -73, z1: -88, leer: true },   // die vierte Turbine wurde abgebaut
  ],
  buehne: { x0: 20.8, z0: -12, z1: -90, hoehe: 5, stuetze: 20.92 },   // Stahlbühne an der rechten Wand
  treppen: [
    { x0: 19.6, x1: 20.7, unten: -18, oben: -26, podest: -27.4 },
    { x0: 19.6, x1: 20.7, unten: -84, oben: -76, podest: -74.6 },
  ],
  rohrFall: [-21, -69],                         // hier kommt das obere Rohr auf die Bühne herunter
  warte: { x0: 24.6, x1: 32.6, z0: -40, z1: -56, boden: 5, decke: 9.6, tafel: 0.5,
    tuer: { z: -41, breite: 1.1, hoehe: 2.1 }, fenster: { z0: -43, z1: -55, y0: 6, y1: 8.6 },
    oberlicht: { x0: 26, x1: 31.2, z0: -42, z1: -54 }, pult: { x: 28.4, z: -48, bx: 1.0, bz: 2.2 }, stuhl: { x: 27.35, z: -47.6 } },
  pumpen: [-34, -46, -58, -70],                 // Speisepumpen unter der Bühne
  behaelter: [-33, -63],                        // Speisewasserbehälter auf der Bühne
  kran: { z: -20, katze: 9, haken: 9.2 },
  sonne: { x: -0.80, y: 0.36, z: -0.47 },       // Richtung ZUR Sonne: links durch die Fenster, tief, etwas voraus
  start: { x: 15, z: -4, gier: 0.12, nick: 0 },
  auge: 1.7, augeGeduckt: 1.0, radius: 0.3, stufe: 0.65,
};

export const dachHoehe = x => M.traufe + (M.first - M.traufe) * (1 - Math.abs(x - M.breite / 2) / (M.breite / 2));
// Höhe des Fensterbogens über der Fenstermitte (Abstand ab = quer zur Mitte)
export const bogenHoehe = (f, ab) => f.kaempfer + (f.scheitel - f.kaempfer) * (1 - (2 * ab / f.breite) ** 2);

// Begehbare Flächen. Treppen steigen längs z von "unten" (Höhe 0) nach "oben" (Höhe y).
export function flaechen() {
  const b = M.buehne, w = M.warte, t = w.tuer;
  const l = [
    { name: 'Hallenboden', x0: 0, x1: M.breite, z0: -M.laenge, z1: 0, y: 0 },
    { name: 'Bühne', x0: b.x0, x1: M.breite, z0: b.z1, z1: b.z0, y: b.hoehe },
    { name: 'Schwelle', x0: M.breite, x1: w.x0, z0: t.z - t.breite / 2, z1: t.z + t.breite / 2, y: w.boden },
    { name: 'Schaltwarte', x0: w.x0, x1: w.x1, z0: w.z1, z1: w.z0, y: w.boden },
  ];
  for (const s of M.treppen) {
    l.push({ name: 'Treppe', x0: s.x0, x1: s.x1, z0: Math.min(s.unten, s.oben), z1: Math.max(s.unten, s.oben), y: b.hoehe, unten: s.unten, oben: s.oben });
    l.push({ name: 'Podest', x0: s.x0, x1: b.x0, z0: Math.min(s.oben, s.podest), z1: Math.max(s.oben, s.podest), y: b.hoehe });
  }
  return l;
}
const FLAECHEN = flaechen();
const hoeheAuf = (f, z) => f.unten === undefined ? f.y : f.y * Math.max(0, Math.min(1, (z - f.unten) / (f.oben - f.unten)));
// Höchste Fläche unter den Füßen, die man von der Höhe y aus noch betreten kann (höchstens eine Stufe höher)
export function bodenhoehe(x, z, y = 0) {
  let h = 0;
  for (const f of FLAECHEN) { if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue; const q = hoeheAuf(f, z); if (q <= y + M.stufe && q > h) h = q; }
  return h;
}
export function ort(x, z, y) {
  let n = 'Hallenboden', h = -1;
  for (const f of FLAECHEN) { if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue; const q = hoeheAuf(f, z); if (q <= y + M.stufe && q > h) { h = q; n = f.name; } }
  return n;
}

export function hindernisse() {
  const l = [], H = 40;
  const kreis = (name, x, z, r, y0, y1) => l.push({ name, typ: 'kreis', x, z, r, y0, y1 });
  const kasten = (name, x0, x1, z0, z1, y0, y1) => l.push({ name, typ: 'kasten', x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0, y1 });
  const B = M.breite, L = M.laenge, w = M.warte, t = w.tuer, b = M.buehne, p = M.pilaster, g = 1.15, d = 0.04;
  kasten('Wand', -3, 0, -L - 3, 3, -1, H); kasten('Wand', -3, B + 12, 0, 3, -1, H); kasten('Wand', -3, B + 12, -L - 3, -L, -1, H);
  kasten('Wand', B, w.x0, -L, t.z - t.breite / 2, -1, H); kasten('Wand', B, w.x0, t.z + t.breite / 2, 0, -1, H);
  kasten('Wand', B, w.x0, t.z - t.breite / 2, t.z + t.breite / 2, -1, w.boden - 0.1);          // unter der Tür der Schaltwarte
  kasten('Wand', w.x0, B + 12, w.z0, w.z0 + 3, -1, H); kasten('Wand', w.x0, B + 12, w.z1 - 3, w.z1, -1, H);
  kasten('Schalttafel', w.x1 - w.tafel, B + 12, w.z1, w.z0, -1, H);
  kasten('Pult', w.pult.x - w.pult.bx / 2, w.pult.x + w.pult.bx / 2, w.pult.z - w.pult.bz / 2, w.pult.z + w.pult.bz / 2, w.boden, w.boden + 0.9);
  for (let i = 0; i <= M.joche; i++) { const z = -i * M.joch; kasten('Pfeiler', 0, p.tiefe, z - p.breite / 2, z + p.breite / 2, -1, H); kasten('Pfeiler', B - p.tiefe, B, z - p.breite / 2, z + p.breite / 2, -1, H); }
  for (const s of M.saetze) kasten(s.name, M.sockel.x0, M.sockel.x1, s.z1, s.z0, 0, s.leer ? M.sockel.hoehe : 6);
  for (let z = b.z0; z >= b.z1; z -= M.joch) kreis('Stütze', b.stuetze, z, 0.16, 0, b.hoehe - 0.1);
  for (const z of M.rohrFall) kreis('Rohr', 23.1, z, 0.3, b.hoehe, 12);
  for (const z of M.behaelter) kreis('Behälter', 23.25, z, 0.5, b.hoehe, b.hoehe + 2.2);
  for (const z of M.pumpen) kasten('Pumpe', 22.0, 23.2, z - 1.65, z + 1.4, 0, 2);
  kreis('Stuhl', w.stuhl.x, w.stuhl.z, 0.28, w.boden, w.boden + 0.95);
  // Geländer der Bühne, mit Lücken an den Podesten
  const luecken = M.treppen.map(s => [Math.max(s.oben, s.podest), Math.min(s.oben, s.podest)]).sort((a, c) => c[0] - a[0]); let von = b.z0;
  for (const [a, e] of luecken) { kasten('Geländer', b.x0 - d, b.x0 + d, von, a, b.hoehe, b.hoehe + g); von = e; }
  kasten('Geländer', b.x0 - d, b.x0 + d, von, b.z1, b.hoehe, b.hoehe + g);
  kasten('Geländer', b.x0, B, b.z0 - d, b.z0 + d, b.hoehe, b.hoehe + g); kasten('Geländer', b.x0, B, b.z1 - d, b.z1 + d, b.hoehe, b.hoehe + g);
  for (const s of M.treppen) {
    const r = Math.sign(s.oben - s.unten);
    kasten('Geländer', s.x0 - d, s.x0 + d, s.unten, s.oben, 0, b.hoehe + g); kasten('Geländer', s.x0 - d, s.x0 + d, s.oben, s.podest, b.hoehe, b.hoehe + g);
    kasten('Geländer', s.x1 + 0.02, b.x0, s.unten, s.oben, 0, b.hoehe + g);
    kasten('Geländer', s.x0, b.x0, s.podest - d, s.podest + d, b.hoehe, b.hoehe + g);
    kasten('Treppe', s.x0, b.x0, s.oben, s.oben + r * 0.1, 0, b.hoehe - 0.5);                   // von hinten nicht unter die Treppe
  }
  return l;
}

export function zufall(saat) {
  let a = saat >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function rauschen(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}
// Dachfelder, die fehlen (Streifen quer 0 bis 3, Joch längs)
export const dachLoch = (quer, laengs) => hash(quer * 7 + 3, laengs * 13 + 5) > 0.9;
