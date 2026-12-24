// Farben und Eigenschaften je Material: [Farbe, Rauheit, Metall]. Im Rohbau einfarbig; echte Oberflächen kommen in Schritt 4.
export const STOFFE = {
  klinker: [0x8a4a36, 0.9, 0], fliese: [0xd6cfb4, 0.35, 0], fliesegruen: [0x7fa590, 0.35, 0], boden: [0xb08a62, 0.6, 0], beton: [0x8f8a80, 0.9, 0],
  putz: [0xa9b39c, 0.9, 0], dach: [0x4a3c30, 0.9, 0], erde: [0x5c6038, 1, 0], parkett: [0x5c3a22, 0.5, 0], marmor: [0xb8b6b0, 0.3, 0],
  eisen: [0x3a3a36, 0.65, 0.35], rost: [0x6a4a36, 0.8, 0.3], kran: [0xb89a3a, 0.6, 0.2], turbine: [0x8fb3aa, 0.55, 0.3], generator: [0x86a8a2, 0.55, 0.3],
  welle: [0x8a8a88, 0.35, 0.8], rot: [0x8a2a20, 0.6, 0.2], isolierung: [0xb5a88c, 0.95, 0], rohr: [0x6a5a4c, 0.7, 0.3], tor: [0x4a5048, 0.7, 0.3],
  moebel: [0x5c3a22, 0.5, 0], zifferblatt: [0xe9e2cc, 0.5, 0], messing: [0x9c7a3c, 0.4, 0.7], glas: [0xcfd8cf, 0.12, 0],
  skala: [0xe9e2cc, 0.25, 0], bakelit: [0x121212, 0.35, 0], holz: [0x6a5238, 0.85, 0], ziegelstein: [0x84503c, 0.93, 0], brocken: [0xb9b2a0, 0.93, 0],
};
// Große Flächen bekommen eine eigene Lichtkarte, alles andere fragt das Lichtgitter im Raum ab.
export const LICHTKARTE = ['klinker', 'fliese', 'fliesegruen', 'boden', 'beton', 'dach', 'putz', 'parkett', 'marmor'];
// Lichtgitter: an jedem Punkt Licht aus sechs Richtungen
export const GITTER = { von: [-1, -0.5, -97], bis: [33.5, 19.5, 1], zahl: [31, 18, 86] };
// Licht: Sonne in lux-artigen Einheiten (three.js = Blender), Himmel als Leuchtdichte. Werte wie beim Bahnhof.
export const LICHT = { sonneFarbe: [1, 0.62, 0.30], sonne: 14, zenit: [0.42, 0.55, 0.72], horizont: [1.0, 0.80, 0.55], schein: [1.0, 0.62, 0.28], himmel: 1.5, scheinStaerke: 5 };
export const NUR_LICHT = [];
