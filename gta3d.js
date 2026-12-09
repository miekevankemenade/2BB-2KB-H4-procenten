/* =============================================================
   GEMINI CITY 3D — de stad, de auto en alles wat rijdt.
   Werkt samen met gta.js (missies, opslaan) via window.Stad en
   de functies bezoekWinkel(i), gepakt(), ontsnapt(), openGarage().
   Geen wapens, geen aanrijdingen: voetgangers springen opzij.
   ============================================================= */
(function () {
"use strict";

/* ---------------- kaart ---------------- */
const SP = 70, HALF = 300, ROAD = 16;
const LIJNEN = []; for (let k = -4; k <= 4; k++) LIJNEN.push(k * SP);
const BLOKKEN = []; for (let i = 0; i < 8; i++) BLOKKEN.push(-245 + SP * i);
const KWADRANT = [[-1, -1], [1, -1], [1, 1], [-1, 1]];                 // Centrum NW · Haven NO · Boulevard ZO · VIP ZW
const wijkVan = (x, z) => x < 0 ? (z < 0 ? 0 : 3) : (z < 0 ? 1 : 2);
const winkelLots = w => { const [sx, sz] = KWADRANT[w]; return [[175, 175], [105, 245], [245, 105]].map(([a, b]) => ({ bx: sx * a, bz: sz * b, x: sx * a, z: sz * b + 35 })); };
const startVan = w => { const [sx, sz] = KWADRANT[w]; return { x: sx * 140 + (sx < 0 ? 4 : -4), z: sz * 140, h: sz < 0 ? Math.PI : 0 }; };
const GARAGE = { bx: 35, bz: -35, x: 35, z: 0 };
const BUREAU = { bx: -35, bz: 35, x: -35, z: 70 };
const KLEUR_P = [0xE924D5, 0x45EDFF, 0xF59E0B];

const THEMA = [
  { naam: "Centrum", lucht: 0x9fd4ff, mist: 0xbfe0f7, zon: 1.0, hemel: 0.75, nacht: 0.1, gebouw: [0xc9c1b5, 0xe2d8ca, 0xa8b1bb, 0xd6c3ae, 0x9fa9b8], hoog: [10, 42], grond: "#6E9B5A", stoep: "#B9B4AD" },
  { naam: "Havenkwartier", lucht: 0x93a9c2, mist: 0xa6b8cc, zon: 0.8, hemel: 0.7, nacht: 0.2, gebouw: [0x6b7f95, 0x8696a5, 0x55677a, 0x9b8f80], hoog: [7, 24], grond: "#56705F", stoep: "#9AA3AA" },
  { naam: "Boulevard", lucht: 0xffae73, mist: 0xffc49a, zon: 0.9, hemel: 0.75, nacht: 0.25, gebouw: [0xf4d6b0, 0xf7c4c4, 0xbfe6e0, 0xfff0bd, 0xe8c8f0], hoog: [6, 18], grond: "#D8C08A", stoep: "#E8DCC4" },
  { naam: "VIP-District", lucht: 0x160828, mist: 0x24104a, zon: 0.25, hemel: 0.35, nacht: 1.0, gebouw: [0x2b2340, 0x1f1b2e, 0x3a2d5c, 0x262236], hoog: [28, 80], grond: "#2A1E42", stoep: "#4A3E63" }
];

/* ---------------- toestand ---------------- */
let THREE_OK = false, renderer, scene, camera, hemi, zon, water, koplamp;
let grondKaart;                                          // canvas met de kaart (ook voor de minikaart)
const OBST = [];                                          // botsvakken {a,b,c,d} = minx,maxx,minz,maxz
const speler = { x: 0, z: 0, h: 0, v: 0, vx: 0, vz: 0, mesh: null, wielen: [], stuur: 0 };
let keys = {}, camModus = 0, pauze = false, laatste = 0, tijd = 0;
let route = [], autopiloot = false, routeDoel = null, routeTijd = 0;
const verkeer = [], mensen = [], politie = [], muntjes = [], sporen = [], vonken = [];
let checkpoints = [], borden = [], garageRing = null, pijl = null;
let wanted = 0, bustTeller = 0, ontsnapTeller = 0, politieStart = 0;
let garageCooldown = 0, laatsteWijk = -1, drift = 0;
let rnd = mulberry(20261209);
const box = document.querySelector(".canvas-box"), cv = document.getElementById("stadCanvas");

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const kies = arr => arr[Math.floor(rnd() * arr.length)];
const tussen = (a, b) => a + rnd() * (b - a);
const klem = (x, a, b) => Math.max(a, Math.min(b, x));
const hoekVerschil = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

/* =============================================================
   HUD (over het canvas heen)
   ============================================================= */
const css = document.createElement("style");
css.textContent = `
.canvas-box{position:relative}
canvas#stadCanvas{aspect-ratio:4/3!important;cursor:pointer}
.stad-wrap{position:relative;line-height:0}
.canvas-box:fullscreen{display:flex;flex-direction:column;border:0;border-radius:0;background:#000}
.canvas-box:fullscreen .stad-wrap{flex:1;min-height:0}
.canvas-box:fullscreen canvas#stadCanvas{height:100%;aspect-ratio:auto!important}
.h3d{position:absolute;pointer-events:none;line-height:1.3;font-family:Montserrat,sans-serif;color:#fff;text-shadow:0 2px 0 #000,0 0 6px rgba(0,0,0,.6)}
.h3d-wijk{top:10px;left:12px;font-weight:900;font-size:clamp(12px,2.2vw,17px);letter-spacing:.5px}
.h3d-ster{top:8px;right:12px;font-size:clamp(16px,3vw,26px);letter-spacing:2px;color:#fff}
.h3d-ster b{color:#FACC15}
.h3d-snel{right:12px;bottom:12px;font-weight:900;font-size:clamp(16px,3vw,26px)}
.h3d-snel small{font-size:.55em;opacity:.85}
.h3d-kaart{left:10px;bottom:10px;width:clamp(96px,22%,150px);aspect-ratio:1;border-radius:50%;border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.5);background:#222}
.h3d-banner{left:0;right:0;top:34%;text-align:center;font-weight:900;font-size:clamp(26px,6vw,54px);letter-spacing:1px;opacity:0;transition:opacity .25s, transform .25s;transform:scale(.8)}
.h3d-banner.aan{opacity:1;transform:scale(1)}
.h3d-banner small{display:block;font-size:.38em;letter-spacing:0;margin-top:4px}
.h3d-toast{left:50%;top:44px;transform:translateX(-50%);background:rgba(20,10,35,.78);padding:6px 12px;border-radius:10px;font-weight:700;font-size:clamp(11px,1.8vw,14px);text-shadow:none;max-width:86%;text-align:center;opacity:0;transition:opacity .3s}
.h3d-toast.aan{opacity:1}
.h3d-pauze{left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(20,10,35,.75);padding:10px 16px;border-radius:12px;font-weight:800;text-shadow:none;display:none;text-align:center}
.h3d-knoppen{position:absolute;top:48px;line-height:1;right:10px;display:flex;flex-direction:column;gap:6px;pointer-events:auto}
.h3d-knoppen button{width:36px;height:36px;border-radius:10px;background:rgba(20,10,35,.65);color:#fff;font-size:17px;border:1px solid rgba(255,255,255,.3);padding:0}
.h3d-knoppen button.uit{opacity:.5}
.h3d-geen{position:absolute;inset:0;display:none;align-items:center;justify-content:center;text-align:center;padding:20px;background:#1E222B;color:#fff;font-weight:700}
.winkel-item .gps{margin-left:6px;font-size:.72rem;padding:3px 8px;border-radius:8px;background:#EFE7F7;color:var(--paars);border:0;font-weight:800;cursor:pointer}
`;
document.head.appendChild(css);
const hudHtml = `
<div class="h3d h3d-wijk" id="h3dWijk">📍</div>
<div class="h3d h3d-ster" id="h3dSter"></div>
<div class="h3d h3d-snel" id="h3dSnel">0 <small>km/u</small></div>
<canvas class="h3d h3d-kaart" id="h3dKaart" width="300" height="300"></canvas>
<div class="h3d h3d-banner" id="h3dBanner"></div>
<div class="h3d h3d-toast" id="h3dToast"></div>
<div class="h3d h3d-pauze" id="h3dPauze">⏸ Pauze<br><span style="font-weight:600;font-size:.85em">Je bent aan het rekenen. Klik op de stad om verder te rijden.</span></div>
<div class="h3d-knoppen">
  <button type="button" id="h3dGeluid" title="Geluid aan/uit (M)">🔊</button>
  <button type="button" id="h3dRadio" title="Radio Pi FM aan/uit (R)" class="uit">📻</button>
  <button type="button" id="h3dCam" title="Andere camera (C)">🎥</button>
  <button type="button" id="h3dToeter" title="Toeter (H)">📯</button>
  <button type="button" id="h3dScherm" title="Volledig scherm (F)">⛶</button>
</div>
<div class="h3d-geen" id="h3dGeen">De 3D-stad werkt niet op deze computer.<br>Gebruik de knoppen 📍 GPS bij de winkels: dan rijd je er meteen heen.</div>`;
const wrap = document.createElement("div"); wrap.className = "stad-wrap"; cv.before(wrap); wrap.appendChild(cv);
cv.insertAdjacentHTML("afterend", hudHtml);
const H = id => document.getElementById(id);
let toastTimer = 0, bannerTimer = 0;
function toast(t, ms = 2600) { const e = H("h3dToast"); e.textContent = t; e.classList.add("aan"); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove("aan"), ms); }
function banner(t, sub, kleur, ms = 2600) {
  const e = H("h3dBanner"); e.innerHTML = t + (sub ? `<small>${sub}</small>` : ""); e.style.color = kleur || "#FACC15";
  e.classList.add("aan"); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => e.classList.remove("aan"), ms);
}

