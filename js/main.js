// Bild: Halle mit vorberechnetem Licht -> Sonnenstrahlen im Staub -> Kantenglättung -> Leuchten -> Kamera-Linse
import * as THREE from 'three';
import { vorbereiten } from './vorbereiten.js';
import { Fn, pass, mrt, output, velocity, velocityViewZ, vec2, vec3, vec4, mix, smoothstep, length, uniform, screenUV, screenCoordinate, time, interleavedGradientNoise, convertToTexture, normalWorldGeometry, atan, texture, max, pow, screenSize } from 'three/tsl';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { godrays } from 'three/addons/tsl/display/GodraysNode.js';
import { bilateralBlur } from 'three/addons/tsl/display/BilateralBlurNode.js';
import { depthAwareBlend } from 'three/addons/tsl/display/depthAwareBlend.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { STOFFE, LICHT, LICHTKARTE, NUR_LICHT } from './stoffe.js';
import { texturenLaden, stoffeBauen } from './oberflaechen.js';
import { lichtLaden, lichtAnlegen, glanzAnlegen, himmel, zurSonne, indirekt } from './licht.js';
import { M, bodenhoehe, ort } from './masse.js';
import { Bau } from './bau.js';
import { halleBauen } from './halle.js';
import { maschinenBauen } from './maschinen.js';
import { schuttBauen, feinSchutt } from './schutt.js';
import { Laeufer } from './laufen.js';
import { wasserAnlegen, staubAnlegen } from './wasser.js';
import { Ton } from './ton.js';
import { naturBauen } from './natur.js';

const el = id => document.getElementById(id);
const fehler = e => { console.error(e); el('meldung').textContent = 'Fehler: ' + (e.message || e); el('start').classList.remove('aus'); };
addEventListener('error', e => fehler(e.error || e)); addEventListener('unhandledrejection', e => { if (e.reason?.name !== 'SecurityError' && e.reason?.name !== 'WrongDocumentError') fehler(e.reason); });

const texturen = await texturenLaden(), materialien = stoffeBauen(texturen);   // echte Oberflächen, siehe oberflaechen.js
for (const n of ['glas', 'erde']) materialien[n].userData.keinSchatten = true;
for (const m of Object.values(materialien)) m.shadowSide = m.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide;

