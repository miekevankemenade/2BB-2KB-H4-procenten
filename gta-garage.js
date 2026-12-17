/* =============================================================
   GARAGE & WINKEL — pimp je auto met je munten 🪙
   Andere auto, lak, velgen, grote banden, spoiler, stickers,
   neon onder de auto, toeter, radiozenders, zwaailicht, uitlaat
   met vlammen en nitro. Wat je koopt, wordt bewaard in S.auto en
   S.game.gekocht; gta3d.js bouwt de auto daarmee opnieuw op.
   Gebruikt globals uit gta.js: S, $, esc, updateHud, bewaar, openModal, sluitModal.
   ============================================================= */
"use strict";

const AUTO_START = { motor: "auto", type: "hatch", lak: "wit", velg: "chroom", banden: "normaal", spoiler: "geen", sticker: "geen", neon: "", toeter: "normaal", radio: "pi", zwaai: false, uitlaat: false, nitro: false, turbo: false, booster: false };
const WINKEL_CATS = [
  { id: "auto", naam: "🚗 Voertuigen" }, { id: "lak", naam: "🎨 Lak" }, { id: "wiel", naam: "🛞 Wielen" },
  { id: "spoiler", naam: "🪽 Spoiler" }, { id: "sticker", naam: "✨ Stickers" }, { id: "neon", naam: "💡 Neon" },
  { id: "tuning", naam: "🚀 Tuning" }, { id: "extra", naam: "🔥 Extra's" }, { id: "motor", naam: "🔊 Motorgeluid" }, { id: "toeter", naam: "📯 Toeter" }, { id: "radio", naam: "📻 Radio" }
];
/* zet: welke instelling het onderdeel verandert · aan: een extra die je aan/uit kunt zetten */
const WINKEL = [
  { id: "auto-hatch", cat: "auto", naam: "Stadsautootje", prijs: 0, icoon: "🚙", zet: { type: "hatch" }, info: "Snelheid ★★☆ · lekker wendbaar" },
  { id: "auto-sedan", cat: "auto", naam: "Sedan", prijs: 40, icoon: "🚘", zet: { type: "sedan" }, info: "Snelheid ★★☆ · net iets sneller" },
  { id: "auto-suv", cat: "auto", naam: "Stoere SUV", prijs: 60, icoon: "🚐", zet: { type: "suv" }, info: "Snelheid ★★☆ · hoog en breed" },
  { id: "auto-busje", cat: "auto", naam: "Bezorgbusje", prijs: 50, icoon: "🚚", zet: { type: "busje" }, info: "Snelheid ★☆☆ · groot en grappig" },
  { id: "auto-monster", cat: "auto", naam: "Monstertruck", prijs: 150, icoon: "🛻", zet: { type: "suv", banden: "monster", lak: "groen" }, info: "Snelheid ★★☆ · gigantische wielen!" },
  { id: "auto-sport", cat: "auto", naam: "Sportwagen", prijs: 120, icoon: "🏎️", zet: { type: "sport" }, info: "Snelheid ★★★ · de snelste!" },
  { id: "auto-motor", cat: "auto", naam: "Motor", prijs: 130, icoon: "🏍️", zet: { type: "motor" }, info: "Snelheid ★★★ · op twee wielen, met helm in jouw kleur" },
  { id: "auto-kart", cat: "auto", naam: "Go-kart", prijs: 110, icoon: "🏁", zet: { type: "kart" }, info: "Snelheid ★★★ · laag en supersnel" },
  { id: "auto-limo", cat: "auto", naam: "Limousine", prijs: 100, icoon: "🤵", zet: { type: "limo", lak: "zwart" }, info: "Snelheid ★★☆ · extra lang en chic" },
  { id: "auto-pickup", cat: "auto", naam: "Pick-up truck", prijs: 70, icoon: "🛻", zet: { type: "pickup" }, info: "Snelheid ★★☆ · stoer en hoog" },
  { id: "auto-ijs", cat: "auto", naam: "IJscowagen", prijs: 90, icoon: "🍦", zet: { type: "ijs", lak: "roze" }, info: "Snelheid ★☆☆ · met een reuzenijsje op het dak" },
  { id: "auto-fiets", cat: "auto", naam: "Fiets", prijs: 15, icoon: "🚲", zet: { type: "fiets" }, info: "Snelheid ★☆☆ · lekker trappen, met een mandje voorop" },
  { id: "auto-taxi", cat: "auto", naam: "Taxi", prijs: 60, icoon: "🚕", zet: { type: "taxi", lak: "goud" }, info: "Snelheid ★★☆ · met TAXI-bord op het dak" },
  { id: "auto-cabrio", cat: "auto", naam: "Cabrio", prijs: 120, icoon: "🏎️", zet: { type: "cabrio" }, info: "Snelheid ★★★ · zonder dak, wind door je haren" },
  { id: "auto-ambu", cat: "auto", naam: "Ambulance", prijs: 90, icoon: "🚑", zet: { type: "ambu", lak: "wit" }, info: "Snelheid ★★☆ · met zwaailicht" },
  { id: "auto-brandweer", cat: "auto", naam: "Brandweerauto", prijs: 110, icoon: "🚒", zet: { type: "brandweer", lak: "rood" }, info: "Snelheid ★☆☆ · met ladder en zwaailicht" },
  { id: "auto-truck", cat: "auto", naam: "Vrachtwagen", prijs: 80, icoon: "🚚", zet: { type: "truck" }, info: "Snelheid ★☆☆ · met grote laadbak" },
  { id: "auto-bus", cat: "auto", naam: "Stadsbus", prijs: 80, icoon: "🚌", zet: { type: "bus" }, info: "Snelheid ★☆☆ · reuzegroot!" },

  { id: "lak-wit", cat: "lak", naam: "Wit", prijs: 0, kleur: "#e8e8e8", zet: { lak: "wit" } },
  { id: "lak-zwart", cat: "lak", naam: "Glanzend zwart", prijs: 15, kleur: "#15161a", zet: { lak: "zwart" } },
  { id: "lak-rood", cat: "lak", naam: "Racerood", prijs: 15, kleur: "#d0201b", zet: { lak: "rood" } },
  { id: "lak-oranje", cat: "lak", naam: "Oranje", prijs: 15, kleur: "#ff7a00", zet: { lak: "oranje" } },
  { id: "lak-groen", cat: "lak", naam: "GTA-groen", prijs: 15, kleur: "#2fa84f", zet: { lak: "groen" } },
  { id: "lak-roze", cat: "lak", naam: "Roze", prijs: 20, kleur: "#E924D5", zet: { lak: "roze" } },
  { id: "lak-cyaan", cat: "lak", naam: "Neon-blauw", prijs: 20, kleur: "#45EDFF", zet: { lak: "cyaan" } },
  { id: "lak-paars", cat: "lak", naam: "Paars", prijs: 20, kleur: "#7b2ff7", zet: { lak: "paars" } },
  { id: "lak-mat", cat: "lak", naam: "Mat zwart", prijs: 30, kleur: "#26282c", zet: { lak: "mat" } },
  { id: "lak-goud", cat: "lak", naam: "Goud", prijs: 50, kleur: "#F5C542", zet: { lak: "goud" } },
  { id: "lak-chroom", cat: "lak", naam: "Spiegel-chroom", prijs: 80, kleur: "linear-gradient(135deg,#fff,#9aa3ab,#fff)", zet: { lak: "chroom" } },

  { id: "velg-chroom", cat: "wiel", naam: "Chroom velgen", prijs: 0, icoon: "⚪", zet: { velg: "chroom" } },
  { id: "velg-zwart", cat: "wiel", naam: "Zwarte velgen", prijs: 15, icoon: "⚫", zet: { velg: "zwart" } },
  { id: "velg-goud", cat: "wiel", naam: "Gouden velgen", prijs: 35, icoon: "🟡", zet: { velg: "goud" } },
  { id: "velg-roze", cat: "wiel", naam: "Neon-roze velgen", prijs: 30, icoon: "🩷", zet: { velg: "roze" }, info: "Ze gloeien in het donker" },
  { id: "velg-blauw", cat: "wiel", naam: "Neon-blauwe velgen", prijs: 30, icoon: "🔵", zet: { velg: "blauw" }, info: "Ze gloeien in het donker" },
  { id: "band-normaal", cat: "wiel", naam: "Normale banden", prijs: 0, icoon: "🛞", zet: { banden: "normaal" } },
  { id: "band-groot", cat: "wiel", naam: "Grote banden", prijs: 45, icoon: "🛻", zet: { banden: "groot" }, info: "Grote stoere wielen, auto hoger" },
  { id: "band-monster", cat: "wiel", naam: "Monstertruck-wielen", prijs: 90, icoon: "🚜", zet: { banden: "monster" }, info: "Gigantische wielen: maak van elke auto een monstertruck!" },

  { id: "spoiler-geen", cat: "spoiler", naam: "Geen spoiler", prijs: 0, icoon: "➖", zet: { spoiler: "geen" } },
  { id: "spoiler-klein", cat: "spoiler", naam: "Kleine spoiler", prijs: 20, icoon: "🪽", zet: { spoiler: "klein" } },
  { id: "spoiler-gt", cat: "spoiler", naam: "GT-racevleugel", prijs: 50, icoon: "🏁", zet: { spoiler: "gt" }, info: "Grote vleugel op hoge pootjes" },

  { id: "sticker-geen", cat: "sticker", naam: "Geen stickers", prijs: 0, icoon: "➖", zet: { sticker: "geen" } },
  { id: "sticker-strepen", cat: "sticker", naam: "Racestrepen", prijs: 15, icoon: "🏁", zet: { sticker: "strepen" } },
  { id: "sticker-nummer", cat: "sticker", naam: "Racenummer 1", prijs: 20, icoon: "1️⃣", zet: { sticker: "nummer" } },
  { id: "sticker-bliksem", cat: "sticker", naam: "Bliksem", prijs: 30, icoon: "⚡", zet: { sticker: "bliksem" } },
  { id: "sticker-vlammen", cat: "sticker", naam: "Vlammen", prijs: 35, icoon: "🔥", zet: { sticker: "vlammen" } },

  { id: "neon-geen", cat: "neon", naam: "Geen neon", prijs: 0, icoon: "➖", zet: { neon: "" } },
  { id: "neon-roze", cat: "neon", naam: "Roze neon", prijs: 35, kleur: "#ff2bd6", zet: { neon: "roze" }, info: "Licht onder je auto" },
  { id: "neon-blauw", cat: "neon", naam: "Blauw neon", prijs: 35, kleur: "#2bf0ff", zet: { neon: "blauw" }, info: "Licht onder je auto" },
  { id: "neon-groen", cat: "neon", naam: "Groen neon", prijs: 35, kleur: "#39ff6a", zet: { neon: "groen" }, info: "Licht onder je auto" },
  { id: "neon-regenboog", cat: "neon", naam: "Regenboog-neon", prijs: 75, kleur: "linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f)", zet: { neon: "regenboog" }, info: "Wisselt steeds van kleur" },

  { id: "extra-zwaai", cat: "extra", naam: "Zwaailicht op het dak", prijs: 30, icoon: "🚨", aan: "zwaai" },
  { id: "extra-uitlaat", cat: "extra", naam: "Race-uitlaat met vlammen", prijs: 40, icoon: "💨", aan: "uitlaat", info: "Stoerder motorgeluid + vlammen bij gas" },
  { id: "extra-nitro", cat: "extra", naam: "Nitro", prijs: 90, icoon: "🔥", aan: "nitro", info: "Druk op Shift (of 🔥) voor een turbo-boost" },

  { id: "tuning-turbo", cat: "tuning", naam: "Turbo", prijs: 70, icoon: "🌀", aan: "turbo", info: "+15% topsnelheid en een luchthapper op je motorkap" },
  { id: "tuning-booster", cat: "tuning", naam: "Booster", prijs: 90, icoon: "🚀", aan: "booster", info: "Supernitro: harder, langer en sneller weer opgeladen (Shift of 🔥)" },
  { id: "tuning-pakket", cat: "tuning", naam: "Compleet tuningpakket", prijs: 220, icoon: "🏁", zet: { turbo: true, booster: true, nitro: true, uitlaat: true, spoiler: "gt", sticker: "strepen" }, ook: ["tuning-turbo", "tuning-booster", "extra-nitro", "extra-uitlaat", "spoiler-gt", "sticker-strepen"], info: "Turbo + booster + nitro + race-uitlaat + GT-vleugel + racestrepen (goedkoper dan los!)" },

  { id: "motor-auto", cat: "motor", naam: "Past bij je auto", prijs: 0, icoon: "🚗", zet: { motor: "auto" }, info: "Het geluid hoort bij je auto" },
  { id: "motor-v8", cat: "motor", naam: "Brullende V8", prijs: 30, icoon: "🦁", zet: { motor: "v8" }, info: "Diep en heel hard" },
  { id: "motor-race", cat: "motor", naam: "Raceauto", prijs: 35, icoon: "🏎️", zet: { motor: "race" }, info: "Hoog en gierend, zoals in de Formule 1" },
  { id: "motor-truck", cat: "motor", naam: "Monstertruck", prijs: 30, icoon: "🛻", zet: { motor: "truck" }, info: "Zwaar gerommel" },
  { id: "motor-elektrisch", cat: "motor", naam: "Elektrisch", prijs: 25, icoon: "⚡", zet: { motor: "elektrisch" }, info: "Zacht gezoem, zoals een Tesla" },
  { id: "motor-brommer", cat: "motor", naam: "Brommer", prijs: 15, icoon: "🛵", zet: { motor: "brommer" }, info: "Grappig hoog geknetter" },
  { id: "toeter-normaal", cat: "toeter", naam: "Gewone toeter", prijs: 0, icoon: "📯", zet: { toeter: "normaal" } },
  { id: "toeter-eend", cat: "toeter", naam: "Eendentoeter", prijs: 10, icoon: "🦆", zet: { toeter: "eend" } },
  { id: "toeter-cucaracha", cat: "toeter", naam: "La Cucaracha", prijs: 20, icoon: "🎺", zet: { toeter: "cucaracha" } },
  { id: "toeter-trein", cat: "toeter", naam: "Treintoeter", prijs: 25, icoon: "🚂", zet: { toeter: "trein" } },
  { id: "toeter-fanfare", cat: "toeter", naam: "Fanfare", prijs: 25, icoon: "🎉", zet: { toeter: "fanfare" } },

  { id: "radio-pi", cat: "radio", naam: "Pi FM (beats)", prijs: 0, icoon: "📻", zet: { radio: "pi" } },
  { id: "radio-rock", cat: "radio", naam: "Rock FM", prijs: 20, icoon: "🎸", zet: { radio: "rock" } },
  { id: "radio-chill", cat: "radio", naam: "Chill FM", prijs: 20, icoon: "🌴", zet: { radio: "chill" } },
  { id: "radio-retro", cat: "radio", naam: "8-bit FM", prijs: 20, icoon: "👾", zet: { radio: "retro" } }
];
const POLITIE_WINKEL = [
  { id: "spuit", naam: "Spuit & Wis: alle sterren weg", prijs: 25, icoon: "🎨" },
  { id: "ster", naam: "Wis 1 Wanted-ster", prijs: 10, icoon: "🚔" }
];
let winkelCat = "auto";