/* =============================================================
   GELUID (zelf gemaakt met WebAudio, geen bestanden nodig)
   ============================================================= */
const Geluid = (() => {
  let ac = null, master, motor, motor2, motorGain, motorFilter, sirOsc, sirGain, gierGain, ruis;
  let aan = true, radioAan = false, volgendeTel = 0, tel = 0;
  try { aan = localStorage.getItem("gta-geluid") !== "uit"; } catch (e) {}
  function init() {
    if (ac || !(window.AudioContext || window.webkitAudioContext)) return;
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = aan ? 0.6 : 0; master.connect(ac.destination);
    ruis = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = ruis.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    motorFilter = ac.createBiquadFilter(); motorFilter.type = "lowpass"; motorFilter.frequency.value = 500;
    motorGain = ac.createGain(); motorGain.gain.value = 0; motorFilter.connect(motorGain); motorGain.connect(master);
    motor = ac.createOscillator(); motor.type = "sawtooth"; motor.frequency.value = 45; motor.connect(motorFilter); motor.start();
    motor2 = ac.createOscillator(); motor2.type = "square"; motor2.frequency.value = 22; motor2.connect(motorFilter); motor2.start();
    sirGain = ac.createGain(); sirGain.gain.value = 0; sirGain.connect(master);
    sirOsc = ac.createOscillator(); sirOsc.type = "triangle"; sirOsc.frequency.value = 700; sirOsc.connect(sirGain); sirOsc.start();
    const g = ac.createBufferSource(); g.buffer = ruis; g.loop = true; const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2400; bp.Q.value = 3;
    gierGain = ac.createGain(); gierGain.gain.value = 0; g.connect(bp); bp.connect(gierGain); gierGain.connect(master); g.start();
  }
  function toon(freq, duur, type = "square", vol = 0.15, start = 0, glijNaar) {
    if (!ac) return; const t = ac.currentTime + start, o = ac.createOscillator(), gg = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (glijNaar) o.frequency.exponentialRampToValueAtTime(glijNaar, t + duur);
    gg.gain.setValueAtTime(vol, t); gg.gain.exponentialRampToValueAtTime(0.001, t + duur); o.connect(gg); gg.connect(master); o.start(t); o.stop(t + duur + 0.05);
  }
  function knal(vol = 0.5, duur = 0.3, freq = 900, start = 0) {
    if (!ac) return; const t = ac.currentTime + start, s = ac.createBufferSource(), f = ac.createBiquadFilter(), gg = ac.createGain();
    s.buffer = ruis; f.type = "lowpass"; f.frequency.value = freq; gg.gain.setValueAtTime(vol, t); gg.gain.exponentialRampToValueAtTime(0.001, t + duur);
    s.connect(f); f.connect(gg); gg.connect(master); s.start(t); s.stop(t + duur + 0.05);
  }
  return {
    init, get aan() { return aan; }, get radio() { return radioAan; },
    zet(a) { aan = a; try { localStorage.setItem("gta-geluid", a ? "aan" : "uit"); } catch (e) {} if (master) master.gain.value = a ? 0.6 : 0; },
    radioZet(a) { radioAan = a; if (ac) volgendeTel = ac.currentTime + 0.05; },
    update(snel, gas, sirene, gier, actief) {
      if (!ac) return; const t = ac.currentTime;
      motor.frequency.setTargetAtTime(40 + Math.abs(snel) * 3.2, t, 0.08); motor2.frequency.setTargetAtTime(20 + Math.abs(snel) * 1.6, t, 0.08);
      motorFilter.frequency.setTargetAtTime(350 + Math.abs(snel) * 25 + gas * 300, t, 0.1);
      motorGain.gain.setTargetAtTime(actief ? 0.05 + gas * 0.05 + Math.abs(snel) * 0.0015 : 0, t, 0.1);
      sirGain.gain.setTargetAtTime(actief ? sirene * 0.07 : 0, t, 0.15);
      sirOsc.frequency.setValueAtTime((Math.floor(t * 2) % 2) ? 920 : 660, t);
      gierGain.gain.setTargetAtTime(actief ? gier * 0.12 : 0, t, 0.05);
      // Radio Pi FM: kleine beat met baslijn
      if (radioAan && actief) {
        const stap = 60 / 118 / 2, bas = [55, 55, 65.4, 55, 73.4, 55, 65.4, 49];
        while (volgendeTel < t + 0.2) {
          const s = volgendeTel - t, n = tel % 16;
          if (n % 4 === 0) toon(110, 0.18, "sine", 0.35, s, 40);
          if (n % 4 === 2) knal(0.08, 0.05, 8000, s);
          if (n % 8 === 4) knal(0.18, 0.12, 2500, s);
          if (n % 2 === 0) toon(bas[(tel >> 1) % 8], stap * 1.8, "square", 0.045, s);
          if (n === 0 || n === 6 || n === 11) toon([392, 440, 523, 587][(tel >> 4) % 4], 0.12, "triangle", 0.05, s);
          volgendeTel += stap; tel++;
        }
      } else if (ac) volgendeTel = t + 0.05;
    },
    toeter() { toon(392, 0.35, "square", 0.12); toon(494, 0.35, "square", 0.09); },
    munt() { toon(988, 0.08, "square", 0.1); toon(1319, 0.25, "square", 0.1, 0.08); },
    botsing(kracht) { knal(Math.min(0.9, kracht / 25), 0.35, 700); },
    he() { toon(700, 0.12, "triangle", 0.12, 0, 1100); },
    bezoek() { toon(660, 0.1, "sine", 0.18); toon(880, 0.2, "sine", 0.18, 0.1); },
    geslaagd() { [523, 659, 784, 1047].forEach((f, i) => toon(f, i === 3 ? 0.6 : 0.16, "square", 0.12, i * 0.13)); [262, 330, 392, 523].forEach((f, i) => toon(f, 0.5, "triangle", 0.08, i * 0.13)); },
    alarm() { [0, 0.3, 0.6].forEach(s => { toon(880, 0.15, "square", 0.1, s); toon(660, 0.15, "square", 0.1, s + 0.15); }); },
    busted() { [440, 392, 330, 262].forEach((f, i) => toon(f, 0.3, "sawtooth", 0.1, i * 0.22)); },
    ontsnapt() { [392, 523, 659].forEach((f, i) => toon(f, 0.2, "triangle", 0.12, i * 0.1)); }
  };
})();

/* =============================================================
   DE STAD BOUWEN
   ============================================================= */