const renderer = new THREE.WebGPURenderer({ antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
document.body.prepend(renderer.domElement);
try { await renderer.init(); } catch (e) { throw new Error('Die Grafikkarte antwortet gerade nicht. Bitte die Seite neu laden (F5) oder den Browser neu starten.', { cause: e }); }
renderer.onDeviceLost = i => { renderer.setAnimationLoop(null); document.exitPointerLock(); fehler(new Error('Die Grafikkarte wurde zurückgesetzt. Bitte die Seite neu laden (F5). ' + (i?.message || ''))); };

const szene = new THREE.Scene();
// Himmel mit Baumkronen im Gegenlicht vor den Fenstern (nur fürs Auge; das berechnete Licht in der Halle ändert sich dadurch nicht)
szene.backgroundNode = Fn(() => {
  const d = normalWorldGeometry, az = atan(d.z, d.x).div(6.28318), h = d.y, T = texturen.fleck, g = texture(T, vec2(az.mul(3), 0.31)).level(0).x, m = texture(T, vec2(az.mul(11), h.mul(1.8))).level(0), k = texture(T, vec2(az.mul(41), h.mul(6.7))).level(0);
  const rand = g.mul(0.62).add(m.x.mul(0.22)).add(k.x.mul(0.13)).sub(0.20), dicht = smoothstep(0.015, -0.025, h.sub(rand)), luecke = smoothstep(0.60, 0.72, k.w.mul(0.6).add(m.w.mul(0.4))).mul(0.6), s = himmel(d);
  return mix(s, s.mul(mix(vec3(0.17, 0.16, 0.055), vec3(0.42, 0.37, 0.15), k.x.mul(0.6).add(m.w.mul(0.4)))), dicht.mul(luecke.oneMinus()));
})(); szene.fog = new THREE.FogExp2(new THREE.Color(...LICHT.horizont).multiplyScalar(1.3), 0.0028);
const kamera = new THREE.PerspectiveCamera(innerWidth < innerHeight ? 84 : 66, innerWidth / innerHeight, 0.05, 420); kamera.rotation.order = 'YXZ';

const mitte = new THREE.Vector3(M.breite / 2, 6, -M.laenge / 2);
const sonne = new THREE.DirectionalLight(new THREE.Color(...LICHT.sonneFarbe), LICHT.sonne);
sonne.target.position.copy(mitte); sonne.position.copy(mitte).addScaledVector(zurSonne, 120); sonne.castShadow = true; {
  sonne.updateMatrixWorld(); sonne.target.updateMatrixWorld();   // Schattenrahmen aus den Ecken des Gebäudes
  const sicht = new THREE.Matrix4().lookAt(sonne.position, sonne.target.position, new THREE.Vector3(0, 1, 0)).setPosition(sonne.position).invert(), k = new THREE.Box3();
  for (const x of [-1, M.warte.x1 + 1]) for (const y of [-0.5, M.first + 1]) for (const z of [-M.laenge - 1, 1]) k.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(sicht));
  Object.assign(sonne.shadow.camera, { left: k.min.x, right: k.max.x, bottom: k.min.y, top: k.max.y, near: 10, far: 240 });
}
sonne.shadow.mapSize.setScalar(8192); sonne.shadow.bias = -0.0004; sonne.shadow.normalBias = 0.035;
szene.add(sonne, sonne.target);

const licht = await lichtLaden(); lichtAnlegen(materialien, licht);
const t0 = performance.now(), bau = new Bau(); halleBauen(bau); maschinenBauen(bau); schuttBauen(bau);
const halle = bau.netze(materialien, LICHTKARTE, licht.uv, NUR_LICHT); const krumen = feinSchutt(materialien); halle.add(naturBauen(materialien), krumen); szene.add(halle);
let dreiecke = 0; halle.traverse(n => { if (n.isMesh) { dreiecke += (n.geometry.index ?? n.geometry.attributes.position).count / 3; n.matrixAutoUpdate = false; } });
sonne.shadow.autoUpdate = false; sonne.shadow.needsUpdate = true;   // nichts bewegt sich: Schatten einmal rechnen
const bauzeit = performance.now() - t0;

const schritt = nr => (n, von) => { el('meldung').textContent = `Die Halle wird aufgebaut … Schritt ${nr} von 2: ${n} von ${von}`; };
await glanzAnlegen(materialien, renderer, szene, schritt(1)); wasserAnlegen(materialien, texturen, szene); const staub = staubAnlegen(szene);

const schaerfe = uniform(0.55), kontrast = uniform(1.03), belichtung = uniform(1.6), linse = uniform(1), pipeline = new THREE.RenderPipeline(renderer);
const grund = pass(szene, kamera); grund.setMRT(mrt({ output, velocity: vec3(velocity, velocityViewZ) })); grund.getTexture('velocity').type = THREE.HalfFloatType;
const tiefe = grund.getTextureNode('depth'), strahlen = godrays(tiefe, kamera, sonne);
strahlen.raymarchSteps.value = 48; strahlen.density.value = 1.7; strahlen.maxDensity.value = 0.55; strahlen.distanceAttenuation.value = 1.4;
strahlen._godraysRenderTarget.texture.type = THREE.HalfFloatType;   // Voreinstellung sind 8 Bit: das gibt sichtbare Stufen im Dunst
const strahlTon = uniform(new THREE.Color(1.6, 1.0, 0.5));
const kontakt = ao(tiefe, null, kamera); kontakt.resolutionScale = 0.5; kontakt.radius.value = 0.35; kontakt.samples.value = 8; kontakt.distanceExponent.value = 1.5; kontakt.thickness.value = 0.6;   // dunkle Ecken und Auflagen
const farbig = grund.getTextureNode('output'), hell = farbig.rgb.dot(vec3(0.2126, 0.7152, 0.0722)), schatten = mix(kontakt.getTextureNode().r.mul(0.8).add(0.2), 1, smoothstep(0.35, 1.6, hell).mul(0.8));
const gemischt = depthAwareBlend(convertToTexture(vec4(farbig.rgb.mul(schatten), 1)), bilateralBlur(strahlen.getTextureNode()).getTextureNode(), tiefe, kamera, { blendColor: strahlTon, edgeRadius: 2, edgeStrength: 2 });
const ruhig = convertToTexture(traa(gemischt, tiefe, grund.getTextureNode('velocity'), kamera)), glanz = bloom(ruhig, 0.28, 0.75, 1.6);
pipeline.outputNode = Fn(() => {
  const m = screenUV.sub(0.5), r2 = m.dot(m), k = linse.mul(0.09), o = m.mul(r2.mul(k).add(1).sub(k.mul(0.5))).add(0.5), saum = m.mul(r2).mul(linse.mul(0.004));
  const f = vec3(ruhig.sample(o.add(saum)).r, ruhig.sample(o).g, ruhig.sample(o.sub(saum)).b).add(glanz.sample(o).rgb);
  const px = vec2(1).div(screenSize), rund = ruhig.sample(o.add(vec2(px.x, 0))).rgb.add(ruhig.sample(o.sub(vec2(px.x, 0))).rgb).add(ruhig.sample(o.add(vec2(0, px.y))).rgb).add(ruhig.sample(o.sub(vec2(0, px.y))).rgb).mul(0.25);
  const scharf = ruhig.sample(o).rgb.sub(rund).clamp(-0.25, 0.25).mul(schaerfe), klar = max(f.add(scharf), 0).div(0.18).pow(vec3(kontrast)).mul(0.18);   // Nachschärfen und etwas mehr Kontrast um Mittelgrau
  const rand = mix(0.3, 1, smoothstep(0.92, 0.28, length(m.mul(vec2(1, 1.08))).mul(1.2)));
  return vec4(klar.mul(rand).mul(belichtung).mul(interleavedGradientNoise(screenCoordinate.add(time.mul(61))).sub(0.5).mul(0.035).add(1)), 1);
})();
// Das Auge gewöhnt sich: in der Schaltwarte geht die Blende etwas auf
const BLENDE = { halle: 1.6, warte: 2.3 }, auge = { v: null };
const blende = (dt, sofort) => { const w = Math.min(1, Math.max(0, (laeufer.x - M.breite) / 1.5)), ziel = BLENDE.halle + (BLENDE.warte - BLENDE.halle) * w * w * (3 - 2 * w); auge.v = auge.v === null || sofort ? ziel : auge.v + (ziel - auge.v) * (1 - Math.exp(-dt * 1.6)); belichtung.value = auge.v; };
let schnell = false;   // Q: schnelle Stufe
const stufeWechseln = (s = !schnell) => { schnell = s; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * (s ? 0.67 : 1)); strahlen.raymarchSteps.value = s ? 24 : 48; kontakt.samples.value = s ? 4 : 8; materialien.spiegel1.reflector.resolutionScale = s ? 0.25 : 0.5; staub.visible = !s; };

