// Echte Oberflächen: eigene Kacheln (aus werkzeug/texturen.py, vom Bahnhof übernommen) und Muster, die im Bildpunkt gerechnet werden
// (Wand- und Bodenfliesen, Marmor, Parkett). Koordinaten kommen in Metern aus bau.js; "teil" = (Zufallszahl je Bauteil, Flanschbreite für Nieten).
import * as THREE from 'three';
import { vec2, vec3, float, texture, uv, attribute, positionWorld, positionLocal, time, sin, normalWorldGeometry, normalMap, mix, smoothstep, abs, fract, floor, min, max, step, clamp, sqrt, length, dot, select, atan, fwidth } from 'three/tsl';
import { STOFFE, LICHT } from './stoffe.js';
import { M } from './masse.js';
import { pfuetzenMaske } from './wasser.js';

const GROESSE = { putz: 2.6, ziegel: 2.0, rost: 0.8, holz: 0.8, stein: 1.3 };   // Meter je Kachel
export async function texturenLaden() {
  const hol = async (datei, farbe) => {
    const a = await fetch('texturen/' + datei + '.webp'); if (!a.ok) throw new Error('Oberfläche fehlt: ' + datei);
    const t = new THREE.Texture(await createImageBitmap(await a.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = farbe ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
  };
  const T = {}; await Promise.all([hol('fleck').then(t => T.fleck = t), hol('glas').then(t => T.glas = t), hol('blaetter', true).then(t => { T.blaetter = t; t.anisotropy = 4; }), hol('blaetter-n').then(t => T.blaetterN = t), ...Object.keys(GROESSE).flatMap(n => [hol(n + '-f', true).then(t => T[n + 'F'] = t), hol(n + '-n').then(t => T[n + 'N'] = t)])]);
  return T;
}

const ton = h => { const c = new THREE.Color(h); return vec3(c.r, c.g, c.b); };
const normale = xy => { const q = clamp(xy, -0.96, 0.96); return normalMap(vec3(q.mul(0.5).add(0.5), sqrt(max(0.05, dot(q, q).oneMinus())).mul(0.5).add(0.5))); };
const band = (a, b, c, d, x) => smoothstep(a, b, x).mul(smoothstep(c, d, x).oneMinus());
const grau = f => dot(f, vec3(0.2126, 0.7152, 0.0722));

export function stoffeBauen(T) {
  const w = positionWorld, u = uv(), teil = attribute('teil', 'vec2'), zufall = teil.x, S = {};
  const lies = (n, p) => { const q = p.div(GROESSE[n]), a = texture(T[n + 'F'], q).rgb.toVar(), b = texture(T[n + 'N'], q).toVar(); return { f: a, n: b.xy.mul(2).sub(1), rauh: b.z, h: b.w }; };
  const fleck = p => texture(T.fleck, p).toVar(), steig = f => f.yz.mul(2).sub(1);
  const neu = (n, farbe, rauh, xy, metall = STOFFE[n][2], mehr = {}) => { const m = S[n] = new THREE.MeshStandardNodeMaterial(mehr); m.colorNode = farbe; m.roughnessNode = clamp(rauh, 0.08, 1); m.metalnessNode = float(metall); if (xy) m.normalNode = normale(xy); return m; };
  const versetzt = u.add(vec2(fract(zufall.mul(17.3)), fract(zufall.mul(5.7))).mul(4)), stueckTon = zufall.mul(0.5).add(0.75);   // jedes Bauteil ein anderer Ausschnitt und Ton
  const oben = smoothstep(0.6, 0.9, normalWorldGeometry.y);
  // Fliesenraster: Fuge, Rundung der Kante, Zufall je Fliese
  const kachel = (p, bx, by, versatz = 0, f0 = 0.468, f1 = 0.49) => {
    const g = vec2(p.x.div(bx).add(floor(p.y.div(by)).mul(versatz)), p.y.div(by)).toVar(), k = fract(g).sub(0.5).toVar(), fg = abs(k);
    return { g, fuge: smoothstep(f0, f1, max(fg.x, fg.y)), rund: k.mul(smoothstep(f0 - 0.06, f1, fg)), art: texture(T.fleck, floor(g).mul(vec2(0.137, 0.0913)).add(0.07)).level(0).toVar() };
  };

  // Klinkerwand: Wasserläufer, helle Ausblühungen, oben Ruß
  {
    const z = lies('ziegel', u), a = fleck(u.div(9.1).add(0.21)), b = fleck(u.div(2.7)), lauf = fleck(vec2(u.x.div(1.9), u.y.div(16))).w;
    let f = z.f.mul(mix(1.14, 0.72, smoothstep(0.42, 0.75, a.x))); f = f.mul(mix(1, 0.6, smoothstep(0.52, 0.74, lauf).mul(0.8)));
    f = mix(f, ton(0xb9b2a0), smoothstep(0.62, 0.8, a.w.mul(0.6).add(b.x.mul(0.4))).mul(0.3)); f = f.mul(mix(1, 0.7, smoothstep(9, 15, w.y)));
    neu('klinker', f, z.rauh, z.n.mul(1.2));
  }
  // Wandfliesen: glasiert, einzelne fehlen, darunter Mörtel und Ziegel; Schmutzläufer und dunkler Fuß
  const fliesen = (n, bx, by, hell, dunkel, schwelle) => {
    const k = kachel(u, bx, by, 0.5, 0.480, 0.490), kipp = k.art.yz.sub(0.5), riss = fleck(u.div(0.31).add(k.art.xy.mul(7))), z = lies('ziegel', u), a = fleck(u.div(6.3).add(0.4)), b = fleck(u.div(1.7).add(0.15)), lauf = fleck(vec2(u.x.div(1.3), u.y.div(9))).w;
    const weg = smoothstep(0.0, 0.012, a.x.mul(0.55).add(b.x.mul(0.3)).add(k.art.w.mul(0.3)).sub(schwelle)).toVar();
    let f = mix(ton(hell), ton(dunkel), k.art.x).mul(k.art.w.mul(0.35).add(0.82)).mul(b.w.mul(0.2).add(0.9)); f = f.mul(mix(1, 0.62, smoothstep(0.012, 0.0, abs(riss.x.sub(0.5))).mul(smoothstep(0.5, 0.62, k.art.y)).mul(0.6)));   // Haarrisse in der Glasur
    f = mix(f, mix(ton(0x8a7f6c), ton(0x4a4033), smoothstep(0.35, 0.65, b.x)), k.fuge.mul(0.85));
    f = f.mul(mix(1, 0.7, smoothstep(0.5, 0.75, lauf).mul(0.8))); f = f.mul(mix(1, 0.65, smoothstep(0.8, 0.0, w.y.add(a.w.sub(0.5)))));
    f = mix(f, mix(ton(0x8a8272).mul(b.x.mul(0.6).add(0.6)), z.f, smoothstep(0.5, 0.65, b.w)), weg);
    neu(n, f, mix(mix(k.art.x.mul(0.14).add(0.14).add(smoothstep(0.45, 0.75, lauf).mul(0.3)), 0.9, k.fuge), 0.95, weg), mix(k.rund.mul(0.9).add(kipp.mul(0.07)).add(steig(riss).mul(0.025)), z.n.mul(0.8).add(steig(b).mul(0.3)), weg));
  };
  fliesen('fliese', 0.15, 0.15, 0xe9e4d0, 0xc4d6c4, 0.775); fliesen('fliesegruen', 0.16, 0.08, 0x5f8a72, 0x4a705c, 0.79);
  // Hallenboden: kleine Tonfliesen im Schachbrett aus Beige und Ziegelrot, Staub an den Wänden und in den Fugen, feuchte Stellen
  {
    const v = vec2(w.x, w.z.negate()), k = kachel(v, 0.125, 0.125), a = fleck(v.div(7.3)), b = fleck(v.div(2.1).add(0.2)), c = fleck(v.div(0.45));
    const schach = fract(floor(k.g.x).add(floor(k.g.y)).mul(0.5)).mul(2);
    let f = mix(ton(0xb39a78), ton(0xa57e5c), schach).mul(k.art.x.mul(0.35).add(0.8)).mul(c.x.mul(0.3).add(0.85)); f = mix(f, ton(0x40382c), k.fuge.mul(0.9)); f = f.mul(mix(1, 0.7, smoothstep(0.80, 0.86, k.art.w)));
    const wand = smoothstep(3, 0.2, min(min(w.x, float(M.breite).sub(w.x)), min(w.z.negate(), w.z.add(M.laenge)))), staub = smoothstep(-0.04, 0.34, a.w.mul(0.7).add(b.x.mul(0.4)).add(wand.mul(0.18)).add(k.fuge.mul(0.2)).sub(0.56)).toVar();
    f = mix(f, mix(ton(0x94836a), ton(0x6e604a), b.x).mul(c.w.mul(0.6).add(0.7)), staub.mul(0.8));
    const pf = pfuetzenMaske(T, v).toVar(), nass = smoothstep(0.0, 0.05, pf.z).mul(oben).toVar(), feucht = smoothstep(-0.35, 0.0, pf.z).mul(oben);   // Pfützen: Spiegelbild kommt aus wasser.js
    f = f.mul(mix(1, 0.6, feucht)); f = mix(f, vec3(0.022, 0.019, 0.012), nass.mul(0.85));
    const m = neu('boden', f, mix(mix(mix(mix(0.5, 0.92, k.fuge), 0.97, staub), 0.3, feucht.mul(0.6)), 0.05, nass), mix(k.rund.add(steig(c).mul(0.05)), steig(b).mul(0.12), staub).mul(nass.oneMinus()));
    m.pfuetze = { nass, mitte: pf.xy };
  }
  // Beton der Sockel: grau, Ölflecken, Läufer
  {
    // Schalbretter zeichnen sich ab, Risse, Ausblühungen, Rostfahnen und Öl von den Maschinen
    const p = lies('stein', u), q = lies('putz', u.mul(1.7)), a = fleck(u.div(3.7).add(0.3)), b = fleck(u.div(0.9).add(0.12)), e = fleck(u.div(0.21)), g = fleck(u.div(2.3).add(0.61)), quer = w.x.add(w.z), lauf = fleck(vec2(quer.div(1.1), w.y.div(6))).w, faden = fleck(vec2(quer.div(0.22), w.y.div(4)).add(0.7)).x, l = grau(p.f), seite = oben.oneMinus();
    const linie = abs(g.x.add(b.x.sub(0.5).mul(0.10)).add(e.x.sub(0.5).mul(0.03)).sub(0.5)), riss = smoothstep(0.0075, 0.002, linie).mul(smoothstep(0.50, 0.58, a.w)).toVar(), brett = smoothstep(0.475, 0.495, abs(fract(w.y.div(0.28)).sub(0.5))).mul(seite);
    let f = mix(p.f, vec3(l), 0.8).mul(vec3(1.55, 1.5, 1.4)).mul(b.x.mul(0.45).add(0.78)).mul(e.x.mul(0.3).add(0.85)); f = f.mul(mix(1, fract(floor(w.y.div(0.28)).mul(0.37)).mul(0.2).add(0.88), seite)); f = f.mul(mix(1, 0.72, brett));
    f = f.mul(mix(1, 0.42, smoothstep(0.58, 0.78, a.x).mul(0.8))); f = f.mul(mix(1, 0.62, smoothstep(0.5, 0.75, lauf).mul(seite))); f = mix(f, ton(0xcfc8b6), smoothstep(0.62, 0.8, g.w).mul(0.35));
    f = mix(f, ton(0x8a4e26).mul(b.w.mul(0.6).add(0.6)), smoothstep(0.56, 0.8, faden).mul(smoothstep(0.0, 1.3, w.y)).mul(seite).mul(0.6)); f = f.mul(mix(1, 0.6, smoothstep(0.35, 0.0, w.y))); f = mix(f, vec3(0.018, 0.015, 0.012), riss.mul(0.9));
    neu('beton', f, clamp(p.rauh.sub(smoothstep(0.58, 0.78, a.x).mul(0.35)), 0.35, 1), p.n.mul(0.9).add(q.n.mul(0.5)).add(vec2(0, brett.mul(0.25))).add(steig(g).mul(riss).mul(0.9)));
  }
  // Putz der Schaltwarte: blassgrün, blättert ab, darunter Ziegel
  {
    const p = lies('putz', u), z = lies('ziegel', u), a = fleck(u.div(5.3).add(vec2(0.1, 0.37))), b = fleck(u.div(1.9).add(0.31)), s = a.x.mul(0.6).add(b.x.mul(0.4)).toVar(), frei = smoothstep(0.64, 0.648, s), kante = band(0.62, 0.64, 0.648, 0.665, s);
    const f = mix(ton(0xa9b39c).mul(grau(p.f).mul(3).clamp(0.4, 1.5)).mul(mix(1.05, 0.75, smoothstep(0.5, 0.75, a.w))), z.f.mul(mix(1, 0.7, kante)), frei);
    neu('putz', f, mix(p.rauh, z.rauh, frei), mix(p.n.mul(1.2), z.n, frei).add(steig(a).mul(0.6).add(steig(b).mul(0.5)).mul(kante).mul(1.5)));
  }
  // Dach: dunkle Bretter längs der Halle
  {
    const q = vec2(u.x, u.y), p = lies('holz', q), latte = abs(fract(q.x.div(0.16)).sub(0.5)), a = fleck(u.div(4.1));
    neu('dach', mix(p.f.mul(0.5).mul(stueckTon), vec3(0.006), smoothstep(0.44, 0.49, latte)).mul(mix(1.1, 0.6, smoothstep(0.5, 0.75, a.x))), float(0.92), p.n.mul(0.9));
  }
  // Parkett der Schaltwarte: Würfelmuster aus kurzen Stäben, stumpf und staubig
  {
    const v = vec2(w.x, w.z.negate()), feld = floor(v.div(0.42)), quer = fract(feld.x.add(feld.y).mul(0.5)).mul(2), q = mix(v, v.yx, quer), p = lies('holz', q.add(feld.mul(0.37))), stab = abs(fract(q.x.div(0.07)).sub(0.5)), rand = abs(fract(v.div(0.42)).sub(0.5)), fuge = max(smoothstep(0.46, 0.5, stab), smoothstep(0.485, 0.5, max(rand.x, rand.y)));
    const a = fleck(v.div(3.1)), b = fleck(v.div(0.9)), staub = smoothstep(0.45, 0.75, a.w.mul(0.6).add(b.x.mul(0.4))).mul(oben).toVar(), art = texture(T.fleck, feld.mul(vec2(0.137, 0.0913))).level(0).x;
    let f = ton(0x54422f).mul(grau(p.f).mul(6).clamp(0.55, 1.3)).mul(art.mul(0.4).add(0.8)); f = mix(f, ton(0x1c140c), fuge.mul(0.8)); f = mix(f, ton(0x7a6b52), staub.mul(0.4));
    neu('parkett', mix(ton(0x5a4a3a), f, oben), mix(mix(0.42, 0.9, fuge), 0.95, staub), p.n.mul(0.5));
  }
  // Marmor der Schalttafeln: grauweiß mit dunklen Adern, matt gewordene Politur
  {
    const weich = (p, l) => texture(T.fleck, p).level(l).toVar(), b = weich(u.div(0.9).add(0.3), 2), c = fleck(u.div(4.3)), platte = vec2(zufall.mul(5), floor(w.z.add(40.3).div(1.54)).mul(0.37)), q = vec2(u.x.mul(0.8).add(u.y.mul(0.6)), u.y.mul(0.8).sub(u.x.mul(0.6))).add(platte);   // Adern laufen schräg durch die Platte
    const a = weich(vec2(q.x.div(1.5), q.y.div(4.2)), 3), d = weich(vec2(q.x.div(0.8), q.y.div(2.0)).add(0.4), 3), zug = b.x.sub(0.5).mul(0.05), wolke = weich(q.div(2.6), 4).w;
    const lin = (x, m, breit) => smoothstep(breit, 0, abs(x.add(zug).sub(m))), ader = clamp(lin(a.x, 0.5, 0.016).mul(0.85).add(lin(a.x, 0.5, 0.07).mul(0.3)).add(lin(d.x, 0.46, 0.010).mul(0.45)).add(lin(a.w, 0.55, 0.010).mul(0.4)), 0, 1);
    const f = mix(mix(ton(0xe2dfd6), ton(0xcdcbc5), smoothstep(0.3, 0.7, wolke)), ton(0x55565c), ader.mul(0.8)).mul(mix(1, 0.92, smoothstep(0.55, 0.9, c.w)));
    neu('marmor', f, mix(0.1, 0.38, smoothstep(0.45, 0.85, c.x)), steig(b).mul(0.015));
  }
  // Alter Lack auf Blech und Guss: platzt ab, Rost darunter, Rostläufer nach unten, Staub auf allem, was nach oben zeigt
  const lackiert = (n, schwelle, grund, rauh = 0.5, blass = 1.2, fuss = 0) => {
    const r = lies('rost', u), a = fleck(u.div(2.9).add(zufall)), b = fleck(u.div(0.71).add(0.4)), c = fleck(u.div(0.19).add(zufall.mul(3))), d = fleck(u.div(5.3).add(zufall.mul(1.7)));
    const quer = w.x.add(w.z), lauf = fleck(vec2(quer.div(0.9), w.y.div(6))).w, faden = fleck(vec2(quer.div(0.16), w.y.div(3.4)).add(0.3)).x, tief = smoothstep(2.7, 1.6, w.y).mul(fuss);
    const s = a.x.mul(0.42).add(b.x.mul(0.3)).add(c.x.mul(0.28)).add(tief.mul(0.05)).add(smoothstep(0.4, 0.0, w.y).mul(0.04)).toVar(), staub = oben.mul(0.4);
    const rost = smoothstep(schwelle, schwelle + 0.012, s).toVar(), hof = smoothstep(schwelle - 0.10, schwelle, s).toVar(), ring = band(schwelle - 0.016, schwelle - 0.010, schwelle, schwelle + 0.006, s), blase = band(schwelle - 0.03, schwelle, schwelle, schwelle + 0.02, s);
    // Lack: ausgeblichen, vergilbt und fleckig; um jede Roststelle zieht Rostfarbe in den Lack, darunter laufen dünne Fäden herab
    let f = ton(STOFFE[n][0]).mul(mix(0.8, blass, smoothstep(0.3, 0.7, a.w))).mul(b.w.mul(0.3).add(0.85)).mul(c.w.mul(0.16).add(0.92));
    f = mix(f, f.mul(vec3(1.22, 0.86, 0.46)), smoothstep(0.42, 0.7, d.w).mul(0.75).add(tief.mul(0.25)));
    const naesse = smoothstep(0.5, 0.74, lauf), strich = smoothstep(0.52, 0.78, faden).mul(smoothstep(0.34, 0.62, lauf).mul(0.7).add(0.12));
    f = mix(f, ton(0x8a4a1e).mul(b.x.mul(0.5).add(0.6)), clamp(naesse.mul(0.35).add(strich.mul(0.75)), 0, 0.85)); f = mix(f, ton(0x9a5a26).mul(c.x.mul(0.5).add(0.6)), hof.mul(hof).mul(0.6));
    f = mix(f, ton(grund), ring.mul(0.5)); f = mix(f, r.f.mul(mix(vec3(1.15, 1.05, 0.95), vec3(1.7, 1.25, 0.8), c.w)), rost); f = mix(f, ton(0x7a6b52), staub);
    neu(n, f, mix(mix(mix(mix(rauh - 0.1, rauh + 0.22, b.x), 0.8, clamp(hof.mul(0.6).add(strich.mul(0.6)), 0, 1)), r.rauh, rost), 0.95, staub), mix(steig(b).mul(0.05).add(steig(c).mul(0.05)), r.n.mul(1.2), rost).add(steig(c).mul(blase).mul(0.8)), 0);
  };
  lackiert('turbine', 0.605, 0xa8a294, 0.42, 1.25, 1); lackiert('generator', 0.615, 0xa8a294, 0.42, 1.25, 1); lackiert('kran', 0.64, 0x8a6a40, 0.5, 1.15); lackiert('tor', 0.60, 0x8a8068, 0.55); lackiert('rot', 0.6, 0x5a3a2c, 0.45);
  // Eisen: dunkler Anstrich mit Rost; breite Flansche haben Nietreihen
  {
    const r = lies('rost', versetzt), b = fleck(versetzt.div(1.6)), a = fleck(w.xz.add(w.y).div(4.7)), s = b.x.mul(0.6).add(a.x.mul(0.4)), rost = smoothstep(0.54, 0.58, s), blase = band(0.51, 0.54, 0.55, 0.58, s);
    const flansch = step(0.12, teil.y), nx = abs(u.x).sub(teil.y.mul(0.5).sub(0.028)), ny = fract(u.y.div(0.11)).sub(0.5).mul(0.11), nd = vec2(nx, ny), l = length(nd), niet = smoothstep(0.0125, 0.0105, l).mul(flansch), rd = nd.mul(vec2(select(u.x.greaterThan(0), float(1), float(-1)), 1)).div(0.0125).mul(0.85), hof = smoothstep(0.022, 0.012, l).mul(flansch);
    let f = mix(ton(0x3b3c38).mul(b.w.mul(0.5).add(0.75)), r.f.mul(0.85), rost); f = mix(f, r.f.mul(0.6), hof.mul(0.6));
    neu('eisen', f, mix(0.55, r.rauh, rost), mix(mix(steig(b).mul(0.06), r.n, rost).add(steig(b).mul(blase).mul(0.8)), rd, niet), mix(0.3, 0.05, rost));
  }
  {   // Bühne und Stufen: Riffelblech, durchgerostet, auf den Riffeln blank gelaufen
    const r = lies('rost', versetzt), b = fleck(w.xz.div(1.9)), c = fleck(w.xz.div(0.5)), g = vec2(w.x, w.z).div(0.06).toVar(), i = floor(g), wechsel = fract(i.x.add(i.y).mul(0.5)).mul(2), k = fract(g).sub(0.5), d = mix(vec2(1, 1), vec2(1, -1), wechsel).mul(0.7071), qx = dot(k, d), qy = k.x.mul(d.y).sub(k.y.mul(d.x));
    const e = float(1).sub(qx.mul(qx).div(0.19)).sub(qy.mul(qy).div(0.014)), riffel = smoothstep(0.0, 0.5, e).mul(oben).toVar(), hang = band(0.0, 0.2, 0.4, 0.8, e).mul(oben), weg = smoothstep(0.42, 0.62, c.x.mul(0.5).add(b.w.mul(0.5)));
    const f = r.f.mul(1.3).mul(b.x.mul(0.7).add(0.65)).mul(band(-0.6, -0.1, 0.0, 0.2, e).mul(oben).mul(0.45).oneMinus()), stahl = ton(0xa39c92).mul(b.x.mul(0.4).add(0.8)), glatt = riffel.mul(weg.mul(0.65).add(0.35));
    neu('rost', mix(mix(f, ton(0x7a6b52), oben.mul(0.35).mul(riffel.oneMinus())), stahl, glatt), mix(r.rauh, 0.38, glatt), mix(r.n, vec2(d.y, d.x).mul(qy.sign()).mul(vec2(1, -1)), hang.mul(0.7)), 0.15);
  }
  { const r = lies('rost', u), b = fleck(u.div(1.3).add(zufall)), rost = smoothstep(0.42, 0.56, b.x); neu('rohr', mix(ton(0x5a5046).mul(b.w.mul(0.5).add(0.75)), r.f, rost), mix(0.6, r.rauh, rost), mix(steig(b).mul(0.08), r.n, rost), mix(0.3, 0.05, rost)); }
  // Wärmedämmung der Dampfrohre: Gewebe mit Gips, fleckig, alle 60 cm ein Blechband
  {
    const p = lies('putz', u.mul(1.6)), a = fleck(u.div(2.3).add(zufall)), gurt = band(0.44, 0.47, 0.53, 0.56, fract(u.y.div(0.6)));
    const f = mix(ton(0xb5a88c).mul(grau(p.f).mul(3).clamp(0.4, 1.5)).mul(mix(1.08, 0.6, smoothstep(0.45, 0.75, a.x))), ton(0x4a4036), gurt.mul(0.8));
    neu('isolierung', f, mix(0.95, 0.6, gurt), p.n.mul(1.5));
  }
  { const b = fleck(versetzt.div(0.5)), rost = smoothstep(0.5, 0.7, b.x); neu('welle', mix(ton(0x8a8a88), ton(0x6a4630), rost), mix(0.32, 0.85, rost), steig(b).mul(0.05), mix(0.85, 0.1, rost)); }
  // Kleinteile
  { const b = fleck(versetzt.div(0.3)); neu('bakelit', ton(0x121212).mul(b.x.mul(0.8).add(0.7)), b.w.mul(0.3).add(0.25), steig(b).mul(0.04)); }
  { const p = lies('holz', versetzt), b = fleck(w.xz.add(w.y).div(1.7)), l = grau(p.f); neu('holz', mix(p.f, vec3(l.mul(1.05), l, l.mul(0.92)), 0.35).mul(stueckTon).mul(mix(1.15, 0.55, smoothstep(0.5, 0.7, b.x))), p.rauh, p.n); }
  { const p = lies('stein', versetzt), b = fleck(versetzt.div(0.5)); neu('ziegelstein', mix(ton(0x84503c), ton(0x5e3a2c), zufall).mul(b.x.mul(0.9).add(0.55)).mul(p.h.mul(0.5).add(0.75)), float(0.93), p.n.mul(1.3)); }
  { const p = lies('putz', versetzt), b = fleck(versetzt.div(0.7)); neu('brocken', mix(ton(0xb9b2a0), ton(0x8a8272), zufall).mul(grau(p.f).mul(3).clamp(0.4, 1.5)).mul(b.x.mul(0.7).add(0.6)), float(0.93), p.n.mul(1.2)); }
  { const b = fleck(versetzt.div(0.35)), matt = smoothstep(0.3, 0.75, b.x); neu('messing', mix(ton(0xa8864a), ton(0x6a5a36), matt), mix(0.3, 0.75, matt), steig(b).mul(0.06), mix(0.85, 0.35, matt)); }
  {   // Skala der Zeigerinstrumente: Teilstriche über 270 Grad, roter Bereich am Ende, vergilbt und verstaubt hinter Glas
    const p = u.sub(0.5).mul(2).toVar(), rad = length(p), t = fract(float(0.625).sub(atan(p.y, p.x).div(6.28318)).add(1)).div(0.75).toVar(), an = step(t, 1.004), b = fleck(p.mul(0.13).add(vec2(zufall.mul(7.1), zufall.mul(3.3)))), kante = fwidth(rad).add(0.004);
    const strich = (n, breit, von) => smoothstep(breit, breit * 0.5, abs(fract(t.mul(n).add(0.5)).sub(0.5)).div(n).mul(4.71).mul(rad)).mul(smoothstep(von, kante.add(von), rad)).mul(smoothstep(0.86, float(0.86).sub(kante), rad)), marken = max(strich(10, 0.022, 0.68), strich(50, 0.010, 0.77)).mul(an), bogen = smoothstep(kante.add(0.008), 0.004, abs(rad.sub(0.86))).mul(an);
    let f = mix(ton(0xe6dcc0), ton(0xb08f58), smoothstep(0.35, 0.75, b.x).mul(0.45).add(smoothstep(0.6, 1.0, rad).mul(0.3))); f = mix(f, ton(0x9a3224), band(0.70, 0.71, 0.79, 0.80, rad).mul(step(0.86, t)).mul(an).mul(0.7)); f = mix(f, ton(0x1c1a18), clamp(marken.add(bogen).add(smoothstep(0.10, 0.08, rad)), 0, 1).mul(0.9));
    const staub = smoothstep(0.35, 0.8, b.w.add(smoothstep(0.2, -1.0, p.y).mul(0.25))).mul(0.45); neu('skala', mix(f, ton(0x8d8068), staub), mix(0.1, 0.6, staub), null);
  }
  { const v = vec2(w.z, w.y), b = fleck(v.div(1.3)), l = fleck(vec2(w.z.div(0.5), w.y.div(4))).w; neu('zifferblatt', mix(ton(0xe9e2cc), ton(0x8a6a40), smoothstep(0.5, 0.8, b.x).mul(0.55).add(smoothstep(0.55, 0.8, l).mul(0.4))).mul(1.05), b.x.mul(0.5).add(0.25), null); }
  { const v = vec2(w.x, w.z.negate()), a = fleck(v.div(9)), b = fleck(v.div(1.1)), c = fleck(v.div(0.23)), d = fleck(v.div(31)); neu('erde', mix(mix(ton(0x5d6a30), ton(0x8a8148), smoothstep(0.38, 0.66, a.x.mul(0.5).add(d.x.mul(0.5)))), ton(0x65532f), smoothstep(0.56, 0.7, b.w).mul(0.6)).mul(b.x.mul(0.6).add(0.35)).mul(c.x.mul(0.9).add(0.5)), float(1), steig(b).mul(0.5).add(steig(c).mul(0.7))); }
  // Möbelholz mit altem Schellack; wo er fehlt, liegt graues Holz frei
  { const p = lies('holz', versetzt), b = fleck(w.xz.add(w.y.mul(0.7)).div(0.9)), l = grau(p.f).mul(5).clamp(0.5, 1.25), ab = smoothstep(0.56, 0.72, b.x.mul(0.6).add(p.h.mul(0.4))).mul(0.14), staub = oben.mul(0.3), c = ton(0x352a20).mul(l).mul(stueckTon.mul(0.35).add(0.7)); neu('moebel', mix(mix(c, ton(0x6a5c48).mul(l.mul(0.75).add(0.15)), ab), ton(0x7a6b52), staub), mix(mix(p.rauh.mul(0.55), 0.92, ab), 0.95, staub), p.n.mul(mix(0.45, 1.1, ab))); }
  // Glas: 16 Scheiben zur Auswahl, etwa jede dritte gebrochen oder gesprungen; Himmelslicht scheint durch den Staub
  {
    const z = floor(fract(zufall.mul(7.13)).mul(4)), art = fract(zufall.mul(3.77)), reihe = select(art.lessThan(0.36), float(0), select(art.lessThan(0.66), float(1), select(art.lessThan(0.84), float(2), float(3)))), q = clamp(u, 0.004, 0.996);
    const g = texture(T.glas, vec2(z.add(select(fract(zufall.mul(23.1)).greaterThan(0.5), q.x, q.x.oneMinus())).div(4), float(3).sub(reihe).add(q.y).div(4))).toVar();
    const schmutz = clamp(g.z.mul(0.85).add(smoothstep(0.5, 0.8, g.w).mul(0.25)).mul(stueckTon), 0, 1).toVar();
    const m = neu('glas', mix(mix(ton(0x9fb0a6), ton(0xa3967a), schmutz), ton(0x26302a), g.y.mul(0.9)), mix(0.08, 0.9, schmutz), steig(fleck(u.div(3).add(zufall))).mul(0.03), 0, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
    m.opacityNode = g.x.mul(clamp(schmutz.mul(0.80).add(0.08).add(g.y.mul(0.6)), 0, 0.92)); m.alphaTest = 0.01;
    m.emissiveNode = vec3(...LICHT.horizont).mul(LICHT.himmel).mul(ton(0xd8c8a4)).mul(schmutz.mul(0.22).mul(g.y.oneMinus()));
  }
  // Efeublätter: von hinten scheint die Sonne durch. "art" = (Bild x, Bild y, Ton, Wind)
  {
    const art = attribute('art', 'vec4'), q = u.mul(0.98).add(0.01), bo = vec2(art.x.add(q.x).div(4), float(3).sub(art.y).add(q.y).div(4)), b = texture(T.blaetter, bo).bias(-1.2).toVar(), k = texture(T.blaetterN, bo).toVar(), welk = fract(art.z.mul(37.7)), warm = mix(vec3(0.92, 1.0, 0.9), vec3(1.16, 1.03, 0.72), welk.mul(welk));
    const farbe = mix(vec3(grau(b.rgb)), b.rgb, 0.86).mul(warm).mul(art.z), m = S.blatt = new THREE.MeshSSSNodeMaterial({ side: THREE.DoubleSide, metalness: 0 }), w2 = positionLocal;
    // liegende Blätter (ohne Wind) sind braun und trocken
    m.colorNode = mix(mix(ton(0x5a3a1c), ton(0x8a6432), welk).mul(grau(b.rgb).mul(5).clamp(0.4, 1.3)), farbe, smoothstep(0.02, 0.06, art.w)); m.thicknessAttenuationNode = float(0.3); m.thicknessScaleNode = float(1); m.thicknessDistortionNode = float(0.35); m.thicknessAmbientNode = float(0.05);
    m.positionNode = w2.add(vec3(sin(time.mul(1.3).add(w2.x.mul(1.7)).add(w2.z)), sin(time.mul(1.7).add(w2.z.mul(2.1))).mul(0.4), sin(time.mul(1.1).add(w2.x.mul(1.3)).add(2))).mul(art.w.mul(u.y).mul(0.03)));
    m.opacityNode = b.a; m.alphaTest = 0.42; m.normalNode = normale(k.xy.mul(2).sub(1).mul(0.85)); m.roughnessNode = mix(float(0.8), 0.58, k.z); m.specularIntensityNode = float(0.3); m.thicknessColorNode = b.rgb.mul(warm).mul(art.z).mul(vec3(1.35, 1.3, 0.5)).mul(k.z.mul(0.8).add(0.2));
  }
  return S;
}
