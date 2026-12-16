/* =============================================================
   🏠 MIJN HUIS — koop je eigen huis (eerst een rekenvraag goed)
   en richt het in met je munten. Bed = slapen voor energie,
   koelkast = een snack. Alles wordt bewaard in S.huis.
   Gebruikt globals uit gta.js: S, $, esc, updateHud, bewaar, openModal, sluitModal.
   ============================================================= */
"use strict";
(function () {
  const HUIS_PRIJS = 100;
  const MEUBELS = [
    { id: "bank", naam: "Bank", prijs: 20, icoon: "🛋️", x: 150, y: 262, s: 92 },
    { id: "tv", naam: "Grote tv", prijs: 30, icoon: "📺", x: 300, y: 150, s: 84 },
    { id: "game", naam: "Gameconsole", prijs: 35, icoon: "🎮", x: 300, y: 228, s: 40 },
    { id: "bed", naam: "Bed", prijs: 25, icoon: "🛏️", x: 470, y: 268, s: 96, info: "Slapen = +50% energie (1× per 3 min)" },
    { id: "plant", naam: "Plant", prijs: 8, icoon: "🪴", x: 40, y: 262, s: 64 },
    { id: "lamp", naam: "Staande lamp", prijs: 10, icoon: "💡", x: 232, y: 188, s: 44 },
    { id: "aquarium", naam: "Aquarium", prijs: 40, icoon: "🐠", x: 395, y: 196, s: 46 },
    { id: "koelkast", naam: "Koelkast", prijs: 20, icoon: "🧊", x: 575, y: 196, s: 66, info: "Snack pakken = +20% energie (1× per 2 min)" },
    { id: "poster", naam: "Poster", prijs: 6, icoon: "🖼️", x: 120, y: 110, s: 52 },
    { id: "kerstboom", naam: "Kerstboom", prijs: 15, icoon: "🎄", x: 40, y: 190, s: 70 },
    { id: "disco", naam: "Discobal", prijs: 25, icoon: "🪩", x: 300, y: 48, s: 40 },
    { id: "kat", naam: "Huiskat", prijs: 30, icoon: "🐈", x: 225, y: 308, s: 40 },
    { id: "hond", naam: "Huishond", prijs: 30, icoon: "🐕", x: 370, y: 312, s: 42 },
    { id: "trofee", naam: "Gouden beker", prijs: 50, icoon: "🏆", x: 470, y: 104, s: 40 }
  ];
  const MUREN = [["Zandkleur", "#e9e4da", 0], ["Lichtblauw", "#a9cdee", 5], ["Roze", "#f3b6da", 5], ["Mintgroen", "#a9dcb0", 5], ["Paars", "#c3b0e3", 5], ["Nachtzwart", "#2a2a30", 8], ["GTW-goud", "#f0c86a", 10]];
  const css = document.createElement("style");
  css.textContent = `
  #modalHuis .modal{max-width:960px;color:#eee;border:2px solid #ff7a00;border-radius:6px;padding:0;overflow:auto;max-height:92vh;background:#111}
  .huis-kop{display:flex;gap:14px;align-items:center;padding:14px 18px;border-bottom:1px solid #333;background:linear-gradient(135deg,#3a1f0f,#1b1b2e)}
  .huis-kop h3{margin:0;font-family:'Anton','Oswald',sans-serif;font-weight:400;letter-spacing:1px;font-size:1.6rem;color:#ff9a3c}
  .huis-kamer{padding:12px 18px 0}.huis-kamer svg{width:100%;height:auto;border-radius:8px;display:block;box-shadow:0 4px 18px #0008}
  .huis-acties{display:flex;gap:8px;flex-wrap:wrap;padding:10px 18px}
  .huis-acties button{width:auto}
  .huis-winkel{padding:6px 18px 18px}
  .huis-winkel h4{margin:12px 0 6px;color:#C27BEA;font-size:.95rem}
  `;
  document.head.appendChild(css);
  const bg = document.createElement("div"); bg.className = "modal-bg"; bg.id = "modalHuis";
  bg.innerHTML = `<div class="modal"><div id="huisInhoud"></div></div>`; document.body.appendChild(bg);
  bg.addEventListener("click", e => { if (e.target === bg) sluitModal("modalHuis"); });

  function huis() { if (!S.huis) S.huis = { gekocht: false, meubels: [], muur: "#e9e4da", muren: ["#e9e4da"], slaap: 0, snack: 0 }; return S.huis; }
  const toast = t => { if (window.Stad && Stad.toast) Stad.toast(t); };
  function kamerSvg() {
    const h = huis(), m = MEUBELS.filter(x => h.meubels.includes(x.id));
    const donker = h.muur === "#2a2a30";
    return `<svg viewBox="0 0 640 340" aria-label="jouw kamer">
      <rect width="640" height="230" fill="${h.muur}"/>
      <rect y="0" width="640" height="14" fill="#0002"/>
      <rect x="250" y="36" width="140" height="0" fill="none"/>
      <g transform="translate(470 34)"><rect width="120" height="90" rx="4" fill="${donker ? "#0b1633" : "#bfe6ff"}" stroke="#fff" stroke-width="6"/><line x1="60" y1="0" x2="60" y2="90" stroke="#fff" stroke-width="4"/>${donker ? '<circle cx="30" cy="28" r="10" fill="#fff6c0"/>' : '<circle cx="90" cy="26" r="13" fill="#ffd23f"/>'}</g>
      <polygon points="0,230 640,230 640,340 0,340" fill="#a0703f"/>
      ${Array.from({ length: 9 }, (_, i) => `<line x1="${i * 80}" y1="230" x2="${i * 80 - 40}" y2="340" stroke="#7d5530" stroke-width="2"/>`).join("")}
      <ellipse cx="320" cy="300" rx="160" ry="24" fill="#c0392b" opacity=".55"/>
      ${h.meubels.includes("disco") ? '<g opacity=".35">' + Array.from({ length: 14 }, (_, i) => `<circle cx="${(i * 97) % 640}" cy="${40 + (i * 53) % 260}" r="6" fill="${["#ff2bd6", "#2bf0ff", "#F0C000"][i % 3]}"/>`).join("") + "</g>" : ""}
      ${m.map(x => `<text x="${x.x}" y="${x.y}" font-size="${x.s}" text-anchor="middle" dominant-baseline="middle">${x.icoon}</text>`).join("")}
      ${!m.length ? '<text x="320" y="150" font-size="22" fill="#0008" text-anchor="middle" font-family="Oswald,sans-serif">Je kamer is nog leeg. Koop hieronder meubels!</text>' : ""}
    </svg>`;
  }
  function teken() {
    const h = huis(), nu = Date.now();
    if (!h.gekocht) {
      $("huisInhoud").innerHTML = `<div class="huis-kop"><div style="flex:1"><h3>🏠 Dit huis staat te koop!</h3><p style="margin:4px 0 0;color:#ccc">Een eigen villa met tuin en zwembad. Richt hem daarna helemaal zelf in.</p></div>
        <div style="text-align:right"><b style="color:#F0C000;font-size:1.3rem">${S.game.munten} 🪙</b><br><button type="button" class="btn-sec" style="width:auto;margin-top:6px" id="huisUit">🚪 Naar buiten</button></div></div>
        <div class="huis-acties" style="padding:20px 18px"><button type="button" class="btn-primary" id="huisKoop" ${S.game.munten >= HUIS_PRIJS ? "" : "disabled"}>🔑 Koop het huis · ${HUIS_PRIJS} 🪙</button>
        ${S.game.munten >= HUIS_PRIJS ? "" : `<span class="klein">Je hebt nog ${HUIS_PRIJS - S.game.munten} 🪙 nodig. Verdien munten met goede antwoorden!</span>`}</div>
        <p class="klein" style="padding:0 18px 18px">🧮 Om het huis te kopen maak je eerst een rekenvraag. Goed = de sleutel is van jou!</p>`;
      $("huisUit").onclick = () => sluitModal("modalHuis");
      $("huisKoop").onclick = koopHuis; return;
    }
    const slaapKlaar = nu - (h.slaap || 0) > 180000, snackKlaar = nu - (h.snack || 0) > 120000;
    $("huisInhoud").innerHTML = `<div class="huis-kop"><div style="flex:1"><h3>🏠 Mijn huis</h3><p style="margin:4px 0 0;color:#ccc">Welkom thuis, ${esc((S.naam || "").split(" ")[0])}! Kies meubels en een muurkleur.</p></div>
      <div style="text-align:right"><b style="color:#F0C000;font-size:1.3rem">${S.game.munten} 🪙</b><br><button type="button" class="btn-primary" style="width:auto;margin-top:6px" id="huisUit">🚪 Naar buiten</button></div></div>
      <div class="huis-kamer">${kamerSvg()}</div>
      <div class="huis-acties">
        ${h.meubels.includes("bed") ? `<button type="button" class="btn-cyaan" id="huisSlaap" ${slaapKlaar ? "" : "disabled"}>😴 Slapen (+50% energie)${slaapKlaar ? "" : " · nog " + Math.ceil((180000 - (nu - h.slaap)) / 60000) + " min"}</button>` : ""}
        ${h.meubels.includes("koelkast") ? `<button type="button" class="btn-cyaan" id="huisSnack" ${snackKlaar ? "" : "disabled"}>🍕 Snack uit de koelkast (+20%)</button>` : ""}
      </div>
      <div class="huis-winkel"><h4>🛋️ Meubels en extra's</h4><div class="binnen-items">${MEUBELS.map(x => {
        const heeft = h.meubels.includes(x.id);
        const knop = heeft ? `<button class="btn-sec" data-weg="${x.id}">Weghalen</button>` : `<button class="btn-cyaan" ${S.game.munten >= x.prijs ? "" : "disabled"} data-koop="${x.id}">Kopen · ${x.prijs} 🪙</button>`;
        return `<div class="b-item ${heeft ? "aan" : ""}"><div class="ic">${x.icoon}</div><strong style="font-size:.85rem">${esc(x.naam)}</strong>${x.info ? `<div class="klein">${esc(x.info)}</div>` : ""}${knop}</div>`;
      }).join("")}</div>
      <h4>🎨 Muurkleur</h4><div class="binnen-items">${MUREN.map(([n, k, p]) => {
        const heeft = p === 0 || (h.muren || []).includes(k), aan = h.muur === k;
        return `<div class="b-item ${aan ? "aan" : ""}"><div class="kl" style="background:${k}"></div><strong style="font-size:.85rem">${esc(n)}</strong>${aan ? `<button class="btn-sec" disabled>✓ Op de muur</button>` : heeft ? `<button class="btn-sec" data-muur="${k}">Verven</button>` : `<button class="btn-cyaan" ${S.game.munten >= p ? "" : "disabled"} data-muur="${k}" data-prijs="${p}">Verf · ${p} 🪙</button>`}</div>`;
      }).join("")}</div></div>`;
    $("huisUit").onclick = () => sluitModal("modalHuis");
    const sl = $("huisSlaap"); if (sl) sl.onclick = () => { h.slaap = Date.now(); if (window.Spel) Spel.zetEnergie(Spel.energie() + 50); updateHud(); bewaar(); toast("😴 Zzz… lekker geslapen! +50% energie"); teken(); };
    const sn = $("huisSnack"); if (sn) sn.onclick = () => { h.snack = Date.now(); if (window.Spel) Spel.zetEnergie(Spel.energie() + 20); updateHud(); bewaar(); toast("🍕 Mmm! +20% energie"); teken(); };
    $("huisInhoud").querySelectorAll("[data-koop]").forEach(b => b.onclick = () => {
      const x = MEUBELS.find(m => m.id === b.dataset.koop); if (!x || S.game.munten < x.prijs) return;
      S.game.munten -= x.prijs; h.meubels.push(x.id); updateHud(); bewaar(); toast(`${x.icoon} ${x.naam} staat in je huis!`); teken();
    });
    $("huisInhoud").querySelectorAll("[data-weg]").forEach(b => b.onclick = () => { h.meubels = h.meubels.filter(i => i !== b.dataset.weg); h.weg = (h.weg || []).concat(b.dataset.weg); bewaar(); teken(); });
    $("huisInhoud").querySelectorAll("[data-muur]").forEach(b => b.onclick = () => {
      const k = b.dataset.muur, p = +(b.dataset.prijs || 0);
      if (p) { if (S.game.munten < p) return; S.game.munten -= p; h.muren = (h.muren || []).concat(k); }
      h.muur = k; updateHud(); bewaar(); teken();
    });
  }
  function koopHuis() {
    if (S.game.munten < HUIS_PRIJS) return;
    sluitModal("modalHuis");
    if (window.Spel && Spel.tanken) Spel.tanken("aankoop", { klaar: () => {
      const h = huis(); if (!h.gekocht && S.game.munten >= HUIS_PRIJS) { S.game.munten -= HUIS_PRIJS; h.gekocht = true; }
      updateHud(); bewaar(); toast("🔑 Gefeliciteerd! Dit huis is van jou.");
      window.openHuis();
    } });
  }
  window.openHuis = function () { if (!S) return; huis(); teken(); openModal("modalHuis"); };
})();
