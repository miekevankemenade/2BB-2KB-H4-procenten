/* =============================================================
   GEMINI CITY 3D — de stad, de auto's en samen spelen.
   Werkt samen met gta.js via window.Spel en window.Stad.
   Geen wapens, geen aanrijdingen: voetgangers springen opzij.
   Samen spelen: Supabase brengt de laptops van één klas met elkaar
   in contact; posities gaan daarna rechtstreeks (WebRTC) van laptop
   naar laptop, zodat het gratis Supabase-plan genoeg is.
   ============================================================= */
(function () {
"use strict";

/* ---------------- kaart ---------------- */
const SP = 70, HALF = 300;
const LIJNEN = []; for (let k = -4; k <= 4; k++) LIJNEN.push(k * SP);
const BLOKKEN = []; for (let i = 0; i < 8; i++) BLOKKEN.push(-245 + SP * i);
const KWADRANT = [[-1, -1], [1, -1], [1, 1], [-1, 1]];                 // Centrum NW · Haven NO · Boulevard ZO · VIP ZW
const wijkVan = (x, z) => x < 0 ? (z < 0 ? 0 : 3) : (z < 0 ? 1 : 2);
const winkelLots = w => { const [sx, sz] = KWADRANT[w]; return [[175, 175], [105, 245], [245, 105]].map(([a, b]) => ({ bx: sx * a, bz: sz * b, x: sx * a, z: sz * b + 35 })); };
const startVan = w => { const [sx, sz] = KWADRANT[w]; return { x: sx * 140 + (sx < 0 ? 4 : -4), z: sz * 140, h: sz < 0 ? Math.PI : 0 }; };
const GARAGE = { bx: 35, bz: -35, x: 35, z: 0 };
const BUREAU = { bx: -35, bz: 35, x: -35, z: 70 };
/* GTA-kleuren: goud = missie, blauw, groen = geld, paars = GPS-route */
const KLEUR_P = [0xF0C000, 0x3FA9F5, 0x6FCF4B];
const hexCss = n => "#" + n.toString(16).padStart(6, "0");

const THEMA = [
  { naam: "Centrum", top: 0x2f6fc4, hor: 0xbfdcf2, bodem: 0x8aa3b5, mist: 0xbcd6ea, zon: [0.45, 0.75, 0.35], zonKl: 0xfff0d8, zonI: 1.35, hemi: 0.35, nacht: 0, sterren: 0, bloot: 1.0 },
  { naam: "Havenkwartier", top: 0x5f7896, hor: 0xb7c5d2, bodem: 0x7d8b97, mist: 0xaebccb, zon: [-0.3, 0.6, 0.55], zonKl: 0xe8eef5, zonI: 0.95, hemi: 0.45, nacht: 0.1, sterren: 0, bloot: 1.0 },
  { naam: "Boulevard", top: 0x34407e, hor: 0xffa565, bodem: 0x8a6a5a, mist: 0xf2a77a, zon: [-0.85, 0.16, 0.3], zonKl: 0xffa055, zonI: 1.25, hemi: 0.3, nacht: 0.35, sterren: 0.15, bloot: 1.05 },
  { naam: "VIP-District", top: 0x05030d, hor: 0x2b1450, bodem: 0x0c0818, mist: 0x1d0f36, zon: [0.3, 0.55, -0.6], zonKl: 0x8ea2ff, zonI: 0.22, hemi: 0.1, nacht: 1, sterren: 1, bloot: 1.0 }
];

/* ---------------- toestand ---------------- */
let THREE_OK = false, renderer, scene, camera, hemi, zon, water, koplamp, lucht, sterren, pmrem, envDoel = null, envScene;
let grondKaart;
const OBST = [];
const speler = { x: 0, z: 0, y: 0, h: 0, v: 0, vx: 0, vz: 0, mesh: null, wielen: [], stuur: 0, rem: 0, verf: null, extra: null };
let keys = {}, camModus = 0, pauze = false, laatste = 0, tijd = 0, pauzeVorige = null;
let route = [], autopiloot = false, routeDoel = null, routeTijd = 0;
const REGELS = Object.assign({ assen: false, straf: false, aanrijden: false, autoMarker: false }, (window.APP_CONFIG && window.APP_CONFIG.REGELS) || {});
const verkeer = [], mensen = [], politie = [], patrouilles = [], muntjes = [], sporen = [], vonken = [];
let garageRing = null, pijl = null, winkelObj = [];
let wanted = 0, bustTeller = 0, ontsnapTeller = 0, politieStart = 0;
let garageCooldown = 0, laatsteWijk = -1, drift = 0, envWijk = -1, envTimer = 0;
let rnd = mulberry(20261209);
const box = document.querySelector(".canvas-box"), cv = document.getElementById("stadCanvas");
let HOOG = true;
try { HOOG = localStorage.getItem("gta-kwaliteit") !== "laag"; } catch (e) {}

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const kies = arr => arr[Math.floor(rnd() * arr.length)];
const tussen = (a, b) => a + rnd() * (b - a);
const klem = (x, a, b) => Math.max(a, Math.min(b, x));
const hoekVerschil = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const LIN = hex => new THREE.Color(hex).convertSRGBToLinear();

/* =============================================================
   HUD in GTA-stijl
   ============================================================= */
const css = document.createElement("style");
css.textContent = `
.stad-wrap{position:relative;line-height:0}
canvas#stadCanvas{aspect-ratio:4/3!important;cursor:pointer}
.canvas-box:fullscreen{display:flex;flex-direction:column;border:0;border-radius:0;background:#000}
.canvas-box:fullscreen .stad-wrap{flex:1;min-height:0}
.canvas-box:fullscreen canvas#stadCanvas{height:100%;aspect-ratio:auto!important}
.h3d{position:absolute;pointer-events:none;line-height:1.25;font-family:'Oswald','Arial Narrow',sans-serif;color:#fff;text-shadow:0 0 3px #000,0 2px 2px #000}
.h3d-wijk{right:12px;bottom:44px;font-weight:700;font-size:clamp(12px,2.1vw,17px);letter-spacing:1px;text-transform:uppercase;text-align:right}
.h3d-geld{top:10px;right:12px;text-align:right;font-family:'Anton','Oswald',sans-serif;font-size:clamp(18px,3.2vw,30px);color:#72CC72;letter-spacing:1px}
.h3d-ster{top:calc(10px + clamp(22px,3.8vw,36px));right:12px;font-size:clamp(15px,2.6vw,24px);letter-spacing:3px}
.h3d-ster b{color:#fff}.h3d-ster i{font-style:normal;color:rgba(255,255,255,.25)}
.h3d-energie{top:calc(14px + clamp(22px,3.8vw,36px) + clamp(18px,3vw,28px));right:12px;display:flex;align-items:center;gap:6px;font-size:clamp(13px,2vw,17px)}
.h3d-energie .e-balk{width:clamp(70px,12vw,120px);height:10px;background:rgba(0,0,0,.65);border:1px solid rgba(255,255,255,.5);border-radius:2px;overflow:hidden}
.h3d-energie .e-balk i{display:block;height:100%;width:100%;background:#3FA9F5;transition:width .3s}
.h3d-energie.laag .e-balk i{background:#e2342a}.h3d-energie.laag{animation:knipper 1s infinite}
@keyframes knipper{50%{opacity:.4}}
.h3d-snel{right:12px;bottom:12px;font-family:'Anton','Oswald',sans-serif;font-size:clamp(17px,3vw,26px)}
.h3d-snel small{font-family:'Oswald',sans-serif;font-size:.55em;opacity:.85}
.h3d-kaart{left:10px;bottom:10px;width:clamp(170px,36%,300px);aspect-ratio:1;border-radius:6px;border:3px solid rgba(0,0,0,.85);box-shadow:0 4px 14px rgba(0,0,0,.6);background:#222;pointer-events:auto;cursor:zoom-in}
.h3d-straf{display:none;position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);background:rgba(120,0,0,.86);border:3px solid #ff4d4d;border-radius:6px;padding:12px 22px;text-align:center;color:#fff;pointer-events:none;text-shadow:none;min-width:240px}
.h3d-straf b{display:block;font-family:'Anton','Oswald',sans-serif;font-weight:400;font-size:clamp(26px,5vw,46px);letter-spacing:2px;line-height:1.05}
.h3d-straf span{display:block;font-family:'Oswald',sans-serif;font-size:clamp(14px,2.2vw,19px);margin-top:4px}
.h3d-straf i{display:block;font-style:normal;font-size:12px;opacity:.85;margin-top:2px}
.h3d-sirene{position:absolute;inset:0;pointer-events:none}
.h3d-sirene.rood{box-shadow:inset 0 0 60px 12px rgba(255,30,30,.55)}
.h3d-sirene.blauw{box-shadow:inset 0 0 60px 12px rgba(40,100,255,.55)}
canvas#stadCanvas{filter:saturate(1.18) contrast(1.07)}
.h3d-vignet{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 55%,transparent 52%,rgba(0,0,0,.42) 100%);transition:opacity .3s}
.h3d-vignet.snel{-webkit-backdrop-filter:blur(2.5px);backdrop-filter:blur(2.5px);-webkit-mask-image:radial-gradient(ellipse at 50% 55%,transparent 45%,#000 85%);mask-image:radial-gradient(ellipse at 50% 55%,transparent 45%,#000 85%);background:radial-gradient(ellipse at 50% 55%,transparent 40%,rgba(0,0,0,.35) 100%)}
.h3d-flits{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
.h3d-flits.aan{animation:flitsAan .5s ease-out}
@keyframes flitsAan{0%{opacity:.85}100%{opacity:0}}
.h3d-nav{top:10px;left:50%;transform:translateX(-50%);display:none;align-items:center;gap:10px;background:rgba(0,0,0,.78);border-left:5px solid #A35EC9;padding:6px 14px 6px 10px;border-radius:3px;text-shadow:none;max-width:44%}
.h3d-nav .pijl{font-size:clamp(26px,4.5vw,42px);line-height:1;color:#fff;font-family:Arial,sans-serif;font-weight:700}
.h3d-nav .wat{font-family:'Oswald',sans-serif;font-size:clamp(13px,2.1vw,19px);font-weight:600;line-height:1.15}
.h3d-nav .waar{display:block;font-size:.72em;font-weight:400;color:#d8c3ee}
.h3d-nav.om{border-left-color:#e2342a}.h3d-nav.aan{display:flex}
#modalStadkaart .modal{max-width:680px;padding:14px}
#modalStadkaart .modal{max-width:min(96vw,1100px)}
.kaart-flex{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start}
.kaart-flex #grootKaart{flex:1 1 520px;min-width:0;max-width:min(100%,76vh)}
.kaart-plekken{flex:0 1 230px;font-family:'Oswald',sans-serif;color:#F0C000}
#kaartPlekLijst{display:flex;flex-direction:column;gap:4px;margin-top:6px;max-height:70vh;overflow:auto}
#kaartPlekLijst button{text-align:left;background:#16161a;color:#fff;border:1px solid #3a3a42;border-left:5px solid var(--k);border-radius:4px;padding:6px 8px;font:600 14px Oswald,'Arial Narrow',sans-serif;cursor:pointer}
#kaartPlekLijst button:hover{background:#26262c}
#grootKaart{width:100%;height:auto;aspect-ratio:1;display:block;border-radius:4px;cursor:crosshair;background:#3b6f8f}
.kaart-leg{display:flex;flex-wrap:wrap;gap:6px 14px;font-family:'Oswald',sans-serif;font-size:13px;color:#ddd;margin-top:8px}
.kaart-leg i{display:inline-block;width:11px;height:11px;border-radius:50%;margin-right:4px;vertical-align:-1px;border:1px solid #000}
.h3d-banner{left:0;right:0;top:30%;text-align:center;font-family:'Anton','Oswald',sans-serif;font-size:clamp(28px,6.5vw,60px);letter-spacing:2px;text-transform:uppercase;opacity:0;transition:opacity .3s, transform .3s;transform:scale(1.15);text-shadow:0 0 4px #000,0 3px 0 #000}
.h3d-banner.aan{opacity:1;transform:scale(1)}
.h3d-banner small{display:block;font-family:'Oswald',sans-serif;font-size:.36em;letter-spacing:1px;text-transform:none;color:#fff;margin-top:6px}
.h3d-klik{display:block;font-style:normal;font-size:.85em;color:#F0C000;opacity:.85}
.h3d-missie{pointer-events:auto;cursor:pointer;left:10px;top:10px;max-width:27%;background:rgba(0,0,0,.72);border-left:4px solid #F0C000;padding:5px 9px;border-radius:3px;font-family:'Oswald',sans-serif;font-size:clamp(10px,1.6vw,13px);text-shadow:none;line-height:1.3}
.h3d-missie b{color:#F0C000;font-weight:600;display:block}
.h3d-toast{left:10px;top:clamp(54px,9vw,70px);max-width:58%;background:rgba(0,0,0,.72);padding:8px 12px;border-radius:3px;font-family:'Oswald',sans-serif;font-weight:500;font-size:clamp(11px,1.7vw,14px);text-shadow:none;opacity:0;transition:opacity .3s;line-height:1.35}
.h3d-toast.aan{opacity:1}
.h3d-pauze{pointer-events:auto;cursor:pointer;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(0,0,0,.78);padding:12px 18px;border-radius:3px;font-family:'Oswald',sans-serif;text-shadow:none;display:none;text-align:center;letter-spacing:.5px}
.h3d-pauze b{font-family:'Anton',sans-serif;font-size:1.4em;letter-spacing:2px;font-weight:400}
.h3d-knoppen{position:absolute;bottom:10px;left:50%;transform:translateX(-50%);max-width:46%;display:flex;flex-wrap:wrap;justify-content:center;gap:5px;pointer-events:auto;line-height:1}
.h3d-knoppen button{width:32px;height:32px;border-radius:4px;background:rgba(0,0,0,.6);color:#fff;font-size:15px;border:1px solid rgba(255,255,255,.25);padding:0}
.h3d-knoppen #h3dOpdracht{background:rgba(240,192,0,.92);border-color:#F0C000}
.h3d-knoppen #h3dTank{background:rgba(63,169,245,.85);border-color:#3FA9F5}
.h3d-knoppen button.uit{opacity:.45}
.h3d-knoppen button.k-txt{font-family:'Oswald',sans-serif;font-size:11px;font-weight:700}
.h3d-samen{left:10px;bottom:calc(clamp(170px,36%,300px) + 18px);font-family:'Oswald',sans-serif;font-size:clamp(11px,1.6vw,13px);background:rgba(0,0,0,.6);padding:4px 8px;border-radius:3px;text-shadow:none}
.h3d-bord{position:absolute;left:10px;top:10px;min-width:200px;max-width:60%;max-height:70%;overflow:auto;background:rgba(0,0,0,.82);border-radius:3px;padding:10px 12px;font-family:'Oswald',sans-serif;color:#fff;display:none;pointer-events:auto;line-height:1.35}
.h3d-bord h4{font-family:'Anton',sans-serif;font-weight:400;letter-spacing:2px;font-size:18px;margin-bottom:6px;color:#F0C000}
.h3d-bord table{width:100%;border-collapse:collapse;font-size:13px}.h3d-bord td{padding:3px 4px;border-top:1px solid rgba(255,255,255,.12)}
.h3d-bord tr.ik td{color:#72CC72;font-weight:700}
.h3d-geen{position:absolute;inset:0;display:none;align-items:center;justify-content:center;text-align:center;padding:20px;background:#111;color:#fff;font-family:'Oswald',sans-serif;line-height:1.5}
.winkel-item .gps{margin-left:6px;font-size:.72rem;padding:3px 8px;border-radius:3px;background:#A35EC9;color:#fff;border:0;font-weight:700;cursor:pointer}
`;
document.head.appendChild(css);
const hudHtml = `
<div class="h3d h3d-geld" id="h3dGeld">🪙 0</div>
<div class="h3d h3d-ster" id="h3dSter"></div>
<div class="h3d h3d-energie" id="h3dEnergie"><span>⚡</span><div class="e-balk"><i id="h3dEBalk"></i></div></div>
<div class="h3d h3d-wijk" id="h3dWijk"></div>
<div class="h3d h3d-snel" id="h3dSnel">0 <small>KM/U</small></div>
<canvas class="h3d h3d-kaart" id="h3dKaart" width="440" height="440" title="Klik voor de grote kaart (K)"></canvas>
<div class="h3d h3d-nav" id="h3dNav"><span class="pijl" id="h3dNavPijl">⬆</span><span class="wat" id="h3dNavWat"></span></div>
<div class="h3d h3d-samen" id="h3dSamen" style="display:none"></div>
<div class="h3d h3d-missie" id="h3dMissie"></div>
<div class="h3d-flits" id="h3dFlits"></div>
<div class="h3d-sirene" id="h3dSirene" style="display:none"></div>
<div class="h3d-straf" id="h3dStraf"></div>
<div class="h3d h3d-banner" id="h3dBanner"></div>
<div class="h3d h3d-toast" id="h3dToast"></div>
<div class="h3d-bord" id="h3dBord"></div>
<div class="h3d h3d-pauze" id="h3dPauze"><b>PAUZE</b><br>Je bent aan het rekenen. Klik op de stad om verder te rijden.</div>
<div class="h3d-knoppen">
  <button type="button" id="h3dGeluid" title="Geluid aan/uit (M)">🔊</button>
  <button type="button" id="h3dRadio" title="Radio aan/uit (R)" class="uit">📻</button>
  <button type="button" id="h3dCam" title="Andere camera (C)">🎥</button>
  <button type="button" id="h3dToeter" title="Toeter (H)">📯</button>
  <button type="button" id="h3dNitro" title="Nitro! (Shift)" style="display:none">🔥</button>
  <button type="button" id="h3dPijlKnop" title="Pijltje boven je auto aan/uit (P)">🧭</button>
  <button type="button" id="h3dLopen" title="Uitstappen (U)">🚶</button>
  <button type="button" id="h3dRijstijl" title="Makkelijk rijden / PRO">🙂</button>
  <button type="button" id="h3dMini" title="Mini-game: extra energie">🎮</button>
  <button type="button" id="h3dWerk" title="Werkplaats: pas je auto aan met je munten">🔧</button>
  <button type="button" id="h3dTank" title="Opladen: maak een vraag (E)">⚡</button>
  <button type="button" id="h3dWheelie" title="Wheelie (Ctrl of Z ingedrukt houden)" style="display:none">🏍️</button>
  <button type="button" id="h3dBlaas" title="Wegblazer (G): blaas iedereen bij je weg">💨</button>
  <button type="button" id="h3dToetsKnop" title="Alle toetsen (T)">⌨️</button>
  <button type="button" id="h3dOpdracht" title="Waar is mijn opdracht? (O)">🎯</button>
  <button type="button" id="h3dKaartKnop" title="Grote kaart (K)">🗺️</button>
  <button type="button" id="h3dKlas" title="Wie rijdt er mee? (Tab)">👥</button>
  <button type="button" id="h3dKwal" title="Beeldkwaliteit (Q)" class="k-txt">HOOG</button>
  <button type="button" id="h3dScherm" title="Volledig scherm (F)">⛶</button>
</div>
<div class="h3d-geen" id="h3dGeen">De 3D-stad werkt niet op deze computer.<br>Gebruik de knoppen 📍 GPS bij de winkels: dan ben je er meteen.</div>`;
const wrap = document.createElement("div"); wrap.className = "stad-wrap"; cv.before(wrap); wrap.appendChild(cv);
cv.insertAdjacentHTML("afterend", hudHtml);
cv.insertAdjacentHTML("afterend", '<div class="h3d-vignet" id="h3dVignet"></div>');   // direct na de stad, onder de knoppen en teksten
const H = id => document.getElementById(id);
let toastTimer = 0, bannerTimer = 0;
function toast(t, ms = 2800) { const e = H("h3dToast"); e.textContent = t; e.classList.add("aan"); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove("aan"), ms); }
function banner(t, sub, kleur, ms = 2800) {
  const e = H("h3dBanner"); e.innerHTML = t + (sub ? `<small>${sub}</small>` : ""); e.style.color = kleur || "#F0C000";
  e.classList.add("aan"); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => e.classList.remove("aan"), ms);
}

/* =============================================================
   GELUID (zelf gemaakt met WebAudio)
   ============================================================= */
const Geluid = (() => {
  let ac = null, radioBus = null, master, motor, motor2, motorGain, motorFilter, sirOsc, sirGain, gierGain, ruis;
  let aan = true, radioAan = false, volgendeTel = 0, tel = 0, zender = "pi", motorKeer = 1, motorVol = 1;
  /* radiozenders: tempo, baslijn, melodie en klankkleur */
  const ZENDERS = {
    pi: { naam: "Pi FM — beats", bpm: 118, bas: [55, 55, 65.4, 55, 73.4, 55, 65.4, 49], mel: [392, 440, 523, 587], golf: "square", kick: 1, hat: 1 },
    rock: { naam: "Rock FM", bpm: 140, bas: [82.4, 82.4, 98, 82.4, 110, 98, 82.4, 73.4], mel: [330, 392, 440, 494], golf: "sawtooth", kick: 1.3, hat: 1.4 },
    chill: { naam: "Chill FM", bpm: 84, bas: [65.4, 65.4, 73.4, 82.4, 65.4, 65.4, 98, 87.3], mel: [523, 659, 784, 659], golf: "sine", kick: 0.6, hat: 0.4 },
    disco: { naam: "Disco FM", bpm: 124, bas: [65.4, 131, 65.4, 131, 73.4, 147, 73.4, 147], mel: [523, 659, 784, 880], golf: "sawtooth", kick: 1.3, hat: 1.5 },
    retro: { naam: "8-bit FM", bpm: 150, bas: [110, 110, 131, 147, 110, 110, 165, 147], mel: [659, 784, 880, 1047], golf: "square", kick: 0.8, hat: 1 }
  };
  try { aan = localStorage.getItem("gta-geluid") !== "uit"; } catch (e) {}
  function init() {
    if (ac || !(window.AudioContext || window.webkitAudioContext)) return;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ac.createGain(); master.gain.value = aan ? 0.6 : 0; master.connect(ac.destination);
    radioBus = ac.createGain(); radioBus.gain.value = 1.6; radioBus.connect(master);
    if (ac.state === "suspended") ac.resume().catch(() => {});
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
  function toon(freq, duur, type = "square", vol = 0.15, start = 0, glijNaar, uit) {
    if (!ac) return; const t = ac.currentTime + Math.max(0, start), o = ac.createOscillator(), gg = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (glijNaar) o.frequency.exponentialRampToValueAtTime(glijNaar, t + duur);
    gg.gain.setValueAtTime(Math.max(0.0011, vol), t); gg.gain.exponentialRampToValueAtTime(0.001, t + duur); o.connect(gg); gg.connect(uit || master); o.start(t); o.stop(t + duur + 0.05);
  }
  function knal(vol = 0.5, duur = 0.3, freq = 900, start = 0, uit) {
    if (!ac) return; const t = ac.currentTime + Math.max(0, start), s = ac.createBufferSource(), f = ac.createBiquadFilter(), gg = ac.createGain();
    s.buffer = ruis; f.type = "lowpass"; f.frequency.value = freq; gg.gain.setValueAtTime(vol, t); gg.gain.exponentialRampToValueAtTime(0.001, t + duur);
    s.connect(f); f.connect(gg); gg.connect(uit || master); s.start(t); s.stop(t + duur + 0.05);
  }
  /* geluid aanzetten bij de eerste klik of toets (browsers starten het geluid pas na een klik) */
  ["pointerdown", "keydown", "touchstart"].forEach(ev => addEventListener(ev, () => { if (ac && ac.state === "suspended") ac.resume().catch(() => {}); }, { passive: true }));
  return {
    init, toon, knal, get aan() { return aan; }, get radio() { return radioAan; },
    zet(a) { aan = a; try { localStorage.setItem("gta-geluid", a ? "aan" : "uit"); } catch (e) {} if (master) master.gain.value = a ? 0.6 : 0; },
    radioZet(a) { radioAan = a; if (ac) volgendeTel = ac.currentTime + 0.05; },
    update(snel, gas, sirene, gier, actief) {
      if (!ac) return; const t = ac.currentTime;
      motor.frequency.setTargetAtTime((40 + Math.abs(snel) * 3.2) * motorKeer, t, 0.08); motor2.frequency.setTargetAtTime((20 + Math.abs(snel) * 1.6) * motorKeer, t, 0.08);
      motorFilter.frequency.setTargetAtTime(350 + Math.abs(snel) * 25 + gas * 300, t, 0.1);
      motorGain.gain.setTargetAtTime(actief ? (0.05 + gas * 0.05 + Math.abs(snel) * 0.0015) * motorVol : 0, t, 0.1);
      sirGain.gain.setTargetAtTime(actief ? sirene * 0.07 : 0, t, 0.15);
      sirOsc.frequency.setValueAtTime((Math.floor(t * 2) % 2) ? 920 : 660, t);
      gierGain.gain.setTargetAtTime(actief ? gier * 0.12 : 0, t, 0.05);
      if (radioAan) {                                                   // de radio speelt ook door als het spel even pauzeert
        if (ac.state === "suspended") ac.resume().catch(() => {});
        radioBus.gain.setTargetAtTime(actief ? 1.6 : 0.9, t, 0.2);
        const Z = ZENDERS[zender], stap = 60 / Z.bpm / 2, bas = Z.bas;
        while (volgendeTel < t + 0.2) {
          const s = volgendeTel - t, n = tel % 16;
          const R = radioBus;
          if (n % 4 === 0) toon(120, 0.2, "sine", 0.45 * Z.kick, s, 45, R);
          if (n % 2 === 1) knal(0.06 * Z.hat, 0.04, 9000, s, R);
          if (n % 8 === 4) knal(0.22 * Z.kick, 0.14, 2500, s, R);
          if (n % 2 === 0) toon(bas[(tel >> 1) % 8], stap * 1.8, Z.golf, Z.golf === "sine" ? 0.16 : 0.07, s, null, R);
          if (n % 2 === 0) toon(bas[(tel >> 1) % 8] * 2, stap * 1.6, "sawtooth", 0.025, s, null, R);
          const mel = Z.mel[((tel >> 2) + (tel >> 4)) % 4] * ((tel >> 5) % 2 ? 1.5 : 1);
          if (n === 0 || n === 3 || n === 6 || n === 10 || n === 12) toon(mel, zender === "chill" ? 0.45 : 0.18, "triangle", 0.11, s, null, R);
          volgendeTel += stap; tel++;
        }
      } else volgendeTel = t + 0.05;
    },
    toeter(vol = 1, soort) {
      if (soort === "cucaracha") [392, 392, 392, 523, 659, 392, 392, 392, 523, 659].forEach((f, i) => toon(f, 0.11, "square", 0.1 * vol, [0, .12, .24, .36, .6, .9, 1.02, 1.14, 1.26, 1.5][i]));
      else if (soort === "trein") { toon(311, 0.9, "sawtooth", 0.09 * vol); toon(370, 0.9, "sawtooth", 0.08 * vol); toon(466, 0.9, "sawtooth", 0.06 * vol); }
      else if (soort === "eend") [0, 0.22].forEach(s => toon(620, 0.16, "sawtooth", 0.12 * vol, s, 380));
      else if (soort === "fanfare") [523, 659, 784, 1047, 784, 1047].forEach((f, i) => toon(f, 0.14, "triangle", 0.12 * vol, i * 0.13));
      else { toon(392, 0.35, "square", 0.12 * vol); toon(494, 0.35, "square", 0.09 * vol); }
    },
    zender(z) { zender = ZENDERS[z] ? z : "pi"; },
    get zenderNaam() { return ZENDERS[zender].naam; },
    motorSoort(s) {
      const M = { normaal: [1, 1, "sawtooth", "square"], stoer: [0.75, 1.5, "sawtooth", "square"], zwaar: [0.6, 1.2, "sawtooth", "square"], v8: [0.55, 1.9, "sawtooth", "sawtooth"],
        race: [1.45, 1.4, "sawtooth", "sawtooth"], elektrisch: [3.2, 0.7, "sine", "triangle"], brommer: [2.1, 1.1, "square", "square"], truck: [0.45, 2, "square", "sawtooth"] }[s] || [1, 1, "sawtooth", "square"];
      motorKeer = M[0]; motorVol = M[1]; if (motor) { motor.type = M[2]; motor2.type = M[3]; }
    },
    nitro() { knal(0.5, 0.6, 3000); toon(200, 0.6, "sawtooth", 0.1, 0, 900); },
    munt() { toon(988, 0.08, "square", 0.1); toon(1319, 0.25, "square", 0.1, 0.08); },
    botsing(kracht) { knal(Math.min(0.9, kracht / 25), 0.35, 700); },
    he() { toon(700, 0.12, "triangle", 0.12, 0, 1100); },
    bezoek() { toon(660, 0.1, "sine", 0.18); toon(880, 0.2, "sine", 0.18, 0.1); },
    geslaagd() { [523, 659, 784, 1047].forEach((f, i) => toon(f, i === 3 ? 0.6 : 0.16, "square", 0.12, i * 0.13)); [262, 330, 392, 523].forEach((f, i) => toon(f, 0.5, "triangle", 0.08, i * 0.13)); },
    alarm() { [0, 0.3, 0.6].forEach(s => { toon(880, 0.15, "square", 0.1, s); toon(660, 0.15, "square", 0.1, s + 0.15); }); },
    busted() { [440, 392, 330, 262].forEach((f, i) => toon(f, 0.3, "sawtooth", 0.1, i * 0.22)); },
    ontsnapt() { [392, 523, 659].forEach((f, i) => toon(f, 0.2, "triangle", 0.12, i * 0.1)); },
    pling() { toon(1046, 0.12, "sine", 0.12); toon(1568, 0.2, "sine", 0.1, 0.1); }
  };
})();

/* =============================================================
   TEXTUREN (allemaal getekend, geen bestanden nodig)
   ============================================================= */
function doek(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; }
function tex(c, kleur = true, herhaal = true) {
  const t = new THREE.CanvasTexture(c); if (kleur) t.encoding = THREE.sRGBEncoding;
  if (herhaal) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
}
function korrel(g, w, h, s, n, grootte = 2) { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${Math.random() * s})` : `rgba(255,255,255,${Math.random() * s})`; g.fillRect(Math.random() * w, Math.random() * h, grootte, grootte); } }
function ruisVul(g, w, h, basis, sterkte, n = 3000, grootte = 2) { g.fillStyle = basis; g.fillRect(0, 0, w, h); korrel(g, w, h, sterkte, n, grootte); }
function shade(hex, d) { const b = parseInt(hex.slice(1), 16); const f = x => klem(x + d, 0, 255); return `rgb(${f((b >> 16) & 255)},${f((b >> 8) & 255)},${f(b & 255)})`; }
function asfaltTex() {
  const [c, g] = doek(512, 512); ruisVul(g, 512, 512, "#3b3d41", 0.18, 22000, 2);
  for (let i = 0; i < 6; i++) { g.strokeStyle = "rgba(20,20,20,.5)"; g.lineWidth = 1; g.beginPath(); let x = Math.random() * 512, y = Math.random() * 512; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 8; i++) { g.fillStyle = "rgba(0,0,0,.12)"; g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 512, 20 + Math.random() * 40, 10 + Math.random() * 25, Math.random() * 3, 0, 7); g.fill(); }
  return tex(c);
}
function tegelTex(basis, voeg, tegel = 32) {
  const [c, g] = doek(256, 256); g.fillStyle = voeg; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += tegel) for (let x = 0; x < 256; x += tegel) g.fillStyle = shade(basis, (Math.random() - 0.5) * 18), g.fillRect(x + 1, y + 1, tegel - 2, tegel - 2);
  korrel(g, 256, 256, 0.06, 2500); return tex(c);
}
function grasTex() { const [c, g] = doek(256, 256); ruisVul(g, 256, 256, "#4f7a3a", 0.25, 9000, 2); return tex(c); }
function zandTex() { const [c, g] = doek(256, 256); ruisVul(g, 256, 256, "#dcc99a", 0.15, 9000, 1); return tex(c); }

/* Gevel: één tegel = 2 ramen breed (8 m) en 2 verdiepingen hoog (7 m).
   map = kleur, rm = ruwheid (groen) + metaal (blauw), em = lichtjes 's nachts. */
const STIJL = {
  baksteen: { muur: "#9c4a33", raam: "#2a3440", kozijn: "#efe9df", glas: 0.75 },
  beton: { muur: "#bdb7ad", raam: "#33404c", kozijn: "#5b5f63", glas: 0.75 },
  glas: { muur: "#2b333d", raam: "#5f87a8", kozijn: "#20262d", glas: 0.92, vol: true },
  pleister: { muur: "#efe2cc", raam: "#3a4a58", kozijn: "#ffffff", glas: 0.7, luik: true },
  industrie: { muur: "#7f878f", raam: "#2c3540", kozijn: "#4a5057", glas: 0.6, golf: true },
  nachtglas: { muur: "#15121f", raam: "#1f2738", kozijn: "#0c0a14", glas: 0.95, vol: true }
};
function gevelTex(naam) {
  const s = STIJL[naam], N = 256;
  const [c, g] = doek(N, N), [rc, rg] = doek(N, N), [ec, eg] = doek(N, N);
  if (naam === "baksteen") {
    g.fillStyle = "#cdbba8"; g.fillRect(0, 0, N, N);
    for (let y = 0; y < N; y += 8) for (let x = -((y / 8) % 2) * 10; x < N; x += 20) { const v = (Math.random() - 0.5) * 40; g.fillStyle = `rgb(${156 + v},${74 + v * 0.6},${51 + v * 0.5})`; g.fillRect(x + 1, y + 1, 18, 6); }
  } else if (s.golf) { g.fillStyle = s.muur; g.fillRect(0, 0, N, N); for (let x = 0; x < N; x += 8) { g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x, 0, 3, N); g.fillStyle = "rgba(0,0,0,.15)"; g.fillRect(x + 4, 0, 3, N); } }
  else ruisVul(g, N, N, s.muur, 0.08, 4000, 2);
  rg.fillStyle = "rgb(0,235,0)"; rg.fillRect(0, 0, N, N);
  eg.fillStyle = "#000"; eg.fillRect(0, 0, N, N);
  if (!s.vol) for (let v = 0; v < 2; v++) { g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, v * 128 + 124, N, 4); g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(0, v * 128 + 120, N, 4); }
  for (let v = 0; v < 2; v++) for (let k = 0; k < 2; k++) {
    const x0 = k * 128, y0 = v * 128;
    const rx = s.vol ? x0 + 6 : x0 + 30, ry = s.vol ? y0 + 6 : y0 + 26, rw = s.vol ? 116 : 68, rh = s.vol ? 112 : 78;
    g.fillStyle = s.kozijn; g.fillRect(rx - 4, ry - 4, rw + 8, rh + 8);
    const gr = g.createLinearGradient(rx, ry, rx + rw, ry + rh); gr.addColorStop(0, s.raam); gr.addColorStop(0.45, shade(s.raam, 40)); gr.addColorStop(0.55, s.raam); gr.addColorStop(1, shade(s.raam, -20));
    g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
    g.fillStyle = s.kozijn; g.fillRect(rx + rw / 2 - 2, ry, 4, rh); if (!s.vol) g.fillRect(rx, ry + rh * 0.35, rw, 3);
    if (s.luik) { g.fillStyle = "#5b8a72"; g.fillRect(rx - 18, ry - 2, 12, rh + 4); g.fillRect(rx + rw + 6, ry - 2, 12, rh + 4); }
    if (!s.vol && naam !== "industrie") { g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(rx - 6, ry + rh + 4, rw + 12, 5); }
    rg.fillStyle = `rgb(0,${Math.round(255 * (1 - s.glas) * 0.6 + 10)},${Math.round(255 * s.glas * 0.85)})`; rg.fillRect(rx, ry, rw, rh);
    const r = Math.random(), kans = s.vol ? 0.38 : 0.55;
    if (r < kans) { eg.fillStyle = r < kans * 0.8 ? "#b8915a" : r < kans * 0.92 ? "#7d9db5" : "#a8689a"; eg.fillRect(rx, ry, rw, rh); eg.fillStyle = "rgba(0,0,0,.35)"; eg.fillRect(rx + rw / 2 - 2, ry, 4, rh); }
  }
  return { map: tex(c), rm: tex(rc, false), em: tex(ec) };
}
/* Winkelpui op de begane grond: 8 m breed, 4,5 m hoog */
function puiTex(kleur) {
  const [c, g] = doek(256, 144), [ec, eg] = doek(256, 144), [rc, rg] = doek(256, 144);
  g.fillStyle = "#2a2a2e"; g.fillRect(0, 0, 256, 144); rg.fillStyle = "rgb(0,200,0)"; rg.fillRect(0, 0, 256, 144); eg.fillStyle = "#000"; eg.fillRect(0, 0, 256, 144);
  g.fillStyle = kleur; g.fillRect(0, 0, 256, 26);
  g.fillStyle = "rgba(255,255,255,.85)"; for (let i = 0; i < 3; i++) g.fillRect(20 + i * 80, 9, 40 + Math.random() * 20, 8);
  [[10, 36, 110, 98], [136, 36, 60, 98], [204, 36, 46, 98]].forEach(([x, y, w, h], i) => {
    const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, "#9cb6c8"); gr.addColorStop(1, "#4d5f6c");
    g.fillStyle = i === 1 ? "#3b3026" : gr; g.fillRect(x, y, w, h);
    if (i !== 1) { g.fillStyle = "rgba(255,240,200,.35)"; g.fillRect(x + 6, y + h - 30, w - 12, 24); }
    rg.fillStyle = "rgb(0,30,190)"; rg.fillRect(x, y, w, h);
    eg.fillStyle = i === 1 ? "#3a2a10" : "#ffdca0"; eg.fillRect(x, y, w, h);
  });
  eg.fillStyle = kleur; eg.fillRect(0, 0, 256, 26);
  return { map: tex(c), em: tex(ec), rm: tex(rc, false) };
}
function vlekTex() {
  const [c, g] = doek(128, 128); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,214,140,.85)"); gr.addColorStop(1, "rgba(255,214,140,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return tex(c, true, false);
}
function maakTekst(tekst, kleur, achter, breed = 256, hoog = 64) {
  const [c, g] = doek(breed, hoog);
  if (achter) { g.fillStyle = achter; g.fillRect(2, 2, breed - 4, hoog - 4); }
  let size = Math.round(hoog * 0.56); g.font = `700 ${size}px Oswald, "Arial Narrow", sans-serif`;
  while (g.measureText(tekst).width > breed - 20 && size > 10) { size -= 2; g.font = `700 ${size}px Oswald, "Arial Narrow", sans-serif`; }
  g.fillStyle = kleur; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(tekst, breed / 2, hoog / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
}
function bord(tekst, kleur, achter, w, h) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: maakTekst(tekst, kleur, achter), depthWrite: false, fog: false }));
  s.scale.set(w, h, 1); return s;
}
/* UV per vlak schalen zodat texturen niet uitrekken (eenheden in meters) */
function boxUv(geo, w, h, d, eu, ev) {
  const uv = geo.attributes.uv, mat = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * mat[f][0] / eu, uv.getY(i) * mat[f][1] / ev); }
}

/* =============================================================
   MATERIALEN
   ============================================================= */
const MAT = {}, GEVELMATS = [], NACHTMATS = [];
const std = o => new THREE.MeshStandardMaterial(o);
function materialen() {
  MAT.gevel = {};
  Object.keys(STIJL).forEach(n => {
    const t = gevelTex(n);
    MAT.gevel[n] = [0xffffff, 0xf0e6dc, 0xdfe7ee].map(kl => { const m = std({ color: LIN(kl), map: t.map, roughnessMap: t.rm, metalnessMap: t.rm, roughness: 1, metalness: 1, emissive: new THREE.Color(1, 1, 1), emissiveMap: t.em, emissiveIntensity: 0 }); GEVELMATS.push(m); return m; });
  });
  MAT.pui = ["#C0392B", "#1F6FB2", "#2E8B57", "#D4A017", "#6C3483", "#222222"].map(k => { const t = puiTex(k); const m = std({ map: t.map, roughnessMap: t.rm, metalnessMap: t.rm, roughness: 1, metalness: 1, emissive: new THREE.Color(1, 1, 1), emissiveMap: t.em, emissiveIntensity: 0.15 }); NACHTMATS.push(m); return m; });
  MAT.dak = std({ color: LIN(0x6b6b6b), roughness: 0.95 });
  MAT.dakRand = std({ color: LIN(0x9a958d), roughness: 0.9 });
  MAT.metaal = std({ color: LIN(0xb8bec4), roughness: 0.35, metalness: 0.9 });
  MAT.donker = std({ color: LIN(0x2b2b2b), roughness: 0.6, metalness: 0.4 });
  const asf = asfaltTex(); asf.repeat.set(70, 70);
  MAT.asfalt = std({ map: asf, roughness: 0.62, metalness: 0.06, envMapIntensity: 1.2 });   // modern: het asfalt glanst een beetje
  MAT.stoep = std({ map: tegelTex("#a9a39b", "#7c7770", 32), roughness: 0.9 });
  MAT.stoepVIP = std({ map: tegelTex("#4a4558", "#2a2733", 32), roughness: 0.5, metalness: 0.2 });
  MAT.stoepZand = std({ map: tegelTex("#d8c9a8", "#b6a684", 32), roughness: 0.9 });
  MAT.plein = std({ map: tegelTex("#9b958b", "#857f76", 64), roughness: 0.85 });
  MAT.pleinVIP = std({ map: tegelTex("#2d2838", "#1d1a25", 64), roughness: 0.3, metalness: 0.3 });
  MAT.beton = std({ map: tegelTex("#8d9196", "#7a7e83", 128), roughness: 0.95 });
  MAT.gras = std({ map: grasTex(), roughness: 1 });
  MAT.zand = std({ map: zandTex(), roughness: 1 });
  MAT.rand = std({ color: LIN(0xc9c5bd), roughness: 0.85 });
  MAT.verf = std({ color: LIN(0xf2f2f2), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  MAT.stam = std({ color: LIN(0x5a3f28), roughness: 1 });
  MAT.blad = [0x2f6b2c, 0x3d7d33, 0x4a8a3a].map(k => std({ color: LIN(k), roughness: 0.95, flatShading: true }));
  MAT.palm = std({ color: LIN(0x3d8f45), roughness: 0.9, side: THREE.DoubleSide });
  MAT.paal = std({ color: LIN(0x2e3236), roughness: 0.5, metalness: 0.7 });
  MAT.lamp = std({ color: LIN(0x222222), emissive: LIN(0xfff0c0), emissiveIntensity: 0.2 }); NACHTMATS.push(MAT.lamp);
  MAT.vlek = new THREE.MeshBasicMaterial({ map: vlekTex(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  MAT.container = [0xb5371f, 0x1d5f9e, 0x2b7a3d, 0xd47e15, 0x8f1d48, 0x707070].map(c => std({ color: LIN(c), roughness: 0.7, metalness: 0.4 }));
  MAT.kraan = std({ color: LIN(0xe0a800), roughness: 0.6, metalness: 0.5 });
  MAT.neon = [0xff2bd6, 0x2bf0ff, 0xffd400].map(c => new THREE.MeshBasicMaterial({ color: LIN(c) }));
  MAT.hout = std({ color: LIN(0x8a5a35), roughness: 0.9 });
  MAT.groen = std({ color: LIN(0x1f5d3a), roughness: 0.6, metalness: 0.3 });
  MAT.lichtRood = new THREE.MeshBasicMaterial({ color: LIN(0xff2a1a) });
  MAT.lichtGroen = new THREE.MeshBasicMaterial({ color: LIN(0x33ff66) });
  MAT.lichtUit = new THREE.MeshBasicMaterial({ color: LIN(0x222222) });
  MAT.water = std({ color: LIN(0x1d5d80), roughness: 0.08, metalness: 0.3 });
}

/* ---------------- statisch samenvoegen (snel tekenen) ---------------- */
const BAKKEN = new Map();
function statisch(obj, schaduw = true) {
  obj.updateMatrixWorld(true);
  obj.traverse(m => {
    if (!m.isMesh) return;
    let g = m.geometry.clone(); if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(m.matrixWorld);
    ["position", "normal", "uv"].forEach(n => { if (!g.attributes[n]) g.setAttribute(n, new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * (n === "uv" ? 2 : 3)), n === "uv" ? 2 : 3)); });
    Object.keys(g.attributes).forEach(n => { if (!["position", "normal", "uv"].includes(n)) g.deleteAttribute(n); });
    const k = m.material.uuid + (schaduw ? "s" : "");
    if (!BAKKEN.has(k)) BAKKEN.set(k, { mat: m.material, geos: [], schaduw }); BAKKEN.get(k).geos.push(g);
  });
}
function voegSamen() {
  const U = THREE.BufferGeometryUtils;
  BAKKEN.forEach(({ mat, geos, schaduw }) => {
    const voeg = g => { const m = new THREE.Mesh(g, mat); m.castShadow = schaduw; m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); };
    if (U && U.mergeBufferGeometries) { for (let i = 0; i < geos.length; i += 4000) { const g = U.mergeBufferGeometries(geos.slice(i, i + 4000)); if (g) voeg(g); } }
    else geos.forEach(voeg);
  });
  BAKKEN.clear();
}
function obstakel(cx, cz, w, d, marge = 0) { OBST.push({ a: cx - w / 2 - marge, b: cx + w / 2 + marge, c: cz - d / 2 - marge, d: cz + d / 2 + marge }); }
function mesh(geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; }

/* =============================================================
   DE STAD BOUWEN
   ============================================================= */
const STOEP = 0.3;
const dichtsteBlok = v => BLOKKEN.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
function grondY(x, z) { return (Math.abs(x - dichtsteBlok(x)) < 27 && Math.abs(z - dichtsteBlok(z)) < 27) ? STOEP : 0; }
function bouwKaart() {
  const N = 1024, s = N / (2 * HALF), [c, g] = doek(N, N); const px = x => (x + HALF) * s;
  g.fillStyle = "#9aa3ab"; g.fillRect(0, 0, N, N);
  const vak = ["#3f4a3a", "#37454f", "#5c5441", "#2c2438"];
  BLOKKEN.forEach(bx => BLOKKEN.forEach(bz => { g.fillStyle = vak[wijkVan(bx, bz)]; g.fillRect(px(bx - 27), px(bz - 27), 54 * s, 54 * s); }));
  grondKaart = c;
}
function bouwGrond() {
  const weg = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF + 16, 2 * HALF + 16), MAT.asfalt); weg.rotation.x = -Math.PI / 2; weg.receiveShadow = true; scene.add(weg);
  const strand = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF + 60, 2 * HALF + 60), MAT.zand); strand.rotation.x = -Math.PI / 2; strand.position.y = -0.06; strand.receiveShadow = true; scene.add(strand);
  water = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), MAT.water); water.rotation.x = -Math.PI / 2; water.position.y = -0.4; scene.add(water);
  obstakel(0, -HALF - 20, 2 * HALF + 80, 30); obstakel(0, HALF + 20, 2 * HALF + 80, 30); obstakel(-HALF - 20, (-HALF - 40 - 62) / 2, 30, HALF + 40 - 62); obstakel(-HALF - 20, (HALF + 40 - 8) / 2, 30, HALF + 40 + 8);   /* opening naar het strand */ obstakel(HALF + 20, 0, 30, 2 * HALF + 80);
  const streep = new THREE.PlaneGeometry(0.22, 3); streep.rotateX(-Math.PI / 2);
  const zebra = new THREE.PlaneGeometry(0.7, 4.2); zebra.rotateX(-Math.PI / 2);
  const stop = new THREE.PlaneGeometry(7.5, 0.45); stop.rotateX(-Math.PI / 2);
  const g = new THREE.Group();
  LIJNEN.forEach(l => {
    for (let i = 0; i < LIJNEN.length - 1; i++) {
      for (let p = LIJNEN[i] + 14; p < LIJNEN[i + 1] - 14; p += 6) { g.add(mesh(streep, MAT.verf, l, 0.02, p + 1.5)); const m2 = mesh(streep, MAT.verf, p + 1.5, 0.02, l); m2.rotation.y = Math.PI / 2; g.add(m2); }
    }
  });
  LIJNEN.forEach(a => LIJNEN.forEach(b => {
    if (Math.abs(a) === 280 || Math.abs(b) === 280) return;
    for (let k = -6.3; k <= 6.3; k += 1.4) {
      g.add(mesh(zebra, MAT.verf, a + k, 0.02, b - 10.5)); g.add(mesh(zebra, MAT.verf, a + k, 0.02, b + 10.5));
      const z1 = mesh(zebra, MAT.verf, a - 10.5, 0.02, b + k); z1.rotation.y = Math.PI / 2; g.add(z1);
      const z2 = mesh(zebra, MAT.verf, a + 10.5, 0.02, b + k); z2.rotation.y = Math.PI / 2; g.add(z2);
    }
    g.add(mesh(stop, MAT.verf, a + 4, 0.02, b - 13.2)); g.add(mesh(stop, MAT.verf, a - 4, 0.02, b + 13.2));
    const s1 = mesh(stop, MAT.verf, a - 13.2, 0.02, b - 4); s1.rotation.y = Math.PI / 2; g.add(s1);
    const s2 = mesh(stop, MAT.verf, a + 13.2, 0.02, b + 4); s2.rotation.y = Math.PI / 2; g.add(s2);
  }));
  statisch(g, false);
}
const stoepVoor = w => w === 3 ? MAT.stoepVIP : w === 2 ? MAT.stoepZand : MAT.stoep;
function bouwBlokGrond(bx, bz, terrein) {
  const w = wijkVan(bx, bz);
  const geo = new THREE.BoxGeometry(54, STOEP, 54); boxUv(geo, 54, STOEP, 54, 2, 2);
  statisch(mesh(geo, stoepVoor(w), bx, STOEP / 2, bz), false);
  const rand = new THREE.BoxGeometry(54.3, 0.32, 0.3), g = new THREE.Group();
  g.add(mesh(rand, MAT.rand, bx, 0.16, bz - 27), mesh(rand, MAT.rand, bx, 0.16, bz + 27));
  [-27, 27].forEach(a => { const r = mesh(rand, MAT.rand, bx + a, 0.16, bz); r.rotation.y = Math.PI / 2; g.add(r); });
  statisch(g, false);
  const ter = terrein || (w === 3 ? MAT.pleinVIP : w === 1 ? MAT.beton : MAT.plein);
  const t = new THREE.BoxGeometry(44, 0.04, 44); boxUv(t, 44, 0.04, 44, ter === MAT.gras ? 6 : 4, ter === MAT.gras ? 6 : 4);
  statisch(mesh(t, ter, bx, STOEP + 0.02, bz), false);
}
const stijlVoor = w => [["baksteen", "beton", "glas", "baksteen"], ["industrie", "baksteen", "beton"], ["pleister", "pleister", "beton"], ["nachtglas", "glas", "nachtglas"]][w];
function gebouw(x, z, w, d, h, wijk) {
  const y0 = STOEP + 0.02, stijl = kies(stijlVoor(wijk));
  const verd = Math.max(1, Math.round((h - 4.5) / 3.5)); h = 4.5 + verd * 3.5;
  const g = new THREE.Group();
  const puiGeo = new THREE.BoxGeometry(w, 4.5, d); boxUv(puiGeo, w, 4.5, d, 8, 4.5);
  g.add(mesh(puiGeo, wijk === 1 && rnd() < 0.5 ? kies(MAT.gevel.industrie) : kies(MAT.pui), x, y0 + 2.25, z));
  const bh = h - 4.5, bovenGeo = new THREE.BoxGeometry(w, bh, d); boxUv(bovenGeo, w, bh, d, 8, 7);
  g.add(mesh(bovenGeo, kies(MAT.gevel[stijl]), x, y0 + 4.5 + bh / 2, z));
  g.add(mesh(new THREE.BoxGeometry(w + 0.6, 0.25, d + 0.6), MAT.donker, x, y0 + 4.6, z));
  g.add(mesh(new THREE.BoxGeometry(w + 0.35, 0.9, d + 0.35), MAT.dakRand, x, y0 + h + 0.2, z));
  g.add(mesh(new THREE.BoxGeometry(w - 0.6, 0.1, d - 0.6), MAT.dak, x, y0 + h + 0.66, z));
  for (let i = 0; i < 1 + Math.floor(rnd() * 3); i++) g.add(mesh(new THREE.BoxGeometry(tussen(1.5, 3.5), tussen(1, 2.2), tussen(1.5, 3)), MAT.metaal, x + tussen(-w / 3, w / 3), y0 + h + 1.4, z + tussen(-d / 3, d / 3)));
  if (h > 30 && rnd() < 0.5) g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 8, 5), MAT.paal, x + w / 4, y0 + h + 4.5, z - d / 4));
  if (wijk === 3) {
    const n = kies(MAT.neon), strip = new THREE.BoxGeometry(0.35, bh, 0.35);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => g.add(mesh(strip, n, x + a * (w / 2 + 0.1), y0 + 4.5 + bh / 2, z + b * (d / 2 + 0.1))));
    if (rnd() < 0.6) g.add(mesh(new THREE.BoxGeometry(w + 0.5, 0.35, d + 0.5), n, x, y0 + 4.5 + bh * tussen(0.3, 0.9), z));
  }
  statisch(g); obstakel(x, z, w, d);
}
function boom(x, z, palm) {
  const g = new THREE.Group(), y0 = grondY(x, z);
  if (palm) {
    const stam = mesh(new THREE.CylinderGeometry(0.22, 0.38, 8.5, 7), MAT.stam, x, y0 + 4.2, z); stam.rotation.z = tussen(-0.1, 0.1); g.add(stam);
    const blad = new THREE.PlaneGeometry(1.3, 5.2); blad.translate(0, 2.6, 0);
    for (let i = 0; i < 7; i++) { const b = mesh(blad, MAT.palm, x, y0 + 8.4, z); b.rotation.set(-1.05, i * 0.9, 0, "YXZ"); g.add(b); }
  } else {
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.32, 3.2, 7), MAT.stam, x, y0 + 1.6, z));
    const kr = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 3; i++) { const k = mesh(kr, kies(MAT.blad), x + tussen(-0.8, 0.8), y0 + 3.8 + i * 0.7, z + tussen(-0.8, 0.8)); k.scale.setScalar(tussen(1.4, 2.0)); g.add(k); }
  }
  statisch(g); obstakel(x, z, 0.9, 0.9);
}
const LAMPEN = [], VLICHTEN = [];
function lantaarn(x, z, rx, rz) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.5, 6), MAT.paal, x, STOEP + 3.75, z));
  const arm = mesh(new THREE.BoxGeometry(0.12, 0.12, 2.2), MAT.paal, x + rx * 1.1, STOEP + 7.4, z + rz * 1.1); arm.rotation.y = Math.atan2(rx, rz); g.add(arm);
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.18, 0.4), MAT.lamp, x + rx * 2.1, STOEP + 7.3, z + rz * 2.1));
  statisch(g, false); obstakel(x, z, 0.4, 0.4);
  LAMPEN.push({ x: x + rx * 2.1, z: z + rz * 2.1 });
}
function verkeerslicht(x, z, rot, fase) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 4, 6), MAT.paal, x, STOEP + 2, z));
  g.add(mesh(new THREE.BoxGeometry(0.5, 1.4, 0.4), MAT.donker, x, STOEP + 4.4, z));
  statisch(g); obstakel(x, z, 0.4, 0.4);
  const cg = new THREE.CircleGeometry(0.15, 10), r = mesh(cg, MAT.lichtUit, 0, 0.4, 0.21), gr = mesh(cg, MAT.lichtUit, 0, -0.4, 0.21);
  const groep = new THREE.Group(); groep.position.set(x, STOEP + 4.4, z); groep.rotation.y = rot; groep.add(r, gr); scene.add(groep);
  VLICHTEN.push({ r, gr, fase });
}
function bankje(x, z, rot) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(2, 0.12, 0.6), MAT.hout, 0, 0.5, 0), mesh(new THREE.BoxGeometry(2, 0.5, 0.1), MAT.hout, 0, 0.85, -0.28), mesh(new THREE.BoxGeometry(0.1, 0.5, 0.6), MAT.paal, -0.9, 0.25, 0), mesh(new THREE.BoxGeometry(0.1, 0.5, 0.6), MAT.paal, 0.9, 0.25, 0));
  g.position.set(x, STOEP, z); g.rotation.y = rot; statisch(g); obstakel(x, z, 1.2, 1.2);
}
function prullenbak(x, z) { statisch(mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.9, 8), MAT.groen, x, STOEP + 0.45, z)); obstakel(x, z, 0.6, 0.6); }

function bouwBlok(bx, bz) {
  if (isNieuwBlok(bx, bz)) { bouwBlokGrond(bx, bz, null); return; }
  const w = wijkVan(bx, bz);
  const speciaal = [0, 1, 2, 3].some(q => winkelLots(q).some(l => l.bx === bx && l.bz === bz)) || (bx === GARAGE.bx && bz === GARAGE.bz) || (bx === BUREAU.bx && bz === BUREAU.bz);
  const park = !speciaal && rnd() < 0.09;
  bouwBlokGrond(bx, bz, park ? MAT.gras : null);
  [[0, -25.2, 0, -1], [0, 25.2, 0, 1], [-25.2, 0, -1, 0], [25.2, 0, 1, 0]].forEach(([a, b, rx, rz]) => { if (rnd() < 0.75) lantaarn(bx + a + (rx ? 0 : tussen(-12, 12)), bz + b + (rz ? 0 : tussen(-12, 12)), rx, rz); });
  if (w !== 1) [[-14, -25.2], [14, 25.2], [-25.2, 14], [25.2, -14]].forEach(([a, b]) => { if (rnd() < 0.45) boom(bx + a, bz + b, w === 2); });
  if (rnd() < 0.5) bankje(bx + tussen(-15, 15), bz - 24.3, 0);
  if (rnd() < 0.5) prullenbak(bx + 24.5, bz + tussen(-18, 18));
  if (speciaal) return;
  if (park) { for (let i = 0; i < 7; i++) boom(bx + tussen(-18, 18), bz + tussen(-18, 18), w === 2); bankje(bx, bz, Math.PI / 2); return; }
  if (w === 1 && rnd() < 0.4) {
    for (let i = 0; i < 8; i++) {
      const cx = bx - 15 + (i % 4) * 10, cz = bz - 8 + Math.floor(i / 4) * 16, hoog = 1 + Math.floor(rnd() * 3), gC = new THREE.Group();
      for (let j = 0; j < hoog; j++) gC.add(mesh(new THREE.BoxGeometry(8, 2.6, 2.5), kies(MAT.container), cx, STOEP + 1.3 + j * 2.6, cz));
      statisch(gC); obstakel(cx, cz, 8, 2.5);
    }
    if (rnd() < 0.7) {
      const gK = new THREE.Group();
      [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(([a, b]) => gK.add(mesh(new THREE.BoxGeometry(0.6, 26, 0.6), MAT.kraan, bx + 18 + a, STOEP + 13, bz + 16 + b)));
      gK.add(mesh(new THREE.BoxGeometry(1.4, 1.4, 34), MAT.kraan, bx + 18, STOEP + 26, bz + 6), mesh(new THREE.BoxGeometry(3, 2.4, 3), MAT.kraan, bx + 18, STOEP + 24, bz + 16));
      statisch(gK); obstakel(bx + 18, bz + 16, 4.6, 4.6);
    }
    return;
  }
  const hoog = [[12, 44], [8, 22], [6, 16], [30, 85]][w];
  if (rnd() < 0.35) gebouw(bx, bz, tussen(34, 42), tussen(34, 42), tussen(...hoog), w);
  else [[-11, -11], [11, -11], [-11, 11], [11, 11]].forEach(([a, b]) => {
    if (rnd() < 0.08) boom(bx + a, bz + b, w === 2);
    else gebouw(bx + a, bz + b, tussen(15, 19), tussen(15, 19), tussen(hoog[0], hoog[1] * 0.85), w);
  });
}
function winkelGebouw(lot, w, i) {
  const kl = KLEUR_P[i], g = new THREE.Group(), y0 = STOEP + 0.02;
  const t = puiTex(hexCss(kl)), pui = std({ map: t.map, roughnessMap: t.rm, metalnessMap: t.rm, roughness: 1, metalness: 1, emissive: new THREE.Color(1, 1, 1), emissiveMap: t.em, emissiveIntensity: 0.3 });
  NACHTMATS.push(pui);
  const pg = new THREE.BoxGeometry(34, 5, 20); boxUv(pg, 34, 5, 20, 8.5, 5);
  g.add(mesh(pg, pui, lot.bx, y0 + 2.5, lot.bz + 2));
  const bg = new THREE.BoxGeometry(34, 4, 20); boxUv(bg, 34, 4, 20, 8, 7);
  g.add(mesh(bg, kies(MAT.gevel[kies(stijlVoor(w))]), lot.bx, y0 + 7, lot.bz + 2));
  g.add(mesh(new THREE.BoxGeometry(34.4, 0.8, 20.4), MAT.dakRand, lot.bx, y0 + 9.3, lot.bz + 2));
  statisch(g); obstakel(lot.bx, lot.bz + 2, 34, 20);
  const luifel = mesh(new THREE.BoxGeometry(30, 0.3, 3.5), std({ color: LIN(kl), roughness: 0.6, emissive: LIN(kl), emissiveIntensity: 0.15 }), lot.bx, y0 + 5.2, lot.bz + 13.5); luifel.rotation.x = 0.2; luifel.castShadow = true; scene.add(luifel);
  const b = bord("Winkel", "#111", "#ffffff", 22, 5.5); b.position.set(lot.bx, 14.5, lot.bz + 6); scene.add(b);
  const p = bord("P" + (i + 1), "#111", hexCss(kl), 6, 3); p.position.set(lot.x, 6.5, lot.z); scene.add(p);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5, 0.35, 8, 40), new THREE.MeshBasicMaterial({ color: LIN(kl) }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(lot.x, 0.25, lot.z); scene.add(ring);
  const straal = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 30, 32, 1, true), new THREE.MeshBasicMaterial({ color: LIN(kl), transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  straal.position.set(lot.x, 15, lot.z); scene.add(straal);
  return { wijk: w, i, lot, bord: b, label: p, ring, straal };
}
function speciaalGebouw(lot, tekst, mat, achter, tekstKl) {
  const g = new THREE.Group(), y0 = STOEP + 0.02;
  const geo = new THREE.BoxGeometry(30, 10, 22); boxUv(geo, 30, 10, 22, 8, 7);
  g.add(mesh(geo, mat, lot.bx, y0 + 5, lot.bz), mesh(new THREE.BoxGeometry(30.4, 0.8, 22.4), MAT.dakRand, lot.bx, y0 + 10.3, lot.bz));
  statisch(g); obstakel(lot.bx, lot.bz, 30, 22);
  const b = bord(tekst, tekstKl || "#fff", achter, 24, 6); b.position.set(lot.bx, 15, lot.bz + 6); scene.add(b);
}

/* ---------------- lucht, zon, sterren en reflecties ---------------- */
function maakLucht() {
  const t = THEMA[0];
  const mat = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color(t.top) }, hor: { value: new THREE.Color(t.hor) }, bodem: { value: new THREE.Color(t.bodem) }, zonDir: { value: new THREE.Vector3(...t.zon).normalize() }, zonKl: { value: new THREE.Color(t.zonKl) } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform vec3 top; uniform vec3 hor; uniform vec3 bodem; uniform vec3 zonDir; uniform vec3 zonKl; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(hor, top, pow(clamp(h,0.0,1.0), 0.5)) : mix(hor, bodem, clamp(-h*5.0,0.0,1.0)); float s = max(dot(normalize(vP), normalize(zonDir)), 0.0); c += zonKl * (pow(s, 600.0) * 1.6 + pow(s, 10.0) * 0.22); gl_FragColor = vec4(c, 1.0); }",
    side: THREE.BackSide, depthWrite: false, fog: false
  });
  lucht = new THREE.Mesh(new THREE.SphereGeometry(850, 32, 16), mat); lucht.renderOrder = -1; scene.add(lucht);
  const n = 900, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, f = Math.random() * 0.45 + 0.08, r = 820; pos[i * 3] = Math.cos(a) * Math.cos(f) * r; pos[i * 3 + 1] = Math.sin(f) * r; pos[i * 3 + 2] = Math.sin(a) * Math.cos(f) * r; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  sterren = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(sterren);
}
/* Reflecties: een eenvoudige koepel met kleurverloop (geen shader, werkt overal) */
function maakOmgeving() {
  if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
  const u = lucht.material.uniforms, top = LIN(u.top.value.getHex()), hor = LIN(u.hor.value.getHex()), bod = LIN(0x3a3c40);
  if (!envScene) {
    envScene = new THREE.Scene();
    const geo = new THREE.SphereGeometry(100, 24, 12); geo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
    envScene.userData.koepel = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
    envScene.userData.zon = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    envScene.add(envScene.userData.koepel, envScene.userData.zon);
  }
  const geo = envScene.userData.koepel.geometry, pos = geo.attributes.position, col = geo.attributes.color, c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 100; if (y >= 0) c.copy(hor).lerp(top, Math.pow(y, 0.5)); else c.copy(hor).lerp(bod, Math.min(1, -y * 4)); col.setXYZ(i, c.r, c.g, c.b); }
  col.needsUpdate = true;
  const zd = u.zonDir.value.clone().normalize(); envScene.userData.zon.position.copy(zd.multiplyScalar(80));
  envScene.userData.zon.material.color.copy(LIN(u.zonKl.value.getHex())).multiplyScalar(3);
  const nieuw = pmrem.fromScene(envScene, 0, 0.1, 500);
  if (envDoel) envDoel.dispose(); envDoel = nieuw; scene.environment = envDoel.texture;
}

/* =============================================================
   AUTO'S (echte vormen met afgeronde carrosserie)
   ============================================================= */
const TYPES = {
  sedan: { L: 4.6, W: 1.9, onder: [[-2.3, .32], [2.3, .32], [2.36, .62], [2.2, .92], [.95, 1.04], [-1.7, 1.04], [-2.3, .98], [-2.38, .55]], cab: [[.9, 1.0], [.25, 1.5], [-1.05, 1.5], [-1.65, 1.0]], r: .38, as: 1.45 },
  hatch: { L: 4.0, W: 1.8, onder: [[-2.0, .32], [2.0, .32], [2.06, .62], [1.9, .9], [.8, 1.0], [-1.9, 1.0], [-2.02, .92], [-2.08, .5]], cab: [[.75, .98], [.15, 1.52], [-1.55, 1.52], [-1.88, .98]], r: .36, as: 1.3 },
  suv: { L: 4.7, W: 2.0, onder: [[-2.35, .45], [2.35, .45], [2.42, .8], [2.25, 1.15], [1.0, 1.25], [-2.25, 1.25], [-2.38, 1.15], [-2.42, .7]], cab: [[.95, 1.22], [.4, 1.95], [-2.0, 1.95], [-2.2, 1.22]], r: .46, as: 1.5 },
  busje: { L: 5.2, W: 2.05, onder: [[-2.6, .42], [2.6, .42], [2.66, .8], [2.55, 1.2], [1.9, 1.32], [-2.6, 1.32], [-2.66, .7], [-2.66, .6]], cab: [[1.85, 1.3], [1.3, 2.35], [-2.6, 2.35], [-2.6, 1.3]], r: .42, as: 1.75, dicht: true },
  limo: { L: 6.6, W: 1.95, onder: [[-3.3, .32], [3.3, .32], [3.36, .62], [3.2, .92], [1.95, 1.04], [-2.7, 1.04], [-3.3, .98], [-3.38, .55]], cab: [[1.9, 1.0], [1.25, 1.48], [-2.05, 1.48], [-2.65, 1.0]], r: .38, as: 2.4 },
  pickup: { L: 5.3, W: 2.0, onder: [[-2.65, .45], [2.65, .45], [2.72, .8], [2.55, 1.15], [1.3, 1.22], [-2.55, 1.22], [-2.68, 1.12], [-2.72, .7]], cab: [[1.25, 1.2], [0.7, 1.95], [-0.6, 1.95], [-0.75, 1.2]], r: .46, as: 1.75 },
  bus: { L: 9, W: 2.5, onder: [[-4.5, .45], [4.5, .45], [4.55, .8], [4.5, 1.3], [4.3, 1.4], [-4.5, 1.4], [-4.55, .9], [-4.55, .6]], cab: [[4.35, 1.38], [4.2, 2.9], [-4.45, 2.9], [-4.45, 1.38]], r: .5, as: 3.2, dicht: true, raamY: 2.2, raamL: 7.4, raamZ: -0.3 },
  kart: { L: 3.0, W: 1.6, onder: [[-1.5, .18], [1.5, .18], [1.55, .32], [1.4, .42], [.6, .46], [-1.3, .46], [-1.5, .44], [-1.55, .3]], cab: [[.2, .45], [0, .75], [-.6, .75], [-.8, .45]], r: .28, as: 1.05 },
  motor: { L: 2.2, W: 0.8, onder: [[-1.1, .3], [1.1, .3], [1.1, .6], [1.0, .9], [.4, 1.0], [-.9, 1.0], [-1.0, .9], [-1.1, .5]], cab: [[.4, 1.0], [.2, 1.2], [-.5, 1.2], [-.7, 1.0]], r: .36, as: .82 },
  sport: { L: 4.4, W: 1.95, onder: [[-2.2, .28], [2.2, .28], [2.3, .48], [2.15, .72], [.7, .86], [-1.85, .86], [-2.2, .82], [-2.28, .46]], cab: [[.65, .84], [0.0, 1.24], [-.95, 1.24], [-1.75, .84]], r: .36, as: 1.4 }
};
TYPES.ijs = Object.assign({}, TYPES.busje, { ijs: true });
TYPES.fiets = Object.assign({}, TYPES.motor);
TYPES.taxi = Object.assign({}, TYPES.sedan, { taxi: true });
TYPES.ambu = Object.assign({}, TYPES.busje, { streep: 0xd0201b });
TYPES.truck = { L: 8.4, W: 2.5, onder: [[-4.2, .5], [4.2, .5], [4.25, .9], [4.2, 1.4], [3.9, 1.5], [-4.2, 1.5], [-4.25, 1.0], [-4.25, .7]], cab: [[4.1, 1.48], [3.9, 3.0], [2.2, 3.0], [2.2, 1.48]], r: .55, as: 2.9, laadbak: true };
TYPES.brandweer = Object.assign({}, TYPES.truck, { ladder: true });
TYPES.cabrio = Object.assign({}, TYPES.sport, { cab: [[0.95, 1.0], [0.55, 1.32], [0.35, 1.32], [0.25, 1.0]] });
const autoCache = {}, AUTOMAT = {};
/* Zijaanzicht van een auto met ronde hoeken, en ronde zijkanten (bevel): geen blokken meer */
function profielGeo(pts, breed, bevel, rond = 0.28) {
  const s = new THREE.Shape(), n = pts.length, P = i => pts[(i + n) % n];
  const naar = (a, b, d) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, k = Math.min(d, l * 0.45) / l; return [a[0] + dx * k, a[1] + dy * k]; };
  for (let i = 0; i < n; i++) {
    const c = P(i), v = naar(c, P(i - 1), rond), w = naar(c, P(i + 1), rond);
    if (i === 0) s.moveTo(v[0], v[1]); else s.lineTo(v[0], v[1]);
    s.quadraticCurveTo(c[0], c[1], w[0], w[1]);
  }
  s.closePath();
  const dikte = Math.max(bevel, 0.16), g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.2, breed - 2 * dikte), bevelEnabled: true, bevelThickness: dikte, bevelSize: Math.min(0.1, bevel + 0.04), bevelSegments: 5, curveSegments: 8 });
  g.translate(0, 0, -(Math.max(0.2, breed - 2 * dikte)) / 2); g.rotateY(-Math.PI / 2); g.computeVertexNormals(); return g;
}
/* een velg met 5 spaken */
function velgGeo(r) {
  const delen = [new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.06, 20).rotateZ(Math.PI / 2).translate(0.15, 0, 0), new THREE.CylinderGeometry(r * 0.16, r * 0.16, 0.34, 10).rotateZ(Math.PI / 2)];
  for (let i = 0; i < 5; i++) { const sp = new THREE.BoxGeometry(0.08, r * 0.5, r * 0.13); sp.translate(0.12, r * 0.3, 0); sp.rotateX(i * Math.PI * 2 / 5); delen.push(sp); }
  const rand = new THREE.TorusGeometry(r * 0.6, 0.035, 6, 20).rotateY(Math.PI / 2).translate(0.16, 0, 0); delen.push(rand);
  const pos = delen.map(d => d.index ? d.toNonIndexed() : d);
  pos.forEach(d => { ["uv", "uv2"].forEach(a => d.deleteAttribute && d.attributes[a] && d.deleteAttribute(a)); });
  return THREE.BufferGeometryUtils.mergeBufferGeometries(pos);
}
function geoVan(type) {
  if (autoCache[type]) return autoCache[type];
  const t = TYPES[type];
  return autoCache[type] = {
    romp: profielGeo(t.onder, t.W - 0.06, 0.08, 0.3),
    cab: profielGeo(t.cab, t.W - (t.dicht ? 0.12 : 0.3), t.dicht ? 0.08 : 0.06, 0.24),
    band: new THREE.CylinderGeometry(t.r, t.r, 0.3, 24).rotateZ(Math.PI / 2),
    bandRand: new THREE.TorusGeometry(t.r * 0.86, 0.11, 8, 24).rotateY(Math.PI / 2),
    velg: velgGeo(t.r),
    lamp: new THREE.SphereGeometry(0.22, 12, 8).scale(1, 0.45, 0.25),
    spiegel: new THREE.SphereGeometry(0.12, 10, 8).scale(0.8, 0.8, 1.1),
    grille: new THREE.BoxGeometry(t.W * 0.5, 0.14, 0.04)
  };
}
function autoMats() {
  AUTOMAT.glas = std({ color: LIN(0x141b24), roughness: 0.05, metalness: 0.9 });
  AUTOMAT.band = std({ color: LIN(0x151515), roughness: 0.95 });
  AUTOMAT.velg = std({ color: LIN(0xc9ced3), roughness: 0.25, metalness: 1 });
  AUTOMAT.koplamp = std({ color: LIN(0xffffff), emissive: LIN(0xfff3d6), emissiveIntensity: 1 });
  AUTOMAT.achter = std({ color: LIN(0x550000), emissive: LIN(0xff1a1a), emissiveIntensity: 0.6 });
  AUTOMAT.zwart = std({ color: LIN(0x111111), roughness: 0.4, metalness: 0.3 });
  AUTOMAT.oranje = std({ color: LIN(0xf26a00), roughness: 0.5 });
  AUTOMAT.blauw = std({ color: LIN(0x0b3d91), roughness: 0.5 });
}
/* glimmende lak: metallic met een dikke blanke laklaag die de lucht en de stad weerspiegelt */
const lak = kleur => HOOG ? new THREE.MeshPhysicalMaterial({ color: LIN(kleur), metalness: 0.62, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }) : std({ color: LIN(kleur), metalness: 0.6, roughness: 0.18, envMapIntensity: 1.5 });
function maakFiets(kleur, soort) {
  const g = new THREE.Group(), verf = lak(kleur), r = 0.36;
  const band = new THREE.TorusGeometry(r, 0.045, 8, 26).rotateY(Math.PI / 2), spaak = new THREE.CylinderGeometry(0.012, 0.012, r * 2, 4);
  const wielen = [0.62, -0.62].map(z => { const w = new THREE.Group(); w.position.set(0, r, z); w.add(new THREE.Mesh(band, AUTOMAT.band)); for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(spaak, AUTOMAT.velg); s.rotation.x = i * Math.PI / 4; w.add(s); } g.add(w); return w; });
  const buis = (a, b) => { const v = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, v.length(), 8), verf); m.position.copy(a).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize()); g.add(m); };
  const V = (y, z) => new THREE.Vector3(0, y, z);
  buis(V(r, -0.62), V(0.95, -0.15)); buis(V(0.95, -0.15), V(1.0, 0.5)); buis(V(0.45, 0.05), V(0.95, -0.15)); buis(V(0.45, 0.05), V(1.0, 0.5)); buis(V(r, 0.62), V(1.1, 0.5)); buis(V(r, -0.62), V(0.45, 0.05));
  g.add(mesh(new THREE.BoxGeometry(0.16, 0.06, 0.3), AUTOMAT.zwart, 0, 1.0, -0.18));
  const stuur = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), AUTOMAT.zwart, 0, 1.15, 0.48); stuur.rotation.z = Math.PI / 2; g.add(stuur);
  g.add(mesh(new THREE.BoxGeometry(0.3, 0.2, 0.25), kleurMat(0x8a5a2b, 0.8), 0, 0.85, 0.75));
  const P = soort === "speler" ? ((window.Spel && Spel.staat() && Spel.staat().persoon) || {}) : {};
  const rijder = maakPersoon(P), u = rijder.userData; u.a1.rotation.x = u.a2.rotation.x = -1.0;
  rijder.position.set(0, 0.2, -0.25); rijder.rotation.x = 0.18; g.add(rijder); g.userData.trappen = u;
  const dummy = new THREE.Object3D(), zl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.1), new THREE.MeshBasicMaterial({ color: 0xff2020 })); zl.visible = false; g.add(zl);
  scene.add(g);
  return { mesh: g, wielen, zwaai: null, verf, type: "fiets", extra: { spoiler: [], streep: dummy, zl } };
}
/* 🚲 fiets en 🏍️ motor: twee wielen, met jou erop */
function maakMotor(kleur, soort, fiets) {
  if (fiets) return maakFiets(kleur, soort);
  const g = new THREE.Group(), verf = lak(kleur), r = 0.36, zwart = AUTOMAT.zwart;
  const band = new THREE.CylinderGeometry(r, r, 0.16, 22).rotateZ(Math.PI / 2), rand = new THREE.TorusGeometry(r * 0.86, 0.07, 8, 22).rotateY(Math.PI / 2), velg = velgGeo(r * 0.85);
  const wielen = [0.82, -0.82].map(z => { const w = new THREE.Group(); w.position.set(0, r, z); w.add(new THREE.Mesh(band, AUTOMAT.band), new THREE.Mesh(velg, AUTOMAT.velg), new THREE.Mesh(rand, AUTOMAT.band)); g.add(w); return w; });
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 10).scale(0.75, 0.6, 1.25), verf); tank.position.set(0, 0.92, 0.25); tank.castShadow = true; g.add(tank);
  const kap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 8).scale(0.9, 0.8, 1), verf); kap.position.set(0, 0.95, 0.85); g.add(kap);
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.14, 0.75), zwart, 0, 0.98, -0.32));
  const frame = mesh(new THREE.BoxGeometry(0.16, 0.16, 1.5), AUTOMAT.velg, 0, 0.6, 0); g.add(frame);
  const vork = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8), AUTOMAT.velg, 0, 0.75, 0.82); vork.rotation.x = -0.35; g.add(vork);
  const stuur = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8), zwart, 0, 1.22, 0.62); stuur.rotation.z = Math.PI / 2; g.add(stuur);
  const lamp = mesh(new THREE.SphereGeometry(0.12, 12, 8), AUTOMAT.koplamp, 0, 1.0, 1.12); g.add(lamp);
  g.add(mesh(new THREE.SphereGeometry(0.08, 10, 6), AUTOMAT.achter, 0, 0.95, -0.72));
  const uit = mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 10), AUTOMAT.velg, 0.22, 0.45, -0.45); uit.rotation.x = Math.PI / 2 - 0.15; g.add(uit);
  // de bestuurder
  const P = soort === "speler" ? ((window.Spel && Spel.staat() && Spel.staat().persoon) || {}) : {};
  const rijder = maakPersoon(P), u = rijder.userData; u.b1.rotation.x = u.b2.rotation.x = -1.3; u.a1.rotation.x = u.a2.rotation.x = -1.25;
  rijder.position.set(0, 0.2, -0.3); rijder.rotation.x = 0.25; g.add(rijder);
  const helm = mesh(new THREE.SphereGeometry(0.26, 14, 10), verf, 0, 1.92, 0); rijder.add(helm);
  const dummy = new THREE.Object3D(), zl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.2), new THREE.MeshBasicMaterial({ color: 0xff2020 })); zl.position.set(0, 1.0, -0.9); zl.visible = false; g.add(zl);
  scene.add(g);
  return { mesh: g, wielen, zwaai: null, verf, type: "motor", extra: { spoiler: [], streep: dummy, zl } };
}
function maakAuto(kleur, soort, type) {
  type = type || kies(["sedan", "sedan", "hatch", "hatch", "suv", "busje"]);
  if (type === "motor" || type === "fiets") return maakMotor(kleur, soort, type === "fiets");
  const t = TYPES[type], G = geoVan(type), g = new THREE.Group(), verf = lak(kleur);
  const romp = new THREE.Mesh(G.romp, verf); romp.castShadow = true; g.add(romp);
  const cab = new THREE.Mesh(G.cab, t.dicht ? verf : AUTOMAT.glas); cab.castShadow = true; g.add(cab);
  if (!t.dicht) {
    const dakL = Math.abs(t.cab[1][0] - t.cab[2][0]) + 0.1;
    const dak = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale((t.W - 0.4) / 2, 0.08, dakL / 2), verf);   // bol dak
    dak.position.set(0, t.cab[1][1] - 0.01, (t.cab[1][0] + t.cab[2][0]) / 2); g.add(dak);
  } else {
    const zij = new THREE.Mesh(new THREE.BoxGeometry(t.W + 0.02, 0.55, t.raamL || 1.2), AUTOMAT.glas); zij.position.set(0, t.raamY || 1.85, t.raamZ != null ? t.raamZ : 1.2); g.add(zij);
    const voor = new THREE.Mesh(new THREE.BoxGeometry(t.W - 0.3, 0.7, 0.05), AUTOMAT.glas); voor.position.set(0, (t.raamY || 1.85) - 0.03, t.cab[0][0] - 0.07); voor.rotation.x = t.raamY ? -0.1 : -0.5; g.add(voor);
    if (t.taxi) { const tb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.25, 0.3), new THREE.MeshBasicMaterial({ map: maakTekst("TAXI", "#000", "#F0C000", 128, 48) })); tb.position.set(0, t.cab[1][1] + 0.15, (t.cab[1][0] + t.cab[2][0]) / 2); g.add(tb); }
    if (t.laadbak) { const lb = new THREE.Mesh(new THREE.BoxGeometry(t.W, 2.6, 5.8), t.ladder ? verf : std({ color: LIN(0xf2f2f2), roughness: 0.6 })); lb.position.set(0, 2.85, -1.1); lb.castShadow = true; g.add(lb); }
    if (t.ladder) { const lm = std({ color: LIN(0xdddddd), metalness: 0.8, roughness: 0.3 }); [-0.45, 0.45].forEach(a => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 6.5), lm); s.position.set(a, 4.3, -0.6); g.add(s); }); for (let i = 0; i < 12; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.05), lm); s.position.set(0, 4.3, -3.6 + i * 0.55); g.add(s); } }
    if (t.streep) { const st = std({ color: LIN(t.streep), roughness: 0.5 }); [-1, 1].forEach(a => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, t.L * 0.92), st); s.position.set(a * (t.W / 2 + 0.01), 1.15, 0); g.add(s); }); }
    if (t.ijs) { const ho = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.0, 12), std({ color: LIN(0xd9a05b), roughness: 0.8 })); ho.rotation.x = Math.PI; ho.position.set(0, 2.95, 0.3); g.add(ho); [0xff8fc8, 0xfff2d6, 0x8b5a2b].forEach((k, i) => { const bol = new THREE.Mesh(new THREE.SphereGeometry(0.36 - i * 0.05, 14, 10), std({ color: LIN(k), roughness: 0.6 })); bol.position.set(0, 3.55 + i * 0.42, 0.3); g.add(bol); }); const tk = new THREE.MeshBasicMaterial({ map: maakTekst("IJS 🍦", "#d0201b", "#fff", 256, 60) }); [-1, 1].forEach(a => { const k = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), tk); k.position.set(a * (t.W / 2 + 0.03), 1.75, -0.6); k.rotation.y = a * Math.PI / 2; g.add(k); }); }
  }
  const wielen = [];
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([a, b]) => {
    const w = new THREE.Group(); w.position.set(a * (t.W / 2 - 0.08), t.r, b * t.as);
    const velg = new THREE.Mesh(G.velg, AUTOMAT.velg); velg.scale.x = a;      // spaken altijd naar buiten
    w.add(new THREE.Mesh(G.band, AUTOMAT.band), velg, new THREE.Mesh(G.bandRand, AUTOMAT.band)); g.add(w); wielen.push(w);
  });
  const voorZ = t.onder[2][0] - 0.02, achterZ = t.onder[7][0] + 0.02, lampY = (t.onder[2][1] + t.onder[3][1]) / 2;
  const gr = new THREE.Mesh(G.grille, AUTOMAT.zwart); gr.position.set(0, lampY - 0.08, voorZ + 0.03); g.add(gr);
  [-1, 1].forEach(a => { const sp = new THREE.Mesh(G.spiegel, verf); sp.position.set(a * (t.W / 2 + 0.06), t.cab[0][1] + 0.12, t.cab[0][0] - 0.15); g.add(sp); });
  [-1, 1].forEach(a => {
    const v = new THREE.Mesh(G.lamp, AUTOMAT.koplamp); v.position.set(a * (t.W / 2 - 0.35), lampY, voorZ); g.add(v);
    const ac = new THREE.Mesh(G.lamp, AUTOMAT.achter); ac.position.set(a * (t.W / 2 - 0.35), lampY + 0.05, achterZ); g.add(ac);
  });
  let zwaai = null, extra = {};
  if (soort === "politie") {                              // Nederlandse politie: wit met blauw en oranje
    [-1, 1].forEach(a => {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, t.L * 0.78), AUTOMAT.blauw); b1.position.set(a * (t.W / 2 + 0.02), 0.62, 0); g.add(b1);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, t.L * 0.78), AUTOMAT.oranje); b2.position.set(a * (t.W / 2 + 0.02), 0.78, 0); g.add(b2);
      const tekst = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.32), new THREE.MeshBasicMaterial({ map: maakTekst("POLITIE", "#0b3d91", null, 256, 48), transparent: true }));
      tekst.position.set(a * (t.W / 2 + 0.04), 0.86, -0.2); tekst.rotation.y = a * Math.PI / 2; g.add(tekst);
    });
    const balk = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 0.3), AUTOMAT.zwart); balk.position.set(0, t.cab[1][1] + 0.1, -0.3); g.add(balk);
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.28), new THREE.MeshBasicMaterial({ color: 0x2060ff })), l2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.28), new THREE.MeshBasicMaterial({ color: 0x2060ff }));
    l1.position.set(-0.32, t.cab[1][1] + 0.22, -0.3); l2.position.set(0.32, t.cab[1][1] + 0.22, -0.3); g.add(l1, l2); zwaai = { l1, l2 };
  }
  if (soort === "speler") {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(t.W, 0.06, 0.45), AUTOMAT.zwart); sp.position.set(0, 1.1, t.onder[7][0] + 0.3); g.add(sp);
    const st = [-.25, .25].map(a => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.25, 0.1), AUTOMAT.zwart); s.position.set(a, 0.95, t.onder[7][0] + 0.3); g.add(s); return s; });
    const streep = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, t.L * 0.9), std({ color: 0xffffff, roughness: 0.3 })); streep.position.y = t.cab[1][1] + 0.08; g.add(streep);
    const zl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.3), new THREE.MeshBasicMaterial({ color: 0xff2020 })); zl.position.set(0, t.cab[1][1] + 0.18, -0.4); g.add(zl);
    [sp, ...st, streep, zl].forEach(m => m.visible = false);
    extra = { spoiler: [sp, ...st], streep, zl };
  }
  if (type === "busje" && soort === "verkeer" && rnd() < 0.6) {
    const s = new THREE.PlaneGeometry(2.6, 0.6), m = new THREE.MeshBasicMaterial({ map: maakTekst(kies(["PIZZA PI", "BLOEM & CO", "SNELKOERIER", "BAKKERIJ"]), "#111", "#fff", 256, 60) });
    [-1, 1].forEach(a => { const k = new THREE.Mesh(s, m); k.position.set(a * (t.W / 2 + 0.03), 1.75, -0.6); k.rotation.y = a * Math.PI / 2; g.add(k); });
  }
  scene.add(g);
  return { mesh: g, wielen, zwaai, verf, type, extra };
}

/* ---------------- wegennet voor GPS ---------------- */
const dichtsteLijn = v => LIJNEN.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
/* Kruispunten aan beide kanten van het stuk weg waar een punt op ligt */
function kruispuntenBij(p) {
  const lx = dichtsteLijn(p.x), lz = dichtsteLijn(p.z), opX = Math.abs(p.x - lx) < 10, opZ = Math.abs(p.z - lz) < 10;
  const lijnOnder = v => LIJNEN.filter(l => l <= v).pop(), lijnBoven = v => LIJNEN.find(l => l >= v);
  let uit;
  const ox = Math.abs(p.x - lx), oz = Math.abs(p.z - lz);
  if ((opX && opZ && ox < 6 && oz < 6) || (!opX && !opZ)) uit = [[lx, lz]];      // midden op een kruispunt
  else if (opX && (!opZ || ox < oz)) uit = [[lx, lijnOnder(p.z)], [lx, lijnBoven(p.z)]];   // op een weg langs z
  else uit = [[lijnOnder(p.x), lz], [lijnBoven(p.x), lz]];                     // op een weg langs x
  uit = uit.filter(([x, z]) => x != null && z != null).map(([x, z]) => [klem(x, -280, 280), klem(z, -280, 280)]);
  if (uit.length === 2 && uit[0][0] === uit[1][0] && uit[0][1] === uit[1][1]) uit.pop();
  return uit;
}
/* Kortste route over de wegen.
   Met een rijrichting (h): nooit keren op een kruispunt (dat gaf rondjes). De GPS kiest tussen
   doorrijden (eventueel een blok om) of meteen omkeren; omkeren kost 90 m extra. */
function pad(van, naar, h) {
  const key = (x, z) => x + "," + z, afst = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const buren = (x, z) => [[SP, 0], [-SP, 0], [0, SP], [0, -SP]].map(([a, b]) => [x + a, z + b]).filter(([a, b]) => Math.abs(a) <= 280 && Math.abs(b) <= 280);
  const V = [van.x, van.z], T = [naar.x, naar.z], startK = kruispuntenBij(van), doelK = kruispuntenBij(naar);
  const fx = h == null ? 0 : Math.sin(h), fz = h == null ? 0 : Math.cos(h);
  const voor = q => h == null || (q[0] - van.x) * fx + (q[1] - van.z) * fz >= -3;
  const zelfde = startK.length === 2 && doelK.length === 2 && startK.every(a => doelK.some(b => a[0] === b[0] && a[1] === b[1]));
  let beste = { kost: Infinity, punten: [] };
  const opties = startK.length === 1 ? [{ S: startK[0], O: null }] : [{ S: startK[0], O: startK[1] }, { S: startK[1], O: startK[0] }];
  opties.forEach(({ S, O }) => {
    const straf = h != null && !voor(S) ? 90 : 0, ban = h != null && O ? key(...O) : null;
    // bestemming op hetzelfde stuk weg, in de richting van S: rechtstreeks
    if (zelfde && (T[0] - V[0]) * (S[0] - V[0]) + (T[1] - V[1]) * (S[1] - V[1]) > 0) {
      const k = afst(V, T) + straf; if (k < beste.kost) beste = { kost: k, punten: [] };
    }
    // Dijkstra vanaf S (81 kruispunten)
    const D = new Map([[key(...S), afst(V, S) + straf]]), vorig = new Map(), klaar = new Set();
    for (;;) {
      let u = null, ud = Infinity; D.forEach((d, k) => { if (!klaar.has(k) && d < ud) { ud = d; u = k; } });
      if (!u) break; klaar.add(u);
      const [x, z] = u.split(",").map(Number);
      buren(x, z).forEach(([nx, nz]) => {
        const k = key(nx, nz); if (u === key(...S) && k === ban) return;         // niet terug over je eigen stuk weg
        if (!D.has(k) || D.get(k) > ud + SP) { D.set(k, ud + SP); vorig.set(k, u); }
      });
    }
    doelK.forEach(E => {
      const kE = key(...E); if (!D.has(kE)) return;
      // vanaf S terug over je eigen stuk weg naar een doel achter je = keren: niet toegestaan
      if (zelfde && h != null && kE === key(...S) && (T[0] - V[0]) * (S[0] - V[0]) + (T[1] - V[1]) * (S[1] - V[1]) <= 0) return;
      const k = D.get(kE) + afst(E, T);
      if (k < beste.kost) { const pts = []; let c = kE; while (c) { const [x, z] = c.split(",").map(Number); pts.unshift({ x, z }); c = vorig.get(c); } beste = { kost: k, punten: pts }; }
    });
  });
  const uit = beste.punten.slice();
  // sta je al midden op het eerste kruispunt (en ligt het achter je)? Dan meteen naar het volgende punt
  if (h != null && uit.length > 1 && Math.hypot(uit[0].x - van.x, uit[0].z - van.z) < 14 && !voor([uit[0].x, uit[0].z]) && voor([uit[1].x, uit[1].z])) uit.shift();
  if (!uit.length || Math.hypot(uit[uit.length - 1].x - naar.x, uit[uit.length - 1].z - naar.z) > 0.5) uit.push({ x: naar.x, z: naar.z });
  return uit;
}

/* ---------------- verkeer ---------------- */
function maakVerkeer(n) {
  const kleuren = [0x8a1c1c, 0xb8b8b8, 0x1d2a3a, 0x2f4f2f, 0xe8e4da, 0x5a2a6e, 0x23518c, 0x6d7278, 0x111111, 0xffffff, 0xc9a227, 0x7a4a2a];
  for (let i = 0; i < n; i++) {
    const taxi = i % 9 === 0;
    const kl = taxi ? 0x111111 : kies(kleuren), a = maakAuto(kl, "verkeer", taxi ? "sedan" : undefined); a.kleur = kl;
    if (taxi) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.3), new THREE.MeshBasicMaterial({ map: maakTekst("TAXI", "#111", "#F0C000", 128, 40) })); s.position.set(0, 1.68, -0.4); a.mesh.add(s); }
    const c = { ...a, asX: rnd() < 0.5, lijn: kies(LIJNEN.slice(1, -1)), richting: rnd() < 0.5 ? 1 : -1, pos: tussen(-270, 270), v: tussen(9, 13), h: 0, wacht: 0, toeter: 0 };
    zetVerkeer(c); c.h = c.doelH; verkeer.push(c);
  }
}
const richtingVan = c => c.asX ? { dx: c.richting, dz: 0 } : { dx: 0, dz: c.richting };
function zetVerkeer(c) {
  const { dx, dz } = richtingVan(c), rx = -dz, rz = dx;
  c.x = (c.asX ? c.pos : c.lijn) + rx * 4; c.z = (c.asX ? c.lijn : c.pos) + rz * 4;
  c.doelH = Math.atan2(dx, dz);
}
/* Een auto die te lang stilstaat (bijvoorbeeld in een file of na een botsing) verdwijnt en rijdt ergens anders verder */
function verplaatsVerkeer(c) {
  c.offX = c.offZ = 0;
  for (let n = 0; n < 30; n++) {
    c.asX = rnd() < 0.5; c.lijn = kies(LIJNEN.slice(1, -1)); c.richting = rnd() < 0.5 ? 1 : -1; c.pos = tussen(-260, 260);
    zetVerkeer(c); if (Math.hypot(c.x - speler.x, c.z - speler.z) > 130) break;
  }
  c.h = c.doelH; c.stil = 0; c.wacht = 0; c.mesh.position.set(c.x, 0, c.z); c.mesh.rotation.y = c.h;
}
function updateVerkeer(dt) {
  verkeer.forEach(c => {
    const { dx, dz } = richtingVan(c);
    const vooruit = (ox, oz) => { const ax = ox - c.x, az = oz - c.z, vr = ax * dx + az * dz, zij = Math.abs(ax * -dz + az * dx); return vr > 0 && vr < 11 && zij < 3.2; };
    let rem = vooruit(speler.x, speler.z);
    if (!rem) for (const o of verkeer) if (o !== c && vooruit(o.x, o.z)) { rem = true; break; }
    if (!rem) for (const p of politie.concat(patrouilles)) if (vooruit(p.x, p.z)) { rem = true; break; }
    if (!rem) for (const p of Samen.peers.values()) if (p.auto && vooruit(p.rx, p.rz)) { rem = true; break; }
    if (rem) { c.stil = (c.stil || 0) + dt; if (c.stil > 5) { verplaatsVerkeer(c); return; } c.wacht += dt; if (c.wacht > 1.5 && c.toeter <= 0 && Math.hypot(speler.x - c.x, speler.z - c.z) < 14) { Geluid.toeter(0.7); c.toeter = 6; } }
    else { c.wacht = 0; c.stil = 0; }
    c.toeter -= dt;
    const snel = rem ? 0 : c.v, oud = c.pos;
    c.pos += c.richting * snel * dt;
    for (const l of LIJNEN) {
      if ((oud - l) * (c.pos - l) < 0) {
        const opties = ["rechtdoor", "rechtdoor", 1, -1];
        if (Math.abs(l + c.richting * SP) > 280) opties.splice(0, 2);
        const keuze = kies(opties);
        if (keuze !== "rechtdoor") { const oudeLijn = c.lijn; c.lijn = l; c.asX = !c.asX; c.richting = keuze; c.pos = oudeLijn + c.richting * 0.5; if (Math.abs(c.pos + c.richting * 30) > 285) c.richting = -c.richting; }
        break;
      }
    }
    if (Math.abs(c.pos) > 290) { c.pos = klem(c.pos, -290, 290); c.richting = -c.richting; }
    const vx0 = c.x, vz0 = c.z; zetVerkeer(c);
    // afslaan of keren: niet in één klap naar de andere rijbaan springen, maar er rustig naartoe sturen
    if (Math.hypot(c.x - vx0, c.z - vz0) > snel * dt + 0.5) { c.offX = (c.offX || 0) + vx0 - c.x; c.offZ = (c.offZ || 0) + vz0 - c.z; }
    const fo = Math.exp(-dt * 2.6); c.offX = (c.offX || 0) * fo; c.offZ = (c.offZ || 0) * fo;
    c.h += hoekVerschil(c.doelH, c.h) * Math.min(1, dt * 4);
    c.mesh.position.set(c.x + c.offX, 0, c.z + c.offZ); c.mesh.rotation.y = c.h;
    c.wielen.forEach(w => w.children[0].rotation.x += snel * dt / 0.4);
  });
}

/* ---------------- voetgangers ---------------- */
function maakMensen(n) {
  const kleren = [0xb23a48, 0x2f5d8a, 0xd9a05b, 0x2a7a6f, 0x6b4c9a, 0xe0c25a, 0x264653, 0xd95f8a, 0x333333, 0xeeeeee];
  const huid = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
  const lijf = new THREE.CylinderGeometry(0.28, 0.32, 0.8, 8), hoofd = new THREE.SphereGeometry(0.2, 10, 8), been = new THREE.BoxGeometry(0.16, 0.8, 0.18), arm = new THREE.BoxGeometry(0.11, 0.62, 0.11);
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(), k = std({ color: LIN(kies(kleren)), roughness: 0.9 }), hm = std({ color: LIN(kies(huid)), roughness: 0.8 }), bm = std({ color: LIN(kies([0x2b2d42, 0x3a3a3a, 0x1f3b63])), roughness: 0.9 });
    const l = mesh(lijf, k, 0, 1.25, 0); l.castShadow = true; g.add(l, mesh(hoofd, hm, 0, 1.86, 0));
    const b1 = mesh(been, bm, -0.11, 0.4, 0), b2 = mesh(been, bm, 0.11, 0.4, 0), a1 = mesh(arm, k, -0.38, 1.25, 0), a2 = mesh(arm, k, 0.38, 1.25, 0);
    g.add(b1, b2, a1, a2); scene.add(g);
    mensen.push({ mesh: g, b1, b2, a1, a2, bx: kies(BLOKKEN), bz: kies(BLOKKEN), t: rnd() * 4, rv: rnd() < 0.5 ? 1 : -1, v: tussen(0.03, 0.05), ontwijk: 0, ox: 0, oz: 0 });
  }
}
function opRing(p) {
  const t = ((p.t % 4) + 4) % 4, R = 25.3, s = Math.floor(t), f = t - s;
  const hoeken = [[-R, -R], [R, -R], [R, R], [-R, R]], a = hoeken[s], b = hoeken[(s + 1) % 4];
  return { x: p.bx + a[0] + (b[0] - a[0]) * f, z: p.bz + a[1] + (b[1] - a[1]) * f, h: Math.atan2((b[0] - a[0]) * p.rv, (b[1] - a[1]) * p.rv) };
}
function updateMensen(dt) {
  mensen.forEach(p => {
    const q = opRing(p), px = q.x + p.ox, pz = q.z + p.oz;
    if (Math.abs(px - speler.x) > 120 || Math.abs(pz - speler.z) > 120) { p.mesh.visible = false; p.t += p.rv * p.v * dt; return; }
    p.mesh.visible = true;
    const dm = Math.hypot(speler.x - px, speler.z - pz);
    if ((REGELS.aanrijden || p.om) && omverCheck(p, dm, dt, px, pz)) { p.mesh.position.x = px; p.mesh.position.z = pz; return; }
    if (dm < 7 && Math.abs(speler.v) > 4 && p.ontwijk <= 0) {
      p.ontwijk = 1.0; Geluid.he();
      if (dm < 3.4 && Math.abs(speler.v) > 6) straf("🚶 Je reed iemand aan!");
      if (Math.abs(speler.v) > 15 && grondY(speler.x, speler.z) > 0) overtreding("🚶 Je scheurde over de stoep, bijna door een voetganger!");
      const ax = px - speler.x, az = pz - speler.z, n = Math.hypot(ax, az) || 1; p.sx = ax / n * 5; p.sz = az / n * 5;
    }
    if (p.ontwijk > 0) { p.ontwijk -= dt; p.ox += p.sx * dt * 0.8; p.oz += p.sz * dt * 0.8; p.mesh.position.y = STOEP + Math.sin(Math.max(0, p.ontwijk) * Math.PI) * 0.9; }
    else {
      p.mesh.position.y = STOEP; p.ox *= 0.985; p.oz *= 0.985; p.t += p.rv * p.v * dt;
      const sw = Math.sin(tijd * 7 + p.bx) * 0.5; p.b1.rotation.x = sw; p.b2.rotation.x = -sw; p.a1.rotation.x = -sw * 0.8; p.a2.rotation.x = sw * 0.8;
    }
    p.mesh.position.x = px; p.mesh.position.z = pz; p.mesh.rotation.y = q.h;
  });
}

/* GTA-regels (4BB): een voetganger die je raakt, vliegt omver, blijft even liggen en staat weer op.
   Ziet de politie het? Dan krijg je een Wanted-ster. */
function omverCheck(p, dm, dt, px, pz) {
  // alleen omver als de voetganger echt tegen de auto aan komt (binnen de vorm van de auto, aan de kant waar je heen rijdt)
  const tp = TYPES[speler.type] || TYPES.hatch, fx = Math.sin(speler.h), fz = Math.cos(speler.h), dx = px - speler.x, dz = pz - speler.z;
  const voor = dx * fx + dz * fz, zij = Math.abs(dx * fz - dz * fx), richting = speler.v >= 0 ? voor : -voor;
  const geraakt = zij < tp.W / 2 + 0.25 && Math.abs(voor) < tp.L / 2 + 0.35 && richting > tp.L / 2 - 0.9;
  if (!p.om && geraakt && Math.abs(speler.v) > 5) {
    const v = Math.abs(speler.v), n = dm || 1;
    p.om = 3.2; p.oy = 0; p.vy = 4 + v * 0.25; p.vxo = (px - speler.x) / n * v * 0.5 + speler.vx * 0.35; p.vzo = (pz - speler.z) / n * v * 0.5 + speler.vz * 0.35;
    Geluid.botsing(Math.min(14, v)); Geluid.he(); speler.v *= 0.9;
    if (patrouilles.concat(politie).some(c => Math.hypot(c.x - speler.x, c.z - speler.z) < 65)) overtreding("🚓 De politie zag je iemand aanrijden!");
  }
  if (!p.om) return false;
  p.om -= dt;
  if (p.om > 1.2) {                                                   // vliegen en neerkomen
    p.vy -= 22 * dt; p.oy = Math.max(0, p.oy + p.vy * dt); if (p.oy === 0) { p.vy = 0; p.vxo *= 0.8; p.vzo *= 0.8; }
    p.ox += p.vxo * dt; p.oz += p.vzo * dt;
    p.mesh.rotation.x = Math.min(Math.PI / 2, p.mesh.rotation.x + dt * 9);
  } else p.mesh.rotation.x = Math.max(0, (p.om / 1.2) * Math.PI / 2);   // weer opstaan
  p.mesh.position.y = STOEP + p.oy + 0.15;
  if (p.om <= 0) { p.om = 0; p.mesh.rotation.x = 0; p.oy = 0; }
  return true;
}
/* ---------------- munten, remsporen, vonken ---------------- */
function plekOpWeg() { const asX = rnd() < 0.5, l = kies(LIJNEN.slice(1, -1)), p = tussen(-260, 260), o = rnd() < 0.5 ? 4 : -4; return asX ? { x: p, z: l + o } : { x: l + o, z: p }; }
function maakMuntjes(n) {
  const geo = new THREE.CylinderGeometry(0.9, 0.9, 0.2, 20); geo.rotateX(Math.PI / 2);
  const mat = std({ color: LIN(0xF0C000), metalness: 1, roughness: 0.25, emissive: LIN(0x6b4f00), emissiveIntensity: 0.6 });
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat); const p = plekOpWeg(); m.position.set(p.x, 1.4, p.z); scene.add(m); muntjes.push({ mesh: m, weg: 0 }); }
}
/* =============================================================
   BUIT JATTEN 💰 — ergens in de stad ligt een buit. Pak hem en breng hem
   naar SPUIT & WIS (€) voor +15 🪙. Klasgenoten (samen rijden) kunnen je
   buit jatten door tegen je aan te rijden. Je eigen munten raak je nooit kwijt.
   ============================================================= */
const BUIT_WAARDE = 15;
let buit = null, buitMesh = null, buitBord = null, buitWacht = 3, jatWacht = 0;
function maakBuit() {
  buitMesh = new THREE.Group();
  const zak = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), std({ color: LIN(0x9a6a2f), roughness: 0.9 })); zak.scale.set(1, 1.15, 1); zak.position.y = 1.2;
  const knoop = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 0.5, 10), std({ color: LIN(0x7a5020), roughness: 0.9 })); knoop.position.y = 2.45;
  const straal = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 40, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xF0C000, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); straal.position.y = 20;
  const s = bord("💰 BUIT", "#000", "#F0C000", 5, 2); s.position.y = 4.6;
  buitMesh.add(zak, knoop, straal, s); buitMesh.visible = false; scene.add(buitMesh);
  buitBord = bord("💰", "#000", "rgba(0,0,0,0)", 2.6, 2.6); buitBord.visible = false; scene.add(buitBord);
}
function plaatsBuit() {
  let p = plekOpWeg();
  for (let n = 0; n < 40; n++) { const d = Math.hypot(p.x - speler.x, p.z - speler.z); if (d > 80 && d < 220) break; p = plekOpWeg(); }
  buit = { x: p.x, z: p.z }; buitMesh.position.set(p.x, 0, p.z); buitMesh.visible = true;
}
function zetBuitBij(aan) { speler.buit = aan; Samen.zend(mijnInfoVeilig()); }
function updateBuit(dt) {
  if (!buitMesh) return;
  jatWacht -= dt;
  if (!buit && !speler.buit) { buitWacht -= dt; if (buitWacht <= 0) plaatsBuit(); }
  if (buit) {
    buitMesh.rotation.y += dt * 1.5; buitMesh.children[0].position.y = 1.2 + Math.sin(tijd * 3) * 0.2;
    if (Math.hypot(speler.x - buit.x, speler.z - buit.z) < 3.4) {
      buit = null; buitMesh.visible = false; zetBuitBij(true); Geluid.munt();
      toast("💰 Je hebt de buit! Breng hem naar SPUIT & WIS (groene € op de kaart) voor +" + BUIT_WAARDE + " 🪙. Pas op: klasgenoten kunnen hem jatten!", 3600);
    }
  }
  buitBord.visible = !!speler.buit;
  if (speler.buit) {
    buitBord.position.set(speler.x, (speler.y || 0) + 4.6 + Math.sin(tijd * 4) * 0.15, speler.z);
    if (Math.hypot(speler.x - GARAGE.x, speler.z - GARAGE.z) < 10) {
      zetBuitBij(false); buitWacht = 15; Geluid.bezoek(); banner("Buit binnen!", "+" + BUIT_WAARDE + " 🪙", "#F0C000", 2400);
      if (window.Spel) Spel.munt(BUIT_WAARDE);
    }
  }
  // jatten: rijd tegen een klasgenoot met een buit aan
  if (!speler.buit && jatWacht <= 0) Samen.peers.forEach(p => {
    if (speler.buit || !p.auto || !p.info.b || Math.hypot(p.rx - speler.x, p.rz - speler.z) > 5.2 || Math.abs(speler.v) < 3) return;
    Samen.zend({ t: "e", e: "jat", naar: p.id }); p.info.b = 0; zetLabel(p); jatWacht = 4; buitWacht = 15;
    if (window.Spel) Spel.munt(BUIT_WAARDE);                              // gejat geld gaat meteen op je rekening
    Geluid.munt(); banner("Gejat!", "+" + BUIT_WAARDE + " 🪙 op je rekening", "#F0C000", 2400);
    toast(`😈 Je jatte de buit van ${p.info.n || "een klasgenoot"}: +${BUIT_WAARDE} 🪙 staat meteen op je rekening!`, 3000);
  });
}
/* =============================================================
   SCHANSEN 🔥 — rijd hard (minstens zo'n 70 km/u) over een schans en spring
   door de vuurring. Gelukt? Dan maak je een opdracht en krijg je een grote bonus.
   ============================================================= */
const STUNT_BONUS = 50;
const SCHANSEN = [{ x: -140, z: -105 }, { x: 140, z: 105 }, { x: 210, z: -175 }, { x: -210, z: 175 }];
const RING_AFST = 16, RING_Y = 5.6, RING_R = 3.4;
function maakSchansen() {
  const hout = std({ color: LIN(0xb5541b), roughness: 0.7 }), streep = std({ color: LIN(0xF0C000), roughness: 0.5 });
  SCHANSEN.forEach(s => {
    const g = new THREE.Group();
    // dubbele schans (je kunt er van twee kanten op): driehoek van 12 m lang, 1,8 m hoog, 7 m breed
    const vorm = new THREE.Shape(); vorm.moveTo(-6, 0); vorm.lineTo(0, 1.8); vorm.lineTo(6, 0); vorm.lineTo(-6, 0);
    const geo = new THREE.ExtrudeGeometry(vorm, { depth: 7, bevelEnabled: false }); geo.translate(0, 0, -3.5); geo.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(geo, hout); m.castShadow = m.receiveShadow = true; g.add(m);
    [-3.2, 3.2].forEach(x => { const r = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 12.2), streep); r.position.set(x, 0.92, 0); r.rotation.x = 0; g.add(r); });
    const ringen = [-1, 1].map(k => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.35, 10, 36), new THREE.MeshBasicMaterial({ color: 0xff6a00 }));
      ring.position.set(0, RING_Y, k * RING_AFST); g.add(ring);
      const paal = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, RING_Y - RING_R, 8), std({ color: LIN(0x333333) })); paal.position.set(RING_R + 0.4, (RING_Y - RING_R) / 2, k * RING_AFST); g.add(paal);
      return ring;
    });
    const b = bord("🔥 STUNT +" + STUNT_BONUS + " 🪙", "#000", "#ff6a00", 6, 1.6); b.position.set(0, RING_Y + RING_R + 1.6, 0); g.add(b);
    g.position.set(s.x, 0, s.z); scene.add(g);
    s.ringen = ringen; s.wacht = 0;
  });
}
let inLucht = false, sprongVy = 0, stuntKlaar = null, stuntWacht = 0;
function updateSchansen(dt) {
  stuntWacht -= dt;
  SCHANSEN.forEach(s => {
    s.wacht -= dt;
    s.ringen.forEach(r => { r.rotation.z += dt * 2; r.material.color.setHex(s.wacht > 0 ? 0x39ff6a : (Math.floor(tijd * 6) % 2 ? 0xff6a00 : 0xffd000)); });
    const ax = speler.x - s.x, az = speler.z - s.z;
    // opspringen bovenaan de schans
    if (!inLucht && Math.abs(ax) < 3.6 && Math.abs(az) < 1.2 && Math.abs(speler.v) > 9) {
      inLucht = true; sprongVy = 5 + Math.abs(speler.v) * 0.36; speler.y = 1.8; Geluid.botsing(4);
    }
    // door de ring?
    if (inLucht && s.wacht <= 0 && Math.abs(ax) < RING_R && Math.abs(Math.abs(az) - RING_AFST) < 1.6 && Math.abs(speler.y + 0.9 - RING_Y) < RING_R) {
      s.wacht = 20; stuntKlaar = s; Geluid.pling(); banner("STUNT!", "🔥 Door de ring gesprongen!", "#ff6a00", 1800);
    }
  });
}
/* hoogte van de auto: op de schans omhoog, in de inLucht valt hij terug */
function updateHoogte(dt) {
  if (inLucht) {
    sprongVy -= 24 * dt; speler.y += sprongVy * dt;
    const g = grondY(speler.x, speler.z);
    speler.mesh.rotation.x = klem(-sprongVy * 0.025, -0.35, 0.35);
    if (speler.y <= g) {
      speler.y = g; inLucht = false; speler.mesh.rotation.x = 0; Geluid.botsing(Math.min(12, Math.abs(sprongVy)));
      if (stuntKlaar && stuntWacht <= 0 && window.Spel && Spel.tanken) {
        stuntKlaar = null; stuntWacht = 3; speler.v = speler.vx = speler.vz = 0; keys = {};
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        Spel.tanken("stunt", { klaar: () => { if (window.Spel) Spel.munt(STUNT_BONUS); banner("STUNT-BONUS", "+" + STUNT_BONUS + " 🪙", "#F0C000", 2600); Geluid.bezoek(); } });
      }
    }
    return;
  }
  // de schans zelf: de auto gaat omhoog als hij erop rijdt
  let schansY = 0;
  SCHANSEN.forEach(s => { const ax = speler.x - s.x, az = speler.z - s.z; if (Math.abs(ax) < 3.6 && Math.abs(az) < 6) schansY = Math.max(schansY, 1.8 * (1 - Math.abs(az) / 6)); });
  speler.y += (Math.max(grondY(speler.x, speler.z), schansY) - speler.y) * Math.min(1, dt * 14);
}
function updateMuntjes(dt) {
  muntjes.forEach(m => {
    if (m.weg > 0) { m.weg -= dt; if (m.weg <= 0) { const p = plekOpWeg(); m.mesh.position.set(p.x, 1.4, p.z); m.mesh.visible = true; } return; }
    m.mesh.rotation.y += dt * 3; m.mesh.position.y = 1.4 + Math.sin(tijd * 3 + m.mesh.position.x) * 0.2;
    if (Math.hypot(speler.x - m.mesh.position.x, speler.z - m.mesh.position.z) < 3) { m.mesh.visible = false; m.weg = 20; Geluid.munt(); if (window.Spel) Spel.munt(1); }
  });
}
let spoorI = 0;
function maakEffecten() {
  const geo = new THREE.PlaneGeometry(0.36, 1.25); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  for (let i = 0; i < 1200; i++) { const m = new THREE.Mesh(geo, mat); m.visible = false; scene.add(m); sporen.push(m); }   // slipsporen blijven lang liggen
  const vg = new THREE.BoxGeometry(0.12, 0.12, 0.12), vm = new THREE.MeshBasicMaterial({ color: 0xffb703 });
  for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(vg, vm); m.visible = false; scene.add(m); vonken.push({ mesh: m, t: 0, vx: 0, vy: 0, vz: 0 }); }
}
function spoor(x, z, h) { const m = sporen[spoorI++ % sporen.length]; m.position.set(x, grondY(x, z) + 0.03, z); m.rotation.y = h; m.visible = true; }
/* ---------------- rook uit de uitlaat ---------------- */
const rook = []; let rookI = 0, rookTimer = 0;
function maakRook() {
  const [c, g] = doek(64, 64), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, "rgba(235,235,235,0.9)"); gr.addColorStop(0.5, "rgba(200,200,200,0.45)"); gr.addColorStop(1, "rgba(180,180,180,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  for (let i = 0; i < 70; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); rook.push({ s, t: 0, vx: 0, vy: 0, vz: 0, max: 1 }); }
}
function puf(dik) {
  const t = TYPES[speler.type] || TYPES.hatch, lz = t.onder[7][0] - 0.25, fx = Math.sin(speler.h), fz = Math.cos(speler.h), cx = Math.cos(speler.h), cz = -Math.sin(speler.h);
  [-0.45, 0.45].forEach(lx => {
    const r = rook[rookI++ % rook.length];
    r.s.position.set(speler.x + fx * lz + cx * lx, (speler.y || 0) + 0.35, speler.z + fz * lz + cz * lx);
    r.t = r.max = 0.9 + dik * 0.9; r.vx = -fx * (1.5 + dik * 2) + tussen(-0.4, 0.4); r.vz = -fz * (1.5 + dik * 2) + tussen(-0.4, 0.4); r.vy = 0.8 + dik;
    r.groot = 0.5 + dik * 0.7; r.dik = 0.35 + dik * 0.35; r.s.visible = true;
  });
}
function updateRook(dt, gas) {
  if (!rook.length) return;
  rookTimer -= dt;
  const v = Math.abs(speler.v), burnout = gas && v < 8, dik = burnout ? 1 : gas ? 0.5 : 0.15;
  if (rookTimer <= 0) { puf(dik); rookTimer = burnout ? 0.05 : gas ? 0.09 : 0.35; }
  rook.forEach(r => {
    if (r.t <= 0) return;
    r.t -= dt; const k = 1 - r.t / r.max;
    r.s.position.x += r.vx * dt; r.s.position.y += r.vy * dt; r.s.position.z += r.vz * dt; r.vx *= 0.96; r.vz *= 0.96;
    const s = r.groot + k * 2.2; r.s.scale.set(s, s, 1); r.s.material.opacity = Math.max(0, r.dik * (1 - k));
    if (r.t <= 0) r.s.visible = false;
  });
}
function vonkenBij(x, z) { vonken.forEach(v => { v.t = 0.6; v.mesh.visible = true; v.mesh.position.set(x, 1, z); v.vx = tussen(-8, 8); v.vy = tussen(3, 9); v.vz = tussen(-8, 8); }); }
function updateVonken(dt) { vonken.forEach(v => { if (v.t <= 0) return; v.t -= dt; v.vy -= 25 * dt; v.mesh.position.x += v.vx * dt; v.mesh.position.y = Math.max(0.1, v.mesh.position.y + v.vy * dt); v.mesh.position.z += v.vz * dt; if (v.t <= 0) v.mesh.visible = false; }); }

/* ---------------- botsen ---------------- */
function botsUit(o, r) {
  let geraakt = null;
  for (const b of OBST) {
    if (o.x < b.a - r || o.x > b.b + r || o.z < b.c - r || o.z > b.d + r) continue;
    const cx = klem(o.x, b.a, b.b), cz = klem(o.z, b.c, b.d), dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    let nx, nz;
    if (d > 0.0001) { nx = dx / d; nz = dz / d; o.x = cx + nx * r; o.z = cz + nz * r; }
    else { const op = [[o.x - b.a, -1, 0], [b.b - o.x, 1, 0], [o.z - b.c, 0, -1], [b.d - o.z, 0, 1]].sort((p, q) => p[0] - q[0]); [, nx, nz] = op[0]; if (nx) o.x = nx < 0 ? b.a - r : b.b + r; else o.z = nz < 0 ? b.c - r : b.d + r; }
    geraakt = { nx, nz };
  }
  return geraakt;
}

/* =============================================================
   SPELER
   ============================================================= */
/* =============================================================
   PIMP JE AUTO — alles wat je in de garage koopt (gta-garage.js)
   S.auto = { type, lak, velg, banden, spoiler, sticker, neon, toeter, radio, zwaai, uitlaat, nitro }
   ============================================================= */
const SNELHEID = { hatch: 31, sedan: 32, suv: 31, busje: 28, sport: 42, limo: 30, pickup: 31, bus: 24, ijs: 27, kart: 38, motor: 40, fiets: 15, taxi: 32, ambu: 31, truck: 24, brandweer: 26, cabrio: 40 };
const LAKKEN = { wit: 0xe8e8e8, zwart: 0x15161a, rood: 0xd0201b, oranje: 0xff7a00, groen: 0x2fa84f, roze: 0xE924D5, cyaan: 0x45EDFF, paars: 0x7b2ff7, goud: 0xF5C542, chroom: 0xdfe6ee, mat: 0x26282c };
const VELGEN = { chroom: [0xc9ced3, 0], zwart: [0x18181a, 0], goud: [0xF5C542, 0], roze: [0xff2bd6, 1], blauw: [0x2bf0ff, 1] };
const NEONS = { roze: 0xff2bd6, blauw: 0x2bf0ff, groen: 0x39ff6a };
function autoKeuze() {
  if (gestolenAuto) { const S0 = window.Spel && Spel.staat(); return Object.assign({ lak: "wit", velg: "chroom", banden: "normaal", spoiler: "geen", sticker: "geen", toeter: "normaal", motor: "auto", radio: S0 && S0.auto ? S0.auto.radio : "pi" }, gestolenAuto); }
  const S = window.Spel && Spel.staat(); const a = Object.assign({}, (S && S.auto) || {});
  if (!a.type) a.type = S && S.game && S.game.gekocht.includes("sport") ? "sport" : "hatch";
  if (!a.lak) { const oud = { "#E924D5": "roze", "#45EDFF": "cyaan", "#F5C542": "goud" }[S && S.kleur]; a.lak = oud || "wit"; }
  if (a.zwaai == null) a.zwaai = !!(S && S.game && S.game.gekocht.includes("zwaai"));
  return a;
}
function decal(soort, kleur) {
  const [c, g] = doek(512, 96);
  if (soort === "vlammen") {
    const gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, "#ffe000"); gr.addColorStop(0.5, "#ff7a00"); gr.addColorStop(1, "rgba(220,20,0,0)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 20);
    for (let i = 0; i < 6; i++) { const x = 60 + i * 75; g.quadraticCurveTo(x - 20, 0, x + 40, 8 + (i % 2) * 14); g.quadraticCurveTo(x, 40, x + 10, 48); }
    for (let i = 5; i >= 0; i--) { const x = 60 + i * 75; g.quadraticCurveTo(x + 40, 60, x + 20, 90 - (i % 2) * 14); g.quadraticCurveTo(x - 10, 70, x - 20, 76); }
    g.lineTo(0, 76); g.closePath(); g.fill();
  } else if (soort === "bliksem") {
    g.fillStyle = kleur || "#ffd400"; g.beginPath(); g.moveTo(10, 40); g.lineTo(200, 20); g.lineTo(180, 46); g.lineTo(380, 26); g.lineTo(350, 54); g.lineTo(502, 48); g.lineTo(330, 76); g.lineTo(350, 52); g.lineTo(160, 72); g.lineTo(180, 50); g.closePath(); g.fill();
  } else if (soort === "nummer") {
    g.fillStyle = "#fff"; g.beginPath(); g.arc(256, 48, 44, 0, 7); g.fill(); g.fillStyle = "#111"; g.font = "900 70px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("1", 256, 52);
  }
  const tx = new THREE.CanvasTexture(c); tx.anisotropy = 4; if (tx.encoding !== undefined) tx.encoding = THREE.sRGBEncoding; return tx;
}
function bouwSpelerAuto() {
  const S = window.Spel && Spel.staat(); let k = autoKeuze();
  const typeOk = TYPES[k.type] ? k.type : "hatch", t = TYPES[typeOk];
  if (typeOk === "motor" || typeOk === "fiets") k = Object.assign({}, k, { spoiler: "geen", sticker: "geen", banden: "normaal" });
  if (t.ladder || t.streep) k = Object.assign({}, k, { zwaai: true });
  if (speler.mesh) { if (koplamp) speler.mesh.remove(koplamp, koplamp.target); scene.remove(speler.mesh); }
  const a = maakAuto(k.kleurHex != null ? k.kleurHex : (LAKKEN[k.lak] || LAKKEN.wit), "speler", typeOk);
  speler.mesh = a.mesh; speler.wielen = a.wielen; speler.verf = a.verf; speler.extra = a.extra; speler.type = typeOk;
  const monster = k.banden === "monster", g = a.mesh, hoger = monster ? t.r * 1.5 : k.banden === "groot" ? t.r * 0.35 : 0, wielSchaal = monster ? 2.3 : 1.35;
  // lak: chroom glimt, mat is dof
  if (k.lak === "chroom") { a.verf.metalness = 1; a.verf.roughness = 0.06; }
  if (k.lak === "mat") { a.verf.metalness = 0.1; a.verf.roughness = 0.85; if (a.verf.clearcoat !== undefined) a.verf.clearcoat = 0; }
  // velgen en banden
  const [vk, vgloed] = VELGEN[k.velg] || VELGEN.chroom;
  const vm = std({ color: LIN(vk), roughness: 0.25, metalness: vgloed ? 0.2 : 1, emissive: vgloed ? LIN(vk) : 0x000000, emissiveIntensity: vgloed ? 0.9 : 0 });
  g.children.forEach(c => { if (!a.wielen.includes(c)) c.position.y += hoger; });
  a.wielen.forEach(w => { w.children[1].material = vm; if (hoger) { w.scale.setScalar(wielSchaal); w.position.y = t.r * wielSchaal; w.position.x *= monster ? 1.35 : 1.06; } });
  // spoiler
  const ex = a.extra; ex.spoiler.forEach(s => s.visible = k.spoiler === "klein"); ex.streep.visible = k.sticker === "strepen";
  if (k.spoiler === "gt") {
    const vleugel = new THREE.Mesh(new THREE.BoxGeometry(t.W + 0.2, 0.07, 0.6), AUTOMAT.zwart); vleugel.position.set(0, t.onder[6][1] + 0.62 + hoger, t.onder[7][0] + 0.28); g.add(vleugel);
    [-1, 1].forEach(s => { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.62), AUTOMAT.zwart); pl.position.set(s * (t.W / 2 + 0.1), t.onder[6][1] + 0.7 + hoger, t.onder[7][0] + 0.28); g.add(pl);
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.1), AUTOMAT.zwart); st.position.set(s * 0.45, t.onder[6][1] + 0.3 + hoger, t.onder[7][0] + 0.3); g.add(st); });
  }
  // stickers
  if (k.sticker === "strepen") { const s2 = ex.streep.clone(); s2.scale.set(1, 1, 0.42); s2.position.set(0, (t.onder[3][1] + t.onder[4][1]) / 2 + 0.06 + hoger, (t.onder[3][0] + t.onder[4][0]) / 2); s2.rotation.x = -Math.atan2(t.onder[4][1] - t.onder[3][1], t.onder[3][0] - t.onder[4][0]); g.add(s2); }
  if (k.sticker === "vlammen" || k.sticker === "bliksem" || k.sticker === "nummer") {
    const m = new THREE.MeshBasicMaterial({ map: decal(k.sticker), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const geo = k.sticker === "nummer" ? new THREE.PlaneGeometry(2.6, 0.5) : new THREE.PlaneGeometry(t.L * 0.72, 0.42);
    [-1, 1].forEach(s => { const d = new THREE.Mesh(geo, m); d.position.set(s * (t.W / 2 - 0.02), 0.62 + hoger + (t.dicht ? 0.2 : 0), 0.15); d.rotation.y = s * Math.PI / 2; if (s < 0) d.scale.x = -1; g.add(d); });
  }
  // neon onder de auto
  ex.neon = null;
  if (k.neon) {
    const [c, gg] = doek(128, 128), gr = gg.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.55, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    gg.fillStyle = gr; gg.fillRect(0, 0, 128, 128);
    const n = new THREE.Mesh(new THREE.PlaneGeometry(t.W + 2.4, t.L + 2.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: NEONS[k.neon] || 0xff2bd6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    n.rotation.x = -Math.PI / 2; n.position.y = 0.06; g.add(n); ex.neon = { mesh: n, regenboog: k.neon === "regenboog" };
  }
  // zwaailicht
  ex.zl.visible = !!k.zwaai; ex.zl.position.y += hoger;
  // uitlaat met vlammen
  ex.vlammen = [];
  if (k.uitlaat) {
    const buis = new THREE.CylinderGeometry(0.09, 0.09, 0.35, 10).rotateX(Math.PI / 2);
    [-0.45, 0.45].forEach(x => {
      g.add(mesh(buis, AUTOMAT.velg, x, 0.3 + hoger, t.onder[7][0] - 0.05));
      const v = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff8a00, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
      v.position.set(x, 0.3 + hoger, t.onder[7][0] - 0.6); v.visible = false; g.add(v); ex.vlammen.push(v);
    });
  }
  speler.nitro = !!(k.nitro || k.booster); speler.booster = !!k.booster; speler.turbo = !!k.turbo; speler.max = (SNELHEID[typeOk] || 24) * (k.turbo ? 1.15 : 1);
  if (k.turbo && typeOk !== "motor" && typeOk !== "fiets") { const sc = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.7), AUTOMAT.zwart); sc.position.set(0, t.onder[3][1] + 0.1 + hoger, t.onder[3][0] - 0.55); g.add(sc); } speler.toeter = k.toeter || "normaal";
  Geluid.zender(k.radio || "pi"); Geluid.motorSoort(k.motor && k.motor !== "auto" ? k.motor : k.banden === "monster" ? "truck" : typeOk === "sport" || k.uitlaat ? "stoer" : typeOk === "busje" || typeOk === "bus" || typeOk === "ijs" || typeOk === "truck" || typeOk === "brandweer" || typeOk === "ambu" ? "zwaar" : typeOk === "fiets" ? "elektrisch" : typeOk === "motor" || typeOk === "kart" ? "race" : "normaal");
  if (koplamp) { koplamp.position.y = 0.8 + hoger; g.add(koplamp, koplamp.target); }
  g.position.set(speler.x, speler.y, speler.z); g.rotation.y = speler.h;
  const nb = H("h3dNitro"); if (nb) nb.style.display = speler.nitro ? "" : "none";
}
function stelAutoIn() {
  const S = window.Spel && Spel.staat(); if (!S || !scene) return;
  const k = autoKeuze(), sleutel = JSON.stringify(k);
  if (speler.sleutel === sleutel && speler.mesh) return;
  speler.sleutel = sleutel; bouwSpelerAuto();
}
/* ---------------- nitro (Shift of 🔥-knop) ---------------- */
let nitroTijd = 0, nitroWacht = 0;
function nitro() {
  if (!speler.nitro) { toast("🔥 Nitro kun je kopen in de 🔧 Werkplaats.", 2200); return; }
  if (nitroWacht > 0) { toast(`🔥 Nitro laadt nog op (${Math.ceil(nitroWacht)} s)`, 1200); return; }
  nitroTijd = speler.booster ? 3.5 : 2.5; nitroWacht = speler.booster ? 5 : 9; Geluid.nitro(); banner("NITRO!", "", "#ff7a00", 900);
}
/* Showroom: de camera draait even om je auto heen (na iets kopen) */
let showroom = 0;
/* ---------------- energie ---------------- */
const VOLLE_ACCU = 4500;                                  // meters rijden op een volle accu (lang!)
let leegGemeld = false, bijnaGemeld = false;
function verbruik(afstand, energie) {
  if (!window.Spel || !Spel.zetEnergie || afstand <= 0) return;
  const nieuw = Math.max(0, energie - afstand / VOLLE_ACCU * 100); Spel.zetEnergie(nieuw);
  if (nieuw < 20 && !bijnaGemeld) { bijnaGemeld = true; toast("⚡ Je energie is bijna op! Klik op ⚡ (of toets E) en maak een vraag om op te laden.", 3800); Geluid.pling(); }
  if (nieuw <= 0 && !leegGemeld) { leegGemeld = true; speler.v = Math.min(speler.v, 3); autopiloot = false; banner("Energie op", "Maak een vraag om op te laden", "#3FA9F5", 2200); setTimeout(() => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); Spel.tanken(true); }, 900); }
  if (nieuw > 20) bijnaGemeld = false;
  if (nieuw > 5) leegGemeld = false;
}
/* =============================================================
   LOOPINGS 🌀 — rijd met vaart (minstens ±60 km/u) de looping in en je
   auto gaat helemaal over de kop. Gelukt = +20 🪙.
   ============================================================= */
const LOOP_BONUS = 20, LOOP_R = 9;
const LOOPINGS = [{ x: -70, z: 105 }, { x: 70, z: -105 }];
let looping = null;
function maakLoopings() {
  const asfalt = std({ color: LIN(0x3a3d44), roughness: 0.8, side: THREE.DoubleSide }), neon = new THREE.MeshBasicMaterial({ color: 0x45EDFF, side: THREE.DoubleSide });
  LOOPINGS.forEach(L => {
    const g = new THREE.Group(), N = 72;
    const band = (breed, mat, hoogte) => {
      const pos = [], idx = [];
      for (let i = 0; i <= N; i++) {
        const a = i / N * Math.PI * 2, zij = -2.4 + 4.8 * i / N, z = LOOP_R * Math.sin(a), y = LOOP_R * (1 - Math.cos(a)) + hoogte;
        const ny = Math.cos(a), nz = -Math.sin(a);                    // naar binnen gericht
        const yy = y - (hoogte ? 0 : 0) , zz = z;
        pos.push(zij - breed / 2, yy + ny * 0.02, zz + nz * 0.02, zij + breed / 2, yy + ny * 0.02, zz + nz * 0.02);
        if (i) { const b = (i - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      return new THREE.Mesh(geo, mat);
    };
    const baan = new THREE.Group();
    baan.add(band(6.4, asfalt, 0.05));
    [-3.3, 3.3].forEach(dx => { const r = band(0.35, neon, 0.12); r.position.x = dx; baan.add(r); });
    const terug = baan.clone(); terug.rotation.y = Math.PI;                  // tweede looping: van de andere kant in te rijden
    g.add(baan, terug);
    [-1, 1].forEach(k => { const paal = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, LOOP_R * 2, 8), std({ color: LIN(0x444444) })); paal.position.set(k * 4.6, LOOP_R, 0); g.add(paal); });
    const b = bord("🌀 LOOPING +" + LOOP_BONUS + " 🪙", "#000", "#45EDFF", 7, 1.6); b.position.set(0, LOOP_R * 2 + 2.5, 0); g.add(b);
    g.position.set(L.x, 0, L.z); scene.add(g); L.wacht = 0;
  });
}
function checkLooping(dt) {
  LOOPINGS.forEach(L => {
    L.wacht -= dt;
    const ax = speler.x - L.x, az = speler.z - L.z;
    const ch = Math.cos(speler.h), richting = ch > 0.5 ? 1 : ch < -0.5 ? -1 : 0, voor = az * richting;
    if (!looping && richting && Math.abs(ax) < 6 && voor > -4 && voor < 1) {
      if (speler.v > 13) looping = { L, t: 0, r: richting, v: Math.max(speler.v, 18), duur: Math.max(1.1, Math.PI * 2 * LOOP_R / Math.max(speler.v, 18)) };
      else if (speler.v > 3 && (L.melding || 0) < tijd) { L.melding = tijd + 4; toast("🌀 Te langzaam voor de looping! Neem een aanloop en geef vol gas (minstens 50 km/u).", 2400); }
    }
  });
}
function updateLooping(dt) {
  const lp = looping; lp.t += dt / lp.duur;
  const k = Math.min(1, lp.t), a = k * Math.PI * 2;
  speler.x = lp.L.x + lp.r * (-2.4 + 4.8 * k); speler.z = lp.L.z + lp.r * LOOP_R * Math.sin(a); speler.y = LOOP_R * (1 - Math.cos(a)) + 0.1;
  speler.h = lp.r > 0 ? 0 : Math.PI; speler.v = lp.v; speler.vx = 0; speler.vz = lp.r * lp.v;
  speler.mesh.position.set(speler.x, speler.y, speler.z); speler.mesh.rotation.set(-a * lp.r, speler.h, 0);
  if (k >= 1) {
    looping = null; speler.y = 0; speler.mesh.rotation.set(0, speler.h, 0); speler.z = lp.L.z + lp.r * 1.5;
    if (lp.L.wacht <= 0) { lp.L.wacht = 15; banner("LOOPING!", "+" + LOOP_BONUS + " 🪙", "#45EDFF", 2200); Geluid.bezoek(); if (window.Spel) Spel.munt(LOOP_BONUS); }
    else banner("LOOPING!", "", "#45EDFF", 1400);
  }
}
/* =============================================================
   UITSTAPPEN EN LOPEN 🚶 — stap uit (U of 🚶) als je stilstaat, loop rond,
   ga winkels binnen (kledingwinkel, kapper, arcadehal, snackbar) en spuit
   voetgangers nat met je waterpistool 💦 (spatie). Stap weer in bij je auto.
   ============================================================= */
let teVoet = false, persoon = null, spuitWacht = 0, waterDruppels = [], deurWacht = 0;
const DEUREN = [
  { id: "kleding", naam: "👕 KLEDING", kleur: 0xE924D5, x: 105, z: 12.4, h: Math.PI },
  { id: "kapper", naam: "💈 KAPPER", kleur: 0x45EDFF, x: -105, z: 12.4, h: Math.PI },
  { id: "arcade", naam: "🕹️ ARCADE", kleur: 0xF0C000, x: 105, z: -12.4, h: 0 },
  { id: "snack", naam: "🍔 SNACKBAR", kleur: 0xff7a00, x: -105, z: -12.4, h: 0 }
];
function maakDeuren() {
  DEUREN.forEach(d => {
    const g = new THREE.Group();
    const lijst = std({ color: LIN(0x1b1b20), roughness: 0.6 });
    g.add(mesh(new THREE.BoxGeometry(3.4, 0.3, 0.5), lijst, 0, 3.3, 0), mesh(new THREE.BoxGeometry(0.3, 3.3, 0.5), lijst, -1.6, 1.65, 0), mesh(new THREE.BoxGeometry(0.3, 3.3, 0.5), lijst, 1.6, 1.65, 0));
    const licht = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 3.1), new THREE.MeshBasicMaterial({ color: d.kleur, transparent: true, opacity: 0.55 })); licht.position.set(0, 1.6, 0.05); g.add(licht);
    const mat = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: d.kleur, transparent: true, opacity: 0.35 })); mat.rotation.x = -Math.PI / 2; mat.position.set(0, STOEP + 0.03, 1.4); g.add(mat);
    const b = bord(d.naam, "#000", hexCss(d.kleur), 6, 1.5); b.position.set(0, 4.6, 0.3); g.add(b);
    g.position.set(d.x, 0, d.z); g.rotation.y = d.h; scene.add(g); d.licht = licht;
  });
}
const KLEUR_HUID = 0xe0ac69;
function maakPersoon(ander) {
  const P = ander || (window.Spel && Spel.staat() && Spel.staat().persoon) || {};
  const shirt = std({ color: LIN(P.shirtKleur || 0x2f5d8a), roughness: 0.85 }), broek = std({ color: LIN(P.broekKleur || 0x1f3b63), roughness: 0.9 }), huid = std({ color: LIN(P.huid || KLEUR_HUID), roughness: 0.8 });
  const haar = std({ color: LIN(P.haarKleur || 0x3b2414), roughness: 0.7 }), schoen = std({ color: LIN(P.schoenKleur || 0xf2f2f2), roughness: 0.6 }), zwart = std({ color: LIN(0x111111), roughness: 0.3 });
  const g = new THREE.Group();
  const armMat = P.zwem ? huid : shirt, beenMat = P.zwem ? huid : broek, voetMat = P.zwem ? huid : schoen;
  if (P.zwem) g.add(mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.3, 12), broek, 0, 0.88, 0));
  const lijf = mesh(new THREE.CylinderGeometry(0.27, 0.31, 0.8, 12), shirt, 0, 1.25, 0); lijf.castShadow = true; g.add(lijf);
  g.add(mesh(new THREE.SphereGeometry(0.21, 14, 10), huid, 0, 1.87, 0));
  const b1 = new THREE.Group(), b2 = new THREE.Group(), a1 = new THREE.Group(), a2 = new THREE.Group();
  [[b1, -0.11], [b2, 0.11]].forEach(([b, x]) => { b.position.set(x, 0.82, 0); b.add(mesh(new THREE.BoxGeometry(0.16, 0.76, 0.18), beenMat, 0, -0.38, 0), mesh(new THREE.BoxGeometry(0.18, 0.1, 0.3), voetMat, 0, -0.78, 0.05)); });
  [[a1, -0.37], [a2, 0.37]].forEach(([a, x]) => { a.position.set(x, 1.6, 0); a.add(mesh(new THREE.BoxGeometry(0.11, 0.6, 0.11), armMat, 0, -0.3, 0), mesh(new THREE.SphereGeometry(0.07, 8, 6), huid, 0, -0.62, 0)); });
  g.add(b1, b2, a1, a2);
  // waterpistool in de rechterhand
  const pistool = new THREE.Group(); pistool.add(mesh(new THREE.BoxGeometry(0.08, 0.12, 0.32), std({ color: LIN(0x45EDFF), roughness: 0.4 }), 0, 0, 0.1), mesh(new THREE.SphereGeometry(0.08, 10, 8), std({ color: LIN(0xff7a00), roughness: 0.4 }), 0, 0.1, 0));
  pistool.position.set(0, -0.62, 0.12); a2.add(pistool);
  const slip = mesh(new THREE.BoxGeometry(0.13, 0.03, 0.3), std({ color: LIN(0xff2bd6), roughness: 0.6 }), 0, -0.66, 0.1); slip.visible = false; a1.add(slip);
  // kapsel
  const k = P.kapsel || "kort";
  if (k !== "kaal") g.add(mesh(new THREE.SphereGeometry(0.225, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), haar, 0, 1.89, -0.01));
  if (k === "lang") g.add(mesh(new THREE.BoxGeometry(0.4, 0.42, 0.12), haar, 0, 1.72, -0.16));
  if (k === "kuif") { const kuif = mesh(new THREE.BoxGeometry(0.22, 0.14, 0.24), haar, 0, 2.1, 0.06); kuif.rotation.x = -0.4; g.add(kuif); }
  if (k === "krullen") for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; g.add(mesh(new THREE.SphereGeometry(0.09, 8, 6), haar, Math.sin(a) * 0.19, 2.0 + (i % 2) * 0.05, Math.cos(a) * 0.19 - 0.02)); }
  if (k === "hanenkam") g.add(mesh(new THREE.BoxGeometry(0.06, 0.2, 0.36), haar, 0, 2.15, -0.02));
  // hoofddeksel en bril
  const pet = std({ color: LIN(P.petKleur || 0xd0201b), roughness: 0.7 });
  if (P.hoofd === "pet") { g.add(mesh(new THREE.SphereGeometry(0.235, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), pet, 0, 1.92, 0)); g.add(mesh(new THREE.BoxGeometry(0.3, 0.03, 0.2), pet, 0, 1.94, 0.24)); }
  if (P.hoofd === "muts") g.add(mesh(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI / 1.7), pet, 0, 1.9, 0));
  if (P.hoofd === "cowboy") { g.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 20), pet, 0, 2.02, 0)); g.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.22, 14), pet, 0, 2.14, 0)); }
  if (P.hoofd === "kroon") g.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 8, 1, true), std({ color: LIN(0xF5C542), metalness: 1, roughness: 0.2 }), 0, 2.12, 0));
  if (P.bril) g.add(mesh(new THREE.BoxGeometry(0.34, 0.07, 0.05), zwart, 0, 1.9, 0.19));
  if (P.jas === "hoodie") g.add(mesh(new THREE.TorusGeometry(0.18, 0.06, 6, 12, Math.PI), shirt, 0, 1.68, -0.12));
  if (P.jas === "leer") g.add(mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.85, 12, 1, true), std({ color: LIN(0x1a1a1a), roughness: 0.35 }), 0, 1.23, 0));
  g.rotation.order = "YXZ"; g.userData = { b1, b2, a1, a2, slipper: slip }; return g;
}
function uitstappen() {
  if (teVoet) { instappen(); return; }
  if (looping) return;
  speler.v = speler.vx = speler.vz = 0; autopiloot = false; keys = {};
  persoon = { x: speler.x + Math.cos(speler.h) * -2.2, z: speler.z - Math.sin(speler.h) * -2.2, h: speler.h, mesh: maakPersoon(), stap: 0 };
  botsUit(persoon, 0.45); scene.add(persoon.mesh); teVoet = true;
  toast("🚶 Je bent uitgestapt! Loop met de pijltjes, Shift = rennen, spatie = springen, X = 💦 waterpistool, V = 🩴 slipper, J = 🚗 auto hierheen roepen. Ga een winkel binnen of stap weer in (U). Alle toetsen: T.", 4200);
  zetLoopKnop();
}
function instappen() {
  if (!persoon) return;
  if (cel) { toast("🔒 Je zit in de cel! Wacht even of betaal borg (B).", 2000); return; }
  if (meeMet) { uitMee(); return; }
  if (Math.hypot(persoon.x - speler.x, persoon.z - speler.z) > 5) {
    for (const [id, p] of Samen.peers) if (p.auto && !p.lo && Math.hypot(p.rx - persoon.x, p.rz - persoon.z) < 4.5) { stapBijIn(id, p); return; }
    const c = verkeer.find(c => Math.hypot(c.x - persoon.x, c.z - persoon.z) < 4.2);
    if (c) { jatAuto(c); return; }
    toast("🚗 Je auto is te ver weg. Druk op J (of de 🚗-knop) om hem te roepen, volg de pijl, of jat een auto die naast je staat!", 2600); return;
  }
  staOp(); scene.remove(persoon.mesh); if (persoon.handdoek) scene.remove(persoon.handdoek); persoon = null; teVoet = false; keys = {}; toast("🚗 Weer ingestapt!", 1200); zetLoopKnop();
}
function zetLoopKnop() { const k = H("h3dLopen"); if (k) { k.textContent = teVoet ? "🚗" : "🚶"; k.title = teVoet ? "Instappen (U)" : "Uitstappen (U)"; } voetKnoppen.style.display = teVoet ? "flex" : "none"; }
function persoonBijwerken() { Samen.zend(mijnInfoVeilig()); if (!persoon) return; scene.remove(persoon.mesh); persoon.mesh = maakPersoon(); scene.add(persoon.mesh); }
function updateLopen(dt) {
  if (meeMet && updateMee()) return;
  if (glij) return;
  const p = persoon; if (p.y == null) { p.y = grondY(p.x, p.z); p.vy = 0; }
  let diep = zwemDiepte(p.x, p.z); const zwemt = diep > 1.1, pakAan = !!(p.lig || diep > 0.2);
  if (pakAan !== !!p.zwemPak) { p.zwemPak = pakAan; scene.remove(p.mesh); const P0 = (window.Spel && Spel.staat() && Spel.staat().persoon) || {}; p.mesh = maakPersoon(pakAan ? Object.assign({}, P0, { zwem: true, hoofd: null, jas: null, broekKleur: P0.shirtKleur || 0x2bf0ff }) : P0); scene.add(p.mesh); }
  const u = p.mesh.userData;
  // liggen op het strand: energie laadt langzaam op
  if (p.lig) {
    if (keys.up || keys.down || keys.left || keys.right || keys.rem) staOp();
    else {
      p.ligT += dt; if (p.ligT > 1.5) { p.ligT = 0; if (window.Spel && Spel.zetEnergie && Spel.energie() < 100) Spel.zetEnergie(Spel.energie() + 1); }
      p.mesh.rotation.x = -Math.PI / 2; p.mesh.position.set(p.x, 0.22, p.z); u.b1.rotation.x = u.b2.rotation.x = 0; u.a1.rotation.x = u.a2.rotation.x = -2.9; p.v = 0;
      deurWacht -= dt; return;
    }
  }
  const ren = keys.rennen; let v = keys.up ? (ren ? 8 : 4.5) : keys.down ? -2.2 : 0;
  if (zwemt) v *= 0.55; else if (diep > 0) v *= 0.75; if (inBallenbak(p)) v *= 0.5;
  p.v = v;
  p.h += ((keys.left ? 1 : 0) - (keys.right ? 1 : 0)) * 2.8 * dt;
  p.x += Math.sin(p.h) * v * dt; p.z += Math.cos(p.h) * v * dt;
  botsUit(p, 0.45); parkourMuren(p);
  // niet door je eigen auto heen lopen
  const ax = p.x - speler.x, az = p.z - speler.z, ad = Math.hypot(ax, az); if (ad < 2.2 && ad > 0.01) { p.x = speler.x + ax / ad * 2.2; p.z = speler.z + az / ad * 2.2; }
  if (opStrand(p.x, p.z)) { p.x = klem(p.x, STRAND.x0, HALF); } else { p.x = klem(p.x, -HALF, HALF); p.z = klem(p.z, -HALF, HALF); }
  // springen (spatie), vallen en landen; trampoline = heel hoog
  const vl = vloerOnder(p.x, p.z, p.y);
  if (p.y > vl.y + 0.01 || p.vy > 0) {
    p.vy -= 18 * dt; p.y += p.vy * dt;
    if (p.y <= vl.y) { p.y = vl.y; if (vl.doos && vl.doos.soort === "tramp" && p.vy < -1) { p.vy = 12.5; Geluid.pling(); } else p.vy = 0; }
  } else {
    p.y = vl.y; p.vy = 0;
    if (vl.doos && vl.doos.soort === "tramp") { p.vy = 12.5; p.y += 0.02; Geluid.pling(); }
    else if (keys.rem && !p.springLos && !zwemt) { p.vy = 6.5; p.y += 0.02; p.springLos = true; }
  }
  if (!keys.rem) p.springLos = false;
  p.stap += Math.abs(v) * dt * 2.2;
  const zw = v ? Math.sin(p.stap) * 0.6 : 0, lucht = p.y > vl.y + 0.05;
  p.mesh.rotation.x = 0;
  if (zwemt) {
    const sl = tijd * 4.5; u.a1.rotation.x = Math.sin(sl) * 2.6; u.a2.rotation.x = Math.sin(sl + Math.PI) * 2.6; u.b1.rotation.x = Math.sin(sl * 2) * 0.3; u.b2.rotation.x = -u.b1.rotation.x;
    p.mesh.rotation.x = 1.25; p.mesh.position.set(p.x, zwemOpp(p.x, p.z) - 0.38 + Math.sin(tijd * 2) * 0.04, p.z);
  } else {
    u.b1.rotation.x = lucht ? -0.7 : zw; u.b2.rotation.x = lucht ? 0.4 : -zw; u.a1.rotation.x = lucht ? -2.4 : -zw * 0.8; u.a2.rotation.x = keys.spuit ? -1.45 : lucht ? -2.4 : zw * 0.8;
    p.mesh.position.set(p.x, p.y - Math.min(diep, 1.1) * 1.35, p.z);
  }
  // slipper-klap
  if (slipT > 0) { slipT -= dt; u.a1.rotation.x = -2.8 + (1 - slipT / 0.4) * 3.4; if (slipT <= 0 && u.slipper) u.slipper.visible = false; }
  p.mesh.rotation.y = p.h;
  // waterpistool (X)
  spuitWacht -= dt;
  if (keys.spuit && spuitWacht <= 0) { spuitWacht = 0.06; spuit(); }
  updateWater(dt);
  // winkel binnengaan
  deurWacht -= dt;
  DEUREN.forEach(d => {
    d.licht.material.opacity = 0.45 + Math.sin(tijd * 3) * 0.15;
    const dx = d.x + Math.sin(d.h) * 1.4, dz = d.z + Math.cos(d.h) * 1.4;
    if (deurWacht <= 0 && Math.hypot(p.x - dx, p.z - dz) < 1.7) {
      deurWacht = 2; keys = {}; p.x = dx + Math.sin(d.h) * 3.5; p.z = dz + Math.cos(d.h) * 3.5; p.h = d.h;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      if (d.id === "arcade") { if (window.openMini) window.openMini(); }
      else if (d.id === "huis") { if (window.openHuis) window.openHuis(); }
      else if (d.id === "school") { if (window.openSchool) window.openSchool(); }
      else if (UITGAAN.some(u => u.id === d.id)) { if (window.openUitgaan) window.openUitgaan(d.id); }
      else if (window.openWinkel) window.openWinkel(d.id);
    }
  });
  // munten oppakken kan ook lopend
  muntjes.forEach(m => { if (m.weg <= 0 && m.mesh.visible && Math.hypot(m.mesh.position.x - p.x, m.mesh.position.z - p.z) < 1.6) { m.mesh.visible = false; m.weg = 20; Geluid.munt(); if (window.Spel) Spel.munt(1); } });
}
function spuit() {
  const p = persoon, fx = Math.sin(p.h), fz = Math.cos(p.h);
  const d = waterDruppels.find(w => w.t <= 0) || (waterDruppels.length < 90 ? (() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.8 })); scene.add(m); const w = { m, t: 0 }; waterDruppels.push(w); return w; })() : null);
  if (!d) return;
  d.t = 0.9; d.x = p.x + fx * 0.5 + Math.cos(p.h) * 0.37; d.z = p.z + fz * 0.5 - Math.sin(p.h) * 0.37; d.y = grondY(p.x, p.z) + 1.0;
  d.vx = fx * 15 + tussen(-0.6, 0.6); d.vz = fz * 15 + tussen(-0.6, 0.6); d.vy = 2.2 + tussen(-0.4, 0.4); d.m.visible = true;
}
function updateWater(dt) {
  waterDruppels.forEach(w => {
    if (w.t <= 0) return;
    w.t -= dt; w.vy -= 9 * dt; w.x += w.vx * dt; w.y += w.vy * dt; w.z += w.vz * dt;
    w.m.position.set(w.x, w.y, w.z);
    if (w.t <= 0 || w.y < 0.1) { w.t = 0; w.m.visible = false; return; }
    // raak een voetganger
    for (const q of mensen) {
      if (!q.mesh.visible || q.om) continue;
      const mp = q.mesh.position;
      if (Math.abs(mp.x - w.x) < 0.5 && Math.abs(mp.z - w.z) < 0.5 && w.y < mp.y + 2.1) {
        w.t = 0; w.m.visible = false; natGespoten(q, w.vx, w.vz); break;
      }
    }
    if (w.t > 0) for (const c of politie.concat(patrouilles)) if (Math.abs(c.x - w.x) < 1.2 && Math.abs(c.z - w.z) < 2.4 && w.y < 2) { w.t = 0; w.m.visible = false; overtreding("💦 Je spoot de politie nat!"); break; }
  });
}
function natGespoten(q, vx, vz) {
  const v = Math.hypot(vx, vz) || 1;
  q.om = 2.6; q.oy = 0; q.vy = 3.2; q.vxo = vx / v * 2.5; q.vzo = vz / v * 2.5; q.ontwijk = 1.5;
  Geluid.he(); S_natTeller++;
  if (S_natTeller % 5 === 0) toast("💦 Splash! Al " + S_natTeller + " mensen natgespoten.", 1500);
}
let S_natTeller = 0;
function updateLoopCamera(dt) {
  const p = persoon, fx = Math.sin(p.h), fz = Math.cos(p.h), ver = meeMet ? 10 : 3.6;
  const doel = new THREE.Vector3(p.x - fx * ver, Math.max(0, p.y || 0) + (meeMet ? 4.6 : 2.4), p.z - fz * ver);
  camera.position.lerp(doel, Math.min(1, dt * 7));
  camera.lookAt(p.x + fx * 2, Math.max(0, p.y || 0) + 1.4, p.z + fz * 2);
  if (Math.abs(camera.fov - 62) > 0.1) { camera.fov = 62; camera.updateProjectionMatrix(); }
}
/* =============================================================
   NIEUWE PLEKKEN IN DE STAD
   🏟️ Stadion: mini-voetbal, schiet op het doel (+3 🪙 per goal)
   🏖️ Strand: zwem in zee of lig te zonnen (L) voor wat energie
   ⛽ Tankstation: rijd onder het dak en tank vol (met een vraag)
   🛒 Supermarkt: boodschappen = energie
   🐒 Apenjungle: parcours met horden, palen, balk en trampoline
   Te voet: spatie = springen, X = waterpistool, V = slipper 🩴
   ============================================================= */
const STADION = { bx: 175, bz: 35, x0: 153, x1: 197, z0: 21, z1: 49, gz0: 31.5, gz1: 38.5, gh: 2.4 };
const TANK = { bx: 105, bz: 105, a: 92, b: 118, c: 85, d: 99 };
const SUPER = { bx: -105, bz: -175 };
const APEN = { bx: 35, bz: 175 };
const STRAND = { x0: -385, x1: -287, z0: -62, z1: -8, zee: -330 };
const NIEUWE_BLOKKEN = [STADION, TANK, SUPER, APEN];
const isNieuwBlok = (bx, bz) => NIEUWE_BLOKKEN.some(b => b.bx === bx && b.bz === bz);
const opStrand = (x, z) => z > STRAND.z0 && z < STRAND.z1 && x < STRAND.x1;
const zwemDiepte = (x, z) => typeof BAD !== "undefined" && inBad(x, z) ? klem(Math.min(x - BAD.x0, BAD.x1 - x, z - BAD.z0, BAD.z1 - z) / 1.6, 0.4, 2) : opStrand(x, z) && x < STRAND.zee ? klem((STRAND.zee - x) / 5, 0, 2) : 0;
const zwemOpp = (x, z) => typeof BAD !== "undefined" && inBad(x, z) ? BAD.opp : -0.4;
const naarWeg = (x, z) => { const lx = dichtsteLijn(x), lz = dichtsteLijn(z); return Math.abs(x - lx) < Math.abs(z - lz) ? { x: lx, z } : { x, z: lz }; };
DEUREN.push(
  { id: "super", naam: "🛒 SUPERMARKT", kleur: 0x2fa84f, x: -105, z: -164.6, h: 0 },
  { id: "tankshop", naam: "⛽ SHOP", kleur: 0xF0C000, x: 105, z: 112.6, h: Math.PI }
);
/* alle plekken voor de kaarten (met de plek op de weg waar de GPS heen rijdt) */
function kaartPlekken() {
  const l = [
    { e: "🔧", n: "Spuit & Wis (werkplaats)", kl: "#72CC72", x: GARAGE.x, z: GARAGE.z, weg: { x: GARAGE.x, z: GARAGE.z } },
    { e: "🚓", n: "Politiebureau", kl: "#2a6bff", x: BUREAU.x, z: BUREAU.z, weg: { x: BUREAU.x, z: BUREAU.z } },
    { e: "🏟️", n: "Stadion (voetbal)", kl: "#45EDFF", x: STADION.bx, z: STADION.bz, weg: { x: 158, z: 0 } },
    { e: "🏖️", n: "Strand (zwemmen)", kl: "#F5C542", x: -303, z: -35, weg: { x: -280, z: -35 } },
    { e: "⛽", n: "Tankstation", kl: "#F0C000", x: TANK.bx, z: TANK.bz, weg: { x: 105, z: 70 } },
    { e: "🐒", n: "Apenjungle (parcours)", kl: "#ff7a00", x: APEN.bx, z: APEN.bz, weg: { x: 14, z: 140 } }
  ];
  DEUREN.forEach(d => { if (d.id !== "tankshop") l.push({ e: d.naam.split(" ")[0], n: d.naam.split(" ").slice(1).join(" ").toLowerCase().replace(/^./, c => c.toUpperCase()), kl: hexCss(d.kleur), x: d.x, z: d.z, weg: naarWeg(d.x, d.z), boven: d.h === 0 }); });
  SCHANSEN.forEach((s, i) => l.push({ e: "🔥", n: "Schans " + (i + 1), kl: "#ff6a00", x: s.x, z: s.z, weg: { x: s.x, z: s.z }, klein: true }));
  LOOPINGS.forEach((s, i) => l.push({ e: "🌀", n: "Looping " + (i + 1), kl: "#45EDFF", x: s.x, z: s.z, weg: { x: s.x, z: s.z }, klein: true }));
  return l;
}
const kleurMat = (k, r = 0.6, extra) => std(Object.assign({ color: LIN(k), roughness: r }, extra || {}));
function doos(w, h, d, mat, x, y, z, obst) { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); if (obst) obstakel(x, z, w, d); return m; }

/* ---------------- 🏟️ STADION ---------------- */
let bal = null, keepers = [], stadGoals = 0, scoreBord = null, keeperToast = 0;
function maakStadion() {
  const S0 = STADION, cx = (S0.x0 + S0.x1) / 2, cz = (S0.z0 + S0.z1) / 2, W = S0.x1 - S0.x0, D = S0.z1 - S0.z0, y0 = STOEP;
  // grasmat met lijnen
  const c = document.createElement("canvas"); c.width = 1024; c.height = 640; const g = c.getContext("2d");
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? "#2f8a3a" : "#3aa346"; g.fillRect(i * c.width / 12, 0, c.width / 12 + 1, c.height); }
  const sx = c.width / (W + 4), sz = c.height / (D + 4), X = x => (x + 2) * sx, Z = z => (z + 2) * sz;
  g.strokeStyle = "#fff"; g.lineWidth = 5; g.strokeRect(X(0), Z(0), W * sx, D * sz);
  g.beginPath(); g.moveTo(X(W / 2), Z(0)); g.lineTo(X(W / 2), Z(D)); g.stroke();
  g.beginPath(); g.ellipse(X(W / 2), Z(D / 2), 5 * sx, 5 * sz, 0, 0, 7); g.stroke();
  g.strokeRect(X(0), Z(D / 2 - 8), 7 * sx, 16 * sz); g.strokeRect(X(W - 7), Z(D / 2 - 8), 7 * sx, 16 * sz);
  g.strokeRect(X(0), Z(D / 2 - 5), 2.5 * sx, 10 * sz); g.strokeRect(X(W - 2.5), Z(D / 2 - 5), 2.5 * sx, 10 * sz);
  g.fillStyle = "#fff"; [[W / 2, D / 2], [5, D / 2], [W - 5, D / 2]].forEach(([a, b]) => { g.beginPath(); g.arc(X(a), Z(b), 5, 0, 7); g.fill(); });
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4; tex.encoding = THREE.sRGBEncoding;
  const veld = new THREE.Mesh(new THREE.PlaneGeometry(W + 4, D + 4), std({ map: tex, roughness: 0.95 })); veld.rotation.x = -Math.PI / 2; veld.position.set(cx, y0 + 0.05, cz); veld.receiveShadow = true; scene.add(veld);
  // reclameborden rondom (met 2 smalle ingangen: lopen kan, met de auto niet)
  const reclame = [0xd0201b, 0x2b6cff, 0xF0C000, 0x2fa84f, 0xE924D5].map(k => kleurMat(k, 0.5, { emissive: LIN(k), emissiveIntensity: 0.25 }));
  const bordX = (xa, xb, z) => { for (let x = xa; x < xb - 0.01; x += 4) { const e = Math.min(xb, x + 4); doos(e - x, 0.9, 0.25, reclame[Math.floor(x) % 5], (x + e) / 2, y0 + 0.45, z, true); } };
  const bordZ = (za, zb, x) => { for (let z = za; z < zb - 0.01; z += 4) { const e = Math.min(zb, z + 4); doos(0.25, 0.9, e - z, reclame[Math.floor(z) % 5], x, y0 + 0.45, (z + e) / 2, true); } };
  [S0.z0 - 0.5, S0.z1 + 0.5].forEach(z => { bordX(S0.x0 - 1, 157, z); bordX(158.8, S0.x1 + 1, z); });
  [S0.x0 - 1, S0.x1 + 1].forEach(x => { bordZ(S0.z0 - 0.5, S0.gz0, x); bordZ(S0.gz1, S0.z1 + 0.5, x); });
  // doelen met netten
  const wit = kleurMat(0xffffff, 0.3), net = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
  [-1, 1].forEach(kant => {
    const lijn = kant < 0 ? S0.x0 : S0.x1, achter = lijn + kant * 1.6, gm = (S0.gz0 + S0.gz1) / 2, gb = S0.gz1 - S0.gz0;
    [S0.gz0, S0.gz1].forEach(z => scene.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, S0.gh, 8), wit, lijn, y0 + S0.gh / 2, z)));
    const lat = mesh(new THREE.CylinderGeometry(0.07, 0.07, gb, 8), wit, lijn, y0 + S0.gh, gm); lat.rotation.x = Math.PI / 2; scene.add(lat);
    const nAchter = mesh(new THREE.PlaneGeometry(gb, S0.gh), net, achter, y0 + S0.gh / 2, gm); nAchter.rotation.y = Math.PI / 2; scene.add(nAchter);
    const nDak = mesh(new THREE.PlaneGeometry(1.6, gb), net, (lijn + achter) / 2, y0 + S0.gh, gm); nDak.rotation.x = -Math.PI / 2; scene.add(nDak);
    [S0.gz0, S0.gz1].forEach(z => scene.add(mesh(new THREE.PlaneGeometry(1.6, S0.gh), net, (lijn + achter) / 2, y0 + S0.gh / 2, z)));
    obstakel(achter + kant * 0.1, gm, 0.2, gb); obstakel((lijn + achter) / 2, S0.gz0, 1.6, 0.2); obstakel((lijn + achter) / 2, S0.gz1, 1.6, 0.2);
    // muur achter het doel
    doos(1.4, 3, D + 1, kleurMat(0x2a2d34, 0.8), lijn + kant * 2.6, y0 + 1.5, cz, true);
  });
  // tribunes (3 rijen) aan de lange kanten, met een looppad bij de ingang
  const stoel = [kleurMat(0x2b6cff, 0.5), kleurMat(0xF0C000, 0.5)], beton = kleurMat(0x8a8f98, 0.9);
  [[-1, S0.z0 - 1.4], [1, S0.z1 + 1.4]].forEach(([kant, zs]) => {
    [[S0.x0 - 2, 156.5], [160, S0.x1 + 2]].forEach(([xa, xb]) => {
      for (let r = 0; r < 3; r++) {
        const z = zs + kant * (1.5 + r * 3), h = 1 + r * 1.1;
        doos(xb - xa, h, 3, beton, (xa + xb) / 2, y0 + h / 2, z, false);
        doos(xb - xa, 0.35, 1.2, stoel[r % 2], (xa + xb) / 2, y0 + h + 0.17, z + kant * 0.6, false);
      }
      obstakel((xa + xb) / 2, zs + kant * 4.5, xb - xa, 9);
    });
  });
  // lichtmasten
  [[S0.x0 - 2.5, S0.z0 - 10], [S0.x1 + 2.5, S0.z0 - 10], [S0.x0 - 2.5, S0.z1 + 10], [S0.x1 + 2.5, S0.z1 + 10]].forEach(([x, z]) => {
    doos(0.5, 18, 0.5, kleurMat(0x999999, 0.4, { metalness: 0.6 }), x, y0 + 9, z, true);
    const l = doos(3, 1.6, 0.4, kleurMat(0xffffff, 0.2, { emissive: new THREE.Color(1, 1, 0.9), emissiveIntensity: 1.2 }), x, y0 + 18.5, z, false); l.lookAt(cx, 0, cz);
  });
  const b = bord("🏟️ STADION", "#000", "#45EDFF", 12, 3); b.position.set(158, 9, S0.z0 - 12); scene.add(b);
  scoreBord = bord("GOALS: 0", "#F0C000", "rgba(0,0,0,.85)", 9, 2.6); scoreBord.position.set(cx, 11, S0.z1 + 11); scene.add(scoreBord);
  // bal en keepers
  const bc = document.createElement("canvas"); bc.width = 256; bc.height = 128; const bg = bc.getContext("2d");
  bg.fillStyle = "#fff"; bg.fillRect(0, 0, 256, 128); bg.fillStyle = "#111";
  for (let i = 0; i < 12; i++) { bg.beginPath(); bg.arc((i % 6) * 46 + (i < 6 ? 12 : 35), i < 6 ? 36 : 92, 13, 0, 7); bg.fill(); }
  const bt = new THREE.CanvasTexture(bc); bt.encoding = THREE.sRGBEncoding;
  const bm = new THREE.Mesh(new THREE.SphereGeometry(BAL_R, 22, 16), std({ map: bt, roughness: 0.45 })); bm.castShadow = true; scene.add(bm);
  bal = { m: bm, x: cx, z: cz, y: y0 + BAL_R, vx: 0, vz: 0, vy: 0, wacht: 0, reset: 0 };
  [-1, 1].forEach(kant => {
    const m = maakPersoon({ shirtKleur: kant < 0 ? 0xff7a00 : 0x7b2ff7, broekKleur: 0x111111, schoenKleur: 0x111111, kapsel: "kort", hoofd: "pet", petKleur: 0x111111, haarKleur: 0x222222 });
    const lijn = kant < 0 ? S0.x0 : S0.x1, k = { mesh: m, kant, x: lijn - kant * 0.7, z: cz, om: 0 };
    m.rotation.order = "YXZ"; m.rotation.y = kant < 0 ? Math.PI / 2 : -Math.PI / 2; m.position.set(k.x, y0, k.z); scene.add(m); keepers.push(k);
  });
}
const BAL_R = 0.35;
function schopBal(fx, fz, kracht, hoog) {
  const b = bal; if (!b || b.wacht > 0) return;
  b.vx = fx * kracht; b.vz = fz * kracht; b.vy = hoog; b.wacht = 0.22; Geluid.botsing(kracht > 12 ? 5 : 3);
}
function goal(kant) {
  bal.reset = 1.8; stadGoals++;
  if (window.Spel) Spel.munt(3);
  banner("GOAAAL! ⚽", "+3 🪙", "#2fa84f", 1900); Geluid.bezoek();
  if (scoreBord) zetSpriteTekst(scoreBord, "GOALS: " + stadGoals, "#F0C000", "rgba(0,0,0,.85)");
  keepers.forEach(k => { if (k.kant === kant) k.om = Math.max(k.om, 1.2); });
}
function updateStadion(dt) {
  const b = bal; if (!b) return;
  const S0 = STADION, cx = (S0.x0 + S0.x1) / 2, cz = (S0.z0 + S0.z1) / 2, vloer = STOEP + BAL_R;
  keeperToast -= dt; b.wacht -= dt;
  if (b.reset > 0) { b.reset -= dt; if (b.reset <= 0) { b.x = cx; b.z = cz; b.y = vloer + 3; b.vx = b.vz = b.vy = 0; } }
  // schoppen: loop of ren tegen de bal aan (rennen = hard schot, springen = hoge bal)
  if (teVoet && persoon) {
    const p = persoon, dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || 0.01;
    if (d < 0.85 && b.y < (p.y || 0) + 1.3) {
      if (Math.abs(p.v || 0) > 0.5 && b.wacht <= 0) {
        const fx = Math.sin(p.h), fz = Math.cos(p.h), lucht = (p.y || 0) > vloerOnder(p.x, p.z, p.y).y + 0.2;
        schopBal(fx + dx / d * 0.25, fz + dz / d * 0.25, keys.rennen ? 17 : 9, lucht ? 6.5 : keys.rennen ? 3 : 1);
      } else if (d < 0.8) { b.x = p.x + dx / d * 0.8; b.z = p.z + dz / d * 0.8; }
    }
  }
  b.vy -= 18 * dt; b.y += b.vy * dt;
  if (b.y < vloer) { b.y = vloer; b.vy = b.vy < -2.5 ? -b.vy * 0.5 : 0; }
  const wr = Math.exp(-(b.y > vloer + 0.05 ? 0.25 : 1.1) * dt); b.vx *= wr; b.vz *= wr;
  b.x += b.vx * dt; b.z += b.vz * dt;
  const rz0 = S0.z0 - 0.5 + BAL_R + 0.13, rz1 = S0.z1 + 0.5 - BAL_R - 0.13;
  if (b.z < rz0) { b.z = rz0; b.vz = Math.abs(b.vz) * 0.6; } if (b.z > rz1) { b.z = rz1; b.vz = -Math.abs(b.vz) * 0.6; }
  [-1, 1].forEach(kant => {
    const lijn = kant < 0 ? S0.x0 : S0.x1, boord = lijn + kant, achter = lijn + kant * 1.6;
    const inMond = b.z > S0.gz0 + 0.1 && b.z < S0.gz1 - 0.1 && b.y < S0.gh;
    // palen
    [S0.gz0, S0.gz1].forEach(pz => { const ax = b.x - lijn, az = b.z - pz, ad = Math.hypot(ax, az); if (ad < BAL_R + 0.07 && b.y < S0.gh && ad > 0.001) { b.x = lijn + ax / ad * (BAL_R + 0.08); b.z = pz + az / ad * (BAL_R + 0.08); const vn = b.vx * ax / ad + b.vz * az / ad; if (vn < 0) { b.vx -= 1.7 * vn * ax / ad; b.vz -= 1.7 * vn * az / ad; Geluid.botsing(4); } } });
    if (kant * (b.x - lijn) > 0) {
      if (inMond) {
        if (kant * (b.x - lijn) > BAL_R && b.reset <= 0) goal(kant);
        if (kant * (b.x - achter) > -BAL_R) { b.x = achter - kant * BAL_R; b.vx = -b.vx * 0.15; }
        b.z = klem(b.z, S0.gz0 + BAL_R, S0.gz1 - BAL_R);
      } else if (kant * (b.x - boord) > -BAL_R - 0.13) { b.x = boord - kant * (BAL_R + 0.13); b.vx = -b.vx * 0.6; }
    }
  });
  b.m.position.set(b.x, b.y, b.z); b.m.rotation.x += b.vz * dt / BAL_R; b.m.rotation.z -= b.vx * dt / BAL_R;
  // keepers
  keepers.forEach(k => {
    const u = k.mesh.userData;
    if (k.om > 0) { k.om -= dt; k.mesh.rotation.x = -Math.min(1.45, (1.5 - Math.abs(k.om - 1.5)) * 3); u.a1.rotation.x = u.a2.rotation.x = 0; k.mesh.position.set(k.x, STOEP, k.z); return; }
    k.mesh.rotation.x = 0;
    const lijn = k.kant < 0 ? S0.x0 : S0.x1, dichtbij = Math.abs(b.x - lijn) < 20, doelZ = klem(b.z, S0.gz0 + 0.5, S0.gz1 - 0.5);
    const max = (dichtbij ? 3.3 : 1.4) * dt; k.z += klem(doelZ - k.z, -max, max);
    const duik = dichtbij && k.kant * b.vx > 4;
    u.a1.rotation.z = u.a2.rotation.z = 0; u.a1.rotation.x = u.a2.rotation.x = duik ? -2.8 : -0.4 + Math.sin(tijd * 3) * 0.1;
    k.mesh.position.set(k.x, STOEP + (duik ? 0.15 : 0), k.z);
    if (b.reset <= 0 && Math.abs(b.x - k.x) < 0.6 && Math.abs(b.z - k.z) < 0.85 && b.y < STOEP + 2.2 && k.kant * b.vx > 0) {
      b.vx = -b.vx * 0.45 - k.kant * 2; b.vz += (b.z - k.z) * 3; b.x = k.x - k.kant * 0.62; Geluid.botsing(3);
      if (keeperToast <= 0) { toast("🧤 Gehouden door de keeper! Schiet in een hoek (rennen = harder schot).", 2200); keeperToast = 6; }
    }
  });
}

/* ---------------- ⛽ TANKSTATION ---------------- */
let tankWacht = 0;
function maakTankstation() {
  const T = TANK, y0 = STOEP, cx = (T.a + T.b) / 2, cz = (T.c + T.d) / 2;
  const dak = kleurMat(0xd0201b, 0.4, { emissive: LIN(0xd0201b), emissiveIntensity: 0.15 }), paal = kleurMat(0xdddddd, 0.4, { metalness: 0.5 });
  doos(T.b - T.a + 4, 0.8, T.d - T.c + 3, dak, cx, y0 + 5.6, cz, false);
  const licht = mesh(new THREE.PlaneGeometry(T.b - T.a + 2, T.d - T.c + 1), new THREE.MeshBasicMaterial({ color: 0xfff6d8 }), cx, y0 + 5.18, cz); licht.rotation.x = Math.PI / 2; scene.add(licht);
  [[T.a, T.c], [T.b, T.c], [T.a, T.d], [T.b, T.d]].forEach(([x, z]) => doos(0.5, 5.4, 0.5, paal, x, y0 + 2.7, z, true));
  [cx - 6.5, cx + 6.5].forEach(x => {
    doos(1.4, 0.25, 5, kleurMat(0x777777, 0.8), x, y0 + 0.12, cz, true);
    [-1.3, 1.3].forEach(dz => { doos(0.8, 1.7, 0.6, kleurMat(0xf2f2f2, 0.3), x, y0 + 1.1, cz + dz, false); doos(0.82, 0.35, 0.62, kleurMat(0x2fa84f, 0.4, { emissive: LIN(0x2fa84f), emissiveIntensity: 0.6 }), x, y0 + 1.75, cz + dz, false); });
  });
  // winkeltje
  doos(26, 5.5, 13, kleurMat(0xeeeeee, 0.7), cx, y0 + 2.75, 119.5, true);
  doos(26.4, 0.7, 13.4, dak, cx, y0 + 5.8, 119.5, false);
  const b = bord("⛽ TANKSTATION", "#000", "#F0C000", 14, 3.4); b.position.set(cx, 9, cz); scene.add(b);
  const prijs = bord("SUPER 2,09 · DIESEL 1,79 · ⚡ LADEN", "#39ff6a", "rgba(0,0,0,.85)", 12, 1.6); prijs.position.set(T.a - 2, 4, T.c - 3); scene.add(prijs);
}
function updateTankstation(dt) {
  tankWacht -= dt;
  if (teVoet || tankWacht > 0) return;
  if (speler.x > TANK.a && speler.x < TANK.b && speler.z > TANK.c && speler.z < TANK.d && Math.abs(speler.v) < 3) {
    tankWacht = 12;
    const en = window.Spel && Spel.energie ? Spel.energie() : 100;
    if (en >= 99) { toast("⛽ Je tank is nog vol! Kom terug als hij leger is.", 2200); return; }
    speler.v = speler.vx = speler.vz = 0; keys = {};
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    toast("⛽ Welkom bij het tankstation! Los de vraag op: dan zit je tank weer vol.", 2600);
    if (window.Spel && Spel.tanken) Spel.tanken(false);
  }
}

/* ---------------- 🛒 SUPERMARKT ---------------- */
function maakSupermarkt() {
  const y0 = STOEP, x = SUPER.bx;
  doos(40, 8, 30, kleurMat(0xf4f1ea, 0.8), x, y0 + 4, -179.5, true);
  doos(40.6, 1, 30.6, kleurMat(0x2fa84f, 0.5), x, y0 + 8.4, -179.5, false);
  const raam = mesh(new THREE.PlaneGeometry(30, 3.4), new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.75 }), x, y0 + 2, -164.45); scene.add(raam);
  const b = bord("🛒 SUPERMARKT", "#fff", "#2fa84f", 16, 3.6); b.position.set(x, 11.5, -165); scene.add(b);
  // parkeerplaats met winkelwagentjes
  const streep = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < 8; i++) { const s = mesh(new THREE.PlaneGeometry(0.15, 5), streep, x - 17 + i * 4.8, y0 + 0.05, -156.5); s.rotation.x = -Math.PI / 2; scene.add(s); }
  for (let i = 0; i < 4; i++) { const w = new THREE.Group(); w.add(mesh(new THREE.BoxGeometry(0.6, 0.5, 0.9), kleurMat(0xc0c6cc, 0.3, { metalness: 0.7 }), 0, 0.75, 0)); w.position.set(x + 12 + i * 0.25, y0, -162.5 - i * 0.2); scene.add(w); }
}

/* ---------------- 🏖️ STRAND ---------------- */
let golfMesh = null; const strandGasten = [];
function maakStrand() {
  const S0 = STRAND, y0 = -0.03, mx = (S0.zee + S0.x1) / 2, mz = (S0.z0 + S0.z1) / 2;
  const zand = mesh(new THREE.BoxGeometry(S0.x1 - S0.zee + 2, 0.06, S0.z1 - S0.z0), MAT.zand, mx - 1, y0, mz); zand.receiveShadow = true; scene.add(zand);
  golfMesh = mesh(new THREE.PlaneGeometry(4, S0.z1 - S0.z0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }), S0.zee - 1.5, -0.36, mz); golfMesh.rotation.x = -Math.PI / 2; scene.add(golfMesh);
  // de stad heeft een rand: hier is een opening naar het strand
  obstakel((S0.x0 + S0.x1) / 2, S0.z0 - 1, S0.x1 - S0.x0 + 20, 2); obstakel((S0.x0 + S0.x1) / 2, S0.z1 + 1, S0.x1 - S0.x0 + 20, 2); obstakel(S0.x0 - 1, mz, 2, S0.z1 - S0.z0 + 4);
  // boeien in zee
  const boei = kleurMat(0xff3b30, 0.4);
  for (let z = S0.z0 + 2; z < S0.z1; z += 4) scene.add(mesh(new THREE.SphereGeometry(0.4, 10, 8), boei, S0.x0 + 3, -0.35, z));
  // parasols, handdoeken, palmen, strandwacht
  const kl = [0xff2bd6, 0x2bf0ff, 0xF0C000, 0xd0201b, 0x2fa84f];
  for (let i = 0; i < 6; i++) {
    const x = -318 + (i % 2) * 12, z = S0.z0 + 8 + i * 8, k = kl[i % 5];
    scene.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), kleurMat(0xffffff), x, 1.3, z));
    const scherm = mesh(new THREE.ConeGeometry(1.8, 0.7, 10), kleurMat(k, 0.6), x, 2.6, z); scherm.castShadow = true; scene.add(scherm);
    const doek = mesh(new THREE.PlaneGeometry(1, 2), kleurMat(kl[(i + 2) % 5], 0.9), x + 1.4, 0.02, z); doek.rotation.x = -Math.PI / 2; scene.add(doek);
  }
  [-12, -30, -50].forEach(z => boom(-296, z, true));
  const tw = new THREE.Group(); [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].forEach(([a, b]) => tw.add(mesh(new THREE.BoxGeometry(0.15, 3, 0.15), kleurMat(0xffffff), a, 1.5, b)));
  tw.add(mesh(new THREE.BoxGeometry(2, 1.4, 2), kleurMat(0xd0201b, 0.5), 0, 3.6, 0)); tw.position.set(-326, 0, mz); scene.add(tw); obstakel(-326, mz, 2, 2);
  // badgasten: zonnen op hun handdoek, zitten onder een parasol en zwemmen in zee
  const huiden = [0xf1c7a5, 0xd9a47c, 0xa8714a, 0x7a4b2c, 0xf5d2b8], pak = [0xff2bd6, 0x2bf0ff, 0xF0C000, 0x2fa84f, 0xff7a00, 0x7b2ff7, 0xd0201b];
  const gast = i => ({ zwem: true, huid: huiden[i % 5], shirtKleur: pak[i % 7], broekKleur: pak[(i + 3) % 7], kapsel: ["kort", "lang", "krullen", "kuif", "lang", "kort"][i % 6], haarKleur: [0x3b2414, 0xe0c068, 0x111111, 0x8a4a1c][i % 4], bril: i % 2 === 0, hoofd: i % 3 === 1 ? "pet" : null, petKleur: pak[(i + 1) % 7] });
  for (let i = 0; i < 6; i++) {
    const x = -318 + (i % 2) * 12 + 1.4, z = S0.z0 + 8 + i * 8, m = maakPersoon(gast(i)), u = m.userData;
    if (i === 2 || i === 5) { m.position.set(x - 1.2, 0.35, z - 1.5); m.rotation.y = -Math.PI / 2; u.b1.rotation.x = u.b2.rotation.x = -1.45; u.a1.rotation.x = -0.4; u.a2.rotation.x = -0.4; scene.add(m); strandGasten.push({ m, soort: "zit", f: i }); scene.add(mesh(new THREE.BoxGeometry(0.7, 0.35, 0.7), kleurMat(0xffffff, 0.6), x - 1.2, 0.17, z - 1.5)); continue; }
    m.rotation.x = i % 3 === 0 ? Math.PI / 2 : -Math.PI / 2; m.position.set(x, 0.18, z + (i % 3 === 0 ? -0.95 : 0.95)); u.a1.rotation.x = u.a2.rotation.x = -2.9; scene.add(m); strandGasten.push({ m, soort: "lig", f: i });
  }
  for (let i = 0; i < 3; i++) { const m = maakPersoon(gast(i + 7)); m.rotation.order = "YXZ"; m.rotation.x = 1.25; scene.add(m); strandGasten.push({ m, soort: "zwem", f: i, z0: S0.z0 + 12 + i * 16 }); }
  const strandbal = mesh(new THREE.SphereGeometry(0.4, 16, 12), kleurMat(0xffffff, 0.4, { emissive: LIN(0xff2bd6), emissiveIntensity: 0.25 }), -298, 0.4, -30); scene.add(strandbal); strandGasten.push({ m: strandbal, soort: "bal" });
  const b = bord("🏖️ STRAND", "#000", "#F5C542", 10, 2.6); b.position.set(-292, 6, mz); scene.add(b);
}
function updateStrand(dt) {
  strandGasten.forEach(g => {
    if (g.soort === "zwem") { const t = tijd * 0.25 + g.f * 2; g.m.position.set(-348 - Math.sin(t) * 10, -0.78 + Math.sin(tijd * 2 + g.f) * 0.05, g.z0 + Math.cos(t) * 3); g.m.rotation.y = Math.cos(t) > 0 ? -Math.PI / 2 : Math.PI / 2; const u = g.m.userData, sl = tijd * 4.5 + g.f; u.a1.rotation.x = Math.sin(sl) * 2.6; u.a2.rotation.x = Math.sin(sl + Math.PI) * 2.6; }
    else if (g.soort === "lig") g.m.userData.a2.rotation.x = -2.9 + Math.max(0, Math.sin(tijd * 0.7 + g.f * 3)) * 0.4;
    else if (g.soort === "zit") g.m.userData.a2.rotation.x = -0.4 - Math.max(0, Math.sin(tijd * 0.9 + g.f)) * 1.6;
    else if (g.soort === "bal") { const t = tijd * 1.4; g.m.position.set(-298 + Math.sin(t) * 4, 0.45 + Math.abs(Math.sin(t * 2)) * 2.2, -30); g.m.rotation.z += 0.05; }
  });
  if (golfMesh) { golfMesh.material.opacity = 0.3 + Math.sin(tijd * 1.6) * 0.2; golfMesh.position.x = STRAND.zee - 1.5 + Math.sin(tijd * 1.6) * 0.8; }
  // auto's kunnen niet zwemmen
  if (!teVoet && opStrand(speler.x, speler.z) && speler.x < STRAND.zee + 3) { speler.x = STRAND.zee + 3; speler.v *= -0.2; speler.vx = speler.vz = 0; if (zoneWacht <= 0) { toast("🚫 Auto's kunnen niet zwemmen! Stap uit (U) en ga zelf de zee in.", 2400); zoneWacht = 4; } }
}

/* ---------------- 🐒 APENJUNGLE (parcours) ---------------- */
const PARKOUR = [];
let apen = { stand: "uit", t0: 0, toren: false, wacht: 0, laatst: 0 };
function parkourDoos(dx, dz, w, d, h, kleur, soort) {
  const x = APEN.bx + dx, z = APEN.bz + dz;
  const m = doos(w, h, d, kleurMat(kleur, 0.55), x, STOEP + h / 2, z, false);
  PARKOUR.push({ a: x - w / 2, b: x + w / 2, c: z - d / 2, d: z + d / 2, top: STOEP + h, soort: soort || "" });
  return m;
}
function maakApenjungle() {
  const bx = APEN.bx, bz = APEN.bz;
  const vloer = mesh(new THREE.BoxGeometry(48, 0.05, 48), kleurMat(0x3a6fd8, 0.95), bx, STOEP + 0.03, bz); vloer.receiveShadow = true; scene.add(vloer);
  const mat = (dx, dz, k, tekst) => { const m = mesh(new THREE.BoxGeometry(3.6, 0.08, 3.6), kleurMat(k, 0.5, { emissive: LIN(k), emissiveIntensity: 0.35 }), bx + dx, STOEP + 0.06, bz + dz); scene.add(m); const b = bord(tekst, "#000", hexCss(k), 4, 1.1); b.position.set(bx + dx, 3.2, bz + dz); scene.add(b); };
  mat(-20, -20, 0x39ff6a, "START"); mat(-19, 18, 0xF0C000, "FINISH");
  [-14, -10, -6].forEach(dx => { parkourDoos(dx, -20, 0.35, 4, 0.7, 0xff2bd6); [-2, 2].forEach(o => scene.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6), kleurMat(0xffffff), bx + dx, STOEP + 0.45, bz - 20 + o))); });
  parkourDoos(-1, -20, 2.6, 3, 0.5, 0xF0C000); parkourDoos(1.6, -20, 2.6, 3, 1.0, 0xff7a00); parkourDoos(4.2, -20, 2.6, 3, 1.5, 0xd0201b);
  [[8, -16.5], [11, -12.5], [8, -8.5], [11, -4.5]].forEach(([dx, dz], i) => parkourDoos(dx, dz, 1.8, 1.8, 1.5, [0x2bf0ff, 0x39ff6a, 0xff2bd6, 0xF0C000][i]));
  parkourDoos(11, 3, 1.0, 12, 1.5, 0xffffff);
  parkourDoos(11, 11, 3, 3, 1.5, 0x7b2ff7);
  parkourDoos(5.5, 14, 3, 3, 0.35, 0x111111, "tramp");
  const veer = mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.06, 24), kleurMat(0x2b6cff, 0.4), bx + 5.5, STOEP + 0.38, bz + 14); scene.add(veer);
  parkourDoos(0.5, 14, 3, 3, 3.5, 0xff7a00);
  const vlag = bord("🗼", "#000", "#fff", 1.4, 1.4); vlag.position.set(bx + 0.5, STOEP + 5, bz + 14); scene.add(vlag);
  // ballenbak
  const bb = { x: bx - 8, z: bz + 14 }; apen.bak = bb;
  const randm = kleurMat(0x2bf0ff, 0.5);
  [[0, -3.2, 6.6, 0.4], [0, 3.2, 6.6, 0.4], [-3.2, 0, 0.4, 6.6], [3.2, 0, 0.4, 6.6]].forEach(([a, b, w, d]) => scene.add(mesh(new THREE.BoxGeometry(w, 0.6, d), randm, bb.x + a, STOEP + 0.3, bb.z + b)));
  const ballen = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.4 }), 260);
  const mtx = new THREE.Matrix4(), kol = new THREE.Color(), kls = [0xff2bd6, 0x2bf0ff, 0xF0C000, 0x39ff6a, 0xd0201b];
  for (let i = 0; i < 260; i++) { mtx.makeTranslation(bb.x + tussen(-2.9, 2.9), STOEP + tussen(0.15, 0.55), bb.z + tussen(-2.9, 2.9)); ballen.setMatrixAt(i, mtx); if (ballen.setColorAt) ballen.setColorAt(i, kol.setHex(kls[i % 5])); }
  scene.add(ballen);
  // klimrek-boog en bord
  const boog = kleurMat(0xF0C000, 0.5);
  [[-24, -24], [-24, 24], [24, -24], [24, 24]].forEach(([a, b]) => doos(0.4, 6, 0.4, boog, bx + a * 0.98, STOEP + 3, bz + b * 0.98, true));
  const b = bord("🐒 APENJUNGLE", "#000", "#ff7a00", 14, 3.4); b.position.set(bx - 10, 9, bz - 23); scene.add(b);
  const t = bord("Ren van START naar FINISH: horden, palen, balk, trampoline, toren!", "#fff", "rgba(0,0,0,.7)", 14, 1.4); t.position.set(bx - 10, 6.8, bz - 23); scene.add(t);
}
const inBallenbak = p => apen.bak && Math.abs(p.x - apen.bak.x) < 3 && Math.abs(p.z - apen.bak.z) < 3;
function vloerOnder(x, z, y) {
  let v = grondY(x, z), doos = null;
  for (const b of PARKOUR) if (x > b.a - 0.25 && x < b.b + 0.25 && z > b.c - 0.25 && z < b.d + 0.25 && y >= b.top - 0.45 && b.top > v) { v = b.top; doos = b; }
  return { y: v, doos };
}
function parkourMuren(p) {
  for (const b of PARKOUR) {
    if (p.y >= b.top - 0.45) continue;
    const r = 0.35; if (p.x < b.a - r || p.x > b.b + r || p.z < b.c - r || p.z > b.d + r) continue;
    const cx = klem(p.x, b.a, b.b), cz = klem(p.z, b.c, b.d), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d > 0.0001) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
    else { const op = [[p.x - b.a, -1, 0], [b.b - p.x, 1, 0], [p.z - b.c, 0, -1], [b.d - p.z, 0, 1]].sort((q, s) => q[0] - s[0])[0]; if (op[1]) p.x = op[1] < 0 ? b.a - r : b.b + r; else p.z = op[2] < 0 ? b.c - r : b.d + r; }
  }
}
const apenTijdEl = (() => { const e = document.createElement("div"); e.className = "h3d"; e.id = "h3dApenTijd"; e.style.cssText = "position:absolute;top:58px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,.7);color:#F0C000;font:700 22px Oswald,'Arial Narrow',sans-serif;padding:4px 14px;border-radius:6px;display:none;pointer-events:none;z-index:6"; cv.parentNode.appendChild(e); return e; })();
const apenRecord = () => { try { return +localStorage.getItem("gta-apen-record") || 0; } catch (e) { return 0; } };
function updateApenjungle(dt) {
  apen.wacht -= dt;
  // auto's mogen de apenjungle niet in
  if (!teVoet && Math.abs(speler.x - APEN.bx) < 25 && Math.abs(speler.z - APEN.bz) < 25) {
    const ax = speler.x - APEN.bx, az = speler.z - APEN.bz;
    if (Math.abs(ax) > Math.abs(az)) speler.x = APEN.bx + Math.sign(ax) * 25; else speler.z = APEN.bz + Math.sign(az) * 25;
    speler.v *= -0.2; speler.vx = speler.vz = 0;
    if (zoneWacht <= 0) { toast("🐒 De Apenjungle is alleen te voet! Stap uit met U.", 2200); zoneWacht = 4; }
  }
  if (!teVoet || !persoon) { if (apen.stand !== "uit") { apen.stand = "uit"; apenTijdEl.style.display = "none"; } return; }
  const p = persoon, dx = p.x - APEN.bx, dz = p.z - APEN.bz, opMat = (mx, mz) => Math.abs(dx - mx) < 1.9 && Math.abs(dz - mz) < 1.9 && p.y < STOEP + 0.3;
  if (Math.abs(dx) > 26 || Math.abs(dz) > 26) { if (apen.stand === "loopt") toast("🐒 Parcours gestopt: je ging de Apenjungle uit.", 1800); apen.stand = "uit"; apenTijdEl.style.display = "none"; return; }
  if (opMat(-20, -20)) { if (apen.stand !== "klaar") { apen.stand = "klaar"; toast("🐒 Klaar voor de start? Ren van de groene mat af! (spatie = springen)", 2600); apenTijdEl.style.display = "block"; apenTijdEl.textContent = "⏱️ 0,0 s"; } return; }
  if (apen.stand === "klaar") { apen.stand = "loopt"; apen.t0 = tijd; apen.toren = false; banner("GO! 🐒", "", "#39ff6a", 800); }
  if (apen.stand !== "loopt") return;
  if (p.y > STOEP + 3.2) apen.toren = true;
  const t = tijd - apen.t0; apenTijdEl.textContent = "⏱️ " + t.toFixed(1).replace(".", ",") + " s" + (apen.toren ? " · 🗼 ✓" : "");
  if (opMat(-19, 18)) {
    if (!apen.toren) { if (tijd - apen.laatst > 3) { toast("🗼 Bijna! Je moet ook op de toren (spring via de trampoline).", 2400); apen.laatst = tijd; } return; }
    apen.stand = "uit"; apenTijdEl.style.display = "none";
    const rec = apenRecord(), nieuw = !rec || t < rec; if (nieuw) { try { localStorage.setItem("gta-apen-record", t.toFixed(1)); } catch (e) {} }
    let beloning = 0; if (apen.wacht <= 0) { beloning = 8; apen.wacht = 45; if (window.Spel) Spel.munt(beloning); }
    banner("FINISH! " + t.toFixed(1).replace(".", ",") + " s", (nieuw ? "🏆 Nieuw record! " : "Record: " + String(rec).replace(".", ",") + " s · ") + (beloning ? "+" + beloning + " 🪙" : "(munten weer over 45 s)"), "#ff7a00", 3200);
    Geluid.bezoek();
  }
}

/* ---------------- 🩴 SLIPPER en 😎 LIGGEN ---------------- */
let slipT = 0, zoneWacht = 0;
function slipper() {
  if (!teVoet || !persoon || slipT > 0 || persoon.lig) return;
  slipT = 0.4; const p = persoon, u = p.mesh.userData; if (u.slipper) u.slipper.visible = true;
  const fx = Math.sin(p.h), fz = Math.cos(p.h), voor = (x, z, r) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); return d < r && (d < 0.4 || (dx * fx + dz * fz) / d > 0.3); };
  let raak = 0;
  for (const q of mensen) { if (!q.mesh.visible || q.om) continue; if (voor(q.mesh.position.x, q.mesh.position.z, 2)) { q.om = 2.6; q.oy = 0; q.vy = 3.4; q.vxo = fx * 3; q.vzo = fz * 3; q.ontwijk = 1.5; raak++; } }
  keepers.forEach(k => { if (k.om <= 0 && voor(k.x, k.z, 2)) { k.om = 3; raak++; } });
  if (bal && voor(bal.x, bal.z, 1.6)) { schopBal(fx, fz, 13, 2.5); raak++; }
  if (politie.concat(patrouilles).some(c => voor(c.x, c.z, 3.4))) { overtreding("🩴 Je gaf de politie een klap met je slipper!"); raak++; }
  if (raak) { Geluid.botsing(6); Geluid.he(); banner("PATS! 🩴", "", "#ff2bd6", 650); }
}
function liggen() {
  if (!teVoet || !persoon) { toast("😎 Stap eerst uit (U) om te gaan liggen.", 1800); return; }
  const p = persoon;
  if (p.lig) { staOp(); return; }
  if (!opStrand(p.x, p.z) || zwemDiepte(p.x, p.z) > 0) { toast("😎 Liggen kan op het strand 🏖️ (kijk op de kaart).", 2000); return; }
  p.lig = true; p.ligT = 0; keys = {}; p.zwemPak = null;
  if (!p.handdoek) { p.handdoek = mesh(new THREE.PlaneGeometry(1, 2.1), kleurMat(0xff2bd6, 0.9), 0, 0, 0); p.handdoek.rotation.x = -Math.PI / 2; scene.add(p.handdoek); }
  p.handdoek.visible = true; p.handdoek.position.set(p.x, 0.02, p.z); p.handdoek.rotation.z = p.h;
  toast("😎 Lekker zonnen… je energie laadt langzaam op. Druk op een pijltje om op te staan.", 3000);
}
function staOp() { const p = persoon; if (!p) return; p.lig = false; if (p.handdoek) p.handdoek.visible = false; p.mesh.rotation.x = 0; }

/* ---------- 🚗 auto roepen (J): je auto komt op de weg naast je staan ---------- */
let roepWacht = 0;
/* te voet: groene route van jou naar je auto, die steeds opnieuw wordt berekend */
let voetRoute = [], voetRouteTijd = 0;
function updateVoetRoute(dt) {
  voetRouteTijd -= dt; if (!teVoet || !persoon) { voetRoute = []; return; }
  if (voetRouteTijd > 0) return; voetRouteTijd = 0.4;
  if (Math.hypot(speler.x - persoon.x, speler.z - persoon.z) < 6) { voetRoute = [{ x: speler.x, z: speler.z }]; return; }
  const w = naarWeg(klem(persoon.x, -280, 280), klem(persoon.z, -280, 280)), stuk = Math.hypot(w.x - persoon.x, w.z - persoon.z) > 1.5 ? [w] : [];
  voetRoute = stuk.concat(pad(w, speler, null));
}
function roepAuto() {
  if (!teVoet || !persoon) { toast("🚗 Je zit al in je auto.", 1500); return; }
  if (cel) { toast("🔒 Vanuit de cel kun je je auto niet roepen.", 1600); return; }
  if (meeMet) { toast("🚗 Je rijdt nog mee. Stap eerst uit (U).", 1600); return; }
  if (roepWacht > 0) { toast(`🚗 Even wachten… (${Math.ceil(roepWacht)} s)`, 1200); return; }
  const x = persoon.x, z = persoon.z, lx = dichtsteLijn(klem(x, -280, 280)), lz = dichtsteLijn(klem(z, -280, 280));
  if (Math.abs(x - lx) <= Math.abs(z - lz)) { const k = x >= lx ? 1 : -1; speler.x = lx + k * 4; speler.z = klem(z, -276, 276); speler.h = k > 0 ? Math.PI : 0; }
  else { const k = z >= lz ? 1 : -1; speler.z = lz + k * 4; speler.x = klem(x, -276, 276); speler.h = k > 0 ? Math.PI / 2 : -Math.PI / 2; }
  speler.v = speler.vx = speler.vz = 0; speler.y = grondY(speler.x, speler.z);
  if (speler.mesh) { speler.mesh.position.set(speler.x, speler.y, speler.z); speler.mesh.rotation.y = speler.h; }
  roepWacht = 6; Geluid.toeter(1, speler.toeter);
  const m = Math.round(Math.hypot(speler.x - x, speler.z - z));
  toast(m < 6 ? "🚗 Je auto staat naast je. Druk op U om in te stappen!" : `🚗 Je auto staat op de weg, ${m} m bij je vandaan. Volg de pijl en druk op U.`, 3000);
}

/* ---------- 🎯 WAAR IS MIJN OPDRACHT? (kaart, minikaart, bord in de lucht, 🎯-knop) ---------- */
function opdrachtPlekken() {
  const uit = []; if (!window.Spel || !Spel.staat || !Spel.staat()) return uit;
  const m = huidigeMissie();
  if (winkelObj.length && m && Spel.bezocht) {                      // 2BB/2KB: de winkels van je missie
    const bz = Spel.bezocht(m), namen = Spel.winkels ? Spel.winkels(m) : [];
    winkelObj.filter(o => o.wijk === m.wijk && !bz[o.i]).forEach(o => uit.push({ e: "🛍️", n: "P" + (o.i + 1) + (namen[o.i] && namen[o.i].n ? " · " + namen[o.i].n : ""), kl: hexCss(KLEUR_P[o.i]), x: o.lot.x, z: o.lot.z, weg: { x: o.lot.x, z: o.lot.z } }));
    if (!uit.length) uit.push({ e: "🧮", n: "Reken uit en koop de deal (📋 Missie)", missie: true });
    return uit;
  }
  const d = spelDoel();
  if (d) { const x = WX(d.x), z = WZ(d.y); if (d.toon) uit.push({ e: "🎯", n: String(d.tekst || d.naam || "Opdracht").replace(/<[^>]*>/g, ""), kl: "#F0C000", x, z, weg: { x, z } }); else uit.push({ e: "🎯", n: "Rijd naar " + String(d.tekst || d.naam || "").replace(/<[^>]*>/g, "") + ": zoek het punt zelf met de x- en y-borden langs de weg!", info: true }); }
  else if (m) uit.push({ e: "✍️", n: "Beantwoord de vraag in het missiescherm", missie: true });
  return uit;
}
function naarOpdracht() {
  const l = opdrachtPlekken(), F = teVoet && persoon ? persoon : speler, w = l.filter(q => q.weg).sort((a, b) => Math.hypot(a.x - F.x, a.z - F.z) - Math.hypot(b.x - F.x, b.z - F.z));
  if (w.length) { gaNaarPlek(w[0]); return; }
  const q = l[0];
  if (!q) { toast("🎉 Geen opdracht open. Klik op 📋 Missie voor de volgende missie.", 2600); return; }
  if (q.missie) { sluitModal("modalStadkaart"); if (window.openMissie) window.openMissie(); return; }
  sluitModal("modalStadkaart"); toast("🎯 " + q.n, 4200);
}
const opdrachtBorden = [];
let opdrachtLijst = [];
function updateOpdrachtBorden() {
  if (frame % 15 === 0) opdrachtLijst = opdrachtPlekken().filter(q => q.weg);
  while (opdrachtBorden.length < opdrachtLijst.length) {
    const s = bord("🎯 OPDRACHT", "#000", "#F0C000", 6, 1.6); s.material.depthTest = false; s.renderOrder = 10; scene.add(s); opdrachtBorden.push(s);
  }
  const F = teVoet && persoon ? persoon : speler;
  opdrachtBorden.forEach((s, i) => {
    const q = opdrachtLijst[i]; s.visible = !!q; if (!q) return;
    const d = Math.hypot(q.x - F.x, q.z - F.z), k = klem(d / 30, 1, 5);
    s.visible = d > 9; s.position.set(q.x, 9 + k * 2.2 + Math.sin(tijd * 3) * 0.4, q.z); s.scale.set(6 * k, 1.6 * k, 1);
  });
}
H("h3dOpdracht").onclick = () => { keys = {}; naarOpdracht(); };

/* ---------- ⌨️ toetsen-overzicht in het spel (T of de ⌨️-knop) ---------- */
const toetsPaneel = (() => {
  const e = document.createElement("div"); e.id = "h3dToetsen";
  e.style.cssText = "position:absolute;inset:8% 6%;z-index:20;display:none;overflow:auto;background:rgba(10,10,14,.94);border:2px solid #F0C000;border-radius:8px;padding:14px 18px;color:#eee;font:15px/1.45 system-ui,sans-serif;pointer-events:auto";
  const rij = (t, u) => `<div style="display:flex;gap:10px;margin:3px 0"><b style="min-width:120px;color:#F0C000">${t}</b><span>${u}</span></div>`;
  const kop = t => `<h4 style="margin:12px 0 4px;color:#C27BEA;font:700 17px Oswald,'Arial Narrow',sans-serif;letter-spacing:.5px">${t}</h4>`;
  e.innerHTML = `<div style="display:flex;align-items:center"><h3 style="flex:1;margin:0;font:400 24px Anton,Oswald,sans-serif;color:#F0C000;letter-spacing:1px">⌨️ ALLE TOETSEN</h3><button type="button" id="h3dToetsenDicht" style="width:auto;padding:4px 12px">✕ Sluiten (T)</button></div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:0 28px">
  <div>${kop("🚗 RIJDEN")}${rij("Pijltjes / WASD", "gas, remmen/achteruit, sturen")}${rij("Spatie", "handrem (driften)")}${rij("Shift", "nitro 🔥 (koop je in de werkplaats)")}${rij("H", "toeteren")}${rij("G of 💨", "wegblazer: blaas iedereen bij je weg (elke 8 s)")}${rij("Ctrl of Z", "🏍️ wheelie op de motor (vasthouden, met de pijltjes)")}${rij("E", "opladen / tanken (rekenvraag)")}${rij("U of 🚶", "<b>uitstappen</b>")}
  ${kop("🗺️ KAART EN OPDRACHTEN")}${rij("O of 🎯", "waar is mijn opdracht? (GPS)")}${rij("K", "grote kaart met alle plekken")}${rij("P", "navigatiepijl aan/uit")}${rij("Tab", "bord / missie wisselen")}${rij("Enter", "HIER IS HET (als je er bent)")}</div>
  <div>${kop("🚶 TE VOET")}${rij("U of 🚗", "instappen, of een auto naast je jatten")}${rij("Pijltjes", "lopen")}${rij("Shift", "rennen")}${rij("Spatie", "springen")}${rij("X", "💦 waterpistool")}${rij("V", "🩴 slipper")}${rij("L", "liggen op het strand")}${rij("J", "🚗 je auto hierheen roepen")}${rij("B", "borg betalen (in de cel)")}
  ${kop("⚙️ OVERIG")}${rij("C", "andere camera")}${rij("R", "radio aan/uit")}${rij("M", "geluid aan/uit")}${rij("F", "volledig scherm")}${rij("Q", "mooi / snel beeld")}${rij("T", "dit overzicht")}</div></div>
  <p style="color:#aaa;margin:12px 0 0">Op een tablet: de knoppen in beeld doen hetzelfde. Een winkel of plek in? Loop naar de lichtgevende deur.</p>`;
  cv.parentNode.appendChild(e);
  e.querySelector("#h3dToetsenDicht").onclick = () => wisselToetsen(false);
  return e;
})();
function wisselToetsen(aan) { const nu = aan == null ? toetsPaneel.style.display === "none" : aan; toetsPaneel.style.display = nu ? "block" : "none"; keys = {}; }
H("h3dToetsKnop").onclick = () => wisselToetsen();

/* ---------- 👥 meerijden bij een klasgenoot: te voet naast zijn/haar auto staan en U drukken ---------- */
let meeMet = null;
function stapBijIn(id, p) {
  meeMet = id; keys = {}; staOp(); persoon.mesh.visible = false;
  Samen.zend({ t: "e", e: "mee", naar: id, aan: 1 }); Geluid.pling();
  banner("JE RIJDT MEE 🚗", "met " + (p.info.n || "je klasgenoot") + " · U = uitstappen", "#2bf0ff", 2600);
}
function uitMee(tekst) {
  const p = Samen.peers.get(meeMet); if (meeMet) Samen.zend({ t: "e", e: "mee", naar: meeMet, aan: 0 });
  meeMet = null; if (!persoon) return;
  if (p && p.auto) { persoon.x = p.rx + Math.cos(p.rh) * 2.6; persoon.z = p.rz - Math.sin(p.rh) * 2.6; }
  persoon.y = null; persoon.mesh.visible = true; botsUit(persoon, 0.45);
  toast(tekst || "🚶 Je bent uitgestapt. Druk op J om je eigen auto te roepen.", 2600);
}
function updateMee() {
  const p = Samen.peers.get(meeMet);
  if (!p || !p.auto || performance.now() - p.t > 8000) { uitMee("📡 De verbinding met je klasgenoot is weg: je bent uitgestapt."); return false; }
  persoon.x = p.rx; persoon.z = p.rz; persoon.h = p.rh; persoon.y = 0; persoon.v = 0; persoon.mesh.visible = false;
  return true;
}

/* ---------- 💨 WEGBLAZER (G): blaast klasgenoten, politie en voetgangers bij je weg ---------- */
let blaasWacht = 0, duwX = 0, duwZ = 0;
const blaasRingen = [];
function blaasRing(x, z) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.25, 8, 40), new THREE.MeshBasicMaterial({ color: 0x9ff3ff, transparent: true, opacity: 0.9, depthWrite: false }));
  m.rotation.x = Math.PI / 2; m.position.set(x, 1, z); scene.add(m); blaasRingen.push({ m, t: 0 });
}
function blaas() {
  if (cel) return;
  if (blaasWacht > 0) { toast(`💨 De wegblazer laadt nog op… (${Math.ceil(blaasWacht)} s)`, 1200); return; }
  const F = teVoet && persoon ? persoon : speler; blaasWacht = 8;
  Samen.zend({ t: "e", e: "blaas", x: +F.x.toFixed(1), z: +F.z.toFixed(1) });
  politie.concat(patrouilles).forEach(c => { const dx = c.x - F.x, dz = c.z - F.z, d = Math.hypot(dx, dz); if (d < 16 && d > 0.1) { c.x += dx / d * (16 - d) * 0.5; c.z += dz / d * (16 - d) * 0.5; if (c.v) c.v *= 0.2; } });
  mensen.forEach(q => { if (!q.mesh.visible || q.om) return; const dx = q.mesh.position.x - F.x, dz = q.mesh.position.z - F.z, d = Math.hypot(dx, dz); if (d < 12 && d > 0.1) { q.om = 2.6; q.oy = 0; q.vy = 4; q.vxo = dx / d * 5; q.vzo = dz / d * 5; q.ontwijk = 1.5; } });
  blaasRing(F.x, F.z); Geluid.knal(0.7, 0.7, 260); Geluid.knal(0.4, 0.4, 1600, 0.05); banner("💨 WOESJ!", "", "#2bf0ff", 800);
}
function geblazen(b, naam) {
  blaasRing(b.x, b.z);
  if (teVoet) return;
  const dx = speler.x - b.x, dz = speler.z - b.z, d = Math.hypot(dx, dz);
  if (d > 16 || d < 0.1) return;
  const k = (16 - d) * 2.2; duwX += dx / d * k; duwZ += dz / d * k; speler.v *= 0.3;
  Geluid.knal(0.5, 0.5, 300); toast(`💨 ${naam} blies je weg! (jij kunt dat ook: G)`, 2000);
}
function updateBlazen(dt) {
  blaasWacht -= dt;
  if (Math.abs(duwX) + Math.abs(duwZ) > 0.05) { speler.x += duwX * dt; speler.z += duwZ * dt; const f = Math.exp(-4 * dt); duwX *= f; duwZ *= f; botsUit(speler, 2.2); }
  for (let i = blaasRingen.length - 1; i >= 0; i--) { const r = blaasRingen[i]; r.t += dt; const s = 1 + r.t * 40; r.m.scale.set(s, s, s); r.m.material.opacity = Math.max(0, 0.9 - r.t * 1.8); if (r.t > 0.5) { scene.remove(r.m); r.m.geometry.dispose(); blaasRingen.splice(i, 1); } }
  const k = H("h3dBlaas"); if (k) k.style.opacity = blaasWacht > 0 ? 0.45 : 1;
}
H("h3dBlaas").onclick = () => blaas();

/* ---------- 🏍️ WHEELIE op de motor: Ctrl (of Z) ingedrukt houden ---------- */
let wheelieHoek = 0, wheelieAfstand = 0, wheelieToast = 0, wheelieBonusWacht = 0;
function updateWheelie(dt) {
  wheelieToast -= dt; wheelieBonusWacht -= dt;
  const motor = speler.type === "motor", doel = keys.wheelie && !teVoet && motor && speler.v > 3 ? 0.62 + Math.sin(tijd * 7) * 0.04 : 0;
  if (keys.wheelie && !teVoet && !motor && wheelieToast <= 0) { toast("🏍️ Wheelies kan alleen op de motor (koop hem bij 🔧 Spuit & Wis).", 2200); wheelieToast = 5; }
  wheelieHoek += (doel - wheelieHoek) * Math.min(1, dt * (doel ? 3 : 6));
  if (wheelieHoek > 0.03 && speler.mesh && !teVoet) { speler.mesh.rotation.x = -wheelieHoek; speler.mesh.position.y += Math.sin(wheelieHoek) * 0.82; }
  if (doel) wheelieAfstand += speler.v * dt;
  else if (wheelieAfstand > 0) {
    if (wheelieAfstand > 15) { const m = Math.round(wheelieAfstand); let extra = ""; if (m >= 60 && wheelieBonusWacht <= 0 && window.Spel) { wheelieBonusWacht = 30; Spel.munt(3); extra = " · +3 🪙"; } banner("WHEELIE! 🏍️", m + " meter" + extra, "#ff7a00", 1500); Geluid.pling(); }
    wheelieAfstand = 0;
  }
  const k = H("h3dWheelie"); if (k) k.style.display = motor && !teVoet ? "" : "none";
}
(() => { const k = H("h3dWheelie"); if (!k) return; k.addEventListener("pointerdown", e => { e.preventDefault(); keys.wheelie = true; }); ["pointerup", "pointerleave", "pointercancel"].forEach(t => k.addEventListener(t, () => { keys.wheelie = false; })); })();

/* ---------- 🏐 STRANDVOLLEYBAL: hooghouden (loop of spring onder de bal) ---------- */
const VB = { x: -297, z: -18 };
let vbal = null, vbStreak = 0, vbBest = 0, vbWacht = 0, vbBord = null;
function maakVolleybal() {
  const wit = kleurMat(0xffffff, 0.5), paal = kleurMat(0x8a5a2b, 0.7);
  [-4.8, 4.8].forEach(dx => scene.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.7, 8), paal, VB.x + dx, 1.35, VB.z)));
  const net = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 0.9, 24, 3), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.7 })); net.position.set(VB.x, 2.15, VB.z); scene.add(net);
  scene.add(mesh(new THREE.BoxGeometry(9.6, 0.08, 0.04), wit, VB.x, 2.6, VB.z));
  [[0, -4.5, 9, 0.08], [0, 4.5, 9, 0.08], [-4.5, 0, 0.08, 9], [4.5, 0, 0.08, 9]].forEach(([dx, dz, w, d]) => scene.add(mesh(new THREE.BoxGeometry(w, 0.02, d), kleurMat(0x2b6cff, 0.6), VB.x + dx, 0.02, VB.z + dz)));
  const c = document.createElement("canvas"); c.width = 128; c.height = 64; const g = c.getContext("2d");
  ["#F0C000", "#2b6cff", "#fff"].forEach((k, i) => { g.fillStyle = k; g.fillRect(i * 43, 0, 43, 64); });
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.33, 20, 14), std({ map: t, roughness: 0.5 })); m.castShadow = true; scene.add(m);
  vbal = { m, x: VB.x + 2, z: VB.z + 2, y: 3, vx: 0, vz: 0, vy: 0, wacht: 0 };
  vbBord = bord("🏐 Hooghouden: 0 · record 0", "#000", "#F5C542", 8, 1.5); vbBord.position.set(VB.x, 4.4, VB.z); scene.add(vbBord);
}
function updateVolleybal(dt) {
  const b = vbal; if (!b) return; vbWacht -= dt; b.wacht -= dt;
  if (Math.hypot(b.x - VB.x, b.z - VB.z) > 14) { b.x = VB.x + 2; b.z = VB.z + 2; b.y = 4; b.vx = b.vz = b.vy = 0; }
  if (teVoet && persoon && b.wacht <= 0) {
    const p = persoon, dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), py = p.y || 0;
    if (d < 1.0 && b.y > py + 1.0 && b.y < py + 2.9 && b.vy < 1) {
      const fx = Math.sin(p.h), fz = Math.cos(p.h);
      b.vy = py > 0.4 ? 9 : 7.5; b.vx = fx * 1.6 + (Math.random() - 0.5) * 1.2; b.vz = fz * 1.6 + (Math.random() - 0.5) * 1.2; b.wacht = 0.35;
      vbStreak++; Geluid.toon(520 + Math.min(vbStreak, 12) * 40, 0.08, "triangle", 0.12);
      if (vbStreak % 5 === 0) banner(vbStreak + "× HOOGGEHOUDEN! 🏐", "", "#F5C542", 900);
      zetSpriteTekst(vbBord, `🏐 Hooghouden: ${vbStreak} · record ${Math.max(vbBest, vbStreak)}`, "#000", "#F5C542");
    }
  }
  b.vy -= 9.5 * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
  // net
  const oudZ = b.z - b.vz * dt;
  if ((oudZ - VB.z) * (b.z - VB.z) < 0 && Math.abs(b.x - VB.x) < 4.8 && b.y < 2.65 && b.y > 1.6) { b.z = oudZ; b.vz = -b.vz * 0.4; }
  if (b.y < 0.33) {
    b.y = 0.33; b.vy = Math.abs(b.vy) > 2 ? -b.vy * 0.35 : 0; b.vx *= 0.6; b.vz *= 0.6;
    if (vbStreak > 0) {
      let extra = ""; if (vbStreak >= 6 && vbWacht <= 0 && window.Spel) { const n = Math.min(6, Math.floor(vbStreak / 3)); Spel.munt(n); vbWacht = 60; extra = " · +" + n + " 🪙"; }
      if (vbStreak >= 3) banner("🏐 " + vbStreak + "× hooggehouden", (vbStreak > vbBest ? "Nieuw record!" : "") + extra, "#F5C542", 1500);
      vbBest = Math.max(vbBest, vbStreak); vbStreak = 0; zetSpriteTekst(vbBord, `🏐 Hooghouden: 0 · record ${vbBest}`, "#000", "#F5C542");
    }
  }
  b.vx *= Math.exp(-0.3 * dt); b.vz *= Math.exp(-0.3 * dt);
  b.m.position.set(b.x, b.y, b.z); b.m.rotation.x += b.vz * dt * 2; b.m.rotation.z -= b.vx * dt * 2;
}
function updatePlekken(dt) {
  updateMijnDier(dt); updateParkDieren(dt);
  updateBurger(dt); updateZwembad(dt);
  updateVolleybal(dt);
  updateWheelie(dt);
  updateBlazen(dt);
  updateUitgaan();
  updateVoetRoute(dt);
  updateOpdrachtBorden();
  zoneWacht -= dt; roepWacht -= dt; updateGestolen(dt); updateCel(dt);
  updateStadion(dt); updateTankstation(dt); updateStrand(dt); updateApenjungle(dt);
}
function maakPlekken() { maakDierenwinkel(); maakSchool(); maakBurger(); maakZwembad(); maakVolleybal(); maakUitgaan(); maakHuis(); maakCel(); maakStadion(); maakTankstation(); maakSupermarkt(); maakStrand(); maakApenjungle(); }
/* knoppen voor tablets: springen, waterpistool, slipper, liggen */
const voetKnoppen = (() => {
  const e = document.createElement("div"); e.id = "h3dVoet";
  e.style.cssText = "position:absolute;right:10px;bottom:56px;display:none;flex-direction:column;gap:6px;z-index:7;pointer-events:auto";
  e.innerHTML = [["roep", "🚗", "Auto hierheen roepen (J)"], ["spring", "🦘", "Springen (spatie)"], ["spuit", "💦", "Waterpistool (X)"], ["slipper", "🩴", "Slipper (V)"], ["lig", "😎", "Liggen op het strand (L)"]].map(([id, ic, t]) => `<button type="button" data-v="${id}" title="${t}" style="width:46px;height:46px;border-radius:50%;background:rgba(0,0,0,.65);border:2px solid rgba(255,255,255,.35);font-size:22px;color:#fff;padding:0">${ic}</button>`).join("");
  cv.parentNode.appendChild(e);
  e.querySelectorAll("button").forEach(b => {
    const v = b.dataset.v;
    b.addEventListener("pointerdown", ev => { ev.preventDefault(); Geluid.init(); if (v === "spring") keys.rem = true; else if (v === "spuit") keys.spuit = true; else if (v === "slipper") slipper(); else if (v === "roep") roepAuto(); else liggen(); });
    ["pointerup", "pointerleave", "pointercancel"].forEach(t => b.addEventListener(t, () => { if (v === "spring") keys.rem = false; if (v === "spuit") keys.spuit = false; }));
  });
  return e;
})();
/* =============================================================
   🏠 EIGEN HUIS · 🚗 AUTO'S JATTEN · 🔒 DE CEL
   ============================================================= */
const HUIS = { bx: -175, bz: -105 };
NIEUWE_BLOKKEN.push(HUIS);
DEUREN.push({ id: "huis", naam: "🏠 MIJN HUIS", kleur: 0xff7a00, x: -175, z: -105.6, h: 0 });
function maakHuis() {
  const x = HUIS.bx, z = HUIS.bz, y0 = STOEP;
  const tuin = mesh(new THREE.BoxGeometry(48, 0.05, 48), MAT.gras, x, y0 + 0.03, z); tuin.receiveShadow = true; scene.add(tuin);
  const pad = mesh(new THREE.BoxGeometry(3, 0.06, 20), kleurMat(0xcfc6b8, 0.9), x, y0 + 0.05, z + 15); scene.add(pad);
  doos(17, 7, 12, kleurMat(0xf6efe3, 0.8), x, y0 + 3.5, z - 12, true);
  const dak = new THREE.Mesh(new THREE.ConeGeometry(10, 4.5, 4), kleurMat(0x8a2f1f, 0.7)); dak.rotation.y = Math.PI / 4; dak.scale.set(1.28, 1, 0.98); dak.position.set(x, y0 + 9.25, z - 12); dak.castShadow = true; scene.add(dak);
  const raamMat = std({ color: LIN(0x9fd3ff), emissive: LIN(0xffd27a), emissiveIntensity: 0.25, roughness: 0.1, metalness: 0.2 }); NACHTMATS.push(raamMat);
  [[-5, 2], [5, 2], [-5, 5.2], [5, 5.2], [0, 5.2]].forEach(([dx, dy]) => { const r = mesh(new THREE.PlaneGeometry(2.6, 1.8), raamMat, x + dx, y0 + dy, z - 5.96); scene.add(r); });
  doos(3.5, 4, 3, kleurMat(0xf6efe3, 0.8), x + 9.5, y0 + 2, z - 4, true);                 // schuurtje / garage
  const zwembad = mesh(new THREE.PlaneGeometry(8, 5), std({ color: LIN(0x3fc1ff), roughness: 0.05, metalness: 0.2, emissive: LIN(0x0a4a7a), emissiveIntensity: 0.3 }), x - 12, y0 + 0.07, z + 6); zwembad.rotation.x = -Math.PI / 2; scene.add(zwembad);
  [[-16, 6, 0.3, 5.4], [-8, 6, 0.3, 5.4], [-12, 3.3, 8.3, 0.3], [-12, 8.7, 8.3, 0.3]].forEach(([dx, dz, w, d]) => scene.add(mesh(new THREE.BoxGeometry(w, 0.25, d), kleurMat(0xffffff, 0.6), x + dx, y0 + 0.12, z + dz)));
  [[-18, -18], [18, -18], [18, 14], [-20, 18]].forEach(([dx, dz]) => boom(x + dx, z + dz, false));
  // hekje langs de straat
  const hek = kleurMat(0xffffff, 0.5);
  for (let i = -23; i <= 23; i += 1.5) if (Math.abs(i) > 2.2) scene.add(mesh(new THREE.BoxGeometry(0.12, 1, 0.12), hek, x + i, y0 + 0.5, z + 23.5));
  scene.add(mesh(new THREE.BoxGeometry(44, 0.1, 0.1), hek, x, y0 + 0.85, z + 23.5));
  const b = bord("🏠 MIJN HUIS", "#000", "#ff7a00", 9, 2.3); b.position.set(x, 13.5, z - 6); scene.add(b);
}

/* ---------- auto's jatten: stap uit, loop naar een auto en druk op U ---------- */
let gestolenAuto = null, inleverWacht = 0;
function jatAuto(c) {
  gestolenAuto = { type: c.type || "sedan", kleurHex: c.kleur != null ? c.kleur : 0xb8b8b8 };
  speler.x = c.x; speler.z = c.z; speler.h = c.h; speler.v = speler.vx = speler.vz = 0;
  verplaatsVerkeer(c);
  staOp(); scene.remove(persoon.mesh); if (persoon.handdoek) scene.remove(persoon.handdoek); persoon = null; teVoet = false; keys = {}; zetLoopKnop();
  speler.sleutel = null; stelAutoIn(); Geluid.alarm();
  if (politie.concat(patrouilles).some(p => Math.hypot(p.x - speler.x, p.z - speler.z) < 70)) overtreding("🚗 De politie zag je een auto jatten!");
  banner("AUTO GEJAT! 🚗", "Breng hem naar SPUIT & WIS (🔧 op de kaart) voor +10 🪙", "#F0C000", 2800);
}
function updateGestolen(dt) {
  inleverWacht -= dt;
  if (!gestolenAuto || teVoet || Math.hypot(speler.x - GARAGE.x, speler.z - GARAGE.z) > 10 || Math.abs(speler.v) > 5) return;
  gestolenAuto = null; speler.sleutel = null; stelAutoIn();
  let bonus = 0; if (inleverWacht <= 0) { bonus = 10; inleverWacht = 40; if (window.Spel) Spel.munt(bonus); }
  banner("AUTO INGELEVERD", (bonus ? "+10 🪙 · " : "") + "je eigen auto staat weer klaar", "#2fa84f", 2600); Geluid.bezoek();
}

/* ---------- 🔒 de cel bij het politiebureau ---------- */
const CEL = { x: BUREAU.bx, z: 53, w: 8, d: 7, tijd: 15 };
let cel = null;
function maakCel() {
  const y0 = STOEP, tralie = kleurMat(0x55595f, 0.35, { metalness: 0.8 }), x0 = CEL.x - CEL.w / 2, x1 = CEL.x + CEL.w / 2, z0 = CEL.z - CEL.d / 2, z1 = CEL.z + CEL.d / 2;
  scene.add(mesh(new THREE.BoxGeometry(CEL.w, 0.08, CEL.d), kleurMat(0x8a8f98, 0.9), CEL.x, y0 + 0.04, CEL.z));
  const staaf = new THREE.CylinderGeometry(0.05, 0.05, 3, 6);
  for (let x = x0; x <= x1 + 0.01; x += 0.5) [z0, z1].forEach(z => scene.add(mesh(staaf, tralie, x, y0 + 1.5, z)));
  for (let z = z0 + 0.5; z < z1; z += 0.5) [x0, x1].forEach(x => scene.add(mesh(staaf, tralie, x, y0 + 1.5, z)));
  [z0, z1].forEach(z => scene.add(mesh(new THREE.BoxGeometry(CEL.w, 0.15, 0.15), tralie, CEL.x, y0 + 3, z)));
  [x0, x1].forEach(x => scene.add(mesh(new THREE.BoxGeometry(0.15, 0.15, CEL.d), tralie, x, y0 + 3, CEL.z)));
  doos(2.6, 0.5, 0.9, kleurMat(0x6b4c2a, 0.8), CEL.x - 2, y0 + 0.25, z0 + 0.8, false);
  obstakel(CEL.x, z0, CEL.w, 0.2); obstakel(CEL.x, z1, CEL.w, 0.2); obstakel(x0, CEL.z, 0.2, CEL.d); obstakel(x1, CEL.z, 0.2, CEL.d);
  const b = bord("🔒 CEL", "#fff", "#0b3d91", 4, 1.2); b.position.set(CEL.x, 4.3, z1); scene.add(b);
}
const celEl = (() => { const e = document.createElement("button"); e.type = "button"; e.id = "h3dCel"; e.style.cssText = "position:absolute;top:58px;left:50%;transform:translateX(-50%);background:rgba(11,61,145,.92);color:#fff;font:700 18px Oswald,'Arial Narrow',sans-serif;padding:6px 16px;border-radius:6px;border:2px solid #fff;display:none;z-index:8;cursor:pointer;pointer-events:auto"; e.onclick = () => borg(); cv.parentNode.appendChild(e); return e; })();
function zetInCel() {
  if (meeMet) { Samen.zend({ t: "e", e: "mee", naar: meeMet, aan: 0 }); meeMet = null; }
  if (teVoet && persoon) { staOp(); scene.remove(persoon.mesh); if (persoon.handdoek) scene.remove(persoon.handdoek); }
  persoon = { x: CEL.x + 1, z: CEL.z, h: Math.PI, mesh: maakPersoon(), stap: 0, y: null, vy: 0 }; scene.add(persoon.mesh); teVoet = true; zetLoopKnop();
  cel = { tijd: CEL.tijd }; celEl.style.display = "block";
}
function borg() {
  if (!cel || !(window.Spel && Spel.tanken)) return;
  keys = {}; if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  Spel.tanken("borg", { klaar: () => vrijUitCel("🔓 Borg betaald met een goed antwoord. Je bent vrij!") });
}
function vrijUitCel(tekst) {
  if (!cel) return; cel = null; celEl.style.display = "none";
  if (persoon) { persoon.x = CEL.x; persoon.z = CEL.z + CEL.d / 2 + 2.5; persoon.h = 0; persoon.y = null; }
  banner("VRIJ! 🔓", "", "#2fa84f", 1200); toast((tekst || "🔓 Je straf zit erop. Je bent vrij!") + " Je auto staat voor het politiebureau: loop erheen en druk op U.", 3600);
}
function updateCel(dt) {
  if (!cel) return;
  cel.tijd -= dt; celEl.textContent = `🔒 IN DE CEL · nog ${Math.max(0, Math.ceil(cel.tijd))} s · klik of B = borg (rekenvraag)`;
  if (persoon) { persoon.x = klem(persoon.x, CEL.x - CEL.w / 2 + 0.5, CEL.x + CEL.w / 2 - 0.5); persoon.z = klem(persoon.z, CEL.z - CEL.d / 2 + 0.5, CEL.z + CEL.d / 2 - 0.5); }
  if (cel.tijd <= 0) vrijUitCel();
}
/* =============================================================
   🪩 DISCO · 🎬 BIOS · 🎳 BOWLING · 🎤 KARAOKE (binnen: gta-uitgaan.js)
   ============================================================= */
const UITGAAN = [
  { id: "disco", naam: "🪩 DISCO", kleur: 0xff2bd6, bx: -175, bz: 35, muur: 0x15101f },
  { id: "bios", naam: "🎬 BIOS", kleur: 0xd0201b, bx: 175, bz: -105, muur: 0x2a1c1c },
  { id: "bowling", naam: "🎳 BOWLING", kleur: 0x2bf0ff, bx: -35, bz: -105, muur: 0x1b2433 },
  { id: "karaoke", naam: "🎤 KARAOKE", kleur: 0x7b2ff7, bx: 105, bz: -175, muur: 0x1d1530 },
  { id: "sport", naam: "🏋️ SPORTSCHOOL", kleur: 0x39ff6a, bx: -105, bz: 105, muur: 0x1c2a22 }
];
UITGAAN.forEach(u => { NIEUWE_BLOKKEN.push(u); DEUREN.push({ id: u.id, naam: u.naam, kleur: u.kleur, x: u.bx, z: u.bz + 7.4, h: 0 }); });
const discoBundels = [];
function maakUitgaan() {
  UITGAAN.forEach(u => {
    const x = u.bx, z = u.bz, y0 = STOEP, neon = kleurMat(u.kleur, 0.3, { emissive: LIN(u.kleur), emissiveIntensity: 1.4 });
    scene.add(mesh(new THREE.BoxGeometry(48, 0.05, 48), kleurMat(0x3a3a44, 0.9), x, y0 + 0.03, z));
    doos(30, 10, 22, kleurMat(u.muur, 0.6), x, y0 + 5, z - 4, true);
    [[0, 10.05, 7.05, 30.2, 0.25, 0.25], [0, 0.3, 7.05, 30.2, 0.2, 0.2], [-15.05, 5, 7.05, 0.2, 10, 0.2], [15.05, 5, 7.05, 0.2, 10, 0.2]].forEach(([dx, dy, dz, w, h, d]) => scene.add(mesh(new THREE.BoxGeometry(w, h, d), neon, x + dx, y0 + dy, z + dz)));
    const b = bord(u.naam, "#fff", hexCss(u.kleur), 12, 3); b.position.set(x, 13.6, z + 7); scene.add(b);
    // loper naar de deur
    scene.add(mesh(new THREE.BoxGeometry(3, 0.06, 20), kleurMat(u.id === "bios" ? 0xb01020 : 0x222222, 0.8), x, y0 + 0.06, z + 17));
    if (u.id === "disco") {
      const bol = mesh(new THREE.SphereGeometry(1.6, 18, 12), std({ color: LIN(0xdddddd), metalness: 1, roughness: 0.15 }), x, y0 + 12.5, z - 4); scene.add(bol); discoBundels.bol = bol;
      [0xff2bd6, 0x2bf0ff, 0x39ff6a, 0xF0C000].forEach((k, i) => {
        const c = new THREE.Mesh(new THREE.ConeGeometry(2.2, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: k, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        c.geometry.translate(0, 20, 0); c.position.set(x + (i % 2 ? 10 : -10), y0 + 10, z - 4 + (i < 2 ? -6 : 6)); c.userData.f = i * 1.6; scene.add(c); discoBundels.push(c);
      });
    }
    if (u.id === "bios") {
      ["🚕 TURBO DE TAXI", "🚀 PI IN DE RUIMTE", "🐧 PINGO REKENT"].forEach((t, i) => { const p = bord(t, "#fff", ["#d0201b", "#2b6cff", "#2fa84f"][i], 7, 2.2); p.position.set(x - 9 + i * 9, 7.6, z + 7.4); scene.add(p); });
    }
    if (u.id === "bowling") {
      const wit = kleurMat(0xffffff, 0.3), rood = kleurMat(0xd0201b, 0.4), kegel = new THREE.Group();
      kegel.add(mesh(new THREE.CylinderGeometry(0.7, 1.3, 4, 18), wit, 0, 2, 0), mesh(new THREE.SphereGeometry(1.35, 18, 12), wit, 0, 4.3, 0), mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.5, 18), rood, 0, 5.6, 0), mesh(new THREE.SphereGeometry(0.85, 16, 10), wit, 0, 6.6, 0));
      kegel.position.set(x - 10, y0 + 10, z - 4); scene.add(kegel); discoBundels.kegel = kegel;
    }
    if (u.id === "sport") {
      const ijzer = kleurMat(0x333333, 0.3, { metalness: 0.8 }), dh = new THREE.Group();
      const stang = mesh(new THREE.CylinderGeometry(0.25, 0.25, 9, 12), kleurMat(0xcccccc, 0.2, { metalness: 1 }), 0, 0, 0); stang.rotation.z = Math.PI / 2; dh.add(stang);
      [-3.6, -2.8, 2.8, 3.6].forEach(dx => { const sch = mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.6, 24), ijzer, dx, 0, 0); sch.rotation.z = Math.PI / 2; dh.add(sch); });
      dh.position.set(x, y0 + 12, z - 4); scene.add(dh); discoBundels.halter = dh;
    }
    if (u.id === "karaoke") {
      const mic = new THREE.Group(), zw = kleurMat(0x222222, 0.4, { metalness: 0.6 });
      mic.add(mesh(new THREE.CylinderGeometry(0.45, 0.25, 4, 14), zw, 0, 2, 0), mesh(new THREE.SphereGeometry(1, 18, 12), kleurMat(0xcfcfcf, 0.3, { metalness: 0.9 }), 0, 4.6, 0));
      mic.position.set(x + 10, y0 + 10, z - 4); mic.rotation.z = 0.35; scene.add(mic); discoBundels.mic = mic;
      for (let i = 0; i < 5; i++) { const n = bord("♪", hexCss([0xff2bd6, 0x2bf0ff, 0xF0C000][i % 3]), "rgba(0,0,0,0)", 1.6, 1.6); n.position.set(x + 6 + i * 1.8, 16 + (i % 2), z - 4); scene.add(n); discoBundels.push({ noot: n, i }); }
    }
  });
}
function updateUitgaan() {
  discoBundels.forEach(c => {
    if (c.noot) { c.noot.position.y = STOEP + 16 + Math.sin(tijd * 2 + c.i) * 0.8; return; }
    const f = tijd * 0.9 + c.userData.f; c.rotation.set(Math.sin(f) * 0.6, 0, Math.cos(f * 1.3) * 0.6);
  });
  if (discoBundels.bol) discoBundels.bol.rotation.y = tijd;
  if (discoBundels.kegel) discoBundels.kegel.rotation.y = tijd * 0.8;
  if (discoBundels.mic) discoBundels.mic.rotation.y = Math.sin(tijd) * 0.5;
  if (discoBundels.halter) discoBundels.halter.position.y = STOEP + 12 + Math.abs(Math.sin(tijd * 1.5)) * 1.2;
}
/* =============================================================
   🏫 SCHOOL · 🍔 BURGER BAAS (met drive-thru) · 🏊 BINNENZWEMBAD met glijbaan
   ============================================================= */
const SCHOOL = { bx: 35, bz: -105 }, BURGER = { bx: 175, bz: 105 }, ZWEMBAD = { bx: 35, bz: 105 };
NIEUWE_BLOKKEN.push(SCHOOL, BURGER, ZWEMBAD);
DEUREN.push({ id: "school", naam: "🏫 SCHOOL", kleur: 0xF0C000, x: SCHOOL.bx, z: SCHOOL.bz + 3.4, h: 0 });
DEUREN.push({ id: "burger", naam: "🍔 BURGER BAAS", kleur: 0xff7a00, x: BURGER.bx - 4, z: BURGER.bz + 7.4, h: 0 });
const DRIVE = { a: BURGER.bx + 10, b: BURGER.bx + 18, c: BURGER.bz - 6, d: BURGER.bz + 2 };
const BAD = { x0: ZWEMBAD.bx - 14, x1: ZWEMBAD.bx + 10, z0: ZWEMBAD.bz - 12, z1: ZWEMBAD.bz + 8, opp: STOEP + 0.4 };
const inBad = (x, z) => x > BAD.x0 && x < BAD.x1 && z > BAD.z0 && z < BAD.z1;
function maakSchool() {
  const x = SCHOOL.bx, z = SCHOOL.bz, y0 = STOEP, steen = kleurMat(0xb5533c, 0.85), wit = kleurMat(0xf4f1ea, 0.7);
  scene.add(mesh(new THREE.BoxGeometry(48, 0.05, 48), kleurMat(0x6d6f78, 0.9), x, y0 + 0.03, z));
  doos(40, 12, 18, steen, x, y0 + 6, z - 6, true);
  doos(40.4, 0.6, 18.4, wit, x, y0 + 12.3, z - 6, false);
  const raam = std({ color: LIN(0x9fd3ff), emissive: LIN(0xffe7a0), emissiveIntensity: 0.25, roughness: 0.1 }); NACHTMATS.push(raam);
  for (let r = 0; r < 3; r++) for (let i = -4; i <= 4; i++) if (!(r === 0 && i === 0)) scene.add(mesh(new THREE.PlaneGeometry(2.6, 2.2), raam, x + i * 4.2, y0 + 2.2 + r * 3.6, z + 3.06));
  // klok en vlag
  const klok = bord("🕗", "#000", "#fff", 2.4, 2.4); klok.position.set(x, 14.6, z + 3.2); scene.add(klok);
  scene.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 9, 8), kleurMat(0xdddddd, 0.3, { metalness: 0.7 }), x + 16, y0 + 4.5, z + 14));
  const vlag = bord("🏫", "#000", "#2b6cff", 2.4, 1.5); vlag.position.set(x + 17.3, 8.6, z + 14); scene.add(vlag);
  // schoolplein: basketbalpaal, fietsenrek, hinkelbaan
  doos(0.2, 3.4, 0.2, kleurMat(0x444444, 0.5), x - 14, y0 + 1.7, z + 16, true);
  doos(1.8, 1.1, 0.1, wit, x - 14, y0 + 3.5, z + 15.9, false);
  for (let i = 0; i < 6; i++) { const r = mesh(new THREE.TorusGeometry(0.4, 0.04, 6, 16, Math.PI), kleurMat(0x888888, 0.4, { metalness: 0.8 }), x + 4 + i * 1.2, y0 + 0.02, z + 18); scene.add(r); }
  for (let i = 0; i < 6; i++) { const v = mesh(new THREE.PlaneGeometry(0.9, 0.9), kleurMat([0xff2bd6, 0x2bf0ff, 0xF0C000][i % 3], 0.8), x - 4, y0 + 0.06, z + 8 + i); v.rotation.x = -Math.PI / 2; scene.add(v); }
  const b = bord("🏫 GEMINI COLLEGE", "#fff", "#0b3d91", 14, 3); b.position.set(x, 16.5, z - 6); scene.add(b);
}
function maakBurger() {
  const x = BURGER.bx, z = BURGER.bz, y0 = STOEP, rood = kleurMat(0xd0201b, 0.5), geel = kleurMat(0xF0C000, 0.4, { emissive: LIN(0xF0C000), emissiveIntensity: 0.4 });
  scene.add(mesh(new THREE.BoxGeometry(48, 0.05, 48), kleurMat(0x3d3f46, 0.9), x, y0 + 0.03, z));
  doos(22, 6, 16, rood, x - 4, y0 + 3, z - 1, true);
  doos(22.4, 0.8, 16.4, geel, x - 4, y0 + 6.4, z - 1, false);
  const raam = mesh(new THREE.PlaneGeometry(16, 3), new THREE.MeshBasicMaterial({ color: 0xfff2c4 }), x - 4, y0 + 2.4, z + 7.02); scene.add(raam);
  // drive-thru-baan met loketje en menubord
  const baan = mesh(new THREE.PlaneGeometry(DRIVE.b - DRIVE.a, 40), kleurMat(0x26262c, 0.9), (DRIVE.a + DRIVE.b) / 2, y0 + 0.06, z); baan.rotation.x = -Math.PI / 2; scene.add(baan);
  const pijl = bord("⬆ DRIVE-THRU", "#000", "#F0C000", 6, 1.5); pijl.position.set((DRIVE.a + DRIVE.b) / 2, 4.6, DRIVE.d + 14); scene.add(pijl);
  const loket = bord("🍔 LOKET: stop hier!", "#fff", "#d0201b", 6, 1.4); loket.position.set(x + 8.6, 4.6, (DRIVE.c + DRIVE.d) / 2); scene.add(loket);
  const menu = bord("MENU · 🍔 5 · 🍟 3 · 🥤 4", "#000", "#fff", 7, 1.6); menu.position.set(DRIVE.b + 1.5, 3, DRIVE.d + 8); scene.add(menu);
  // reuzenburger op het dak
  const bg = new THREE.Group();
  bg.add(mesh(new THREE.SphereGeometry(2.4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), kleurMat(0xd99a4e, 0.6), 0, 1.4, 0));
  bg.add(mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.6, 24), kleurMat(0x5a3218, 0.7), 0, 1.0, 0));
  bg.add(mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.15, 24), kleurMat(0x39ff6a, 0.6), 0, 1.35, 0));
  bg.add(mesh(new THREE.CylinderGeometry(2.4, 2.3, 0.6, 24), kleurMat(0xd99a4e, 0.6), 0, 0.4, 0));
  bg.position.set(x - 4, y0 + 7, z - 1); scene.add(bg); discoBundels.burger = bg;
  const b = bord("🍔 BURGER BAAS", "#000", "#F0C000", 12, 3); b.position.set(x - 4, 14, z + 4); scene.add(b);
}
let burgerWacht = 0;
function updateBurger(dt) {
  burgerWacht -= dt; if (discoBundels.burger) discoBundels.burger.rotation.y = tijd * 0.6;
  if (teVoet || burgerWacht > 0) return;
  if (speler.x > DRIVE.a && speler.x < DRIVE.b && speler.z > DRIVE.c && speler.z < DRIVE.d && Math.abs(speler.v) < 3.5) {
    burgerWacht = 12; speler.v = speler.vx = speler.vz = 0; keys = {};
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    toast("🚗🍔 Welkom bij de drive-thru van Burger Baas! Wat mag het zijn?", 2400);
    if (window.openWinkel) window.openWinkel("burger");
  }
}

/* ---------- 🏊 binnenzwembad met glijbaan ---------- */
let glijCurve = null, glij = null, glijWacht = 0;
function maakZwembad() {
  const x = ZWEMBAD.bx, z = ZWEMBAD.bz, y0 = STOEP, tegel = kleurMat(0xe8f4f8, 0.5), glas = new THREE.MeshPhysicalMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  scene.add(mesh(new THREE.BoxGeometry(48, 0.05, 48), tegel, x, y0 + 0.03, z));
  // glazen hal met een deur aan de straatkant (z + 22)
  const W = 44, D = 40, H = 9, cz = z - 2;
  const wand = (w, h, px, pz, ry) => { const m = mesh(new THREE.PlaneGeometry(w, h), glas, px, y0 + h / 2, pz); m.rotation.y = ry; scene.add(m); };
  wand(W, H, x, cz - D / 2, 0); wand(D, H, x - W / 2, cz, Math.PI / 2); wand(D, H, x + W / 2, cz, Math.PI / 2);
  wand(W / 2 - 1.5, H, x - W / 4 - 0.75, cz + D / 2, 0); wand(W / 2 - 1.5, H, x + W / 4 + 0.75, cz + D / 2, 0);
  obstakel(x, cz - D / 2, W, 0.3); obstakel(x - W / 2, cz, 0.3, D); obstakel(x + W / 2, cz, 0.3, D);
  obstakel(x - W / 4 - 0.75, cz + D / 2, W / 2 - 1.5, 0.3); obstakel(x + W / 4 + 0.75, cz + D / 2, W / 2 - 1.5, 0.3);
  const dak = mesh(new THREE.PlaneGeometry(W, D), glas, x, y0 + H, cz); dak.rotation.x = Math.PI / 2; scene.add(dak);
  const balk = kleurMat(0xffffff, 0.4);
  for (let i = -2; i <= 2; i++) scene.add(mesh(new THREE.BoxGeometry(0.3, 0.3, D), balk, x + i * W / 4, y0 + H, cz));
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => scene.add(mesh(new THREE.BoxGeometry(0.4, H, 0.4), balk, x + a * W / 2, y0 + H / 2, cz + b * D / 2)));
  // bad: water, rand (stap erop en plons erin)
  const water = mesh(new THREE.PlaneGeometry(BAD.x1 - BAD.x0, BAD.z1 - BAD.z0), std({ color: LIN(0x2bb8ff), roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.78, emissive: LIN(0x0a5a8a), emissiveIntensity: 0.35 }), (BAD.x0 + BAD.x1) / 2, BAD.opp, (BAD.z0 + BAD.z1) / 2);
  water.rotation.x = -Math.PI / 2; scene.add(water); discoBundels.badWater = water;
  scene.add(mesh(new THREE.BoxGeometry(BAD.x1 - BAD.x0, 0.05, BAD.z1 - BAD.z0), kleurMat(0x1a6fa0, 0.6), (BAD.x0 + BAD.x1) / 2, y0 + 0.06, (BAD.z0 + BAD.z1) / 2));
  const rand = kleurMat(0xffffff, 0.5), rh = 0.45;
  [[BAD.x0, BAD.z0, BAD.x1, BAD.z0 + 0.5], [BAD.x0, BAD.z1 - 0.5, BAD.x1, BAD.z1], [BAD.x0, BAD.z0, BAD.x0 + 0.5, BAD.z1], [BAD.x1 - 0.5, BAD.z0, BAD.x1, BAD.z1]].forEach(([a, c, b, d]) => {
    scene.add(mesh(new THREE.BoxGeometry(b - a, rh, d - c), rand, (a + b) / 2, y0 + rh / 2, (c + d) / 2)); PARKOUR.push({ a, b, c, d, top: y0 + rh, soort: "" });
  });
  // glijbaantoren: trap omhoog (stap voor stap), platform bovenop
  const tx = x + 15, tz = z - 14, top = 5.4;
  for (let i = 0; i < 12; i++) { const h = Math.min(top, 0.45 * (i + 1)); scene.add(mesh(new THREE.BoxGeometry(2, h, 1), kleurMat([0xff2bd6, 0x2bf0ff, 0xF0C000][i % 3], 0.5), tx, y0 + h / 2, tz + 13 - i)); PARKOUR.push({ a: tx - 1, b: tx + 1, c: tz + 12.5 - i, d: tz + 13.5 - i, top: y0 + h, soort: "" }); }
  scene.add(mesh(new THREE.BoxGeometry(3, top, 3), kleurMat(0x7b2ff7, 0.5), tx, y0 + top / 2, tz)); PARKOUR.push({ a: tx - 1.5, b: tx + 1.5, c: tz - 1.5, d: tz + 1.5, top: y0 + top, soort: "glij" });
  // de glijbaan: een spiraal van de toren naar het water
  const pts = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI * 2.6, r = 4.2 * (1 - t * 0.2); pts.push(new THREE.Vector3(tx - 5.7 + Math.cos(a) * r, y0 + top + 0.3 - t * (top - 0.2), tz + Math.sin(a) * r + t * 6)); }
  pts.push(new THREE.Vector3(BAD.x1 - 4, BAD.opp, BAD.z0 + 4));
  glijCurve = new THREE.CatmullRomCurve3(pts);
  const buis = new THREE.Mesh(new THREE.TubeGeometry(glijCurve, 160, 0.9, 14, false), new THREE.MeshPhysicalMaterial({ color: 0xff7a00, transparent: true, opacity: 0.55, roughness: 0.2, side: THREE.DoubleSide, depthWrite: false }));
  scene.add(buis);
  for (let i = 1; i < 6; i++) { const p = glijCurve.getPointAt(i / 6); scene.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, p.y - y0, 6), balk, p.x, (p.y + y0) / 2 - 0.9, p.z)); }
  const bg = bord("🛝 GLIJBAAN", "#000", "#ff7a00", 5, 1.3); bg.position.set(tx, y0 + top + 2.4, tz); scene.add(bg);
  // ligbedden en palmen
  for (let i = 0; i < 5; i++) doos(0.8, 0.35, 2, kleurMat(0xffffff, 0.5), x - 16 + i * 3, y0 + 0.2, z + 12, false);
  [[-19, -18], [-19, 14], [19, 14]].forEach(([a, b]) => boom(x + a, z + b, true));
  const b = bord("🏊 ZWEMBAD", "#fff", "#2bb8ff", 10, 2.6); b.position.set(x, y0 + H + 2.4, cz + D / 2); scene.add(b);
}
function updateZwembad(dt) {
  glijWacht -= dt;
  if (discoBundels.badWater) discoBundels.badWater.material.emissiveIntensity = 0.3 + Math.sin(tijd * 2) * 0.08;
  if (!teVoet || !persoon) { glij = null; return; }
  const p = persoon;
  if (glij) {
    if (!p.mesh.visible) p.mesh.visible = true;
    glij.t += dt / 3.2; const t = Math.min(1, glij.t), pt = glijCurve.getPointAt(t), vooruit = glijCurve.getTangentAt(t);
    p.x = pt.x; p.z = pt.z; p.y = pt.y - 0.3; p.vy = 0; p.h = Math.atan2(vooruit.x, vooruit.z);
    p.mesh.position.set(pt.x, pt.y - 0.25, pt.z); p.mesh.rotation.y = p.h; p.mesh.rotation.x = -1.2;
    const u = p.mesh.userData; u.a1.rotation.x = u.a2.rotation.x = -2.8;
    if (t >= 1) { glij = null; p.y = null; p.mesh.rotation.x = 0; banner("SPLASH! 💦", "", "#2bb8ff", 1000); Geluid.knal(0.5, 0.6, 900); if (glijWacht <= 0 && window.Spel) { Spel.munt(1); glijWacht = 30; } }
    return;
  }
  const tx = ZWEMBAD.bx + 15, tz = ZWEMBAD.bz - 14;
  if ((p.y || 0) > STOEP + 5 && Math.hypot(p.x - (tx - 1.2), p.z - (tz - 0.2)) < 1.3) { glij = { t: 0 }; keys = {}; banner("WIEEE! 🛝", "", "#ff7a00", 900); Geluid.pling(); }
}
/* =============================================================
   🐾 HUISDIEREN: koop er een in de dierenwinkel, hij loopt (of vliegt) met je mee
   ============================================================= */
const DIERWINKEL = { bx: -35, bz: -175 };
NIEUWE_BLOKKEN.push(DIERWINKEL);
DEUREN.push({ id: "dieren", naam: "🐾 DIERENWINKEL", kleur: 0x39ff6a, x: DIERWINKEL.bx - 6, z: DIERWINKEL.bz + 7.4, h: 0 });
function maakDierenwinkel() {
  const x = DIERWINKEL.bx, z = DIERWINKEL.bz, y0 = STOEP;
  scene.add(mesh(new THREE.BoxGeometry(48, 0.05, 48), kleurMat(0x6d6f78, 0.9), x, y0 + 0.03, z));
  doos(20, 6, 14, kleurMat(0xfff1d6, 0.8), x - 6, y0 + 3, z, true);
  doos(20.4, 0.8, 14.4, kleurMat(0x2fa84f, 0.5), x - 6, y0 + 6.4, z, false);
  const raam = mesh(new THREE.PlaneGeometry(14, 3), new THREE.MeshBasicMaterial({ color: 0xd8f5ff }), x - 6, y0 + 2.4, z + 7.02); scene.add(raam);
  const b = bord("🐾 DIERENWINKEL", "#000", "#39ff6a", 11, 2.6); b.position.set(x - 6, 10, z + 7); scene.add(b);
  // hondenpark met hek, grasveld en een paar dieren die rondlopen
  const gras = mesh(new THREE.BoxGeometry(16, 0.06, 40), MAT.gras, x + 14, y0 + 0.05, z); gras.receiveShadow = true; scene.add(gras);
  const hek = kleurMat(0x8a5a2b, 0.7);
  for (let i = -20; i <= 20; i += 1.6) [x + 6, x + 22].forEach(px => { if (!(px === x + 6 && Math.abs(i) < 2)) scene.add(mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), hek, px, y0 + 0.45, z + i)); });
  const pb = bord("🐕 HONDENPARK", "#000", "#fff", 6, 1.4); pb.position.set(x + 14, 3.4, z + 20); scene.add(pb);
  ["hond", "kat", "konijn", "hond"].forEach((s, i) => { const d = maakDier(s, [0x8a5a2b, 0xf0a030, 0xffffff, 0x111111][i]); d.position.set(x + 10 + (i % 2) * 7, y0, z - 12 + i * 7); scene.add(d); parkDieren.push({ d, f: i * 1.7, x0: x + 14, z0: z - 10 + i * 6 }); });
}
const parkDieren = [];
function maakDier(soort, kleur) {
  const g = new THREE.Group(), vacht = kleurMat(kleur != null ? kleur : 0x8a5a2b, 0.8), donker = kleurMat(0x222222, 0.6), wit = kleurMat(0xffffff, 0.7), u = { soort, benen: [], vleugels: [] };
  const bol = (r, sx, sy, sz, m, x, y, z) => { const b = mesh(new THREE.SphereGeometry(r, 14, 10), m, x, y, z); b.scale.set(sx, sy, sz); b.castShadow = true; g.add(b); return b; };
  const oog = (x, y, z) => { g.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), donker, x, y, z)); };
  const been = (x, z, l, d) => { const p = new THREE.Group(); p.position.set(x, l, z); p.add(mesh(new THREE.CylinderGeometry(d, d * 0.9, l, 8), vacht, 0, -l / 2, 0)); g.add(p); u.benen.push(p); };
  if (soort === "hond" || soort === "kat" || soort === "pony") {
    const s = soort === "pony" ? 2.1 : soort === "kat" ? 0.8 : 1, l = 0.28 * s;
    bol(0.25 * s, 0.9, 0.8, 1.5, vacht, 0, l + 0.14 * s, 0);
    bol(0.17 * s, 1, 1, 1.05, vacht, 0, l + 0.36 * s, 0.38 * s);
    bol(0.08 * s, 1, 0.8, 1.3, soort === "kat" ? vacht : wit, 0, l + 0.31 * s, 0.53 * s);
    g.add(mesh(new THREE.SphereGeometry(0.03 * s, 8, 6), donker, 0, l + 0.33 * s, 0.63 * s));
    oog(-0.07 * s, l + 0.42 * s, 0.52 * s); oog(0.07 * s, l + 0.42 * s, 0.52 * s);
    [-1, 1].forEach(k => {
      if (soort === "hond") { const o = bol(0.06, 0.6, 1.6, 0.9, donker, k * 0.15, l + 0.38, 0.34); o.rotation.z = k * 0.3; }
      else { const o = mesh(new THREE.ConeGeometry(0.06 * s, 0.13 * s, 4), vacht, k * 0.09 * s, l + 0.52 * s, 0.36 * s); g.add(o); }
    });
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([a, b]) => been(a * 0.12 * s, b * 0.22 * s, l, 0.045 * s));
    const staart = new THREE.Group(); staart.position.set(0, l + 0.22 * s, -0.36 * s); const st = mesh(new THREE.CylinderGeometry(0.025 * s, 0.035 * s, soort === "kat" ? 0.4 : 0.25 * s, 6), soort === "pony" ? kleurMat(0xff8fc8, 0.6) : vacht, 0, 0.12 * s, 0); staart.add(st); staart.rotation.x = -0.7; g.add(staart); u.staart = staart;
    if (soort === "pony") { g.add(mesh(new THREE.ConeGeometry(0.05, 0.4, 8), kleurMat(0xF5C542, 0.3, { metalness: 0.6, emissive: LIN(0xF5C542), emissiveIntensity: 0.4 }), 0, l + 0.82, 0.48)); const manen = bol(0.08, 0.8, 1.6, 3, kleurMat(0xff8fc8, 0.6), 0, l + 0.55, 0.12); manen.rotation.x = 0.4; }
  } else if (soort === "konijn") {
    bol(0.2, 1, 0.9, 1.2, vacht, 0, 0.2, 0); bol(0.13, 1, 1, 1, vacht, 0, 0.38, 0.17);
    [-1, 1].forEach(k => { const o = bol(0.04, 0.7, 2.8, 0.7, vacht, k * 0.05, 0.62, 0.13); o.rotation.z = k * 0.2; });
    oog(-0.06, 0.42, 0.28); oog(0.06, 0.42, 0.28); g.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), wit, 0, 0.24, -0.24)); u.hop = true;
  } else if (soort === "pinguin") {
    bol(0.22, 1, 1.5, 0.95, donker, 0, 0.34, 0); bol(0.17, 1, 1.35, 0.7, wit, 0, 0.32, 0.08); bol(0.14, 1, 1, 1, donker, 0, 0.72, 0);
    g.add(mesh(new THREE.ConeGeometry(0.04, 0.12, 6).rotateX(Math.PI / 2), kleurMat(0xff9a1a, 0.5), 0, 0.7, 0.16)); oog(-0.05, 0.76, 0.11); oog(0.05, 0.76, 0.11);
    [-1, 1].forEach(k => { const v = new THREE.Group(); v.position.set(k * 0.21, 0.5, 0); v.add(mesh(new THREE.BoxGeometry(0.04, 0.3, 0.14), donker, 0, -0.15, 0)); g.add(v); u.vleugels.push(v); });
    [-1, 1].forEach(k => g.add(mesh(new THREE.BoxGeometry(0.08, 0.03, 0.12), kleurMat(0xff9a1a, 0.5), k * 0.08, 0.02, 0.04))); u.waggel = true;
  } else {   // papegaai of draak: vliegt
    const draak = soort === "draak", m = draak ? kleurMat(kleur != null ? kleur : 0x2fa84f, 0.5) : kleurMat(0xd0201b, 0.6), s = draak ? 1.6 : 1;
    bol(0.1 * s, 1, 1, 1.6, m, 0, 0, 0); bol(0.08 * s, 1, 1, 1, m, 0, 0.06 * s, 0.13 * s);
    g.add(mesh(new THREE.ConeGeometry(0.03 * s, 0.08 * s, 6).rotateX(Math.PI / 2), draak ? kleurMat(0xF5C542, 0.5) : kleurMat(0xF0C000, 0.5), 0, 0.04 * s, 0.23 * s)); oog(-0.04 * s, 0.1 * s, 0.18 * s); oog(0.04 * s, 0.1 * s, 0.18 * s);
    [-1, 1].forEach(k => { const v = new THREE.Group(); v.position.set(k * 0.06 * s, 0.03, 0); v.add(mesh(new THREE.BoxGeometry(0.28 * s, 0.02, 0.14 * s), draak ? kleurMat(0x9fe8a0, 0.5) : kleurMat(0x2b6cff, 0.6), k * 0.14 * s, 0, 0)); g.add(v); u.vleugels.push(v); });
    const st = mesh(new THREE.BoxGeometry(0.06 * s, 0.02, 0.24 * s), draak ? m : kleurMat(0xF0C000, 0.6), 0, -0.02, -0.22 * s); g.add(st);
    if (draak) [-1, 1].forEach(k => g.add(mesh(new THREE.ConeGeometry(0.02, 0.08, 6), kleurMat(0xF5C542, 0.5), k * 0.04, 0.2, 0.1)));
    u.vliegt = true;
  }
  g.userData = u; return g;
}
function animeerDier(d, v, dt, t) {
  const u = d.userData, zw = Math.sin(t * (v > 0.3 ? 12 : 0)) * Math.min(0.7, v * 0.15);
  u.benen.forEach((b, i) => { b.rotation.x = (i === 0 || i === 3 ? zw : -zw); });
  if (u.staart) u.staart.rotation.z = Math.sin(t * (v > 0.3 ? 8 : 14)) * 0.5;
  if (u.vliegt) u.vleugels.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * Math.sin(t * 18) * 0.8; });
  if (u.waggel) { d.rotation.z = Math.sin(t * 9) * (v > 0.3 ? 0.18 : 0.03); u.vleugels.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (0.2 + Math.abs(Math.sin(t * 5)) * 0.3); }); }
}
let mijnDier = null;
function volgDier(d, st, doelX, doelZ, doelY, h, dt) {
  const u = d.userData, dx = doelX - st.x, dz = doelZ - st.z, afst = Math.hypot(dx, dz);
  if (afst > 30) { st.x = doelX; st.z = doelZ; }
  let v = 0;
  if (afst > 0.25) { v = Math.min(afst * 3, 11); st.x += dx / afst * v * dt; st.z += dz / afst * v * dt; st.h += hoekVerschil(Math.atan2(dx, dz), st.h) * Math.min(1, dt * 8); }
  else st.h += hoekVerschil(h, st.h) * Math.min(1, dt * 3);
  let y = doelY;
  if (u.hop && v > 0.3) y += Math.abs(Math.sin(tijd * 9)) * 0.25;
  st.y = st.y == null ? y : st.y + (y - st.y) * Math.min(1, dt * 8);
  d.position.set(st.x, st.y, st.z); d.rotation.y = st.h; animeerDier(d, v, dt, tijd);
}
function updateMijnDier(dt) {
  const P = (window.Spel && Spel.staat() && Spel.staat().persoon) || {}, soort = P.huisdier || null, sleutel = soort ? soort + ":" + (P.dierKleur || "") + ":" + (P.huisdierNaam || "") : null;
  if ((mijnDier && mijnDier.sleutel) !== sleutel) {
    if (mijnDier) scene.remove(mijnDier.d);
    mijnDier = null;
    if (soort) {
      const d = maakDier(soort, P.dierKleur);
      if (P.huisdierNaam) { const n = bord(P.huisdierNaam, "#fff", "rgba(0,0,0,.55)", 1.6, 0.45); n.position.y = soort === "pony" ? 2.2 : 1.1; d.add(n); }
      scene.add(d); mijnDier = { d, sleutel, st: { x: speler.x, z: speler.z, h: 0, y: null } };
    }
  }
  if (!mijnDier) return;
  const d = mijnDier.d, u = d.userData;
  if (!teVoet || !persoon || meeMet) { d.visible = false; mijnDier.st.x = speler.x; mijnDier.st.z = speler.z; mijnDier.st.y = null; return; }
  d.visible = true;
  const p = persoon, fx = Math.sin(p.h), fz = Math.cos(p.h), py = Math.max(0, p.y || 0);
  if (u.vliegt) volgDier(d, mijnDier.st, p.x + fz * 0.55, p.z - fx * 0.55, py + 2.25 + Math.sin(tijd * 3) * 0.15, p.h, dt);
  else {
    const tx = p.x - fx * 1.3 - fz * 0.7, tz = p.z - fz * 1.3 + fx * 0.7, diep = zwemDiepte(tx, tz);
    volgDier(d, mijnDier.st, tx, tz, diep > 0.5 ? zwemOpp(tx, tz) - 0.25 : Math.max(grondY(tx, tz), py > 1 ? vloerOnder(tx, tz, py).y : 0), p.h, dt);
  }
}
function updateParkDieren(dt) {
  parkDieren.forEach(q => { if (!q.st) q.st = { x: q.x0, z: q.z0, h: 0, y: null }; const t = tijd * 0.35 + q.f; volgDier(q.d, q.st, q.x0 + Math.sin(t) * 5, q.z0 + Math.cos(t * 1.3) * 6, STOEP, 0, dt); });
}
function updatePeerDier(p, dt) {
  const pp = p.info.pp || {}, soort = pp.huisdier;
  if (!soort || !p.loper || !p.loper.visible) { if (p.dier) p.dier.visible = false; return; }
  const sleutel = soort + ":" + (pp.dierKleur || "");
  if (!p.dier || p.dierSleutel !== sleutel) { if (p.dier) scene.remove(p.dier); p.dier = maakDier(soort, pp.dierKleur); p.dierSleutel = sleutel; p.dierSt = { x: p.lrx, z: p.lrz, h: 0, y: null }; scene.add(p.dier); }
  p.dier.visible = true;
  const fx = Math.sin(p.lrh), fz = Math.cos(p.lrh), y = p.loper.position.y;
  if (p.dier.userData.vliegt) volgDier(p.dier, p.dierSt, p.lrx + fz * 0.55, p.lrz - fx * 0.55, y + 2.25, p.lrh, dt);
  else volgDier(p.dier, p.dierSt, p.lrx - fx * 1.3 - fz * 0.7, p.lrz - fz * 1.3 + fx * 0.7, y, p.lrh, dt);
}
/* =============================================================
   MAKKELIJK RIJDEN (standaard aan): rustiger optrekken, lagere topsnelheid,
   geen slippen, de auto blijft in zijn rijstrook en remt zelf af voor
   auto's en mensen. Gamers zetten met 🙂/🏁 de PRO-stand aan.
   ============================================================= */
let makkelijk = (() => { try { return localStorage.getItem("gta-rijstijl") !== "pro"; } catch (e) { return true; } })();
function zetRijstijlKnop() { const k = H("h3dRijstijl"); if (k) { k.textContent = makkelijk ? "🙂" : "🏁"; k.title = makkelijk ? "Makkelijk rijden staat AAN (klik voor PRO)" : "PRO-rijden staat AAN (klik voor makkelijk)"; } }
function wisselRijstijl() {
  makkelijk = !makkelijk; try { localStorage.setItem("gta-rijstijl", makkelijk ? "makkelijk" : "pro"); } catch (e) {}
  zetRijstijlKnop();
  toast(makkelijk ? "🙂 Makkelijk rijden: rustiger, je blijft in je rijstrook en de auto remt zelf voor anderen." : "🏁 PRO-rijden: sneller, driften en zelf opletten!", 3000);
}
/* afstand tot de dichtstbijzijnde auto of voetganger recht voor je */
function obstakelVoor() {
  const fx = Math.sin(speler.h), fz = Math.cos(speler.h); let min = 99, vMin = 0;
  const kijk = (x, z, v) => { const dx = x - speler.x, dz = z - speler.z, voor = dx * fx + dz * fz, zij = Math.abs(dx * fz - dz * fx); if (voor > 0 && voor < min && zij < 2.3) { min = voor; vMin = v || 0; } };
  verkeer.forEach(c => kijk(c.x, c.z, c.v)); politie.forEach(c => kijk(c.x, c.z, c.v)); patrouilles.forEach(c => kijk(c.x, c.z, c.v));
  mensen.forEach(m => m.mesh.visible && kijk(m.mesh.position.x, m.mesh.position.z, 0));
  Samen.peers.forEach(p => p.auto && kijk(p.rx, p.rz, 0));
  return { d: min, v: vMin };
}
function updateSpeler(dt) {
  if (looping) { updateLooping(dt); return 1; }
  checkLooping(dt);
  const energie = window.Spel && Spel.energie ? Spel.energie() : 100;
  nitroTijd = Math.max(0, nitroTijd - dt); nitroWacht = Math.max(0, nitroWacht - dt);
  const max = energie <= 0 ? 3 : (speler.max || 24) * (makkelijk ? 0.68 : 1) + (nitroTijd > 0 ? (speler.booster ? 22 : 14) : 0), gas = keys.up && strafTijd <= 0 ? 1 : 0, rem = keys.down && strafTijd <= 0 ? 1 : 0, handrem = keys.rem;
  let stuur = strafTijd > 0 ? 0 : (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
  if (gas || rem || stuur || handrem) autopiloot = false;
  let gasWaarde = gas;
  // routepunt gehaald? Ook als je er net langs bent gereden (ruime bocht): nooit terugsturen naar een gemist punt
  if (route.length) {
    const p0 = route[0], d0 = Math.hypot(p0.x - speler.x, p0.z - speler.z), achter = (p0.x - speler.x) * Math.sin(speler.h) + (p0.z - speler.z) * Math.cos(speler.h) < 0;
    if (d0 < (route.length > 1 ? 9 : 3.5) || (route.length > 1 && achter && d0 < 22 && Math.abs(speler.v) > 2)) {
      route.shift(); routeTijd = Math.min(routeTijd, 0.25);
      if (!route.length) { if (autopiloot) speler.v *= 0.3; autopiloot = false; routeDoel = null; }
    }
  }
  routeTijd -= dt;
  if (routeDoel && !autopiloot && routeTijd <= 0) { route = pad(speler, routeDoel, Math.abs(speler.v) > 2 ? speler.h : null); routeTijd = 0.6; }
  if (autopiloot && route.length) {
    const w = route[0], dx = w.x - speler.x, dz = w.z - speler.z, d = Math.hypot(dx, dz);
    const diff = hoekVerschil(Math.atan2(dx, dz), speler.h);
    stuur = klem(diff * 2.5, -1, 1);
    // niet om het punt heen cirkelen: te dichtbij voor de bocht? Dan eerst flink afremmen
    const straal = Math.max(2, Math.abs(speler.v)) / 1.3, binnenBocht = d < straal * 1.6 && Math.abs(diff) > 0.5;
    let doelV = Math.abs(diff) > 0.7 ? 6 : route.length > 1 ? Math.min(max * 0.75, 8 + d * 0.5) : Math.min(14, d * 0.9);
    if (binnenBocht) doelV = 3;
    gasWaarde = speler.v < doelV ? 1 : 0; if (speler.v > doelV + 2) speler.v -= 34 * dt;
    speler.cirkel = binnenBocht ? (speler.cirkel || 0) + dt : 0;
    if (speler.cirkel > 3) { speler.cirkel = 0; if (route.length > 1) route.shift(); else { route = []; autopiloot = false; } }
  }
  if (gasWaarde) speler.v += (speler.v < 0 ? 40 : makkelijk ? 16 : 30) * dt;
  // makkelijk: zelf afremmen als er iets recht voor je is
  if (makkelijk && speler.v > 3 && !autopiloot) {
    const o = obstakelVoor(), remAfst = 5 + speler.v * 0.45;
    if (o.d < remAfst) { const doelV = Math.max(0, o.v - 1, (o.d - 4) * 1.2); if (speler.v > doelV) { speler.v = Math.max(doelV, speler.v - 45 * dt); gasWaarde = 0; } }
  }
  if (rem) speler.v -= (speler.v > 0 ? 38 : 16) * dt;
  if (!gasWaarde && !rem) speler.v *= 1 - Math.min(1, dt * 0.9);
  if (handrem) speler.v *= 1 - Math.min(1, dt * 1.8);
  speler.v = klem(speler.v, -12, max);
  if (Math.abs(speler.v) < 0.05 && !gasWaarde && !rem) speler.v = 0;
  speler.rem = (rem && speler.v > 0) || handrem ? 1 : 0;
  speler.stuur += (stuur - speler.stuur) * Math.min(1, dt * (stuur ? 9 : 12));
  // draaien gaat minder snel naarmate je harder rijdt (geen rondjes meer)
  const stuurKracht = Math.abs(speler.v) < 0.3 ? 0 : Math.sign(speler.v) * Math.max(0.45, Math.min(1, Math.abs(speler.v) / 4));
  speler.h += speler.stuur * (makkelijk ? 2.3 : 2.1) * stuurKracht / (1 + Math.abs(speler.v) / 30) * (handrem ? 2.1 : drift > 0.3 && !makkelijk ? 1.35 : 1) * dt;
  // rijstrookhulp: laat je het stuur los, dan trekt de auto zichzelf recht langs de weg
  if (!stuur && !autopiloot && !handrem && drift < 0.3 && Math.abs(speler.v) > 3) {
    const recht = Math.round(speler.h / (Math.PI / 2)) * (Math.PI / 2), af = hoekVerschil(recht, speler.h);
    if (Math.abs(af) < (makkelijk ? 0.22 : 0.14)) speler.h += af * Math.min(1, dt * (makkelijk ? 4 : 3));
    // makkelijk: blijf in het midden van je rijstrook (niet tegen de stoep of een gebouw)
    if (makkelijk && Math.abs(af) < 0.12) {
      const langsZ = Math.abs(Math.cos(speler.h)) > 0.9, pos = langsZ ? speler.x : speler.z, lijn = Math.round(pos / 70) * 70;
      if (Math.abs(pos - lijn) < 8.5) { const strook = pos < lijn ? lijn - 3.6 : lijn + 3.6, d = (strook - pos) * Math.min(1, dt * 1.6); if (langsZ) speler.x += d; else speler.z += d; }
    }
  }
  const fx = Math.sin(speler.h), fz = Math.cos(speler.h), grip = handrem ? 1.1 : makkelijk ? 9 * (1 - Math.min(0.15, weerNu.regen * 0.1)) : (stuur && !autopiloot && Math.abs(speler.v) > 20 ? 3.2 : 7) * (1 - Math.min(0.4, weerNu.regen * 0.3));   // hard insturen = driften, handrem (spatie) = flink driften
  if (nitroTijd > 0 && speler.v > 0) speler.v = Math.min(max, speler.v + (speler.booster ? 28 : 18) * dt);
  speler.vx += (fx * speler.v - speler.vx) * Math.min(1, grip * dt);
  speler.vz += (fz * speler.v - speler.vz) * Math.min(1, grip * dt);
  drift = klem((Math.abs(speler.vx * fz - speler.vz * fx) - 2.5) / 8, 0, 1);
  speler.x += speler.vx * dt; speler.z += speler.vz * dt;
  verbruik(Math.hypot(speler.vx, speler.vz) * dt, energie);
  const hit = botsUit(speler, 2.2);
  if (hit) {
    const vn = speler.vx * hit.nx + speler.vz * hit.nz, kracht = Math.abs(vn);
    if (kracht > 6) { Geluid.botsing(kracht); vonkenBij(speler.x - hit.nx * 2, speler.z - hit.nz * 2); }
    if (kracht > 7) straf("💥 Je reed ergens tegenaan!");
    if (vn < 0) { speler.vx -= 1.4 * vn * hit.nx; speler.vz -= 1.4 * vn * hit.nz; }
    speler.v *= 0.55;
  }
  const anderen = verkeer.concat(politie, patrouilles); Samen.peers.forEach(p => { if (p.auto) anderen.push({ x: p.rx, z: p.rz }); });
  for (const c of anderen) {
    const dx = speler.x - c.x, dz = speler.z - c.z, d = Math.hypot(dx, dz);
    if (d < 4 && d > 0.01) {
      const nx = dx / d, nz = dz / d; speler.x = c.x + nx * 4; speler.z = c.z + nz * 4;
      const kracht = Math.abs(speler.v); if (kracht > 6) { Geluid.botsing(kracht); vonkenBij((speler.x + c.x) / 2, (speler.z + c.z) / 2); }
      // auto's mogen tegen elkaar aan rijden: geen straf en geen Wanted-ster
      speler.v *= -0.25; speler.vx = nx * 3; speler.vz = nz * 3;
    }
  }
  if ((drift > 0.08 && Math.abs(speler.v) > 6) || (rem && speler.v > 14) || (gasWaarde && speler.v > 0 && speler.v < 7 && keys.rem)) [-0.85, 0.85].forEach(a => spoor(speler.x - fz * a - fx * 1.5, speler.z + fx * a - fz * 1.5, speler.h));
  updateHoogte(dt);
  speler.mesh.position.set(speler.x, speler.y, speler.z); speler.mesh.rotation.y = speler.h;
  speler.mesh.rotation.z = -speler.stuur * klem(speler.v / 40, -1, 1) * 0.06;
  speler.mesh.rotation.x = (gasWaarde ? -0.012 : 0) + (speler.rem ? 0.02 : 0);
  if (speler.type === "motor" || speler.type === "fiets") speler.mesh.rotation.z = -speler.stuur * 0.4 * Math.min(1, Math.abs(speler.v) / 8);
  if (speler.type === "fiets" && speler.mesh.userData.trappen) { const u = speler.mesh.userData.trappen, tr = tijd * Math.min(10, Math.abs(speler.v)) * 0.9; u.b1.rotation.x = -1.2 + Math.sin(tr) * 0.5; u.b2.rotation.x = -1.2 - Math.sin(tr) * 0.5; }
  speler.wielen.forEach((w, i) => { w.children[0].rotation.x += speler.v * dt / 0.36; w.children[1].rotation.x = w.children[0].rotation.x; if (i < 2) w.rotation.y = speler.stuur * 0.4; });
  if (speler.extra.zl.visible) speler.extra.zl.material.color.setHex((Math.floor(tijd * 6) % 2) ? 0xff2020 : 0x2060ff);
  if (speler.extra.neon && speler.extra.neon.regenboog) speler.extra.neon.mesh.material.color.setHSL((tijd * 0.25) % 1, 1, 0.55);
  (speler.extra.vlammen || []).forEach(v => { const aan = nitroTijd > 0 || (keys.up && Math.random() < 0.35); v.visible = aan; if (aan) { v.scale.set(1, 1, nitroTijd > 0 ? 1.8 : 0.6 + Math.random() * 0.6); v.material.color.setHex(nitroTijd > 0 ? 0x4aa8ff : 0xff8a00); } });
  return gasWaarde;
}

/* =============================================================
   POLITIE
   ============================================================= */
function maakPolitie() {
  let x, z, n = 0;
  // de politie duikt vlak achter je op (45–95 m), zodat je ze ziet aankomen
  let beste = null;
  for (; n < 80; n++) {
    const p = plekOpWeg(), d = Math.hypot(p.x - speler.x, p.z - speler.z); if (d < 45 || d > 95) continue;
    const achter = (p.x - speler.x) * Math.sin(speler.h) + (p.z - speler.z) * Math.cos(speler.h) < 0;
    beste = p; if (achter) break;
  }
  if (!beste) { const p = plekOpWeg(); beste = p; } x = beste.x; z = beste.z;
  const a = maakAuto(0xf4f4f4, "politie", "sedan");
  const c = { ...a, politie: true, x, z, h: 0, v: 0, pad: [], padTijd: 0 };
  c.mesh.position.set(x, 0, z); politie.push(c);
}
/* ---------------- patrouilles: politie die altijd door de stad rijdt ----------------
   Doe je iets fout (politieauto rammen, keihard langs de politie scheuren, over de stoep
   racen), dan krijg je een Wanted-ster en komt de politie op je af. */
let overtredingWacht = 0, flitsWacht = 0, politieGemeld = false;
/* ---------------- 5 seconden straf: stilstaan ----------------
   Iemand aanrijden, ergens tegenaan knallen of door rood rijden = 5 s stil. */
const STRAF_SEC = 5;
let strafTijd = 0, strafEind = 0, strafWacht = 0, strafReden = "", inKruispunt = null;
function straf(reden) {
  return;   // geen tijdstraf meer: botsen en aanrijden geven nooit strafseconden
  if (strafTijd > 0 || strafWacht > 0 || autopiloot) return;
  strafTijd = STRAF_SEC; strafEind = performance.now() + STRAF_SEC * 1000; strafReden = reden; speler.v = speler.vx = speler.vz = 0; keys = {};
  Geluid.alarm(); Samen.zend({ t: "e", e: "straf" });
  if (window.Spel && Spel.strafGehad) Spel.strafGehad(reden);
}
function updateStraf(dt) {
  const e = H("h3dStraf");
  if (strafTijd > 0) {
    strafTijd = Math.max(0, (strafEind - performance.now()) / 1000); speler.v = speler.vx = speler.vz = 0;   // echte seconden, ook als het beeld hapert
    if (strafTijd <= 0) { strafWacht = 2; toast("✅ Straf voorbij. Rij voorzichtig!", 1600); }
    e.style.display = "block"; e.innerHTML = `<b>⛔ STRAF ${Math.max(1, Math.ceil(strafTijd))}</b><span>${esc(strafReden)}</span><i>Je moet ${STRAF_SEC} seconden stilstaan.</i>`;
  } else { strafWacht -= dt; e.style.display = "none"; }
}
/* Verkeerslichten staan op elk tweede kruispunt; fase 0: groen voor noord-zuid, fase 1: groen voor oost-west */
function lichtKruispunt(x, z) {
  const binnen = LIJNEN.slice(1, -1);
  for (let i = 0; i < binnen.length; i++) for (let j = 0; j < binnen.length; j++) {
    if ((i + j) % 2) continue;
    if (Math.abs(x - binnen[i]) < 9 && Math.abs(z - binnen[j]) < 9) return i * 20 + j;
  }
  return null;
}
function roodCheck() {
  const k = lichtKruispunt(speler.x, speler.z);
  if (k !== null && k !== inKruispunt && Math.abs(speler.v) > 4 && !autopiloot) {
    const fase = Math.floor(tijd / 7) % 2, sinds = tijd % 7, langsX = Math.abs(Math.sin(speler.h)) > Math.abs(Math.cos(speler.h));
    const groen = langsX ? fase === 1 : fase === 0;
    if (!groen && sinds > 1.2) {                                      // net op rood gesprongen telt niet (oranje)
      straf("🚦 Je reed door rood!");
      const zag = patrouilles.some(c => Math.hypot(c.x - speler.x, c.z - speler.z) < 70);
      if (zag) setTimeout(() => overtreding("🚓 De politie zag je door rood rijden!"), 300);
    }
  }
  inKruispunt = k;
}
function overtreding(tekst) {
  if (overtredingWacht > 0 || !window.Spel || !Spel.overtreding) return;
  overtredingWacht = 6; Spel.overtreding(tekst);
}
function maakPatrouille() {
  let x, z, n = 0;
  do { const p = plekOpWeg(); x = p.x; z = p.z; n++; } while (n < 40 && Math.hypot(x - speler.x, z - speler.z) < 120);
  const a = maakAuto(0xf4f4f4, "politie", "sedan");
  const c = { ...a, politie: true, patrouille: true, x, z, h: 0, v: 0, pad: [], padTijd: 0, doelPunt: plekOpWeg() };
  c.mesh.position.set(x, 0, z); patrouilles.push(c);
}
/* De politie houdt afstand: ze rijden nooit tegen je aan */
function politieAfstand(c) {
  const ex = c.x - speler.x, ez = c.z - speler.z, e = Math.hypot(ex, ez);
  if (e < 7 && e > 0.01) { c.x = speler.x + ex / e * 7; c.z = speler.z + ez / e * 7; c.v = Math.min(c.v, 0); }
}
function rijPolitieAuto(c, doelP, max, dt) {
  let doel = c.pad[0] || doelP; if (c.pad.length && Math.hypot(doel.x - c.x, doel.z - c.z) < 6) { c.pad.shift(); doel = c.pad[0] || doelP; }
  const diff = hoekVerschil(Math.atan2(doel.x - c.x, doel.z - c.z), c.h);
  c.h += klem(diff * 3, -2.4, 2.4) * dt;
  const d = Math.hypot(doelP.x - c.x, doelP.z - c.z), dSp = Math.hypot(speler.x - c.x, speler.z - c.z), doelV = dSp < 12 ? 0 : d < 6 ? 2 : Math.abs(diff) > 0.9 ? 8 : max;
  c.v += klem(doelV - c.v, -40 * dt, 26 * dt);
  c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt;
  if (botsUit(c, 2.2)) c.v *= 0.6;
  politieAfstand(c);
  c.mesh.position.set(c.x, grondY(c.x, c.z), c.z); c.mesh.rotation.y = c.h;
  c.wielen.forEach(w => w.children[0].rotation.x += c.v * dt / 0.38);
}
function updatePatrouilles(dt) {
  overtredingWacht -= dt; flitsWacht -= dt;
  while (patrouilles.length < (HOOG ? 3 : 2)) maakPatrouille();
  patrouilles.forEach(c => {
    const d = Math.hypot(speler.x - c.x, speler.z - c.z);
    if (wanted > 0 && tijd > politieStart) {                         // achtervolgen!
      c.padTijd -= dt; if (c.padTijd <= 0) { c.pad = d > 30 ? pad(c, speler, c.h) : []; c.padTijd = 0.8; }
      rijPolitieAuto(c, speler, (speler.max || 24) * 0.72 + Math.min(wanted, 5), dt);
      const aan = Math.floor(tijd * 8) % 2; c.zwaai.l1.material.color.setHex(aan ? 0x2a6bff : 0x0a1030); c.zwaai.l2.material.color.setHex(aan ? 0x0a1030 : 0x2a6bff);
    } else {                                                          // rustig rondrijden
      c.padTijd -= dt;
      if (Math.hypot(c.doelPunt.x - c.x, c.doelPunt.z - c.z) < 10) c.doelPunt = plekOpWeg();
      if (c.padTijd <= 0) { c.pad = pad(c, c.doelPunt, c.h); c.padTijd = 3; }
      rijPolitieAuto(c, c.doelPunt, 13, dt);
      c.stil = Math.abs(c.v) < 0.5 ? (c.stil || 0) + dt : 0;
      if (c.stil > 6 && Math.hypot(c.x - speler.x, c.z - speler.z) > 25) { const p = plekOpWeg(); c.x = p.x; c.z = p.z; c.v = 0; c.pad = []; c.padTijd = 0; c.stil = 0; c.doelPunt = plekOpWeg(); }
      c.zwaai.l1.material.color.setHex(0x0a1030); c.zwaai.l2.material.color.setHex(0x0a1030);
      // flitser: keihard langs de politie
      if (d < 32 && Math.abs(speler.v) > 27 && flitsWacht <= 0) { flitsWacht = 15; flits(); overtreding("📸 Te hard gereden! De politie zag je."); }
    }
    patrouilles.forEach(o => { if (o === c) return; const ex = c.x - o.x, ez = c.z - o.z, e = Math.hypot(ex, ez); if (e < 4 && e > 0.01) { c.x = o.x + ex / e * 4; c.z = o.z + ez / e * 4; } });
  });
}
function flits() { const f = H("h3dFlits"); if (!f) return; f.classList.remove("aan"); void f.offsetWidth; f.classList.add("aan"); }
function verwijderPolitie(alles) { while (politie.length > (alles ? 0 : (wanted > 0 ? Math.min(wanted + 1, 5) : 0))) { const c = politie.pop(); scene.remove(c.mesh); } }
function updatePolitie(dt) {
  const doelAantal = wanted > 0 ? Math.min(wanted + 1, 5) : 0;
  if (wanted > 0 && tijd > politieStart) while (politie.length < doelAantal) maakPolitie();
  if (politie.length > doelAantal) verwijderPolitie(false);
  let dichtbij = 999;
  if (wanted > 0) patrouilles.forEach(c => { dichtbij = Math.min(dichtbij, Math.hypot(speler.x - c.x, speler.z - c.z)); });
  politie.forEach(c => {
    const d = Math.hypot(speler.x - c.x, speler.z - c.z); dichtbij = Math.min(dichtbij, d);
    c.padTijd -= dt; if (c.padTijd <= 0) { c.pad = d > 30 ? pad(c, speler, c.h) : []; c.padTijd = 0.8; }
    let doel = c.pad[0] || speler; if (c.pad.length && Math.hypot(doel.x - c.x, doel.z - c.z) < 6) { c.pad.shift(); doel = c.pad[0] || speler; }
    const diff = hoekVerschil(Math.atan2(doel.x - c.x, doel.z - c.z), c.h);
    c.h += klem(diff * 3, -2.4, 2.4) * dt;
    const max = (speler.max || 24) * 0.72 + Math.min(wanted, 5), doelV = d < 12 ? 0 : Math.abs(diff) > 0.9 ? 9 : max;
    c.v += klem(doelV - c.v, -40 * dt, 26 * dt);
    c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt;
    if (botsUit(c, 2.2)) c.v *= 0.6;
    politie.forEach(o => { if (o === c) return; const ex = c.x - o.x, ez = c.z - o.z, e = Math.hypot(ex, ez); if (e < 4 && e > 0.01) { c.x = o.x + ex / e * 4; c.z = o.z + ez / e * 4; } });
    politieAfstand(c);
    c.mesh.position.set(c.x, grondY(c.x, c.z), c.z); c.mesh.rotation.y = c.h;
    c.wielen.forEach(w => w.children[0].rotation.x += c.v * dt / 0.38);
    const aan = Math.floor(tijd * 8) % 2;
    c.zwaai.l1.material.color.setHex(aan ? 0x2a6bff : 0x0a1030); c.zwaai.l2.material.color.setHex(aan ? 0x0a1030 : 0x2a6bff);
  });
  if (wanted > 0 && (politie.length || tijd > politieStart)) {
    if (dichtbij < 10 && Math.abs(speler.v) < 5) { bustTeller += dt; if (bustTeller > 1.5) gepaktDoorPolitie(); }
    else bustTeller = Math.max(0, bustTeller - dt);
    // politie lossen: houd 5 seconden lang meer dan 60 meter afstand, dan zijn ze je kwijt (alle sterren weg)
    if (dichtbij > 60) { ontsnapTeller += dt; if (ontsnapTeller > 5) { ontsnapTeller = 0; Geluid.ontsnapt(); banner("Ze zijn je kwijt!", "Alle Wanted-sterren weg", "#fff", 2400); if (window.Spel) Spel.ontsnapt(); } }
    else ontsnapTeller = 0;
  } else { bustTeller = 0; ontsnapTeller = 0; }
  const rand = H("h3dSirene"); if (rand) { const aan = wanted > 0 && dichtbij < 70; rand.style.display = aan ? "block" : "none"; if (aan) rand.className = "h3d-sirene " + (Math.floor(tijd * 4) % 2 ? "rood" : "blauw"); }
  if (wanted > 0 && dichtbij < 70 && !politieGemeld) { politieGemeld = true; toast("🚓 De politie zit achter je aan! Geef gas: houd 60 meter afstand en je bent ze kwijt.", 3000); }
  if (wanted === 0) politieGemeld = false;
  return politie.length || (wanted > 0 && tijd > politieStart) ? klem(1 - dichtbij / 160, 0.15, 1) : 0;
}
function gepaktDoorPolitie() {
  bustTeller = 0; verwijderPolitie(true); Geluid.busted();
  if (gestolenAuto) { gestolenAuto = null; speler.sleutel = null; stelAutoIn(); }
  patrouilles.forEach(c => { const p = plekOpWeg(); c.x = p.x; c.z = p.z; c.v = 0; c.pad = []; c.padTijd = 0; });
  const boete = window.Spel ? Spel.gepakt() : 0;
  banner("Busted", "Je zit " + CEL.tijd + " seconden in de cel. Klik op de blauwe balk (of B) om borg te betalen met een rekenvraag. Je munten houd je.", "#e2342a", 4200);
  Samen.zend({ t: "e", e: "busted" });
  speler.x = BUREAU.x; speler.z = BUREAU.z + 4; speler.h = Math.PI / 2; speler.v = speler.vx = speler.vz = 0; speler.mesh.position.set(speler.x, speler.y, speler.z); speler.mesh.rotation.y = speler.h; zetRoute(null); zetInCel(); setTimeout(naarVolgende, 100);
}

/* =============================================================
   MISSIE-ONDERDELEN
   ============================================================= */
const huidigeMissie = () => window.Spel ? Spel.missie() : null;
function zetWinkelborden() {
  const m = huidigeMissie(); if (!m) return;
  const ws = Spel.winkels(m), bz = Spel.bezocht(m);
  winkelObj.forEach(o => {
    const actief = o.wijk === m.wijk;
    o.ring.visible = o.straal.visible = o.label.visible = actief && !bz[o.i];
    const naam = actief ? ws[o.i].n : ["Gesloten", "Te huur", "Binnenkort open"][o.i];
    if (o.naam !== naam) { o.naam = naam; o.bord.material.map.dispose(); o.bord.material.map = maakTekst(naam, "#111", "#ffffff"); o.bord.material.needsUpdate = true; }
  });
}
function zetRoute(doel, auto, naam) { routeDoel = doel ? { x: doel.x, z: doel.z, naam: naam || doel.naam || "" } : null; route = doel ? pad(speler, doel, Math.abs(speler.v) > 2 ? speler.h : null) : []; autopiloot = !!(doel && auto); routeTijd = 1.5; }
function naarVolgende() {
  const m = huidigeMissie(); if (!m) return;
  const bz = Spel.bezocht(m);
  const open = winkelObj.filter(o => o.wijk === m.wijk && !bz[o.i]).sort((a, b) => Math.hypot(a.lot.x - speler.x, a.lot.z - speler.z) - Math.hypot(b.lot.x - speler.x, b.lot.z - speler.z));
  zetRoute(open.length ? open[0].lot : null, false, open.length ? Spel.winkels(m)[open[0].i].n + " (P" + (open[0].i + 1) + ")" : "");
  plaatsCheckpoint();
}
/* ---------------- ⚡-checkpoint op de weg: halverwege de route naar de volgende winkel ---------------- */
let cp = null, cpMesh = null;
function maakCheckpoint() {
  cpMesh = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.4, 8, 40), new THREE.MeshBasicMaterial({ color: 0x3FA9F5 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.25;
  const straal = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 18, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x3FA9F5, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); straal.position.y = 9;
  const s = bord("⚡ SOM", "#000", "#3FA9F5", 6, 2.4); s.position.y = 6;
  cpMesh.add(ring, straal, s); cpMesh.userData = { ring, straal }; cpMesh.visible = false; scene.add(cpMesh);
}
function plaatsCheckpoint() {
  cp = null; if (cpMesh) cpMesh.visible = false;
  if (!cpMesh || route.length < 2) return;
  const pts = route, lengtes = []; let tot = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); lengtes.push(l); tot += l; }
  if (tot + Math.hypot(pts[0].x - speler.x, pts[0].z - speler.z) < 110 || tot < 40) return;
  let rest = tot / 2;
  for (let i = 1; i < pts.length; i++) {
    if (rest <= lengtes[i - 1]) { const f = rest / lengtes[i - 1]; cp = { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, z: pts[i - 1].z + (pts[i].z - pts[i - 1].z) * f }; break; }
    rest -= lengtes[i - 1];
  }
  if (cp && Math.hypot(cp.x - speler.x, cp.z - speler.z) < 25) cp = null;
  if (cp) { cpMesh.position.set(cp.x, 0, cp.z); cpMesh.visible = true; }
}
function checkpointCheck(dt) {
  if (!cp) return;
  cpMesh.userData.ring.rotation.z += dt * 2; cpMesh.userData.straal.material.opacity = 0.18 + Math.sin(tijd * 4) * 0.06;
  if (Math.hypot(speler.x - cp.x, speler.z - cp.z) < 5.2 && window.Spel && Spel.tanken) {
    cp = null; cpMesh.visible = false; speler.v = speler.vx = speler.vz = 0; autopiloot = false; keys = {};
    Geluid.pling(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    Spel.tanken("checkpoint", { klaar: () => toast("🏁 Checkpoint gehaald! Rijd verder naar de winkel.", 2200) });
  }
}
function bezoekCheck() {
  const m = huidigeMissie(); if (!m) return;
  const bz = Spel.bezocht(m);
  winkelObj.forEach(o => {
    if (o.wijk !== m.wijk || bz[o.i]) return;
    if (Math.hypot(speler.x - o.lot.x, speler.z - o.lot.z) < 5.5 && !o.wachtSom) {
      speler.v = speler.vx = speler.vz = 0; autopiloot = false; keys = {};
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      if (Spel.tanken) { o.wachtSom = true; Geluid.pling(); Spel.tanken("winkel", { naam: Spel.winkels(m)[o.i].n, klaar: () => { o.wachtSom = false; winkelBezocht(o, m); } }); }
      else winkelBezocht(o, m);
    }
  });
  if (Math.hypot(speler.x - GARAGE.x, speler.z - GARAGE.z) < 6 && garageCooldown <= 0) {
    garageCooldown = 6; speler.v = 0; speler.vx = speler.vz = 0;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (window.Spel) Spel.garage();
  }
}
function winkelBezocht(o, m) {
  if (huidigeMissie() !== m) return;
  const t = Spel.bezoek(o.i);
  Geluid.bezoek(); banner(Spel.winkels(m)[o.i].n, t, hexCss(KLEUR_P[o.i]), 3200);
  zetWinkelborden();
  if (Spel.bezocht(m).every(Boolean)) { zetRoute(null); cp = null; cpMesh.visible = false; setTimeout(() => toast("Alle winkels bezocht! Reken nu uit waar het het goedkoopst is."), 900); }
  else naarVolgende();
}
/* ---------------- pijltje boven de auto (aan/uit met 🧭 of P) ----------------
   Aan: het pijltje wijst naar het punt waar je heen moet (of langs je GPS-route).
   Uit: je zoekt het punt zelf met de getallen langs de assen. */
let pijlAan = (() => { try { return localStorage.getItem("gta-coord-pijl") !== "uit"; } catch (e) { return true; } })();
function zetPijlKnop() { const k = H("h3dPijlKnop"); if (k) k.classList.toggle("uit", !pijlAan); }
function wisselPijl() {
  pijlAan = !pijlAan; try { localStorage.setItem("gta-coord-pijl", pijlAan ? "aan" : "uit"); } catch (e) {}
  zetPijlKnop(); toast(pijlAan ? "🧭 Pijltje boven je auto staat AAN: het wijst naar de volgende winkel." : "🧭 Pijltje boven je auto staat UIT.", 2200);
}
function updatePijl() {
  pijl.rotation.x = 0; pijl.material.color.setHex(0xC27BEA); pijl.scale.setScalar(1);
  if (teVoet && persoon) {
    const dA = Math.hypot(speler.x - persoon.x, speler.z - persoon.z);
    if (!pijlAan && dA < 40 || dA < 4) { pijl.visible = false; return; }
    if (persoon.lig || meeMet) { pijl.visible = false; return; }
    pijl.visible = true; pijl.scale.setScalar(0.5); pijl.rotation.x = 0.75; pijl.material.color.setHex(0x39ff6a); pijl.position.set(persoon.x, Math.max(0, persoon.y || 0) + 2.9 + Math.sin(tijd * 4) * 0.12, persoon.z);
    pijl.rotation.y = Math.atan2(speler.x - persoon.x, speler.z - persoon.z); return;
  }
  const m = huidigeMissie(); if (!m || !pijlAan) { pijl.visible = false; return; }
  const bz = Spel.bezocht(m), open = winkelObj.filter(o => o.wijk === m.wijk && !bz[o.i]);
  if (!open.length) { pijl.visible = false; return; }
  const doel = route.length ? route[0] : open.sort((a, b) => Math.hypot(a.lot.x - speler.x, a.lot.z - speler.z) - Math.hypot(b.lot.x - speler.x, b.lot.z - speler.z))[0].lot;
  pijl.visible = true; pijl.position.set(speler.x, speler.y + 3.4 + Math.sin(tijd * 4) * 0.15, speler.z);
  pijl.rotation.y = Math.atan2(doel.x - speler.x, doel.z - speler.z);
}

/* =============================================================
   MINIKAART, HUD, THEMA, CAMERA
   ============================================================= */
const mk = H("h3dKaart"), mg = mk.getContext("2d");
function tekenMinikaart() {
  const F = teVoet && persoon ? persoon : speler;
  const W = 440, zoom = 2.6, cx = W / 2, cy = W * 0.6;
  mg.save(); mg.clearRect(0, 0, W, W); mg.fillStyle = "#3b6f8f"; mg.fillRect(0, 0, W, W);
  mg.translate(cx, cy); mg.rotate(Math.PI + F.h); mg.scale(zoom, zoom); mg.translate(-F.x, -F.z);
  mg.fillStyle = "#e9d49a"; mg.fillRect(STRAND.zee, STRAND.z0, STRAND.x1 - STRAND.zee, STRAND.z1 - STRAND.z0);
  mg.drawImage(grondKaart, -HALF, -HALF, 2 * HALF, 2 * HALF);
  if (teVoet && voetRoute.length) {
    mg.lineJoin = mg.lineCap = "round"; mg.beginPath(); mg.moveTo(persoon.x, persoon.z); voetRoute.forEach(q => mg.lineTo(q.x, q.z));
    mg.strokeStyle = "#000"; mg.lineWidth = 9 / zoom; mg.stroke(); mg.strokeStyle = "#39ff6a"; mg.lineWidth = 6 / zoom; mg.stroke();
  }
  if (route.length && !teVoet) {
    mg.lineJoin = mg.lineCap = "round"; mg.beginPath(); mg.moveTo(speler.x, speler.z); route.forEach(p => mg.lineTo(p.x, p.z));
    mg.strokeStyle = "#000"; mg.lineWidth = 9 / zoom; mg.stroke(); mg.strokeStyle = "#C27BEA"; mg.lineWidth = 6 / zoom; mg.stroke();
  }
  if (routeDoel) { const r = (9 + Math.sin(tijd * 5) * 2.5) / zoom * 2; mg.strokeStyle = "#fff"; mg.lineWidth = 2.5 / zoom; mg.beginPath(); mg.arc(routeDoel.x, routeDoel.z, r, 0, 7); mg.stroke(); }
  const stip = (x, z, kleur, r, tekst, rand = "#000") => {
    mg.fillStyle = kleur; mg.beginPath(); mg.arc(x, z, r / zoom * 2, 0, 7); mg.fill(); mg.strokeStyle = rand; mg.lineWidth = 1.2 / zoom * 2; mg.stroke();
    if (tekst) { mg.save(); mg.translate(x, z); mg.rotate(-(Math.PI + F.h)); mg.fillStyle = "#000"; mg.font = `700 ${9 / zoom * 2}px Oswald, "Arial Narrow"`; mg.textAlign = "center"; mg.textBaseline = "middle"; mg.fillText(tekst, 0, 0.5); mg.restore(); }
  };
  const m = huidigeMissie();
  if (m) { const bz = Spel.bezocht(m); winkelObj.filter(o => o.wijk === m.wijk).forEach(o => stip(o.lot.x, o.lot.z, bz[o.i] ? "#777" : hexCss(KLEUR_P[o.i]), 9, bz[o.i] ? "✓" : "P" + (o.i + 1))); }
  stip(GARAGE.x, GARAGE.z, "#72CC72", 8, "€");
  if (buit) stip(buit.x, buit.z, "#F0C000", 8, "💰");
  SCHANSEN.forEach(s => stip(s.x, s.z, "#ff6a00", 7, "🔥"));
  LOOPINGS.forEach(s => stip(s.x, s.z, "#45EDFF", 7, "🌀"));
  kaartPlekken().forEach(q => { if (!q.klein && q.e !== "🔧" && q.e !== "🚓") stip(q.x, q.z, q.kl, 9, q.e); });
  opdrachtLijst.forEach(q => { const r = 12 + Math.sin(tijd * 6) * 2; mg.strokeStyle = "#F0C000"; mg.lineWidth = 4 / zoom * 2; mg.beginPath(); mg.arc(q.x, q.z, r / zoom * 2, 0, 7); mg.stroke(); stip(q.x, q.z, "#F0C000", 10, "🎯"); });
  if (persoon) stip(speler.x, speler.z, "#39ff6a", 10, "🚗");
  Samen.peers.forEach(p => { if (p.lo && p.loper && p.loper.visible) stip(p.lrx, p.lrz, "#C27BEA", 5); });
  if (cp) stip(cp.x, cp.z, "#3FA9F5", 8, "⚡");
  stip(BUREAU.x, BUREAU.z, "#2a6bff", 7, "P", "#fff");
  Samen.peers.forEach(p => { if (p.auto) stip(p.rx, p.rz, "#ffffff", 6, (p.info.n || "?")[0]); });
  politie.forEach(c => stip(c.x, c.z, Math.floor(tijd * 6) % 2 ? "#e2342a" : "#2a6bff", 5, null, "#fff"));
  patrouilles.forEach(c => stip(c.x, c.z, wanted > 0 ? (Math.floor(tijd * 6) % 2 ? "#e2342a" : "#2a6bff") : "#2a6bff", 5, null, "#fff"));
  mg.restore();
  mg.fillStyle = "#fff"; mg.strokeStyle = "#000"; mg.lineWidth = 2;
  mg.beginPath(); mg.moveTo(cx, cy - 11); mg.lineTo(cx + 8, cy + 9); mg.lineTo(cx, cy + 4); mg.lineTo(cx - 8, cy + 9); mg.closePath(); mg.fill(); mg.stroke();
  // ligt de bestemming (of te voet: je auto) buiten de minikaart? Dan een pijl aan de rand
  const randDoel = teVoet && persoon ? speler : routeDoel;
  if (randDoel) {
    const a = Math.PI + F.h, dx = (randDoel.x - F.x) * zoom, dz = (randDoel.z - F.z) * zoom;
    const X = dx * Math.cos(a) - dz * Math.sin(a), Y = dx * Math.sin(a) + dz * Math.cos(a);
    if (Math.abs(cx + X - W / 2) > W / 2 - 14 || Math.abs(cy + Y - W / 2) > W / 2 - 14) {
      const hoek = Math.atan2(Y, X), m = 22, sx = klem(cx + X, m, W - m), sy = klem(cy + Y, m, W - m);
      mg.save(); mg.translate(sx, sy); mg.rotate(hoek); mg.fillStyle = teVoet ? "#39ff6a" : "#C27BEA"; mg.strokeStyle = "#000"; mg.lineWidth = 3;
      mg.beginPath(); mg.moveTo(16, 0); mg.lineTo(-10, -12); mg.lineTo(-4, 0); mg.lineTo(-10, 12); mg.closePath(); mg.stroke(); mg.fill(); mg.restore();
    }
  }
}
/* ---------------- navigatie: "Over 40 m linksaf" ---------------- */
const PIJL = { links: "↰", rechts: "↱", rechtdoor: "⬆", om: "↶", doel: "🏁" };
function navInstructie() {
  if (!routeDoel || !route.length) return null;
  const fx = Math.sin(speler.h), fz = Math.cos(speler.h), p0 = route[0], d0 = Math.hypot(p0.x - speler.x, p0.z - speler.z);
  if (d0 > 12 && ((p0.x - speler.x) * fx + (p0.z - speler.z) * fz) / d0 < -0.35 && Math.abs(speler.v) > 1) return { soort: "om", tekst: "Keer om", waar: "Draai je auto om" };
  let afstand = d0;
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i], vorig = i === 0 ? speler : route[i - 1], b = route[i + 1];
    const inH = Math.atan2(a.x - vorig.x, a.z - vorig.z), uitH = Math.atan2(b.x - a.x, b.z - a.z), draai = hoekVerschil(uitH, inH);
    if (i === 0 && d0 < 4) { afstand += Math.hypot(b.x - a.x, b.z - a.z); continue; }
    if (Math.abs(draai) > 0.6) return { soort: draai > 0 ? "links" : "rechts", tekst: (afstand < 15 ? "Nu " : `Over ${Math.round(afstand / 5) * 5} m `) + (draai > 0 ? "linksaf" : "rechtsaf"), afstand };
    afstand += Math.hypot(b.x - a.x, b.z - a.z);
  }
  return { soort: "doel", tekst: afstand < 15 ? "Je bent er bijna!" : `Rechtdoor, nog ${Math.round(afstand / 5) * 5} m`, afstand };
}
function updateNav() {
  if (teVoet && persoon) {
    const e = H("h3dNav");
    const dx = speler.x - persoon.x, dz = speler.z - persoon.z, dA = Math.hypot(dx, dz), a = hoekVerschil(Math.atan2(dx, dz), persoon.h);
    e.classList.add("aan"); e.classList.remove("om");
    H("h3dNavPijl").textContent = dA < 5 ? "🚗" : Math.abs(a) > 2.4 ? "↶" : Math.abs(a) < 0.45 ? "⬆" : a > 0 ? "↰" : "↱";
    H("h3dNavWat").innerHTML = dA < 5 ? `Je staat bij je auto<span class="waar">Druk op U om in te stappen</span>` : `Je auto: ${Math.round(dA)} m<span class="waar">Volg de pijl · J = auto hierheen roepen</span>`; return;
  }
  const e = H("h3dNav"), n = navInstructie();
  if (!n) { e.classList.remove("aan"); return; }
  e.classList.add("aan"); e.classList.toggle("om", n.soort === "om");
  H("h3dNavPijl").textContent = n.soort === "doel" && n.afstand > 15 ? PIJL.rechtdoor : PIJL[n.soort];
  H("h3dNavWat").innerHTML = `${n.tekst}<span class="waar">naar ${routeDoel.naam || "je bestemming"}</span>`;
}
/* ---------------- grote kaart van de hele stad ---------------- */
const kaartModal = document.createElement("div");
kaartModal.className = "modal-bg"; kaartModal.id = "modalStadkaart";
kaartModal.innerHTML = `<div class="modal"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
  <strong style="font-family:'Anton',sans-serif;font-weight:400;letter-spacing:1px;font-size:1.2rem;color:#F0C000">🗺️ KAART VAN GEMINI CITY</strong>
  <button class="btn-sec" style="padding:5px 10px" onclick="sluitModal('modalStadkaart')">✕</button></div>
  <div class="kaart-flex"><canvas id="grootKaart" width="900" height="900"></canvas><div class="kaart-plekken"><b>📍 Waar wil je heen?</b><div id="kaartPlekLijst"></div></div></div>
  <div class="kaart-leg"><span>▲ = jij</span><span><i style="background:#C27BEA"></i>route</span><span><i style="background:#F0C000"></i>P1</span><span><i style="background:#3FA9F5"></i>P2 · ⚡ checkpoint</span><span><i style="background:#6FCF4B"></i>P3 · € Spuit &amp; Wis</span><span>Klik op een plek of in de lijst: dan maak je er een route heen.</span></div></div>`;
document.body.appendChild(kaartModal);
kaartModal.addEventListener("click", e => { if (e.target === kaartModal) sluitModal("modalStadkaart"); });
function openStadkaart() {
  if (!grondKaart) return; tekenStadkaart();
  const op = opdrachtPlekken(), pl = kaartPlekken().filter(q => !q.klein);
  H("kaartPlekLijst").innerHTML = (op.length ? `<div style="color:#F0C000;margin:2px 0">🎯 JOUW OPDRACHT</div>` + op.map((q, i) => `<button type="button" data-o="${i}" style="--k:#F0C000;background:#3a300a;border-color:#F0C000">${q.e} ${q.n}</button>`).join("") + `<div style="color:#aaa;margin:8px 0 2px">Andere plekken</div>` : "") + pl.map((q, i) => `<button type="button" data-i="${i}" style="--k:${q.kl}">${q.e} ${q.n}</button>`).join("");
  H("kaartPlekLijst").querySelectorAll("[data-i]").forEach(b => b.onclick = () => gaNaarPlek(pl[+b.dataset.i]));
  H("kaartPlekLijst").querySelectorAll("[data-o]").forEach(b => b.onclick = () => { const q = op[+b.dataset.o]; if (q.weg) gaNaarPlek(q); else naarOpdracht(); });
  openModal("modalStadkaart");
}
function gaNaarPlek(q) { zetRoute(q.weg, !teVoet, q.e + " " + q.n, "tik"); sluitModal("modalStadkaart"); toast(teVoet ? "📍 Route naar " + q.n + " staat op je kaart. Stap in (U) en volg de paarse lijn." : "📍 Je auto rijdt naar " + q.n + ". Stuur zelf om over te nemen.", 2600); }
function tekenStadkaart() {
  const c = H("grootKaart"), g = c.getContext("2d"), W = c.width, s = W / (2 * HALF + 40), px = v => (v + HALF + 20) * s;
  g.fillStyle = "#3b6f8f"; g.fillRect(0, 0, W, W);
  g.fillStyle = "#e9d49a"; g.fillRect(px(STRAND.zee), px(STRAND.z0), (STRAND.x1 - STRAND.zee) * s, (STRAND.z1 - STRAND.z0) * s);
  g.drawImage(grondKaart, px(-HALF), px(-HALF), 2 * HALF * s, 2 * HALF * s);
  g.font = "600 15px Oswald, 'Arial Narrow'"; g.textAlign = "center"; g.fillStyle = "rgba(255,255,255,.55)";
  KWADRANT.forEach(([a, b], w) => g.fillText(THEMA[w].naam.toUpperCase(), px(a * 140), px(b * 140 + (b < 0 ? -32 : 32))));
  if (teVoet && voetRoute.length) {
    g.lineJoin = g.lineCap = "round"; g.beginPath(); g.moveTo(px(persoon.x), px(persoon.z)); voetRoute.forEach(q => g.lineTo(px(q.x), px(q.z)));
    g.strokeStyle = "#000"; g.lineWidth = 9; g.stroke(); g.strokeStyle = "#39ff6a"; g.lineWidth = 6; g.stroke();
  }
  if (route.length && !teVoet) {
    g.lineJoin = g.lineCap = "round"; g.beginPath(); g.moveTo(px(speler.x), px(speler.z)); route.forEach(p => g.lineTo(px(p.x), px(p.z)));
    g.strokeStyle = "#000"; g.lineWidth = 9; g.stroke(); g.strokeStyle = "#C27BEA"; g.lineWidth = 6; g.stroke();
  }
  const stip = (x, z, kleur, tekst, r = 11) => { g.fillStyle = kleur; g.beginPath(); g.arc(px(x), px(z), r, 0, 7); g.fill(); g.strokeStyle = "#000"; g.lineWidth = 2; g.stroke(); if (tekst) { g.fillStyle = "#000"; g.font = "700 12px Oswald, 'Arial Narrow'"; g.textBaseline = "middle"; g.fillText(tekst, px(x), px(z) + 1); } };
  const m = huidigeMissie();
  if (m) { const bz = Spel.bezocht(m); winkelObj.filter(o => o.wijk === m.wijk).forEach(o => stip(o.lot.x, o.lot.z, bz[o.i] ? "#777" : hexCss(KLEUR_P[o.i]), bz[o.i] ? "✓" : "P" + (o.i + 1))); }
  const pz = px;
  kaartPlekken().forEach(q => {
    const r = q.klein ? 10 : 15; g.fillStyle = q.kl; g.beginPath(); g.arc(px(q.x), pz(q.z), r, 0, 7); g.fill(); g.strokeStyle = "#000"; g.lineWidth = 2.5; g.stroke();
    g.font = `${q.klein ? 12 : 17}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(q.e, px(q.x), pz(q.z) + 1);
    if (!q.klein) { g.font = "700 14px Oswald, 'Arial Narrow', sans-serif"; g.textBaseline = "top"; g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,.85)"; const ty = q.boven ? pz(q.z) - r - 18 : pz(q.z) + r + 2; g.strokeText(q.n, px(q.x), ty); g.fillStyle = "#fff"; g.fillText(q.n, px(q.x), ty); }
  });
  opdrachtPlekken().filter(q => q.weg).forEach(q => { const X = px(q.x), Z = pz(q.z); g.strokeStyle = "#000"; g.lineWidth = 9; g.beginPath(); g.arc(X, Z, 22, 0, 7); g.stroke(); g.strokeStyle = "#F0C000"; g.lineWidth = 5; g.stroke(); g.font = "700 17px Oswald, 'Arial Narrow', sans-serif"; g.textAlign = "center"; g.textBaseline = "bottom"; g.lineWidth = 4; g.strokeStyle = "#000"; g.strokeText("🎯 OPDRACHT", X, Z - 26); g.fillStyle = "#F0C000"; g.fillText("🎯 OPDRACHT", X, Z - 26); });
  if (cp) stip(cp.x, cp.z, "#3FA9F5", "⚡");
  if (routeDoel) { g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(px(routeDoel.x), px(routeDoel.z), 17, 0, 7); g.stroke(); }
  Samen.peers.forEach(p => { if (p.auto) stip(p.rx, p.rz, "#fff", (p.info.n || "?")[0], 8); });
  politie.concat(patrouilles).forEach(c2 => stip(c2.x, c2.z, c2.patrouille && !wanted ? "#2a6bff" : "#e2342a", null, 6));
  if (teVoet && persoon) { g.fillStyle = "#39ff6a"; g.beginPath(); g.arc(px(speler.x), px(speler.z), 11, 0, 7); g.fill(); g.strokeStyle = "#000"; g.lineWidth = 2.5; g.stroke(); g.font = "14px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("🚗", px(speler.x), px(speler.z) + 1); g.fillStyle = "#fff"; g.font = "700 13px Oswald, 'Arial Narrow'"; g.textBaseline = "alphabetic"; g.fillText("JOUW AUTO", px(speler.x), px(speler.z) - 15); }
  const J = teVoet && persoon ? persoon : speler;
  g.save(); g.translate(px(J.x), px(J.z)); g.rotate(-J.h + Math.PI);
  g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fill(); g.stroke(); g.restore();
  g.fillStyle = "#fff"; g.font = "700 13px Oswald, 'Arial Narrow'"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(teVoet ? "JIJ 🚶" : "JIJ", px(J.x), px(J.z) - 18);
}
H("grootKaart").addEventListener("pointerdown", e => {
  const c = H("grootKaart"), b = c.getBoundingClientRect(), s = c.width / (2 * HALF + 40);
  const x = (e.clientX - b.left) / b.width * c.width / s - HALF - 20, z = (e.clientY - b.top) / b.height * c.height / s - HALF - 20;
  const plek = kaartPlekken().find(q => Math.hypot(q.x - x, q.z - z) < 14); if (plek) { gaNaarPlek(plek); return; }
  const m = huidigeMissie(); let doel = { x: klem(x, -280, 280), z: klem(z, -280, 280) }, naam = "het punt op de kaart";
  if (m) { const o = winkelObj.find(o => o.wijk === m.wijk && Math.hypot(o.lot.x - x, o.lot.z - z) < 22); if (o) { doel = o.lot; naam = Spel.winkels(m)[o.i].n; } }
  if (Math.hypot(GARAGE.x - x, GARAGE.z - z) < 18) { doel = GARAGE; naam = "Spuit & Wis"; }
  const lx = dichtsteLijn(doel.x), lz = dichtsteLijn(doel.z);
  if (Math.abs(doel.x - lx) > 8 && Math.abs(doel.z - lz) > 8) doel = Math.abs(doel.x - lx) < Math.abs(doel.z - lz) ? { x: lx, z: doel.z } : { x: doel.x, z: lz };
  zetRoute(doel, false, naam); tekenStadkaart(); toast("📍 Route naar " + naam + ". Volg de paarse lijn.", 2200);
});
function updateHud() {
  const S = window.Spel && Spel.staat();
  H("h3dSnel").innerHTML = `${Math.round(Math.abs(speler.v) * 3.6)} <small>KM/U</small>`;
  H("h3dGeld").textContent = "🪙 " + (S ? S.game.munten : 0);
  H("h3dSter").innerHTML = wanted ? `<b>${"★".repeat(wanted)}</b><i>${"★".repeat(5 - wanted)}</i>` : "";
  H("h3dWijk").textContent = THEMA[wijkVan(speler.x, speler.z)].naam + " · " + WEERTYPES[weerI].naam;
  const m = huidigeMissie();
  if (m) {
    const bz = Spel.bezocht(m), n = bz.filter(Boolean).length, x = S && S.items && S.items[m.id];
    H("h3dMissie").innerHTML = '<i class="h3d-klik">📋 klik voor de missie</i>' + `<b>🎯 Missie ${m.nr}: ${m.titel}</b>` + (x && x.opgelost ? "✓ Gehaald!" : n < 3 ? `🛍️ Winkels bezocht: ${n}/3` : "🧮 Reken uit en koop de deal →");
  }
  tekenMinikaart();
}
const kTmp = new THREE.Color(), vTmp = new THREE.Vector3();
let nachtNu = 0;
/* =============================================================
   HET WEER verandert steeds: zon, bewolkt, regen, mist en onweer.
   Bij regen is de weg glad: je auto glijdt makkelijker (driften!).
   ============================================================= */
const WEERTYPES = [
  { naam: "☀️ Zonnig", regen: 0, mist: 1, donker: 0, onweer: false },
  { naam: "⛅ Bewolkt", regen: 0, mist: 0.8, donker: 0.25, onweer: false },
  { naam: "🌧️ Regen", regen: 1, mist: 0.55, donker: 0.45, onweer: false },
  { naam: "🌫️ Mist", regen: 0, mist: 0.28, donker: 0.3, onweer: false },
  { naam: "⛈️ Onweer", regen: 1.5, mist: 0.5, donker: 0.65, onweer: true }
];
let weerI = 0, weerTimer = 70, regenMesh = null, bliksemTimer = 6;
const weerNu = { regen: 0, mist: 1, donker: 0 };
function maakRegen() {
  const n = 1400, pos = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) { const x = tussen(-60, 60), y = tussen(0, 40), z = tussen(-60, 60); pos.set([x, y, z, x - 0.15, y - 1.1, z], i * 6); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  regenMesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xb8d0ff, transparent: true, opacity: 0, depthWrite: false }));
  regenMesh.frustumCulled = false; scene.add(regenMesh);
}
let snelEffect = false;
function updateSnelEffect() {
  const aan = HOOG && Math.abs(speler.v) > 25;                          // vanaf ±90 km/u: wazige randen (motion blur)
  if (aan !== snelEffect) { snelEffect = aan; const v = H("h3dVignet"); if (v) v.classList.toggle("snel", aan); }
}
function updateWeer(dt) {
  updateSnelEffect();
  if (!regenMesh) return;
  weerTimer -= dt;
  if (weerTimer <= 0) {
    let n; do { n = Math.floor(rnd() * WEERTYPES.length); } while (n === weerI);
    weerI = n; weerTimer = tussen(60, 110); toast("Het weer verandert: " + WEERTYPES[weerI].naam + (WEERTYPES[weerI].regen ? " · de weg is glad!" : ""), 2600);
  }
  const w = WEERTYPES[weerI], f = Math.min(1, dt * 0.25);
  weerNu.regen += (w.regen - weerNu.regen) * f; weerNu.mist += (w.mist - weerNu.mist) * f; weerNu.donker += (w.donker - weerNu.donker) * f;
  regenMesh.material.opacity = Math.min(0.65, weerNu.regen * 0.5);
  MAT.asfalt.roughness = 0.62 - Math.min(1, weerNu.regen) * 0.42;           // natte weg: spiegelt de lichten en de lucht
  regenMesh.visible = weerNu.regen > 0.03;
  if (regenMesh.visible) {
    regenMesh.position.set(camera.position.x, camera.position.y - 20, camera.position.z);
    const p = regenMesh.geometry.attributes.position.array, val = 38 * dt;
    for (let i = 0; i < p.length; i += 6) { p[i + 1] -= val; p[i + 4] -= val; if (p[i + 4] < 0) { p[i + 1] += 40; p[i + 4] += 40; } }
    regenMesh.geometry.attributes.position.needsUpdate = true;
  }
  if (w.onweer) { bliksemTimer -= dt; if (bliksemTimer <= 0) { bliksemTimer = tussen(5, 12); flits(); setTimeout(() => Geluid.botsing(14), 600); } }
}
function updateThema(dt) {
  const w = wijkVan(speler.x, speler.z), t = THEMA[w], f = Math.min(1, dt * 0.7), u = lucht.material.uniforms;
  u.top.value.lerp(kTmp.setHex(t.top), f); u.hor.value.lerp(kTmp.setHex(t.hor), f); u.bodem.value.lerp(kTmp.setHex(t.bodem), f);
  u.zonDir.value.lerp(vTmp.set(...t.zon).normalize(), f); u.zonKl.value.lerp(kTmp.setHex(t.zonKl), f);
  scene.fog.color.lerp(LIN(t.mist), f).lerp(kTmp.setHex(0x6f7780), weerNu.donker * f * 0.9);
  scene.fog.far += ((HOOG ? 420 : 300) * weerNu.mist - scene.fog.far) * f; scene.fog.near = Math.min(120, scene.fog.far * 0.3);
  zon.intensity += (t.zonI * (1 - weerNu.donker * 0.8) - zon.intensity) * f; zon.color.lerp(LIN(t.zonKl), f); hemi.intensity += (t.hemi - hemi.intensity) * f;
  nachtNu += (t.nacht - nachtNu) * f;
  sterren.material.opacity += (t.sterren - sterren.material.opacity) * f;
  renderer.toneMappingExposure += (t.bloot * (1 - weerNu.donker * 0.35) - renderer.toneMappingExposure) * f;
  GEVELMATS.forEach(m => m.emissiveIntensity = nachtNu * 0.75);
  NACHTMATS.forEach(m => m.emissiveIntensity = 0.12 + nachtNu * 0.9);
  MAT.vlek.opacity = nachtNu * 0.75;
  koplamp.intensity += ((t.nacht > 0.3 ? 2.2 : 0) - koplamp.intensity) * f;
  const zd = u.zonDir.value;
  zon.position.set(speler.x + zd.x * 150, zd.y * 150 + 20, speler.z + zd.z * 150); zon.target.position.set(speler.x, 0, speler.z);
  lucht.position.copy(camera.position); sterren.position.copy(camera.position);
  if (w !== envWijk) { envTimer += dt; if (envTimer > 1.8) { envTimer = 0; envWijk = w; maakOmgeving(); } } else envTimer = 0;
  const fase = Math.floor(tijd / 7) % 2;
  VLICHTEN.forEach(v => { const groen = (fase + v.fase) % 2 === 0; v.r.material = groen ? MAT.lichtUit : MAT.lichtRood; v.gr.material = groen ? MAT.lichtGroen : MAT.lichtUit; });
}
function updateCamera(dt) {
  const fx = Math.sin(speler.h), fz = Math.cos(speler.h); let doel, kijk;
  if (showroom > 0) {
    showroom -= dt; const hk = tijd * 0.9;
    camera.position.set(speler.x + Math.sin(hk) * 8, speler.y + 2.6, speler.z + Math.cos(hk) * 8); camera.lookAt(speler.x, speler.y + 0.8, speler.z); return;
  }
  if (camModus === 0) { const ver = 10.5; doel = new THREE.Vector3(speler.x - fx * ver, speler.y + 4.4, speler.z - fz * ver); /* camera blijft even ver weg, ook als je hard rijdt */ kijk = new THREE.Vector3(speler.x + fx * 5, speler.y + 1.4, speler.z + fz * 5); }
  else if (camModus === 1) { doel = new THREE.Vector3(speler.x, 70, speler.z + 18); kijk = new THREE.Vector3(speler.x, 0, speler.z); }
  else { doel = new THREE.Vector3(speler.x - fx * 4.3, speler.y + 2.1, speler.z - fz * 4.3); kijk = new THREE.Vector3(speler.x + fx * 10, speler.y + 1.3, speler.z + fz * 10); }
  camera.position.lerp(doel, Math.min(1, dt * (camModus === 2 ? 14 : 9)));
  if (camera.position.y < 0.8) camera.position.y = 0.8;
  camera.lookAt(kijk);
  const fov = 62; if (Math.abs(camera.fov - fov) > 0.1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
}

/* ---------------- beeldkwaliteit ---------------- */
function zetKwaliteit(hoog, stil) {
  HOOG = hoog; try { localStorage.setItem("gta-kwaliteit", hoog ? "hoog" : "laag"); } catch (e) {}
  H("h3dKwal").textContent = hoog ? "HOOG" : "LAAG";
  if (!renderer) return;
  renderer.setPixelRatio(hoog ? Math.min(window.devicePixelRatio || 1, 1.5) : 0.85);
  renderer.shadowMap.enabled = hoog; zon.castShadow = hoog;
  scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); });
  scene.fog.far = hoog ? 420 : 300;
  grootte(); if (!stil) toast(hoog ? "Beeld: HOOG (schaduwen aan)" : "Beeld: LAAG (sneller op oudere computers)", 1600);
}
let fpsTel = 0, fpsTijd = 0, fpsGecheckt = false;
function checkSnelheid(dt) {
  if (fpsGecheckt || !HOOG) return;
  fpsTel++; fpsTijd += dt;
  if (fpsTijd > 5) { fpsGecheckt = true; if (fpsTel / fpsTijd < 26) { zetKwaliteit(false, true); toast("Deze computer is wat trager: het beeld staat nu op LAAG. Klik op LAAG om te wisselen.", 4000); } }
}

/* =============================================================
   SAMEN SPELEN
   ============================================================= */
const Samen = {
  aan: false, id: Math.random().toString(36).slice(2, 10), client: null, lobby: null, inbox: null, kamer: "", klas: "",
  peers: new Map(), status: "", laatstPos: 0, laatstInfo: 0, laatstHallo: 0, mislukt: 0,
  zend(bericht) { const s = JSON.stringify(bericht); this.peers.forEach(p => { if (p.dc && p.dc.readyState === "open") try { p.dc.send(s); } catch (e) {} }); }
};
const kortNaam = n => { const d = String(n || "").trim().split(/\s+/).filter(Boolean); if (!d.length) return "?"; return (d[0] + (d.length > 1 ? " " + d[d.length - 1][0].toUpperCase() + "." : "")).slice(0, 18); };
function samenStatus(t) { Samen.status = t; const e = H("h3dSamen"); e.style.display = t ? "block" : "none"; e.textContent = t; tekenBord(); }
function samenStart() {
  const S = window.Spel && Spel.staat();
  if (Samen.aan || !S || S.proef) return;
  const klas = String(S.klas || "").trim();
  if (!klas) { samenStatus("👥 Vul een klas in om samen te rijden"); return; }
  if (!window.RTCPeerConnection) { samenStatus("👥 Samen rijden werkt niet in deze browser"); return; }
  const client = Spel.db && Spel.db(); if (!client || !client.channel) { samenStatus("👥 Samen rijden: geen verbinding"); return; }
  Samen.aan = true; Samen.client = client; Samen.klas = klas;
  Samen.kamer = "gta-prijsjacht-" + klas.toUpperCase().replace(/[^A-Z0-9]/g, "");
  samenStatus("👥 Verbinden met " + klas + "…");
  Samen.inbox = client.channel(Samen.kamer + "-in-" + Samen.id, { config: { broadcast: { self: false } } })
    .on("broadcast", { event: "sig" }, ({ payload }) => onSignaal(payload)).subscribe();
  Samen.lobby = client.channel(Samen.kamer, { config: { broadcast: { self: false } } })
    .on("broadcast", { event: "hallo" }, ({ payload }) => onHallo(payload, true))
    .subscribe(st => {
      if (st === "SUBSCRIBED") { zegHallo(); telSamen(); }
      else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT") samenStatus("👥 Samen rijden lukt nu niet (geen verbinding)");
    });
  addEventListener("pagehide", samenStop);
}
function samenStop() {
  [...Samen.peers.keys()].forEach(id => sluitPeer(id, true));
  try { Samen.client.removeChannel(Samen.lobby); Samen.client.removeChannel(Samen.inbox); } catch (e) {}
  Samen.aan = false;
}
function zegHallo() { Samen.laatstHallo = tijd; try { Samen.lobby.send({ type: "broadcast", event: "hallo", payload: { id: Samen.id } }); } catch (e) {} }
async function stuurNaar(doel, payload) {
  const ch = Samen.client.channel(Samen.kamer + "-in-" + doel, { config: { broadcast: { self: false } } });
  try { if (!ch.httpSend) throw 0; await ch.httpSend("sig", payload); }
  catch (e) { try { await ch.send({ type: "broadcast", event: "sig", payload }); } catch (e2) {} }
  try { Samen.client.removeChannel(ch); } catch (e) {}
}
function onHallo(p, viaLobby) {
  if (!p || !p.id || p.id === Samen.id || Samen.peers.has(p.id) || Samen.peers.size >= 35) return;
  if (Samen.id < p.id) maakPeer(p.id, true);                  // de kleinste id begint de verbinding
  else if (viaLobby) stuurNaar(p.id, { t: "hallo", id: Samen.id });
}
async function onSignaal(p) {
  if (!p || !p.id || p.id === Samen.id) return;
  if (p.t === "hallo") return onHallo(p, false);
  if (p.t === "offer") {
    const peer = maakPeer(p.id, false);
    try {
      await peer.pc.setRemoteDescription({ type: "offer", sdp: p.sdp });
      await peer.pc.setLocalDescription(await peer.pc.createAnswer()); await wachtIce(peer.pc);
      stuurNaar(p.id, { t: "answer", id: Samen.id, sdp: peer.pc.localDescription.sdp });
    } catch (e) { sluitPeer(p.id, true); }
  }
  if (p.t === "answer") { const peer = Samen.peers.get(p.id); if (peer && peer.pc.signalingState === "have-local-offer") try { await peer.pc.setRemoteDescription({ type: "answer", sdp: p.sdp }); } catch (e) { sluitPeer(p.id, true); } }
}
function wachtIce(pc) { return new Promise(r => { if (pc.iceGatheringState === "complete") return r(); const t = setTimeout(r, 3000); pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); r(); } }); }); }
function maakPeer(id, starter) {
  if (Samen.peers.has(id)) sluitPeer(id, true);
  const pc = new RTCPeerConnection({ iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }] });
  const peer = { id, pc, dc: null, status: "verbinden", info: {}, auto: null, rx: 0, rz: 0, rh: 0, x: 0, z: 0, h: 0, v: 0, t: 0, label: null, labelTekst: "" };
  Samen.peers.set(id, peer);
  const koppel = dc => {
    peer.dc = dc;
    dc.onopen = () => { peer.status = "open"; try { dc.send(JSON.stringify(mijnInfo())); } catch (e) {} telSamen(); };
    dc.onmessage = e => { try { onBericht(peer, JSON.parse(e.data)); } catch (x) {} };
    dc.onclose = () => sluitPeer(id);
  };
  if (starter) {
    koppel(pc.createDataChannel("gta", { ordered: false, maxRetransmits: 0 }));
    (async () => { try { await pc.setLocalDescription(await pc.createOffer()); await wachtIce(pc); stuurNaar(id, { t: "offer", id: Samen.id, sdp: pc.localDescription.sdp }); } catch (e) { sluitPeer(id, true); } })();
  } else pc.ondatachannel = e => koppel(e.channel);
  pc.onconnectionstatechange = () => { if (["failed", "closed"].includes(pc.connectionState)) sluitPeer(id); };
  setTimeout(() => { if (peer.status === "verbinden" && Samen.peers.get(id) === peer) { Samen.mislukt++; sluitPeer(id, true); } }, 20000);
  return peer;
}
function sluitPeer(id, stil) {
  const p = Samen.peers.get(id); if (!p) return;
  Samen.peers.delete(id);
  try { p.dc && p.dc.close(); p.pc.close(); } catch (e) {}
  if (p.dier) scene.remove(p.dier);
  if (p.auto) { scene.remove(p.auto.mesh); p.auto = null; }
  if (!stil && p.info.n && p.status === "open") toast(`👋 ${p.info.n} is gestopt met rijden`, 2200);
  telSamen();
}
function mijnInfo() {
  const S = Spel.staat(), i = Spel.info ? Spel.info() : {};
  return { t: "i", n: kortNaam(S.naam), k: S.kleur || "#e8e8e8", s: speler.type === "sport" ? 1 : 0, ty: speler.type || "hatch", b: speler.buit ? 1 : 0, pp: S.persoon ? Object.assign({}, S.persoon, { huisdierNaam: undefined }) : null, m: i.missies || 0, pt: i.punten || 0, w: wanted };
}
const mijnInfoVeilig = () => { try { return mijnInfo(); } catch (e) { return { t: "x" }; } };
function onBericht(p, b) {
  if (b.t === "p") {
    p.x = b.x; p.z = b.z; p.h = b.h; p.v = b.v; p.t = performance.now();
    p.lo = !!b.lo; if (b.lo) { p.px = b.px; p.pz = b.pz; p.ph = b.ph; p.pv = b.pv || 0; p.py = b.py || 0; } p.mee = !!b.pm;
    if (!p.auto) { p.auto = maakAuto(parseInt(String(p.info.k || "#e8e8e8").slice(1), 16) || 0xe8e8e8, "ander", TYPES[p.info.ty] ? p.info.ty : "sport"); p.autoType = p.info.ty; p.rx = b.x; p.rz = b.z; p.rh = b.h; zetLabel(p); }
  } else if (b.t === "i") {
    const nieuw = !p.info.n, kleurAnders = p.info.k !== b.k; p.info = b;
    if (nieuw) { toast(`👋 ${b.n} rijdt mee in Gemini City`, 2400); Geluid.pling(); }
    if (p.auto && b.ty && p.autoType !== b.ty && TYPES[b.ty]) { scene.remove(p.auto.mesh); p.auto = null; p.label = null; p.labelTekst = null; }
    else if (p.auto && kleurAnders) p.auto.verf.color.copy(LIN(parseInt(String(b.k).slice(1), 16) || 0xe8e8e8));
    zetLabel(p); tekenBord(); telSamen();
  } else if (b.t === "e") {
    const naam = p.info.n || "Iemand";
    if (b.e === "toeter") { const d = Math.hypot(p.rx - speler.x, p.rz - speler.z); if (d < 60) Geluid.toeter(1 - d / 70, b.s); }
    if (b.e === "geslaagd") toast(`🏁 ${naam} haalde missie ${b.m}!`, 2600);
    if (b.e === "straf") toast(`⛔ ${naam} heeft 5 seconden straf!`, 2000);
    if (b.e === "jat" && b.naar === Samen.id && speler.buit) { speler.buit = false; jatWacht = 4; Samen.zend(mijnInfoVeilig()); Geluid.botsing(8); toast(`😱 ${naam} jatte jouw buit! Je eigen munten heb je nog. Zoek een nieuwe buit 💰 op de kaart.`, 3200); }
    if (b.e === "mee" && b.naar === Samen.id) { toast(b.aan ? `🚗 ${naam} rijdt met je mee! Rij voorzichtig 😉` : `🚶 ${naam} is uitgestapt.`, 2600); if (b.aan) Geluid.pling(); }
    if (b.e === "blaas") geblazen(b, naam);
    if (b.e === "busted") toast(`🚔 ${naam} is gepakt door de politie!`, 2400);
    if (b.e === "toets") toast(`🏆 ${naam} heeft de Eindbaas-toets gemaakt!`, 2600);
  }
}
function zetLabel(p) {
  if (!p.auto) return;
  const tekst = (p.info.b ? "💰 " : "") + (p.info.n || "Klasgenoot") + (p.info.w ? "  " + "★".repeat(p.info.w) : "");
  if (tekst === p.labelTekst) return; p.labelTekst = tekst;
  if (p.label) { p.auto.mesh.remove(p.label); p.label.material.map.dispose(); }
  p.label = bord(tekst, "#ffffff", "rgba(0,0,0,0.65)", 5.5, 1.35); p.label.position.set(0, 3.2, 0); p.auto.mesh.add(p.label);
}
function updateSamen(dt) {
  if (!Samen.aan) return;
  const nu = performance.now();
  if (nu - Samen.laatstPos > 100) { Samen.laatstPos = nu; const pb = { t: "p", x: +speler.x.toFixed(2), z: +speler.z.toFixed(2), h: +speler.h.toFixed(3), v: +speler.v.toFixed(2) };
    if (teVoet && persoon) { pb.lo = 1; pb.px = +persoon.x.toFixed(2); pb.pz = +persoon.z.toFixed(2); pb.ph = +persoon.h.toFixed(3); pb.pv = keys.up ? (keys.rennen ? 8 : 4.5) : 0; pb.py = +(persoon.y || 0).toFixed(2); if (meeMet) pb.pm = 1; }
    Samen.zend(pb); }
  if (nu - Samen.laatstInfo > 2000) { Samen.laatstInfo = nu; Samen.zend(mijnInfoVeilig()); }
  if (tijd - Samen.laatstHallo > 60) zegHallo();
  Samen.peers.forEach(p => {
    if (!p.auto) return;
    const oud = Math.min(0.6, (nu - p.t) / 1000), dx = p.x + Math.sin(p.h) * p.v * oud, dz = p.z + Math.cos(p.h) * p.v * oud;
    const f = Math.min(1, dt * 10); p.rx += (dx - p.rx) * f; p.rz += (dz - p.rz) * f; p.rh += hoekVerschil(p.h, p.rh) * f;
    p.auto.mesh.position.set(p.rx, grondY(p.rx, p.rz), p.rz); p.auto.mesh.rotation.y = p.rh;
    p.auto.wielen.forEach(w => w.children[0].rotation.x += p.v * dt / 0.36);
    p.auto.mesh.visible = nu - p.t < 15000;
    updateLoper(p, dt, nu);
  });
}
/* Een klasgenoot die uitgestapt is: je ziet hem lopen, met zijn eigen kleren en naam */
function updateLoper(p, dt, nu) {
  if (!p.lo || p.mee || nu - p.t > 15000) { if (p.loper) p.loper.visible = false; if (p.dier) p.dier.visible = false; return; }
  p.loper && (p.loper.visible = true);
  const sleutel = JSON.stringify(p.info.pp || {});
  if (!p.loper || p.loperSleutel !== sleutel) {
    if (p.loper) scene.remove(p.loper);
    p.loper = maakPersoon(p.info.pp || {}); p.loperSleutel = sleutel; p.lrx = p.px; p.lrz = p.pz; p.lrh = p.ph; p.lstap = 0;
    const naam = bord(p.info.n || "Klasgenoot", "#fff", "rgba(0,0,0,.65)", 2.6, 0.65); naam.position.y = 2.7; p.loper.add(naam);
    scene.add(p.loper);
  }
  const oud = Math.min(0.6, (nu - p.t) / 1000), dx = p.px + Math.sin(p.ph) * p.pv * oud, dz = p.pz + Math.cos(p.ph) * p.pv * oud, f = Math.min(1, dt * 10);
  p.lrx += (dx - p.lrx) * f; p.lrz += (dz - p.lrz) * f; p.lrh += hoekVerschil(p.ph, p.lrh) * f;
  p.lstap += p.pv * dt * 2.2; const u = p.loper.userData, zw = p.pv ? Math.sin(p.lstap) * 0.6 : 0;
  u.b1.rotation.x = zw; u.b2.rotation.x = -zw; u.a1.rotation.x = -zw * 0.8; u.a2.rotation.x = zw * 0.8;
  p.loper.position.set(p.lrx, Math.max(grondY(p.lrx, p.lrz), p.py || 0), p.lrz); p.loper.rotation.y = p.lrh; p.loper.visible = true;
  updatePeerDier(p, dt);
}
function telSamen() {
  if (!Samen.aan) return;
  const open = [...Samen.peers.values()].filter(p => p.status === "open").length;
  samenStatus(`👥 ${Samen.klas}: ${open} ${open === 1 ? "klasgenoot rijdt" : "klasgenoten rijden"} mee` + (Samen.mislukt && !open ? " (verbinden lukt niet altijd op dit netwerk)" : ""));
}
function tekenBord() {
  const e = H("h3dBord"); if (e.style.display !== "block") return;
  const S = window.Spel && Spel.staat(); if (!S) return;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const rijen = [{ ...mijnInfoVeilig(), ik: true }];
  Samen.peers.forEach(p => { if (p.status === "open" && p.info.n) rijen.push(p.info); });
  rijen.sort((a, b) => (b.m || 0) - (a.m || 0) || (b.pt || 0) - (a.pt || 0));
  e.innerHTML = `<h4>KLASSEMENT ${esc(Samen.klas || S.klas || "")}</h4>` +
    (S.proef ? "<p>In de proefmodus rijd je alleen.</p>" : !Samen.aan ? `<p>${esc(Samen.status.replace("👥 ", "") || "Samen rijden staat uit.")}</p>` : "") +
    `<table><tr><td>#</td><td>Naam</td><td>Missies</td><td>Punten</td></tr>${rijen.map((r, i) => `<tr class="${r.ik ? "ik" : ""}"><td>${i + 1}</td><td>${esc(r.n)}${r.w ? " " + "★".repeat(r.w) : ""}</td><td>${r.m || 0}</td><td>${r.pt || 0}</td></tr>`).join("")}</table>
     <p style="font-size:11px;opacity:.7;margin-top:6px">Alleen wie dezelfde klas invult, rijdt met je mee. Anderen zien je voornaam en de eerste letter van je achternaam.</p>`;
}

/* =============================================================
   INVOER
   ============================================================= */
const TOETS = { ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down", ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", " ": "rem" };
const KNOP = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
function typt() { const a = document.activeElement; if (!a || a.offsetParent === null && a !== document.body) return false; return (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.isContentEditable || !!(a.closest && a.closest(".rm"))); }
function inSpel() { const s = document.getElementById("schermSpel"); return s && !s.classList.contains("hidden"); }
addEventListener("keydown", e => {
  if (typt() || !inSpel() || document.querySelector(".modal-bg.open")) return;
  Geluid.init();
  if (e.key === "Control" || e.key === "z" || e.key === "Z") { keys.wheelie = true; return; }
  if (TOETS[e.key]) { e.preventDefault(); keys[TOETS[e.key]] = true; return; }
  if (e.key === "Tab") { e.preventDefault(); wisselBord(); return; }
  if (e.key === "p" || e.key === "P") { wisselPijl(); return; }
  if (e.key === "Shift") { if (teVoet) { keys.rennen = true; return; } nitro(); return; }
  if (e.key === "u" || e.key === "U") { keys = {}; uitstappen(); return; }
  if (e.key === "e" || e.key === "E") { keys = {}; if (window.Spel && Spel.tanken) Spel.tanken(false); return; }
  const k = e.key.toLowerCase();
  if (k === "b") { borg(); return; }
  if (k === "j") { roepAuto(); return; }
  if (k === "o") { keys = {}; naarOpdracht(); return; }
  if (k === "t" || e.key === "?") { wisselToetsen(); return; }
  if (k === "g") { blaas(); return; }
  if (k === "x") { if (teVoet) keys.spuit = true; return; } if (k === "v") { slipper(); return; } if (k === "l") { liggen(); return; }
  if (k === "k") { keys = {}; openStadkaart(); return; }
  if (k === "c") wisselCamera(); else if (k === "h") toeter(); else if (k === "m") wisselGeluid(); else if (k === "r") wisselRadio(); else if (k === "f") volledig(); else if (k === "q") zetKwaliteit(!HOOG);
});
addEventListener("keyup", e => { if (e.key === "Control" || e.key === "z" || e.key === "Z") keys.wheelie = false; if (TOETS[e.key]) keys[TOETS[e.key]] = false; if (e.key === "Shift") keys.rennen = false; if (e.key === "x" || e.key === "X") keys.spuit = false; });
addEventListener("blur", () => { keys = {}; });
window.setKey = (k, aan) => { Geluid.init(); if (KNOP[k]) keys[KNOP[k]] = aan; };
function toeter() { Geluid.init(); Geluid.toeter(1, speler.toeter); Samen.zend({ t: "e", e: "toeter", s: speler.toeter }); }
function wisselCamera() { camModus = (camModus + 1) % 3; toast(["Camera: achter de auto", "Camera: van bovenaf", "Camera: dichtbij"][camModus], 1400); }
function wisselGeluid() { Geluid.init(); Geluid.zet(!Geluid.aan); H("h3dGeluid").textContent = Geluid.aan ? "🔊" : "🔇"; }
function wisselRadio() { Geluid.init(); Geluid.radioZet(!Geluid.radio); H("h3dRadio").classList.toggle("uit", !Geluid.radio); toast(Geluid.radio ? "📻 " + Geluid.zenderNaam + " (meer zenders in de garage)" : "📻 Radio uit", 1800); }
function wisselBord() { const e = H("h3dBord"); e.style.display = e.style.display === "block" ? "none" : "block"; tekenBord(); }
function volledig() { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (box.requestFullscreen) box.requestFullscreen().catch(() => {}); }
H("h3dCam").onclick = wisselCamera; H("h3dGeluid").onclick = wisselGeluid; H("h3dRadio").onclick = wisselRadio;
H("h3dLopen").onclick = () => { uitstappen(); }; H("h3dRijstijl").onclick = () => { keys = {}; wisselRijstijl(); }; zetRijstijlKnop(); H("h3dMini").onclick = () => { keys = {}; if (window.openMini) window.openMini(); }; H("h3dWerk").onclick = () => { keys = {}; if (window.Spel && Spel.garage) Spel.garage(); }; H("h3dMissie").onclick = () => { keys = {}; if (window.openMissie) window.openMissie(); }; H("h3dPijlKnop").onclick = wisselPijl; zetPijlKnop(); H("h3dNitro").onclick = nitro; H("h3dToeter").onclick = toeter; H("h3dKaartKnop").onclick = () => { keys = {}; openStadkaart(); }; H("h3dKaart").onclick = () => { keys = {}; openStadkaart(); }; H("h3dTank").onclick = () => { keys = {}; if (window.Spel && Spel.tanken) Spel.tanken(false); }; H("h3dScherm").onclick = volledig; H("h3dKlas").onclick = wisselBord; H("h3dKwal").onclick = () => zetKwaliteit(!HOOG);
H("h3dGeluid").textContent = Geluid.aan ? "🔊" : "🔇"; H("h3dKwal").textContent = HOOG ? "HOOG" : "LAAG";
const ray = new THREE.Raycaster(), muis = new THREE.Vector2(), vloer = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
cv.addEventListener("pointerdown", e => {
  Geluid.init(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (!THREE_OK || !camera) return;
  const b = cv.getBoundingClientRect(); muis.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
  ray.setFromCamera(muis, camera); const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(vloer, p)) return;
  const m = huidigeMissie(); let doel = { x: klem(p.x, -280, 280), z: klem(p.z, -280, 280) };
  let naam = "het punt dat je aantikte";
  if (m) { const o = winkelObj.find(o => o.wijk === m.wijk && Math.hypot(o.lot.x - p.x, o.lot.z - p.z) < 26); if (o) { doel = o.lot; naam = Spel.winkels(m)[o.i].n + " (P" + (o.i + 1) + ")"; } }
  if (Math.hypot(GARAGE.x - p.x, GARAGE.z - p.z) < 20) { doel = GARAGE; naam = "Spuit & Wis"; }
  const lx = dichtsteLijn(doel.x), lz = dichtsteLijn(doel.z);
  if (Math.abs(doel.x - lx) > 8 && Math.abs(doel.z - lz) > 8) doel = Math.abs(doel.x - lx) < Math.abs(doel.z - lz) ? { x: lx, z: doel.z } : { x: doel.x, z: lz };
  zetRoute(doel, true, naam); toast("📍 GPS: de auto rijdt erheen. Stuur zelf om over te nemen.", 1800);
});

/* =============================================================
   HOOFDLUS
   ============================================================= */
let lusLoopt = false, frame = 0;
function lus(nu) {
  if (!inSpel()) { lusLoopt = false; Geluid.update(0, 0, 0, 0, false); return; }
  requestAnimationFrame(lus);
  const dt = Math.min(0.05, (nu - laatste) / 1000 || 0.016); laatste = nu;
  const openModalEl = document.querySelector(".modal-bg.open");
  pauze = typt() || !!openModalEl || document.hidden;
  H("h3dPauze").style.display = pauze ? "block" : "none";
  // een vraag (pop-up) is buiten volledig scherm niet te zien: dan gaan we eruit, zodat je de som meteen ziet
  if (openModalEl && document.fullscreenElement) { document.exitFullscreen().catch(() => {}); }
  if (pauze !== pauzeVorige) { pauzeVorige = pauze; H("h3dPauze").innerHTML = openModalEl ? "<b>PAUZE</b><br>Je bent aan het rekenen. Klik hier om naar de vraag te gaan." : "<b>PAUZE</b><br>Klik op de stad om verder te rijden."; }
  let gas = 0, sirene = 0;
  if (!pauze) {
    tijd += dt; garageCooldown -= dt;
    gas = teVoet ? (updateLopen(dt), 0) : updateSpeler(dt);
    updateVerkeer(dt); updateMensen(dt); updateMuntjes(dt); updateBuit(dt); updateSchansen(dt); updateVonken(dt); updateRook(dt, !!(keys.up && strafTijd <= 0));
    updatePatrouilles(dt); sirene = updatePolitie(dt); updateStraf(dt);
    bezoekCheck(); checkpointCheck(dt); updatePijl();
    winkelObj.forEach(o => { o.ring.rotation.z += dt; o.straal.material.opacity = 0.16 + Math.sin(tijd * 3) * 0.05; });
    garageRing.rotation.z -= dt;
    checkSnelheid(dt); updatePlekken(dt);
  }
  updateSamen(dt);
  updateThema(dt); updateWeer(dt); if (teVoet) updateLoopCamera(dt); else updateCamera(dt);
  if (++frame % 3 === 0) { updateHud(); updateNav(); const en = window.Spel && Spel.energie ? Spel.energie() : 100; H("h3dEBalk").style.width = en + "%"; H("h3dEnergie").classList.toggle("laag", en < 20); }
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
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); scene.fog = new THREE.Fog(LIN(THEMA[0].mist), 120, 420);
  camera = new THREE.PerspectiveCamera(60, 4 / 3, 0.4, 1000);
  hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 0.35); scene.add(hemi);
  zon = new THREE.DirectionalLight(0xffffff, 1.3); scene.add(zon, zon.target);
  zon.shadow.mapSize.set(2048, 2048); const sc = zon.shadow.camera; sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90; sc.near = 10; sc.far = 400; zon.shadow.bias = -0.0004; zon.shadow.normalBias = 0.6;
  materialen(); autoMats(); maakLucht(); bouwKaart(); bouwGrond();
  BLOKKEN.forEach(bx => BLOKKEN.forEach(bz => bouwBlok(bx, bz)));
  [0, 1, 2, 3].forEach(w => winkelLots(w).forEach((lot, i) => winkelObj.push(winkelGebouw(lot, w, i))));
  speciaalGebouw(GARAGE, "SPUIT & WIS", kies(MAT.gevel.industrie), "#72CC72", "#000");
  speciaalGebouw(BUREAU, "POLITIE", kies(MAT.gevel.beton), "#0b3d91");
  const vg = new THREE.Group(), vgeo = new THREE.PlaneGeometry(9, 9); vgeo.rotateX(-Math.PI / 2);
  LAMPEN.forEach(l => vg.add(mesh(vgeo, MAT.vlek, l.x, grondY(l.x, l.z) + 0.05, l.z)));
  statisch(vg, false);
  // geen stoplichten meer: door rood rijden kan niet meer en mag dus gewoon
  voegSamen();
  garageRing = new THREE.Mesh(new THREE.TorusGeometry(5, 0.35, 8, 40), new THREE.MeshBasicMaterial({ color: LIN(0x72CC72) }));
  garageRing.rotation.x = -Math.PI / 2; garageRing.position.set(GARAGE.x, 0.25, GARAGE.z); scene.add(garageRing);
  koplamp = new THREE.SpotLight(0xfff2cc, 0, 70, 0.55, 0.5, 1.2); koplamp.position.set(0, 0.8, 2.3); koplamp.target.position.set(0, 0, 16);
  bouwSpelerAuto();
  // navigatiepijl: een platte, dikke pijl met zwarte rand (punt wijst naar +z)
  const ps = new THREE.Shape(); ps.moveTo(-0.38, -1.25); ps.lineTo(0.38, -1.25); ps.lineTo(0.38, 0.05); ps.lineTo(0.95, 0.05); ps.lineTo(0, 1.3); ps.lineTo(-0.95, 0.05); ps.lineTo(-0.38, 0.05); ps.closePath();
  const pg = new THREE.ExtrudeGeometry(ps, { depth: 0.24, bevelEnabled: false }); pg.translate(0, 0, -0.12); pg.rotateX(Math.PI / 2);
  pijl = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0xC27BEA })); pijl.rotation.order = "YXZ";
  pijl.add(new THREE.LineSegments(new THREE.EdgesGeometry(pg), new THREE.LineBasicMaterial({ color: 0x000000 }))); scene.add(pijl);
  maakCheckpoint();
  maakVerkeer(HOOG ? 38 : 24); maakMensen(70); maakMuntjes(60); maakBuit(); maakSchansen(); maakRook(); maakRegen(); maakLoopings(); maakDeuren(); maakPlekken(); maakEffecten();
  maakOmgeving();
  zetKwaliteit(HOOG, true);
  grootte();
}

/* =============================================================
   VERBINDING MET gta.js
   ============================================================= */
window.Stad = {
  start() {
    if (!renderer && THREE_OK !== "bezig") { THREE_OK = "bezig"; bouw(); }
    if (!THREE_OK) return;
    Geluid.init(); stelAutoIn(); grootte(); samenStart();
    if (!lusLoopt) { lusLoopt = true; laatste = performance.now(); requestAnimationFrame(lus); }
  },
  nieuweMissie() {
    if (!THREE_OK || !renderer) return;
    const m = huidigeMissie(); if (!m) return;
    if (wijkVan(speler.x, speler.z) !== m.wijk || laatsteWijk === -1) {
      const s = startVan(m.wijk); speler.x = s.x; speler.z = s.z; speler.h = s.h; speler.v = speler.vx = speler.vz = 0; speler.y = 0;
      camera.position.set(speler.x - Math.sin(speler.h) * 12, 6, speler.z - Math.cos(speler.h) * 12);
    }
    laatsteWijk = m.wijk; winkelObj.forEach(o => o.wachtSom = false); zetWinkelborden(); naarVolgende();
  },
  route(i) {
    const m = huidigeMissie(); if (!m) return;
    if (!THREE_OK) { if (Spel.tanken) Spel.tanken("winkel", { naam: Spel.winkels(m)[i].n, klaar: () => Spel.bezoek(i) }); else Spel.bezoek(i); return; }
    const o = winkelObj.find(o => o.wijk === m.wijk && o.i === i); if (!o) return;
    zetRoute(o.lot, true, Spel.winkels(m)[i].n + " (P" + (i + 1) + ")"); toast("📍 GPS: de auto rijdt naar " + Spel.winkels(m)[i].n, 1800);
  },
  alarm(aantal, tekst) {
    wanted = aantal; Geluid.alarm(); Samen.zend(mijnInfoVeilig());
    if (!THREE_OK) return;
    politieStart = tijd + 0.8; ontsnapTeller = 0;
    toast((tekst || "🚨 Foute deal!") + " De politie komt eraan! Rijd weg, of ga naar SPUIT & WIS (groene € op de kaart).", 3800);
  },
  zetWanted(aantal) { wanted = aantal; if (wanted === 0 && THREE_OK && scene) verwijderPolitie(true); },
  geslaagd(munt, nr) { zetRoute(null); if (cpMesh) { cp = null; cpMesh.visible = false; } Geluid.geslaagd(); banner("Missie geslaagd", `+${munt} 🪙`, "#F0C000", 3000); Samen.zend({ t: "e", e: "geslaagd", m: nr }); Samen.zend(mijnInfoVeilig()); },
  toetsKlaar() { Samen.zend({ t: "e", e: "toets" }); },
  autoBijwerken(toon) { if (THREE_OK && scene) { stelAutoIn(); if (toon) showroom = 4; } Samen.zend(mijnInfoVeilig()); },
  get straf() { return strafTijd; },
  get politieAfstand() { return politie.concat(patrouilles).map(c => Math.round(Math.hypot(c.x - speler.x, c.z - speler.z))); },
  toast(tekst) { toast(tekst, 2200); },
  toeter() { toeter(); },
  strafTest(reden) { strafWacht = 0; straf(reden || "test"); },
  get autoSnelheid() { return speler.max || 24; },
  get makkelijk() { return makkelijk; },
  get teVoet() { return teVoet; },
  get persoonPos() { return persoon ? { x: persoon.x, z: persoon.z, h: persoon.h } : null; },
  bustTest() { gepaktDoorPolitie(); },
  glijTest() { if (persoon) { persoon.y = STOEP + 5.4; glij = { t: 0 }; } },
  muziek(z) { Geluid.init(); if (z) { Stad._radio = Stad._radio == null ? Geluid.radio : Stad._radio; Geluid.zender(z); Geluid.radioZet(true); } else if (Stad._radio != null) { Geluid.zender(autoKeuze().radio || "pi"); Geluid.radioZet(Stad._radio); Stad._radio = null; } },
  piep(f, d, t, v, s) { Geluid.init(); Geluid.toon(f, d, t || "square", v || 0.15, s || 0); },
  klap(v, d, f) { Geluid.init(); Geluid.knal(v, d, f); },
  get verkeerPos() { return verkeer.map(c => ({ x: c.x, z: c.z })); },
  zetPersoon(x, z, h) { if (persoon) { persoon.x = x; persoon.z = z; persoon.h = h || 0; persoon.y = null; persoon.vy = 0; } },
  zetSpeler(x, z, h) { speler.x = x; speler.z = z; speler.h = h || 0; speler.v = speler.vx = speler.vz = 0; },
  get plekTest() { return { mee: meeMet, cel: cel ? cel.tijd : null, gestolen: gestolenAuto, type: speler.type, teVoet, bal: bal ? { x: bal.x, z: bal.z, y: bal.y } : null, goals: stadGoals, apen: apen.stand, toren: apen.toren, lig: !!(persoon && persoon.lig), y: persoon ? persoon.y : null, x: persoon ? persoon.x : null, z: persoon ? persoon.z : null, autoX: speler.x, autoZ: speler.z }; },
  persoonBijwerken() { persoonBijwerken(); },
  uitstappen() { uitstappen(); },
  loslaten() { keys = {}; },
  energieBijgewerkt(n) { Geluid.pling(); banner("⚡ Accu vol!", "100% energie", "#3FA9F5", 1600); leegGemeld = false; },
  get werkt() { return !!THREE_OK; },
  get info() { return { nav: (navInstructie() || {}).tekst || "", routePunten: route.map(p => [Math.round(p.x), Math.round(p.z)]), h: speler.h, checkpoint: cp ? { x: cp.x, z: cp.z } : null, politie: politie.length, verkeer: verkeer.length, mensen: mensen.length, x: speler.x, z: speler.z, v: speler.v, wanted, route: route.length, auto: autopiloot, hoog: HOOG, samen: Samen.aan, klasgenoten: [...Samen.peers.values()].filter(p => p.status === "open").map(p => p.info.n), status: Samen.status, calls: renderer ? renderer.info.render.calls : 0 }; }
};
})();

/* PAUZE-blok aanklikken: naar de open vraag (of verder rijden) */
(() => { const e = document.getElementById("h3dPauze"); if (!e) return; e.addEventListener("click", () => {
  const m = document.querySelector(".modal-bg.open");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  if (m) { const inv = m.querySelector("input:not([type=hidden]),textarea,button"); m.scrollIntoView && m.scrollIntoView({ block: "center" }); if (inv) inv.focus(); }
  else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}); })();