function maakTekst(tekst, kleur, achter, breed = 256, hoog = 64) {
  const c = document.createElement("canvas"); c.width = breed; c.height = hoog; const g = c.getContext("2d");
  if (achter) { g.fillStyle = achter; g.beginPath(); if (g.roundRect) g.roundRect(4, 4, breed - 8, hoog - 8, 14); else g.rect(4, 4, breed - 8, hoog - 8); g.fill(); }
  g.fillStyle = kleur; g.font = `900 ${Math.round(hoog * 0.48)}px Montserrat, Arial, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  let size = Math.round(hoog * 0.48); while (g.measureText(tekst).width > breed - 24 && size > 10) { size -= 2; g.font = `900 ${size}px Montserrat, Arial, sans-serif`; }
  g.fillText(tekst, breed / 2, hoog / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
function bord(tekst, kleur, achter, w, h) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: maakTekst(tekst, kleur, achter), depthWrite: false, fog: false }));
  s.scale.set(w, h, 1); return s;
}
function ramenTextuur(nacht) {
  const c = document.createElement("canvas"); c.width = 64; c.height = 64; const g = c.getContext("2d");
  g.fillStyle = nacht ? "#000" : "#fff"; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    if (nacht) { const r = Math.random(); g.fillStyle = r < 0.45 ? "#ffd98a" : r < 0.55 ? "#9ee7ff" : "#000"; }
    else g.fillStyle = Math.random() < 0.15 ? "#8fb6cf" : "#4c6377";
    g.fillRect(x * 16 + 4, y * 16 + 4, 9, 10);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; return t;
}
function schaalUv(geo, w, h, d) {
  const uv = geo.attributes.uv;
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k; let u = uv.getX(i), v = uv.getY(i);
    if (f === 2 || f === 3) { u = 0.02; v = 0.02; }                 // dak en bodem: effen
    else { const br = (f < 2 ? d : w) / 6; u *= Math.max(1, Math.round(br)); v *= Math.max(1, Math.round(h / 6)); }
    uv.setXY(i, u, v);
  }
}
const BAKKEN = new Map();
function statisch(obj) {
  obj.updateMatrixWorld(true);
  obj.traverse(m => {
    if (!m.isMesh) return;
    let g = m.geometry.clone(); if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(m.matrixWorld);
    ["position", "normal", "uv"].forEach(n => { if (!g.attributes[n]) g.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * (n === "uv" ? 2 : 3)), n === "uv" ? 2 : 3)); });
    Object.keys(g.attributes).forEach(n => { if (!["position", "normal", "uv"].includes(n)) g.deleteAttribute(n); });
    const k = m.material.uuid; if (!BAKKEN.has(k)) BAKKEN.set(k, { mat: m.material, geos: [] }); BAKKEN.get(k).geos.push(g);
  });
}
function voegSamen() {
  const U = THREE.BufferGeometryUtils;
  BAKKEN.forEach(({ mat, geos }) => {
    if (U && U.mergeBufferGeometries) { const g = U.mergeBufferGeometries(geos); if (g) { scene.add(new THREE.Mesh(g, mat)); return; } }
    geos.forEach(g => scene.add(new THREE.Mesh(g, mat)));
  });
  BAKKEN.clear();
}
function obstakel(cx, cz, w, d, marge = 0) { OBST.push({ a: cx - w / 2 - marge, b: cx + w / 2 + marge, c: cz - d / 2 - marge, d: cz + d / 2 + marge }); }

function bouwKaart() {
  const N = 2048, s = N / (2 * HALF), c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d");
  const px = x => (x + HALF) * s;
  g.fillStyle = "#3A3E45"; g.fillRect(0, 0, N, N);
  BLOKKEN.forEach(bx => BLOKKEN.forEach(bz => {
    const t = THEMA[wijkVan(bx, bz)];
    g.fillStyle = t.stoep; g.fillRect(px(bx - 27), px(bz - 27), 54 * s, 54 * s);
    g.fillStyle = t.grond; g.fillRect(px(bx - 22), px(bz - 22), 44 * s, 44 * s);
  }));
  // lijnen en zebrapaden
  g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 2; g.setLineDash([14, 12]);
  LIJNEN.forEach(l => { g.beginPath(); g.moveTo(px(l), 0); g.lineTo(px(l), N); g.moveTo(0, px(l)); g.lineTo(N, px(l)); g.stroke(); });
  g.setLineDash([]);
  g.fillStyle = "#3A3E45"; LIJNEN.forEach(a => LIJNEN.forEach(b => g.fillRect(px(a - 8), px(b - 8), 16 * s, 16 * s)));
  g.fillStyle = "rgba(255,255,255,.85)";
  LIJNEN.forEach(a => LIJNEN.forEach(b => {
    for (let k = -6; k <= 6; k += 3) { g.fillRect(px(a + k), px(b - 12), 1.5 * s, 3 * s); g.fillRect(px(a + k), px(b + 9), 1.5 * s, 3 * s); g.fillRect(px(a - 12), px(b + k), 3 * s, 1.5 * s); g.fillRect(px(a + 9), px(b + k), 3 * s, 1.5 * s); }
  }));
  grondKaart = c;
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const grond = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF + 12, 2 * HALF + 12), new THREE.MeshLambertMaterial({ map: tex }));
  grond.rotation.x = -Math.PI / 2; scene.add(grond);
  // strand rond het eiland en water
  const strand = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF + 40, 2 * HALF + 40), new THREE.MeshLambertMaterial({ color: 0xE4D3A1 }));
  strand.rotation.x = -Math.PI / 2; strand.position.y = -0.05; scene.add(strand);
  water = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshLambertMaterial({ color: 0x2C7DA0 }));
  water.rotation.x = -Math.PI / 2; water.position.y = -0.3; scene.add(water);
  obstakel(0, -HALF - 20, 2 * HALF + 80, 30); obstakel(0, HALF + 20, 2 * HALF + 80, 30); obstakel(-HALF - 20, 0, 30, 2 * HALF + 80); obstakel(HALF + 20, 0, 30, 2 * HALF + 80);
}

const MAT = {};
function materialen() {
  const dag = ramenTextuur(false), nacht = ramenTextuur(true);
  THEMA.forEach((t, w) => {
    MAT[w] = t.gebouw.map(kl => {
      return new THREE.MeshLambertMaterial({ color: kl, map: dag, emissive: 0xffffff, emissiveMap: nacht, emissiveIntensity: t.nacht * 0.9 });
    });
  });
  MAT.boomStam = new THREE.MeshLambertMaterial({ color: 0x6b4a2b });
  MAT.boom = new THREE.MeshLambertMaterial({ color: 0x2f7d3b });
  MAT.palm = new THREE.MeshLambertMaterial({ color: 0x3aa65a });
  MAT.neon = [0xE924D5, 0x45EDFF, 0xFACC15].map(c => new THREE.MeshBasicMaterial({ color: c }));
  MAT.container = [0xd9480f, 0x1971c2, 0x2b8a3e, 0xf08c00, 0xc2255c].map(c => new THREE.MeshLambertMaterial({ color: c }));
  MAT.kraan = new THREE.MeshLambertMaterial({ color: 0xf2b705 });
  MAT.lantaarn = new THREE.MeshLambertMaterial({ color: 0x333333 });
  MAT.lamp = new THREE.MeshBasicMaterial({ color: 0xfff1b0 });
}
function gebouw(x, z, w, d, h, wijk) {
  const geo = new THREE.BoxGeometry(w, h, d); schaalUv(geo, w, h, d);
  const m = new THREE.Mesh(geo, kies(MAT[wijk])); m.position.set(x, h / 2, z); statisch(m); obstakel(x, z, w, d);
  if (wijk === 3) {                                       // neonstrips in het VIP-District
    const n = kies(MAT.neon), strip = new THREE.BoxGeometry(0.5, h, 0.5);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { const s = new THREE.Mesh(strip, n); s.position.set(x + a * w / 2, h / 2, z + b * d / 2); statisch(s); });
    if (rnd() < 0.5) { const r = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.6, d + 0.6), n); r.position.set(x, h * tussen(0.4, 0.8), z); statisch(r); }
  }
  if (rnd() < 0.3 && h > 14) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6), MAT.lantaarn); a.position.set(x + w / 4, h + 3, z); statisch(a); }
}
function boom(x, z, palm) {
  const g = new THREE.Group();
  const stam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, palm ? 8 : 3.5, 6), MAT.boomStam); stam.position.y = palm ? 4 : 1.75; g.add(stam);
  if (palm) for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.15, 4), MAT.palm); b.position.set(Math.sin(i * 1.26) * 1.6, 8, Math.cos(i * 1.26) * 1.6); b.rotation.y = i * 1.26; b.rotation.x = 0.35; g.add(b); }
  else { const k = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 0), MAT.boom); k.position.y = 5; g.add(k); }
  g.position.set(x, 0, z); statisch(g); obstakel(x, z, 1.4, 1.4);
}
function lantaarn(x, z) {
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 6, 5), MAT.lantaarn); p.position.set(x, 3, z); statisch(p);
  const l = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 0.5), MAT.lamp); l.position.set(x, 6, z); statisch(l);
}
function bouwBlok(bx, bz) {
  const w = wijkVan(bx, bz), t = THEMA[w];
  const speciaal = [0, 1, 2, 3].some(q => winkelLots(q).some(l => l.bx === bx && l.bz === bz)) || (bx === GARAGE.bx && bz === GARAGE.bz) || (bx === BUREAU.bx && bz === BUREAU.bz);
  // lantaarnpalen op de hoeken van de stoep
  if (rnd() < 0.6) [[-25, -25], [25, 25]].forEach(([a, b]) => lantaarn(bx + a, bz + b));
  if (speciaal) return;
  const r = rnd();
  if (r < 0.1) {                                          // park
    for (let i = 0; i < 6; i++) boom(bx + tussen(-18, 18), bz + tussen(-18, 18), w === 2);
    return;
  }
  if (w === 1 && r < 0.4) {                               // containerterrein met kraan
    for (let i = 0; i < 8; i++) {
      const cx = bx - 15 + (i % 4) * 10, cz = bz - 8 + Math.floor(i / 4) * 16, hoog = 1 + Math.floor(rnd() * 3);
      for (let j = 0; j < hoog; j++) { const c = new THREE.Mesh(new THREE.BoxGeometry(8, 3, 3.6), kies(MAT.container)); c.position.set(cx, 1.5 + j * 3, cz); statisch(c); }
      obstakel(cx, cz, 8, 3.6);
    }
    if (rnd() < 0.6) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 28, 1.5), MAT.kraan); p.position.set(bx + 18, 14, bz + 18); statisch(p); obstakel(bx + 18, bz + 18, 1.5, 1.5);
      const a = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 30), MAT.kraan); a.position.set(bx + 18, 28, bz + 8); statisch(a);
    }
    return;
  }
  if (rnd() < 0.4) gebouw(bx, bz, tussen(34, 42), tussen(34, 42), tussen(...t.hoog), w);
  else [[-11, -11], [11, -11], [-11, 11], [11, 11]].forEach(([a, b]) => {
    if (rnd() < 0.12) boom(bx + a, bz + b, w === 2); else gebouw(bx + a, bz + b, tussen(15, 19), tussen(15, 19), tussen(t.hoog[0], t.hoog[1] * 0.85), w);
  });
  if (w === 2) [[-25, 0], [25, 0], [0, -25], [0, 25]].forEach(([a, b]) => { if (rnd() < 0.5) boom(bx + a, bz + b, true); });
}
function winkelGebouw(lot, w, i) {
  const g = new THREE.Group(), kl = KLEUR_P[i];
  const huis = new THREE.Mesh(new THREE.BoxGeometry(34, 9, 20), new THREE.MeshLambertMaterial({ color: 0xF4EEFB })); huis.position.y = 4.5; g.add(huis);
  const glas = new THREE.Mesh(new THREE.BoxGeometry(28, 4.5, 0.3), new THREE.MeshLambertMaterial({ color: 0x7fb7d6, emissive: 0x7fb7d6, emissiveIntensity: 0.25 })); glas.position.set(0, 3, 10.1); g.add(glas);
  const luifel = new THREE.Mesh(new THREE.BoxGeometry(34, 0.6, 4), new THREE.MeshLambertMaterial({ color: kl, emissive: kl, emissiveIntensity: 0.25 })); luifel.position.set(0, 6.2, 12); luifel.rotation.x = 0.25; g.add(luifel);
  const balk = new THREE.Mesh(new THREE.BoxGeometry(34.4, 2.2, 20.4), new THREE.MeshBasicMaterial({ color: kl })); balk.position.y = 9.6; g.add(balk);
  g.position.set(lot.bx, 0, lot.bz + 2); scene.add(g); obstakel(lot.bx, lot.bz + 2, 34, 20);
  const b = bord("Winkel", "#1E162B", "#ffffff", 24, 6); b.position.set(lot.bx, 15, lot.bz + 4); scene.add(b);
  const p = bord("P" + (i + 1), "#ffffff", "#" + kl.toString(16).padStart(6, "0"), 7, 3.5); p.position.set(lot.x, 7.5, lot.z); scene.add(p);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5, 0.45, 8, 32), new THREE.MeshBasicMaterial({ color: kl }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(lot.x, 0.3, lot.z); scene.add(ring);
  const straal = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 26, 24, 1, true), new THREE.MeshBasicMaterial({ color: kl, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
  straal.position.set(lot.x, 13, lot.z); scene.add(straal);
  return { wijk: w, i, lot, bord: b, label: p, ring, straal };
}
function speciaalGebouw(lot, tekst, kleur, achter) {
  const huis = new THREE.Mesh(new THREE.BoxGeometry(30, 10, 22), new THREE.MeshLambertMaterial({ color: kleur })); huis.position.set(lot.bx, 5, lot.bz); scene.add(huis); obstakel(lot.bx, lot.bz, 30, 22);
  const b = bord(tekst, "#ffffff", achter, 26, 6.5); b.position.set(lot.bx, 15, lot.bz + 6); scene.add(b);
}

/* ---------------- auto's ---------------- */
const autoGeo = { romp: null, cabine: null, wiel: null, lamp: null };
function maakAuto(kleur, soort) {
  if (!autoGeo.romp) {
    autoGeo.romp = new THREE.BoxGeometry(2.1, 0.8, 4.4); autoGeo.cabine = new THREE.BoxGeometry(1.8, 0.7, 2.3);
    autoGeo.wiel = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 10); autoGeo.wiel.rotateZ(Math.PI / 2); autoGeo.lamp = new THREE.BoxGeometry(0.45, 0.25, 0.1);
  }
  const g = new THREE.Group();
  const lak = new THREE.MeshLambertMaterial({ color: kleur });
  const romp = new THREE.Mesh(autoGeo.romp, lak); romp.position.y = 0.75; g.add(romp);
  const cab = new THREE.Mesh(autoGeo.cabine, soort === "politie" ? new THREE.MeshLambertMaterial({ color: 0x1b2a4a }) : new THREE.MeshLambertMaterial({ color: 0x223040 }));
  cab.position.set(0, 1.45, -0.2); g.add(cab);
  const wielen = [];
  [[-1, 1.4], [1, 1.4], [-1, -1.4], [1, -1.4]].forEach(([a, b]) => { const w = new THREE.Mesh(autoGeo.wiel, new THREE.MeshLambertMaterial({ color: 0x111111 })); w.position.set(a * 1.05, 0.45, b); g.add(w); wielen.push(w); });
  [-0.65, 0.65].forEach(a => {
    const v = new THREE.Mesh(autoGeo.lamp, new THREE.MeshBasicMaterial({ color: 0xfff6cc })); v.position.set(a, 0.85, 2.21); g.add(v);
    const a2 = new THREE.Mesh(autoGeo.lamp, new THREE.MeshBasicMaterial({ color: 0xff3030 })); a2.position.set(a, 0.85, -2.21); g.add(a2);
  });
  let zwaai = null;
  if (soort === "politie") {
    const deur = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.35, 1.8), new THREE.MeshLambertMaterial({ color: 0x1b2a4a })); deur.position.y = 0.85; g.add(deur);
    const rood = new THREE.MeshBasicMaterial({ color: 0xff2020 }), blauw = new THREE.MeshBasicMaterial({ color: 0x2060ff });
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.4), rood), l2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.4), blauw);
    l1.position.set(-0.4, 1.95, -0.2); l2.position.set(0.4, 1.95, -0.2); g.add(l1, l2); zwaai = { l1, l2, rood, blauw };
  }
  if (soort === "speler") {
    const streep = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 4.42), new THREE.MeshBasicMaterial({ color: 0xffffff })); streep.position.y = 1.16; streep.visible = false; g.add(streep);
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.6), new THREE.MeshLambertMaterial({ color: 0x111111 })); spoiler.position.set(0, 1.45, -2.0); spoiler.visible = false; g.add(spoiler);
    const zl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), new THREE.MeshBasicMaterial({ color: 0xff2020 })); zl.position.set(0, 1.95, -0.2); zl.visible = false; g.add(zl);
    g.userData = { lak, streep, spoiler, zl };
  }
  scene.add(g);
  return { mesh: g, wielen, zwaai, lak };
}

/* ---------------- wegennet voor GPS en computerauto's ---------------- */
const dichtsteLijn = v => LIJNEN.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
function knoopBij(x, z) {
  // dichtstbijzijnde kruising die je via de weg kunt bereiken
  const opX = Math.abs(x - dichtsteLijn(x)) < 9, opZ = Math.abs(z - dichtsteLijn(z)) < 9;
  if (opX && !opZ) return [dichtsteLijn(x), dichtsteLijn(z)];
  if (opZ && !opX) return [dichtsteLijn(x), dichtsteLijn(z)];
  return [dichtsteLijn(x), dichtsteLijn(z)];
}
function pad(van, naar) {
  const k = (a, b) => a + "," + b, [sx, sz] = knoopBij(van.x, van.z), [tx, tz] = knoopBij(naar.x, naar.z);
  const vorig = new Map([[k(sx, sz), null]]), rij = [[sx, sz]];
  while (rij.length) {
    const [x, z] = rij.shift(); if (x === tx && z === tz) break;
    [[SP, 0], [-SP, 0], [0, SP], [0, -SP]].forEach(([dx, dz]) => { const nx = x + dx, nz = z + dz; if (Math.abs(nx) > 280 || Math.abs(nz) > 280 || vorig.has(k(nx, nz))) return; vorig.set(k(nx, nz), [x, z]); rij.push([nx, nz]); });
  }
  const uit = []; let c = [tx, tz]; while (c) { uit.unshift({ x: c[0], z: c[1] }); c = vorig.get(k(c[0], c[1])); }
  uit.push({ x: naar.x, z: naar.z });
  // eerste kruising overslaan als we al in de goede richting rijden
  if (uit.length > 2 && Math.hypot(uit[1].x - van.x, uit[1].z - van.z) < Math.hypot(uit[1].x - uit[0].x, uit[1].z - uit[0].z)) uit.shift();
  return uit;
}

function maakVerkeer(n) {
  const kleuren = [0xd62828, 0xf77f00, 0x003049, 0x6a994e, 0xeae2b7, 0x8338ec, 0x3a86ff, 0x8d99ae, 0x111111, 0xffffff];
  for (let i = 0; i < n; i++) {
    const a = maakAuto(kies(kleuren), "verkeer");
    const asX = rnd() < 0.5, lijn = kies(LIJNEN.slice(1, -1)), richting = rnd() < 0.5 ? 1 : -1;
    const pos = tussen(-270, 270);
    const c = { ...a, asX, lijn, richting, pos, v: tussen(9, 13), h: 0, wacht: 0, toeter: 0 };
    zetVerkeer(c); verkeer.push(c);
  }
}
function richtingVan(c) { return c.asX ? { dx: c.richting, dz: 0 } : { dx: 0, dz: c.richting }; }
function zetVerkeer(c) {
  const { dx, dz } = richtingVan(c), rx = -dz, rz = dx;                     // rechts houden
  c.x = c.asX ? c.pos : c.lijn; c.z = c.asX ? c.lijn : c.pos; c.x += rx * 4; c.z += rz * 4;
  c.doelH = Math.atan2(dx, dz); if (c.h === 0 && !c.gezet) { c.h = c.doelH; c.gezet = true; }
}
function updateVerkeer(dt) {
  verkeer.forEach(c => {
    const { dx, dz } = richtingVan(c);
    // remmen voor de speler of andere auto's
    let rem = false;
    const vooruit = (ox, oz) => { const ax = ox - c.x, az = oz - c.z, vr = ax * dx + az * dz, zij = Math.abs(ax * -dz + az * dx); return vr > 0 && vr < 11 && zij < 3.2; };
    if (vooruit(speler.x, speler.z)) rem = true;
    else for (const o of verkeer) if (o !== c && vooruit(o.x, o.z)) { rem = true; break; }
    if (!rem) for (const p of politie) if (vooruit(p.x, p.z)) { rem = true; break; }
    if (rem) { c.wacht += dt; if (c.wacht > 1.5 && c.toeter <= 0 && Math.hypot(speler.x - c.x, speler.z - c.z) < 14) { Geluid.toeter(); c.toeter = 6; } }
    else c.wacht = 0;
    c.toeter -= dt;
    const snel = rem ? 0 : c.v, oud = c.pos;
    c.pos += c.richting * snel * dt;
    // kruising gepasseerd? richting kiezen
    for (const l of LIJNEN) {
      if ((oud - l) * (c.pos - l) <= 0 && oud !== c.pos) {
        const opties = [];
        if (Math.abs(l + c.richting * SP) <= 280) opties.push("rechtdoor", "rechtdoor");
        [1, -1].forEach(r => { if (Math.abs(c.lijn + r * SP) <= 280 || true) opties.push(r); });
        const keuze = kies(opties);
        if (keuze !== "rechtdoor") {
          const nieuweLijn = l; c.pos = c.lijn; c.lijn = nieuweLijn; c.asX = !c.asX; c.richting = keuze; c.pos += c.richting * 0.5;
          if (Math.abs(c.pos + c.richting * 30) > 285) c.richting = -c.richting;
        } else if (Math.abs(c.pos) > 280) { c.richting = -c.richting; }
        break;
      }
    }
    if (Math.abs(c.pos) > 290) { c.pos = klem(c.pos, -290, 290); c.richting = -c.richting; }
    zetVerkeer(c);
    c.h += hoekVerschil(c.doelH, c.h) * Math.min(1, dt * 8);
    c.mesh.position.set(c.x, 0, c.z); c.mesh.rotation.y = c.h;
    c.wielen.forEach(w => w.rotation.x += snel * dt / 0.45);
  });
}

/* ---------------- voetgangers ---------------- */
function maakMensen(n) {
  const kleren = [0xe63946, 0x457b9d, 0xf4a261, 0x2a9d8f, 0x9b5de5, 0xffbe0b, 0x264653, 0xf15bb5];
  const huid = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const lijf = new THREE.CylinderGeometry(0.35, 0.4, 1.3, 6), hoofd = new THREE.SphereGeometry(0.3, 8, 6), been = new THREE.BoxGeometry(0.22, 0.7, 0.22);
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(), k = new THREE.MeshLambertMaterial({ color: kies(kleren) });
    const l = new THREE.Mesh(lijf, k); l.position.y = 1.35; g.add(l);
    const h = new THREE.Mesh(hoofd, new THREE.MeshLambertMaterial({ color: kies(huid) })); h.position.y = 2.25; g.add(h);
    const bm = new THREE.MeshLambertMaterial({ color: 0x2b2d42 }), b1 = new THREE.Mesh(been, bm), b2 = new THREE.Mesh(been, bm);
    b1.position.set(-0.15, 0.4, 0); b2.position.set(0.15, 0.4, 0); g.add(b1, b2);
    scene.add(g);
    mensen.push({ mesh: g, b1, b2, bx: kies(BLOKKEN), bz: kies(BLOKKEN), t: rnd() * 4, r: 0, rv: rnd() < 0.5 ? 1 : -1, v: tussen(0.012, 0.02), ontwijk: 0, ox: 0, oz: 0 });
  }
}
function opRing(p) {                                     // punt op de stoep rond het blok
  const t = ((p.t % 4) + 4) % 4, R = 24.5, s = Math.floor(t), f = t - s;
  const hoeken = [[-R, -R], [R, -R], [R, R], [-R, R]], a = hoeken[s], b = hoeken[(s + 1) % 4];
  return { x: p.bx + a[0] + (b[0] - a[0]) * f, z: p.bz + a[1] + (b[1] - a[1]) * f, h: Math.atan2((b[0] - a[0]) * p.rv, (b[1] - a[1]) * p.rv) };
}
function updateMensen(dt) {
  mensen.forEach(p => {
    const q = opRing(p);
    const d = Math.hypot(speler.x - (q.x + p.ox), speler.z - (q.z + p.oz));
    if (d < 7 && Math.abs(speler.v) > 4 && p.ontwijk <= 0) {
      p.ontwijk = 1.2; Geluid.he();
      const ax = (q.x + p.ox) - speler.x, az = (q.z + p.oz) - speler.z, n = Math.hypot(ax, az) || 1;
      p.sx = ax / n * 5; p.sz = az / n * 5;
    }
    if (p.ontwijk > 0) {                                  // opzij springen
      p.ontwijk -= dt; p.ox += p.sx * dt * 0.7; p.oz += p.sz * dt * 0.7;
      p.mesh.position.y = Math.sin(Math.max(0, p.ontwijk) / 1.2 * Math.PI) * 1.2;
    } else {
      p.mesh.position.y = 0; p.ox *= 0.98; p.oz *= 0.98;
      p.t += p.rv * p.v * dt * 60 * 0.06;
      const sw = Math.sin(tijd * 9 + p.t * 30) * 0.5; p.b1.rotation.x = sw; p.b2.rotation.x = -sw;
    }
    p.mesh.position.x = q.x + p.ox; p.mesh.position.z = q.z + p.oz; p.mesh.rotation.y = q.h;
  });
}

/* ---------------- munten op straat ---------------- */
function plekOpWeg() {
  const asX = rnd() < 0.5, l = kies(LIJNEN.slice(1, -1)), p = tussen(-260, 260);
  return asX ? { x: p, z: l + (rnd() < 0.5 ? 4 : -4) } : { x: l + (rnd() < 0.5 ? 4 : -4), z: p };
}
function maakMuntjes(n) {
  const geo = new THREE.CylinderGeometry(1, 1, 0.25, 16); geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0xFACC15 });
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat); const p = plekOpWeg(); m.position.set(p.x, 1.5, p.z); scene.add(m); muntjes.push({ mesh: m, weg: 0 }); }
}
function updateMuntjes(dt) {
  muntjes.forEach(m => {
    if (m.weg > 0) { m.weg -= dt; if (m.weg <= 0) { const p = plekOpWeg(); m.mesh.position.set(p.x, 1.5, p.z); m.mesh.visible = true; } return; }
    m.mesh.rotation.y += dt * 3; m.mesh.position.y = 1.5 + Math.sin(tijd * 3 + m.mesh.position.x) * 0.25;
    if (Math.hypot(speler.x - m.mesh.position.x, speler.z - m.mesh.position.z) < 3) {
      m.mesh.visible = false; m.weg = 45; Geluid.munt(); if (window.Spel) Spel.munt(1);
    }
  });
}

/* ---------------- remsporen en vonken ---------------- */
let spoorI = 0;
function maakEffecten() {
  const geo = new THREE.PlaneGeometry(0.4, 1.1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55, depthWrite: false });
  for (let i = 0; i < 260; i++) { const m = new THREE.Mesh(geo, mat); m.visible = false; m.position.y = 0.04; scene.add(m); sporen.push(m); }
  const vg = new THREE.BoxGeometry(0.2, 0.2, 0.2), vm = new THREE.MeshBasicMaterial({ color: 0xffb703 });
  for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(vg, vm); m.visible = false; scene.add(m); vonken.push({ mesh: m, t: 0, vx: 0, vy: 0, vz: 0 }); }
}
function spoor(x, z, h) { const m = sporen[spoorI++ % sporen.length]; m.position.x = x; m.position.z = z; m.rotation.y = h; m.visible = true; }
function vonkenBij(x, z) { vonken.forEach(v => { v.t = 0.6; v.mesh.visible = true; v.mesh.position.set(x, 1, z); v.vx = tussen(-8, 8); v.vy = tussen(3, 9); v.vz = tussen(-8, 8); }); }
function updateVonken(dt) { vonken.forEach(v => { if (v.t <= 0) return; v.t -= dt; v.vy -= 25 * dt; v.mesh.position.x += v.vx * dt; v.mesh.position.y = Math.max(0.1, v.mesh.position.y + v.vy * dt); v.mesh.position.z += v.vz * dt; if (v.t <= 0) v.mesh.visible = false; }); }

/* =============================================================
   BOTSEN
   ============================================================= */
function botsUit(o, r) {
  let geraakt = null;
  for (const b of OBST) {
    if (o.x < b.a - r || o.x > b.b + r || o.z < b.c - r || o.z > b.d + r) continue;
    const cx = klem(o.x, b.a, b.b), cz = klem(o.z, b.c, b.d), dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    let nx, nz;
    if (d > 0.0001) { nx = dx / d; nz = dz / d; o.x = cx + nx * r; o.z = cz + nz * r; }
    else { const opties = [[o.x - b.a, -1, 0], [b.b - o.x, 1, 0], [o.z - b.c, 0, -1], [b.d - o.z, 0, 1]].sort((p, q) => p[0] - q[0]); [, nx, nz] = opties[0]; if (nx) o.x = nx < 0 ? b.a - r : b.b + r; else o.z = nz < 0 ? b.c - r : b.d + r; }
    geraakt = { nx, nz };
  }
  return geraakt;
}

/* =============================================================
   SPELER
   ============================================================= */
function stelAutoIn() {
  const u = speler.mesh.userData, S = window.Spel && Spel.staat();
  if (!S) return;
  u.lak.color.set(S.kleur && S.kleur !== "#F8FAFC" ? S.kleur : 0xf1f5f9);
  const sport = S.game.gekocht.includes("sport");
  u.streep.visible = sport; u.spoiler.visible = sport;
  u.zl.visible = S.game.gekocht.includes("zwaai");
}
function updateSpeler(dt) {
  const S = window.Spel && Spel.staat(), sport = S && S.game.gekocht.includes("sport");
  const max = sport ? 40 : 30, gas = keys.up ? 1 : 0, rem = keys.down ? 1 : 0, handrem = keys.rem;
  let stuur = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
  if (gas || rem || stuur || handrem) { autopiloot = false; }
  let gasWaarde = gas;
  // GPS: punten afvinken, en bij zelf rijden af en toe opnieuw de route zoeken
  if (route.length && Math.hypot(route[0].x - speler.x, route[0].z - speler.z) < (route.length > 1 ? 7 : 3.5)) {
    route.shift(); if (!route.length) { if (autopiloot) speler.v *= 0.3; autopiloot = false; routeDoel = null; }
  }
  routeTijd -= dt;
  if (routeDoel && !autopiloot && routeTijd <= 0) { route = pad(speler, routeDoel); routeTijd = 1.5; }
  if (autopiloot && route.length) {
    const w = route[0], dx = w.x - speler.x, dz = w.z - speler.z, d = Math.hypot(dx, dz);
    {
      const diff = hoekVerschil(Math.atan2(dx, dz), speler.h);
      stuur = klem(diff * 2.5, -1, 1);
      const doelV = Math.abs(diff) > 0.7 ? 7 : route.length > 1 ? Math.min(max * 0.75, 8 + d * 0.6) : Math.min(16, d * 0.9);
      gasWaarde = speler.v < doelV ? 1 : 0; if (speler.v > doelV + 3) speler.v -= 30 * dt;
    }
  }
  // snelheid
  if (gasWaarde) speler.v += (speler.v < 0 ? 40 : 22) * dt;
  if (rem) speler.v -= (speler.v > 0 ? 38 : 16) * dt;
  if (!gasWaarde && !rem) speler.v *= 1 - Math.min(1, dt * 0.9);
  if (handrem) speler.v *= 1 - Math.min(1, dt * 1.8);
  speler.v = klem(speler.v, -12, max);
  if (Math.abs(speler.v) < 0.05 && !gasWaarde && !rem) speler.v = 0;
  // sturen
  speler.stuur += (stuur - speler.stuur) * Math.min(1, dt * 10);
  const draai = speler.stuur * 2.1 * klem(speler.v / 9, -1, 1) * (handrem ? 1.6 : 1);
  speler.h += draai * dt;
  // grip: snelheid volgt de neus, met drift
  const fx = Math.sin(speler.h), fz = Math.cos(speler.h);
  const grip = handrem ? 1.4 : 7;
  speler.vx += (fx * speler.v - speler.vx) * Math.min(1, grip * dt);
  speler.vz += (fz * speler.v - speler.vz) * Math.min(1, grip * dt);
  const zij = Math.abs(speler.vx * fz - speler.vz * fx);
  drift = klem((zij - 2.5) / 8, 0, 1);
  const oud = { x: speler.x, z: speler.z };
  speler.x += speler.vx * dt; speler.z += speler.vz * dt;
  const hit = botsUit(speler, 2.2);
  if (hit) {
    const kracht = Math.abs(speler.vx * hit.nx + speler.vz * hit.nz);
    if (kracht > 6) { Geluid.botsing(kracht); vonkenBij(speler.x - hit.nx * 2, speler.z - hit.nz * 2); }
    const vn = speler.vx * hit.nx + speler.vz * hit.nz; if (vn < 0) { speler.vx -= 1.4 * vn * hit.nx; speler.vz -= 1.4 * vn * hit.nz; }
    speler.v *= 0.55;
  }
  // botsen met verkeer en politie
  for (const c of verkeer.concat(politie)) {
    const dx = speler.x - c.x, dz = speler.z - c.z, d = Math.hypot(dx, dz);
    if (d < 4 && d > 0.01) {
      const nx = dx / d, nz = dz / d; speler.x = c.x + nx * 4; speler.z = c.z + nz * 4;
      const kracht = Math.abs(speler.v); if (kracht > 6) { Geluid.botsing(kracht); vonkenBij((speler.x + c.x) / 2, (speler.z + c.z) / 2); if (!c.politie) c.toeter = 0; }
      speler.v *= -0.25; speler.vx = nx * 3; speler.vz = nz * 3;
    }
  }
  if (drift > 0.15 && Math.abs(speler.v) > 8) {
    [-0.95, 0.95].forEach(a => spoor(speler.x - fz * a - fx * 1.6, speler.z + fx * a - fz * 1.6, speler.h));
  }
  speler.mesh.position.set(speler.x, 0, speler.z); speler.mesh.rotation.y = speler.h;
  speler.mesh.rotation.z = -speler.stuur * klem(speler.v / 40, -1, 1) * 0.06;
  speler.wielen.forEach((w, i) => { w.rotation.x += speler.v * dt / 0.45; if (i < 2) w.rotation.y = speler.stuur * 0.4; });
  if (speler.mesh.userData.zl.visible) speler.mesh.userData.zl.material.color.setHex((Math.floor(tijd * 6) % 2) ? 0xff2020 : 0x2060ff);
  return gasWaarde;
}

/* =============================================================
   POLITIE
   ============================================================= */
function maakPolitie() {
  let x, z, n = 0;
  do { const p = plekOpWeg(); x = p.x; z = p.z; n++; } while (n < 40 && (Math.hypot(x - speler.x, z - speler.z) < 90 || Math.hypot(x - speler.x, z - speler.z) > 170));
  const a = maakAuto(0xffffff, "politie");
  const c = { ...a, politie: true, x, z, h: 0, v: 0, pad: [], padTijd: 0 };
  c.mesh.position.set(x, 0, z); politie.push(c);
}
function verwijderPolitie(alles) {
  while (politie.length > (alles ? 0 : Math.min(wanted, 4))) { const c = politie.pop(); scene.remove(c.mesh); }
}
function updatePolitie(dt) {
  const doelAantal = Math.min(wanted, 4);
  if (wanted > 0 && tijd > politieStart) while (politie.length < doelAantal) maakPolitie();
  if (politie.length > doelAantal) verwijderPolitie(false);
  let dichtbij = 999;
  politie.forEach(c => {
    const dx = speler.x - c.x, dz = speler.z - c.z, d = Math.hypot(dx, dz); dichtbij = Math.min(dichtbij, d);
    c.padTijd -= dt;
    if (c.padTijd <= 0) { c.pad = d > 30 ? pad(c, speler) : []; c.padTijd = 0.8; }
    let doel = c.pad[0] || speler; if (c.pad.length && Math.hypot(doel.x - c.x, doel.z - c.z) < 6) { c.pad.shift(); doel = c.pad[0] || speler; }
    const diff = hoekVerschil(Math.atan2(doel.x - c.x, doel.z - c.z), c.h);
    c.h += klem(diff * 3, -2.4, 2.4) * dt;
    const max = 27 + Math.min(wanted, 5);
    const doelV = d < 6 ? 2 : Math.abs(diff) > 0.9 ? 9 : max;
    c.v += klem(doelV - c.v, -40 * dt, 26 * dt);
    c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt;
    if (botsUit(c, 2.2)) c.v *= 0.6;
    politie.forEach(o => { if (o === c) return; const ex = c.x - o.x, ez = c.z - o.z, e = Math.hypot(ex, ez); if (e < 4 && e > 0.01) { c.x = o.x + ex / e * 4; c.z = o.z + ez / e * 4; } });
    c.mesh.position.set(c.x, 0, c.z); c.mesh.rotation.y = c.h;
    c.wielen.forEach(w => w.rotation.x += c.v * dt / 0.45);
    const aan = Math.floor(tijd * 8) % 2;
    c.zwaai.l1.material.color.setHex(aan ? 0xff2020 : 0x550000); c.zwaai.l2.material.color.setHex(aan ? 0x110033 : 0x2060ff);
  });
  // gepakt of ontsnapt?
  if (wanted > 0 && politie.length) {
    if (dichtbij < 6 && Math.abs(speler.v) < 5) { bustTeller += dt; if (bustTeller > 1.5) gepaktDoorPolitie(); }
    else bustTeller = Math.max(0, bustTeller - dt);
    if (dichtbij > 75) { ontsnapTeller += dt; if (ontsnapTeller > 10) { ontsnapTeller = 0; Geluid.ontsnapt(); banner("Ze zijn je kwijt!", "Eén Wanted-ster minder", "#45EDFF", 2200); if (window.Spel) Spel.ontsnapt(); } }
    else ontsnapTeller = 0;
  } else { bustTeller = 0; ontsnapTeller = 0; }
  return politie.length ? klem(1 - dichtbij / 160, 0.15, 1) : 0;
}
function gepaktDoorPolitie() {
  bustTeller = 0; verwijderPolitie(true); Geluid.busted();
  const boete = window.Spel ? Spel.gepakt() : 0;
  banner("BUSTED!", `Je betaalt ${boete} 🪙 boete. Je auto staat bij het politiebureau.`, "#ef4444", 3200);
  speler.x = BUREAU.x; speler.z = BUREAU.z + 4; speler.h = Math.PI / 2; speler.v = speler.vx = speler.vz = 0; zetRoute(null); setTimeout(naarVolgende, 100);
}

/* =============================================================
   MISSIE-ONDERDELEN (winkels, GPS, pijl)
   ============================================================= */
let winkelObj = [];
function huidigeMissie() { return window.Spel ? Spel.missie() : null; }
function zetWinkelborden() {
  const m = huidigeMissie(); if (!m) return;
  const ws = Spel.winkels(m), bz = Spel.bezocht(m);
  winkelObj.forEach(o => {
    const actief = o.wijk === m.wijk;
    o.ring.visible = o.straal.visible = o.label.visible = actief && !bz[o.i];
    const naam = actief ? ws[o.i].n : ["Gesloten", "Te huur", "Binnenkort open"][o.i];
    if (o.naam !== naam) { o.naam = naam; o.bord.material.map.dispose(); o.bord.material.map = maakTekst(naam, "#1E162B", "#ffffff"); o.bord.material.needsUpdate = true; }
  });
}
function bezoekCheck() {
  const m = huidigeMissie(); if (!m) return;
  const bz = Spel.bezocht(m);
  winkelObj.forEach(o => {
    if (o.wijk !== m.wijk || bz[o.i]) return;
    if (Math.hypot(speler.x - o.lot.x, speler.z - o.lot.z) < 5.5) {
      const t = Spel.bezoek(o.i);
      Geluid.bezoek(); banner(Spel.winkels(m)[o.i].n, t, "#" + KLEUR_P[o.i].toString(16).padStart(6, "0"), 3200);
      zetWinkelborden();
      if (Spel.bezocht(m).every(Boolean)) {
        zetRoute(null);
        setTimeout(() => { toast("Alle winkels bezocht! Reken nu uit waar het het goedkoopst is."); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }, 900);
      } else naarVolgende();
    }
  });
  if (garageRing && Math.hypot(speler.x - GARAGE.x, speler.z - GARAGE.z) < 6 && garageCooldown <= 0) {
    garageCooldown = 6; speler.v = 0; speler.vx = speler.vz = 0;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (window.Spel) Spel.garage();
  }
}
function zetRoute(doel, auto) { routeDoel = doel ? { x: doel.x, z: doel.z } : null; route = doel ? pad(speler, doel) : []; autopiloot = !!(doel && auto); routeTijd = 1.5; }
function naarVolgende() {
  const m = huidigeMissie(); if (!m) return;
  const bz = Spel.bezocht(m);
  const open = winkelObj.filter(o => o.wijk === m.wijk && !bz[o.i]).sort((a, b) => Math.hypot(a.lot.x - speler.x, a.lot.z - speler.z) - Math.hypot(b.lot.x - speler.x, b.lot.z - speler.z));
  zetRoute(open.length ? open[0].lot : null, false);
}
function updatePijl() {
  const m = huidigeMissie(); if (!m) { pijl.visible = false; return; }
  const bz = Spel.bezocht(m);
  const open = winkelObj.filter(o => o.wijk === m.wijk && !bz[o.i]);
  if (!open.length) { pijl.visible = false; return; }
  let doel = route.length ? route[0] : null;
  if (!doel) { const o = open.sort((a, b) => Math.hypot(a.lot.x - speler.x, a.lot.z - speler.z) - Math.hypot(b.lot.x - speler.x, b.lot.z - speler.z))[0]; doel = o.lot; }
  pijl.visible = true;
  pijl.position.set(speler.x, 4.2 + Math.sin(tijd * 4) * 0.2, speler.z);
  pijl.rotation.y = Math.atan2(doel.x - speler.x, doel.z - speler.z);
}

/* =============================================================
   MINIKAART, HUD EN THEMA
   ============================================================= */
const mk = H("h3dKaart"), mg = mk.getContext("2d");
function tekenMinikaart() {
  const W = 300, zoom = 2.2, s = grondKaart.width / (2 * HALF);
  mg.save(); mg.clearRect(0, 0, W, W); mg.beginPath(); mg.arc(W / 2, W / 2, W / 2, 0, 7); mg.clip();
  mg.fillStyle = "#2C7DA0"; mg.fillRect(0, 0, W, W);
  mg.translate(W / 2, W / 2); mg.rotate(Math.PI + speler.h); mg.scale(zoom, zoom);
  mg.translate(-speler.x, -speler.z);
  mg.drawImage(grondKaart, -HALF, -HALF, 2 * HALF, 2 * HALF);
  if (route.length) { mg.strokeStyle = "#E924D5"; mg.lineWidth = 3 / zoom * 1.6; mg.beginPath(); mg.moveTo(speler.x, speler.z); route.forEach(p => mg.lineTo(p.x, p.z)); mg.stroke(); }
  const stip = (x, z, kleur, r, tekst) => { mg.fillStyle = kleur; mg.beginPath(); mg.arc(x, z, r / zoom * 2, 0, 7); mg.fill(); mg.strokeStyle = "#fff"; mg.lineWidth = 1.5 / zoom * 2; mg.stroke(); if (tekst) { mg.save(); mg.translate(x, z); mg.rotate(-(Math.PI + speler.h)); mg.fillStyle = "#1E162B"; mg.font = `900 ${10 / zoom * 2}px Montserrat`; mg.textAlign = "center"; mg.textBaseline = "middle"; mg.fillText(tekst, 0, 0.5); mg.restore(); } };
  const m = huidigeMissie();
  if (m) { const bz = Spel.bezocht(m); winkelObj.filter(o => o.wijk === m.wijk).forEach(o => stip(o.lot.x, o.lot.z, bz[o.i] ? "#9ca3af" : "#" + KLEUR_P[o.i].toString(16).padStart(6, "0"), 9, bz[o.i] ? "✓" : "P" + (o.i + 1))); }
  stip(GARAGE.x, GARAGE.z, "#FACC15", 8, "€");
  politie.forEach(c => stip(c.x, c.z, Math.floor(tijd * 6) % 2 ? "#ef4444" : "#3b82f6", 5));
  mg.restore();
  // speler-pijl in het midden
  mg.fillStyle = "#fff"; mg.strokeStyle = "#1E162B"; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(W / 2, W / 2 - 12); mg.lineTo(W / 2 + 8, W / 2 + 9); mg.lineTo(W / 2, W / 2 + 4); mg.lineTo(W / 2 - 8, W / 2 + 9); mg.closePath(); mg.fill(); mg.stroke();
}
function updateHud() {
  H("h3dSnel").innerHTML = `${Math.round(Math.abs(speler.v) * 3.6)} <small>km/u</small>`;
  const w = wanted; H("h3dSter").innerHTML = w ? `<b>${"★".repeat(w)}</b>${"☆".repeat(5 - w)}` : "";
  H("h3dWijk").textContent = "📍 " + THEMA[wijkVan(speler.x, speler.z)].naam;
  tekenMinikaart();
}
const kleurTmp = new THREE.Color();
function updateThema(dt) {
  const t = THEMA[wijkVan(speler.x, speler.z)], f = Math.min(1, dt * 0.8);
  scene.background.lerp(kleurTmp.setHex(t.lucht), f); scene.fog.color.lerp(kleurTmp.setHex(t.mist), f);
  zon.intensity += (t.zon - zon.intensity) * f; hemi.intensity += (t.hemel - hemi.intensity) * f;
  koplamp.intensity += ((t.nacht > 0.5 ? 1.6 : 0) - koplamp.intensity) * f;
  zon.position.set(speler.x + 80, 140, speler.z + 60); zon.target.position.set(speler.x, 0, speler.z);
}
function updateCamera(dt) {
  const fx = Math.sin(speler.h), fz = Math.cos(speler.h);
  let doel, kijk;
  if (camModus === 0) { const ver = 11 + Math.abs(speler.v) * 0.12; doel = new THREE.Vector3(speler.x - fx * ver, 5.2 + Math.abs(speler.v) * 0.05, speler.z - fz * ver); kijk = new THREE.Vector3(speler.x + fx * 5, 1.4, speler.z + fz * 5); }
  else if (camModus === 1) { doel = new THREE.Vector3(speler.x - fx * 0.01, 70, speler.z - fz * 0.01 + 18); kijk = new THREE.Vector3(speler.x, 0, speler.z); }
  else { doel = new THREE.Vector3(speler.x - fx * 4.5, 2.6, speler.z - fz * 4.5); kijk = new THREE.Vector3(speler.x + fx * 10, 1.6, speler.z + fz * 10); }
  camera.position.lerp(doel, Math.min(1, dt * (camModus === 2 ? 14 : 5)));
  camera.lookAt(kijk);
}

/* =============================================================
   INVOER
   ============================================================= */
const TOETS = { ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down", ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", " ": "rem" };
const KNOP = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
function typt() { const a = document.activeElement; return a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.isContentEditable); }
function inSpel() { const s = document.getElementById("schermSpel"); return s && !s.classList.contains("hidden"); }
addEventListener("keydown", e => {
  if (typt() || !inSpel() || document.querySelector(".modal-bg.open")) return;
  Geluid.init();
  if (TOETS[e.key]) { e.preventDefault(); keys[TOETS[e.key]] = true; return; }
  const k = e.key.toLowerCase();
  if (k === "c") wisselCamera(); else if (k === "h") Geluid.toeter(); else if (k === "m") wisselGeluid(); else if (k === "r") wisselRadio(); else if (k === "f") volledig();
});
addEventListener("keyup", e => { if (TOETS[e.key]) keys[TOETS[e.key]] = false; });
addEventListener("blur", () => { keys = {}; });
window.setKey = (k, aan) => { Geluid.init(); if (KNOP[k]) keys[KNOP[k]] = aan; };
function wisselCamera() { camModus = (camModus + 1) % 3; toast(["Camera: achter de auto", "Camera: van bovenaf", "Camera: dichtbij"][camModus], 1400); }
function wisselGeluid() { Geluid.init(); Geluid.zet(!Geluid.aan); H("h3dGeluid").textContent = Geluid.aan ? "🔊" : "🔇"; }
function wisselRadio() { Geluid.init(); Geluid.radioZet(!Geluid.radio); H("h3dRadio").classList.toggle("uit", !Geluid.radio); toast(Geluid.radio ? "📻 Radio Pi FM — de beste beats van Gemini City" : "📻 Radio uit", 1800); }
function volledig() { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (box.requestFullscreen) box.requestFullscreen().catch(() => {}); }
H("h3dCam").onclick = wisselCamera; H("h3dGeluid").onclick = wisselGeluid; H("h3dRadio").onclick = wisselRadio;
H("h3dToeter").onclick = () => { Geluid.init(); Geluid.toeter(); }; H("h3dScherm").onclick = volledig;
H("h3dGeluid").textContent = Geluid.aan ? "🔊" : "🔇";
// tikken of klikken op de stad: GPS naar die plek, de auto rijdt vanzelf
const ray = new THREE.Raycaster(), muis = new THREE.Vector2(), vloer = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
cv.addEventListener("pointerdown", e => {
  Geluid.init(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (!THREE_OK) return;
  const b = cv.getBoundingClientRect(); muis.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
  ray.setFromCamera(muis, camera); const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(vloer, p)) return;
  const m = huidigeMissie(); let doel = { x: klem(p.x, -280, 280), z: klem(p.z, -280, 280) };
  if (m) { const o = winkelObj.find(o => o.wijk === m.wijk && Math.hypot(o.lot.x - p.x, o.lot.z - p.z) < 26); if (o) doel = o.lot; }
  if (Math.hypot(GARAGE.x - p.x, GARAGE.z - p.z) < 20) doel = GARAGE;
  // naar de dichtstbijzijnde weg
  const lx = dichtsteLijn(doel.x), lz = dichtsteLijn(doel.z);
  if (Math.abs(doel.x - lx) > 8 && Math.abs(doel.z - lz) > 8) { if (Math.abs(doel.x - lx) < Math.abs(doel.z - lz)) doel = { x: lx, z: doel.z }; else doel = { x: doel.x, z: lz }; }
  zetRoute(doel, true); toast("📍 GPS: de auto rijdt erheen. Stuur zelf om over te nemen.", 1800);
});

/* =============================================================
   HOOFDLUS
   ============================================================= */
let lusLoopt = false, frame = 0;
function lus(nu) {
  if (!inSpel()) { lusLoopt = false; Geluid.update(0, 0, 0, 0, false); return; }
  requestAnimationFrame(lus);
  const dt = Math.min(0.05, (nu - laatste) / 1000 || 0.016); laatste = nu;
  pauze = typt() || !!document.querySelector(".modal-bg.open") || document.hidden;
  H("h3dPauze").style.display = pauze ? "block" : "none";
  let gas = 0, sirene = 0;
  if (!pauze) {
    tijd += dt; garageCooldown -= dt;
    gas = updateSpeler(dt);
    updateVerkeer(dt); updateMensen(dt); updateMuntjes(dt); updateVonken(dt);
    sirene = updatePolitie(dt);
    bezoekCheck(); updatePijl();
    winkelObj.forEach(o => { o.ring.rotation.z += dt; o.straal.material.opacity = 0.14 + Math.sin(tijd * 3) * 0.05; });
    if (garageRing) garageRing.rotation.z -= dt;
  }
  updateThema(dt); updateCamera(dt);
  if (++frame % 2 === 0) updateHud();
  Geluid.update(pauze ? 0 : speler.v, gas, sirene, pauze ? 0 : drift * Math.min(1, Math.abs(speler.v) / 10), !pauze);
  renderer.render(scene, camera);
}
function grootte() {
  if (!renderer) return;
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener("resize", grootte); document.addEventListener("fullscreenchange", () => setTimeout(grootte, 50));

/* =============================================================
   OPBOUW
   ============================================================= */
function bouw() {
  try {
    if (!window.THREE) throw new Error("geen three.js");
    renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" });
  } catch (e) { THREE_OK = false; H("h3dGeen").style.display = "flex"; return; }
  THREE_OK = true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  scene = new THREE.Scene(); scene.background = new THREE.Color(THEMA[0].lucht); scene.fog = new THREE.Fog(THEMA[0].mist, 90, 360);
  camera = new THREE.PerspectiveCamera(62, 4 / 3, 0.5, 900);
  hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 0.75); scene.add(hemi);
  zon = new THREE.DirectionalLight(0xfff1dd, 1.0); scene.add(zon); scene.add(zon.target);
  materialen(); bouwKaart();
  BLOKKEN.forEach(bx => BLOKKEN.forEach(bz => bouwBlok(bx, bz)));
  voegSamen();
  [0, 1, 2, 3].forEach(w => winkelLots(w).forEach((lot, i) => winkelObj.push(winkelGebouw(lot, w, i))));
  speciaalGebouw(GARAGE, "SPUIT & WIS", 0x3d3d3d, "#F59E0B");
  speciaalGebouw(BUREAU, "POLITIE", 0x1b2a4a, "#2563eb");
  garageRing = new THREE.Mesh(new THREE.TorusGeometry(5, 0.45, 8, 32), new THREE.MeshBasicMaterial({ color: 0xFACC15 }));
  garageRing.rotation.x = -Math.PI / 2; garageRing.position.set(GARAGE.x, 0.3, GARAGE.z); scene.add(garageRing);
  const a = maakAuto(0xf1f5f9, "speler"); speler.mesh = a.mesh; speler.wielen = a.wielen;
  koplamp = new THREE.SpotLight(0xfff2cc, 0, 60, 0.6, 0.5, 1); koplamp.position.set(0, 1.2, 2.3); koplamp.target.position.set(0, 0, 14);
  speler.mesh.add(koplamp); speler.mesh.add(koplamp.target);
  const pg = new THREE.ConeGeometry(0.9, 2.2, 4); pg.rotateX(Math.PI / 2);
  pijl = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0xE924D5 })); scene.add(pijl);
  maakVerkeer(22); maakMensen(46); maakMuntjes(24); maakEffecten();
  grootte();
}

/* =============================================================
   VERBINDING MET gta.js
   ============================================================= */
window.Stad = {
  start() {
    if (!renderer && THREE_OK !== "bezig") { THREE_OK = "bezig"; bouw(); }
    if (!THREE_OK) return;
    Geluid.init(); stelAutoIn(); grootte();
    if (!lusLoopt) { lusLoopt = true; laatste = performance.now(); requestAnimationFrame(lus); }
  },
  nieuweMissie() {
    if (!THREE_OK || !renderer) return;
    const m = huidigeMissie(); if (!m) return;
    if (wijkVan(speler.x, speler.z) !== m.wijk || laatsteWijk === -1) {
      const s = startVan(m.wijk); speler.x = s.x; speler.z = s.z; speler.h = s.h; speler.v = speler.vx = speler.vz = 0;
      camera.position.set(speler.x - Math.sin(speler.h) * 12, 6, speler.z - Math.cos(speler.h) * 12);
    }
    laatsteWijk = m.wijk; zetRoute(null);
    zetWinkelborden(); naarVolgende();
  },
  route(i) {
    const m = huidigeMissie(); if (!m) return;
    if (!THREE_OK) { Spel.bezoek(i); return; }
    const o = winkelObj.find(o => o.wijk === m.wijk && o.i === i); if (!o) return;
    zetRoute(o.lot, true); toast("📍 GPS: de auto rijdt naar " + Spel.winkels(m)[i].n, 1800);
  },
  alarm(aantal) {
    wanted = aantal; Geluid.alarm();
    if (!THREE_OK) return;
    politieStart = tijd + 3; ontsnapTeller = 0;
    toast("🚨 Foute deal! De politie zoekt je. Rijd weg, of ga naar SPUIT & WIS (€ op de kaart).", 3500);
  },
  zetWanted(aantal) { wanted = aantal; if (wanted === 0 && THREE_OK) verwijderPolitie(true); },
  geslaagd(munt) { Geluid.geslaagd(); banner("MISSIE GESLAAGD!", `+${munt} 🪙`, "#FACC15", 3000); },
  autoBijwerken() { if (THREE_OK && speler.mesh) stelAutoIn(); },
  loslaten() { keys = {}; },
  get werkt() { return !!THREE_OK; },
  get info() { return { politie: politie.length, verkeer: verkeer.length, mensen: mensen.length, x: speler.x, z: speler.z, v: speler.v, wanted, route: route.length, auto: autopiloot, objecten: scene ? scene.children.length : 0 }; }
};
})();