function autoVan() {
  if (!S.auto) {
    S.auto = Object.assign({}, AUTO_START);
    const g = S.game.gekocht;                                  // oude aankopen (eerdere versie) overnemen
    if (g.includes("sport")) { g.push("auto-sport"); S.auto.type = "sport"; }
    if (g.includes("zwaai")) { g.push("extra-zwaai"); S.auto.zwaai = true; }
    const oud = { "k-roze": "roze", "k-cyaan": "cyaan", "k-goud": "goud" };
    Object.keys(oud).forEach(k => { if (g.includes(k)) g.push("lak-" + oud[k]); });
    const kl = { "#E924D5": "roze", "#45EDFF": "cyaan", "#F5C542": "goud" }[S.kleur]; if (kl) S.auto.lak = kl;
  }
  S.auto = Object.assign({}, AUTO_START, S.auto);
  return S.auto;
}
const heeft = w => w.prijs === 0 || S.game.gekocht.includes(w.id);
const inGebruik = w => { const a = autoVan(); return w.aan ? !!a[w.aan] : Object.keys(w.zet).every(k => a[k] === w.zet[k]); };

function openGarage() { tekenGarage(); openModal("modalGarage"); }
function tekenGarage() {
  autoVan();
  $("garageMunten").textContent = S.game.munten + " 🪙";
  const tabs = (S.wanted > 0 ? [{ id: "politie", naam: "🚔 Wanted wissen" }] : []).concat(WINKEL_CATS);
  if (!tabs.some(t => t.id === winkelCat)) winkelCat = "auto";
  $("garageTabs").innerHTML = tabs.map(t => `<button type="button" class="wcat ${t.id === winkelCat ? "actief" : ""} ${t.id === "politie" ? "rood" : ""}" onclick="kiesWinkelCat('${t.id}')">${esc(t.naam)}</button>`).join("");
  if (winkelCat === "politie") {
    $("garageLijst").innerHTML = POLITIE_WINKEL.map(g => {
      const kan = S.wanted > 0 && S.game.munten >= g.prijs;
      return `<div class="shop-card"><div class="shop-icoon">${g.icoon}</div><strong>${esc(g.naam)}</strong><div class="klein">Nu: ${S.wanted} ${S.wanted === 1 ? "ster" : "sterren"}</div>
        <button class="btn-cyaan" ${kan ? "" : "disabled"} onclick="koopPolitie('${g.id}')">Koop · ${g.prijs} 🪙</button></div>`;
    }).join("");
    return;
  }
  $("garageLijst").innerHTML = WINKEL.filter(w => w.cat === winkelCat).map(w => {
    const bezit = heeft(w), actief = inGebruik(w), kan = S.game.munten >= w.prijs;
    let knop;
    if (w.aan && bezit) knop = `<button class="${actief ? "btn-sec" : "btn-cyaan"}" onclick="koop('${w.id}')">${actief ? "Zet uit" : "Zet aan"}</button>`;
    else if (bezit) knop = `<button class="btn-sec" ${actief ? "disabled" : ""} onclick="koop('${w.id}')">${actief ? "✓ In gebruik" : "Gebruik"}</button>`;
    else knop = `<button class="btn-cyaan" ${kan ? "" : "disabled"} onclick="koop('${w.id}')">Koop · ${w.prijs} 🪙</button>`;
    const plaatje = w.kleur ? `<div class="shop-kleur" style="background:${w.kleur}"></div>` : `<div class="shop-icoon">${w.icoon || "⭐"}</div>`;
    return `<div class="shop-card ${actief ? "bezit" : ""}">${plaatje}<strong>${esc(w.naam)}</strong>${w.info ? `<div class="klein">${esc(w.info)}</div>` : ""}${knop}${!bezit && !kan ? `<div class="klein">Nog ${w.prijs - S.game.munten} 🪙 nodig</div>` : ""}</div>`;
  }).join("");
}
function kiesWinkelCat(c) { winkelCat = c; tekenGarage(); }
function koop(id) {
  const w = WINKEL.find(x => x.id === id); if (!w) return;
  const a = autoVan();
  if (!heeft(w)) {
    if (S.game.munten < w.prijs) return;
    S.game.munten -= w.prijs; S.game.gekocht.push(w.id);
    if (window.Stad && Stad.toast) Stad.toast(`🛒 Gekocht: ${w.naam}!`);
    if (w.aan) a[w.aan] = true; else Object.assign(a, w.zet);
    (w.ook || []).forEach(id => { if (!S.game.gekocht.includes(id)) S.game.gekocht.push(id); });
  } else if (w.aan) a[w.aan] = !a[w.aan];
  else Object.assign(a, w.zet);
  if (w.cat === "lak") S.kleur = w.kleur && w.kleur[0] === "#" ? w.kleur : "#dfe6ee";
  S.game.badges.pimp = true;
  updateHud(); tekenGarage(); bewaar();
  if (window.Stad) Stad.autoBijwerken(false);
  if (w.cat === "toeter" && window.Stad && Stad.toeter) Stad.toeter();
}
function koopPolitie(id) {
  const g = POLITIE_WINKEL.find(x => x.id === id); if (!g || S.wanted <= 0 || S.game.munten < g.prijs) return;
  S.game.munten -= g.prijs; S.wanted = id === "spuit" ? 0 : S.wanted - 1; Stad.zetWanted(S.wanted);
  updateHud(); tekenGarage(); bewaar(); Stad.autoBijwerken();
}
function bekijkAuto() { sluitModal("modalGarage"); if (window.Stad) Stad.autoBijwerken(true); }