const laeufer = new Laeufer(), tasten = new Set(); let laeuft = false, messwerte = false, zieht = false;
addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat) ton.stumm = !ton.stumm; if (e.code === 'KeyQ' && !e.repeat) stufeWechseln(); if (e.code === 'F3') { messwerte = !messwerte; e.preventDefault(); } if (laeuft && ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); tasten.add(e.code); });
addEventListener('keyup', e => tasten.delete(e.code)); addEventListener('blur', () => tasten.clear());
const ton = new Ton();
const spielen = an => { laeuft = an; if (an) ton.start(); zieht = false; tasten.clear(); el('start').classList.toggle('aus', an); if (!an) el('meldung').textContent = 'Pause. Klicken zum Weitergehen.'; };
const drehen = (x, y) => { laeufer.gier -= x; laeufer.nick = Math.max(-1.5, Math.min(1.5, laeufer.nick - y)); };
const gefangen = () => document.pointerLockElement === renderer.domElement;
// Lässt sich die Maus nicht einfangen, geht es trotzdem los: dann mit gedrückter Maustaste umsehen, Esc = Pause
let bereit = false;   // erst nach dem Übersetzen der Grafikprogramme (vorbereiten.js)
el('start').addEventListener('click', async () => { if (!bereit) return; try { await renderer.domElement.requestPointerLock(); } catch { /* Ersatz unten */ } setTimeout(() => { if (!gefangen()) spielen(true); }, 150); });
document.addEventListener('pointerlockchange', () => spielen(gefangen()));
addEventListener('keydown', e => { if (e.code === 'Escape' && laeuft && !gefangen()) spielen(false); });
renderer.domElement.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; zieht = true; if (laeuft && !gefangen()) renderer.domElement.requestPointerLock()?.catch?.(() => {}); }); addEventListener('pointerup', () => { zieht = false; });
addEventListener('mousemove', e => { if (!laeuft || !(gefangen() || zieht)) return; drehen(e.movementX * 0.0021, e.movementY * 0.0021); });
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); kamera.aspect = innerWidth / innerHeight; kamera.fov = innerWidth < innerHeight ? 84 : 66; kamera.updateProjectionMatrix(); });

const an = (...c) => c.some(k => tasten.has(k)) ? 1 : 0;
let letzte = performance.now(), bilder = 0, seit = letzte, bps = 0;
function bild(jetzt) {
  const dt = Math.min(0.1, Math.max(0, (jetzt - letzte) / 1000)); letzte = jetzt;
  if (laeuft) laeufer.schritt(dt, { vor: an('KeyW', 'ArrowUp') - an('KeyS', 'ArrowDown'), seite: an('KeyD', 'ArrowRight') - an('KeyA', 'ArrowLeft'), rennen: an('ShiftLeft', 'ShiftRight'), ducken: an('KeyC'), springen: an('Space') });
  const g = laeufer.weg * Math.PI / 0.75;
  kamera.position.set(laeufer.x + Math.cos(laeufer.gier) * Math.sin(g) * 0.012, laeufer.y + laeufer.auge + Math.abs(Math.cos(g)) * 0.022 - 0.022, laeufer.z - Math.sin(laeufer.gier) * Math.sin(g) * 0.012);
  kamera.rotation.set(laeufer.nick, laeufer.gier, 0);
  ton.bild(dt, laeufer, laeuft);
  krumen.nahe(sonne.shadow.needsUpdate ? null : laeufer.z);   // im Schattenbild müssen alle Steinchen dabei sein
  blende(dt); pipeline.render();
  if (++bilder && jetzt - seit > 500) { bps = bilder * 1000 / (jetzt - seit); bilder = 0; seit = jetzt; el('info').style.display = messwerte ? 'block' : 'none'; if (messwerte) el('info').textContent = `${bps.toFixed(0)} Bilder/s   x ${laeufer.x.toFixed(1)}  z ${laeufer.z.toFixed(1)}  Höhe ${laeufer.y.toFixed(2)}   ${ort(laeufer.x, laeufer.z, laeufer.y)}   ${laeufer.beruehrt}`; }
}
// Erst alle Grafikprogramme übersetzen und zwei Bilder fertig rechnen lassen, dann freigeben
await vorbereiten(renderer, szene, () => bild(performance.now()), schritt(2));
for (let i = 0; i < 2; i++) { renderer._nodes.nodeFrame.update(); bild(performance.now()); await renderer.backend.device?.queue.onSubmittedWorkDone(); }
renderer.setAnimationLoop(bild); bereit = true;
el('meldung').textContent = 'Klicken zum Losgehen';

// Zum Prüfen in der Browser-Konsole: KW.sicht(x, z, gier, nick, hoehe), KW.stand()
window.KW = { schaerfe, kontrast, ton, staub, bild, pipeline, belichtung, linse, strahlen, strahlTon, glanz, kontakt, indirekt, BLENDE, stufeWechseln, laeufer, kamera, szene, renderer, sonne, materialien, tasten, spielen, ohneMenue: () => el('start').classList.add('aus'),
  sicht: (x, z, gier = 0, nick = 0, y = 0) => { Object.assign(laeufer, { x, z, gier, nick, y: bodenhoehe(x, z, y), vx: 0, vz: 0, vy: 0, amBoden: true }); blende(0, true); },
  stand: () => ({ bps: +bps.toFixed(1), dreiecke, bauzeit: Math.round(bauzeit), webgpu: !!renderer.backend.isWebGPUBackend, x: laeufer.x, y: laeufer.y, z: laeufer.z, ort: ort(laeufer.x, laeufer.z, laeufer.y), aufrufe: renderer.info.render.drawCalls }) };
