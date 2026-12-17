/* =============================================================
   WINKELS IN DE STAD — stap uit je auto en loop naar binnen
   👕 Kledingwinkel · 💈 Kapper · 🍔 Snackbar · 🛒 Supermarkt · ⛽ Tankshop (🕹️ Arcadehal = mini-games)
   Kleding en kapsels kopen: eerst een rekenvraag goed, dan betaal je met munten.
   Gebruikt globals uit gta.js: S, $, esc, updateHud, bewaar, openModal, sluitModal.
   ============================================================= */
"use strict";
(function () {
  const PERSOON_START = { huisdier: null, dierKleur: 0x8a5a2b, shirtKleur: 0x2f5d8a, broekKleur: 0x1f3b63, schoenKleur: 0xf2f2f2, haarKleur: 0x3b2414, kapsel: "kort", hoofd: "", petKleur: 0xd0201b, bril: false, jas: "", huid: 0xe0ac69 };
  const hx = n => "#" + n.toString(16).padStart(6, "0");
  const WINKELS = {
    kleding: { titel: "👕 Kledingwinkel", achter: "linear-gradient(135deg,#3a0f3a,#1b1b2e)", tekst: "Nieuwe outfit? Kies, reken de som uit en betaal met je munten.", items: [
      ...[["Blauw shirt", 0x2f5d8a, 0], ["Rood shirt", 0xd0201b, 8], ["Zwart shirt", 0x161616, 8], ["Wit shirt", 0xf0f0f0, 8], ["Roze shirt", 0xE924D5, 10], ["Gouden shirt", 0xF5C542, 20], ["GTA-groen shirt", 0x2fa84f, 10]].map(([n, k, p]) => ({ id: "kl-shirt-" + k.toString(16), groep: "Shirts", naam: n, prijs: p, kleur: k, zet: { shirtKleur: k } })),
      { id: "kl-jas-geen", groep: "Jassen", naam: "Geen jas", prijs: 0, icoon: "➖", zet: { jas: "" } },
      { id: "kl-jas-hoodie", groep: "Jassen", naam: "Hoodie", prijs: 15, icoon: "🧥", zet: { jas: "hoodie" } },
      { id: "kl-jas-leer", groep: "Jassen", naam: "Leren jas", prijs: 25, icoon: "🧥", zet: { jas: "leer" } },
      ...[["Spijkerbroek", 0x1f3b63, 0], ["Zwarte broek", 0x151515, 8], ["Camouflage", 0x4b5320, 12], ["Witte broek", 0xe8e8e8, 10]].map(([n, k, p]) => ({ id: "kl-broek-" + k.toString(16), groep: "Broeken", naam: n, prijs: p, kleur: k, zet: { broekKleur: k } })),
      ...[["Witte sneakers", 0xf2f2f2, 0], ["Zwarte sneakers", 0x111111, 8], ["Rode sneakers", 0xd0201b, 10], ["Gouden sneakers", 0xF5C542, 18]].map(([n, k, p]) => ({ id: "kl-schoen-" + k.toString(16), groep: "Schoenen", naam: n, prijs: p, kleur: k, zet: { schoenKleur: k } })),
      { id: "kl-hoofd-geen", groep: "Petten en hoeden", naam: "Niets op je hoofd", prijs: 0, icoon: "➖", zet: { hoofd: "" } },
      { id: "kl-hoofd-pet", groep: "Petten en hoeden", naam: "Pet", prijs: 10, icoon: "🧢", zet: { hoofd: "pet" } },
      { id: "kl-hoofd-muts", groep: "Petten en hoeden", naam: "Muts", prijs: 10, icoon: "🧶", zet: { hoofd: "muts" } },
      { id: "kl-hoofd-cowboy", groep: "Petten en hoeden", naam: "Cowboyhoed", prijs: 18, icoon: "🤠", zet: { hoofd: "cowboy" } },
      { id: "kl-hoofd-kroon", groep: "Petten en hoeden", naam: "Gouden kroon", prijs: 40, icoon: "👑", zet: { hoofd: "kroon" } },
      ...[["Rode pet/muts", 0xd0201b, 0], ["Zwarte pet/muts", 0x151515, 5], ["Blauwe pet/muts", 0x2f5d8a, 5], ["Gele pet/muts", 0xF0C000, 5]].map(([n, k, p]) => ({ id: "kl-pk-" + k.toString(16), groep: "Kleur van je pet of hoed", naam: n, prijs: p, kleur: k, zet: { petKleur: k } })),
      { id: "kl-bril-uit", groep: "Zonnebril", naam: "Geen bril", prijs: 0, icoon: "➖", zet: { bril: false } },
      { id: "kl-bril", groep: "Zonnebril", naam: "Zonnebril", prijs: 12, icoon: "🕶️", zet: { bril: true } }
    ] },
    kapper: { titel: "💈 Kapper", achter: "linear-gradient(135deg,#0f2f3a,#1b1b2e)", tekst: "Even naar de kapper! Kies een kapsel en een kleur.", items: [
      ...[["Kort", "kort", 0, "💇"], ["Lang", "lang", 10, "💁"], ["Kuif", "kuif", 10, "🕺"], ["Krullen", "krullen", 12, "🌀"], ["Hanenkam", "hanenkam", 15, "🦚"], ["Kaal", "kaal", 5, "🥚"]].map(([n, k, p, i]) => ({ id: "kp-" + k, groep: "Kapsel", naam: n, prijs: p, icoon: i, zet: { kapsel: k } })),
      ...[["Bruin", 0x3b2414, 0], ["Zwart", 0x111111, 0], ["Blond", 0xe6c36a, 8], ["Rood", 0xb5401b, 8], ["Blauw", 0x2b6cff, 12], ["Roze", 0xff5fc8, 12], ["Groen", 0x2fd06f, 12], ["Wit", 0xf0f0f0, 10]].map(([n, k, p]) => ({ id: "kp-kl-" + k.toString(16), groep: "Haarkleur", naam: n, prijs: p, kleur: k, zet: { haarKleur: k } })),
      ...[[0xffdbac, "Licht"], [0xf1c27d, "Lichtbruin"], [0xe0ac69, "Midden"], [0xc68642, "Bruin"], [0x8d5524, "Donker"]].map(([k, n]) => ({ id: "kp-huid-" + k.toString(16), groep: "Huidskleur (gratis)", naam: n, prijs: 0, kleur: k, zet: { huid: k } }))
    ] },
    snack: { titel: "🍔 Snackbar", achter: "linear-gradient(135deg,#3a240f,#1b1b2e)", tekst: "Honger? Eten geeft je accu extra energie.", eten: true, items: [
      { id: "sn-patat", groep: "Menu", naam: "Patatje", prijs: 5, icoon: "🍟", energie: 30 },
      { id: "sn-burger", groep: "Menu", naam: "Burger", prijs: 8, icoon: "🍔", energie: 55 },
      { id: "sn-shake", groep: "Menu", naam: "Milkshake", prijs: 10, icoon: "🥤", energie: 100 }
    ] },
    super: { titel: "🛒 Supermarkt", achter: "linear-gradient(135deg,#0f3a1b,#1b1b2e)", tekst: "Doe je boodschappen! Alles wat je koopt, geeft je accu energie.", eten: true, items: [
      { id: "su-appel", groep: "Groente en fruit", naam: "Appels", prijs: 2, icoon: "🍎", energie: 12 },
      { id: "su-banaan", groep: "Groente en fruit", naam: "Bananen", prijs: 2, icoon: "🍌", energie: 12 },
      { id: "su-druif", groep: "Groente en fruit", naam: "Druiven", prijs: 3, icoon: "🍇", energie: 18 },
      { id: "su-brood", groep: "Brood en zuivel", naam: "Brood", prijs: 3, icoon: "🍞", energie: 20 },
      { id: "su-melk", groep: "Brood en zuivel", naam: "Melk", prijs: 3, icoon: "🥛", energie: 18 },
      { id: "su-kaas", groep: "Brood en zuivel", naam: "Kaas", prijs: 5, icoon: "🧀", energie: 30 },
      { id: "su-pizza", groep: "Diepvries en snoep", naam: "Diepvriespizza", prijs: 7, icoon: "🍕", energie: 45 },
      { id: "su-choco", groep: "Diepvries en snoep", naam: "Chocolade", prijs: 4, icoon: "🍫", energie: 25 },
      { id: "su-sport", groep: "Drinken", naam: "Sportdrank", prijs: 9, icoon: "🧃", energie: 70 }
    ] },
    dieren: { titel: "🐾 Dierenwinkel", achter: "linear-gradient(135deg,#0f3a1b,#2a1a0a)", tekst: "Kies een huisdier: het loopt (of vliegt) met je mee als je uitstapt. Geef het ook een naam!", items: [
      { id: "dier-geen", groep: "Huisdier", naam: "Geen huisdier", prijs: 0, icoon: "🚫", zet: { huisdier: null } },
      { id: "dier-hond", groep: "Huisdier", naam: "Hond", prijs: 40, icoon: "🐕", zet: { huisdier: "hond" } },
      { id: "dier-kat", groep: "Huisdier", naam: "Kat", prijs: 40, icoon: "🐈", zet: { huisdier: "kat" } },
      { id: "dier-konijn", groep: "Huisdier", naam: "Konijn", prijs: 30, icoon: "🐇", zet: { huisdier: "konijn" } },
      { id: "dier-papegaai", groep: "Huisdier", naam: "Papegaai (zit op je schouder)", prijs: 50, icoon: "🦜", zet: { huisdier: "papegaai" } },
      { id: "dier-pinguin", groep: "Huisdier", naam: "Pinguïn", prijs: 60, icoon: "🐧", zet: { huisdier: "pinguin" } },
      { id: "dier-pony", groep: "Huisdier", naam: "Eenhoorn-pony", prijs: 120, icoon: "🦄", zet: { huisdier: "pony" } },
      { id: "dier-draak", groep: "Huisdier", naam: "Mini-draak (vliegt mee)", prijs: 150, icoon: "🐉", zet: { huisdier: "draak" } },
      { id: "vacht-bruin", groep: "Vachtkleur", naam: "Bruin", prijs: 0, kleur: 0x8a5a2b, zet: { dierKleur: 0x8a5a2b } },
      { id: "vacht-zwart", groep: "Vachtkleur", naam: "Zwart", prijs: 5, kleur: 0x1a1a1a, zet: { dierKleur: 0x1a1a1a } },
      { id: "vacht-wit", groep: "Vachtkleur", naam: "Wit", prijs: 5, kleur: 0xf4f4f4, zet: { dierKleur: 0xf4f4f4 } },
      { id: "vacht-goud", groep: "Vachtkleur", naam: "Goudblond", prijs: 5, kleur: 0xe0a640, zet: { dierKleur: 0xe0a640 } },
      { id: "vacht-grijs", groep: "Vachtkleur", naam: "Grijs", prijs: 5, kleur: 0x8a8f98, zet: { dierKleur: 0x8a8f98 } },
      { id: "vacht-roze", groep: "Vachtkleur", naam: "Roze", prijs: 10, kleur: 0xff8fc8, zet: { dierKleur: 0xff8fc8 } }
    ] },
    burger: { titel: "🍔 Burger Baas", achter: "linear-gradient(135deg,#5a1a0a,#2a1a0a)", tekst: "Bestel je menu! Alles geeft je accu energie. (Ook met de auto via de drive-thru.)", eten: true, items: [
      { id: "bb-burger", groep: "Burgers", naam: "Burger", prijs: 5, icoon: "🍔", energie: 35 },
      { id: "bb-kip", groep: "Burgers", naam: "Kipburger", prijs: 5, icoon: "🐔", energie: 35 },
      { id: "bb-veggie", groep: "Burgers", naam: "Veggieburger", prijs: 5, icoon: "🥬", energie: 35 },
      { id: "bb-nuggets", groep: "Erbij", naam: "Kipnuggets", prijs: 4, icoon: "🍗", energie: 25 },
      { id: "bb-friet", groep: "Erbij", naam: "Friet", prijs: 3, icoon: "🍟", energie: 20 },
      { id: "bb-shake", groep: "Drinken en toetje", naam: "Milkshake", prijs: 4, icoon: "🥤", energie: 25 },
      { id: "bb-ijs", groep: "Drinken en toetje", naam: "IJsje", prijs: 2, icoon: "🍦", energie: 12 },
      { id: "bb-menu", groep: "Menu", naam: "Baas-menu (burger + friet + drinken)", prijs: 10, icoon: "🍱", energie: 100 }
    ] },
    tankshop: { titel: "⛽ Tankstation-shop", achter: "linear-gradient(135deg,#3a330f,#1b1b2e)", tekst: "Even een snack onderweg? Wil je tanken: rijd met je auto onder het dak.", eten: true, items: [
      { id: "ts-knak", groep: "Onderweg", naam: "Broodje knakworst", prijs: 4, icoon: "🌭", energie: 25 },
      { id: "ts-donut", groep: "Onderweg", naam: "Donut", prijs: 3, icoon: "🍩", energie: 18 },
      { id: "ts-chips", groep: "Onderweg", naam: "Chips", prijs: 3, icoon: "🥔", energie: 18 },
      { id: "ts-sap", groep: "Onderweg", naam: "Sapje", prijs: 2, icoon: "🧃", energie: 12 }
    ] }
  };
  const css = document.createElement("style");
  css.textContent = `
  #modalBinnen .modal{max-width:900px;color:#eee;border:2px solid #F0C000;border-radius:6px;padding:0;overflow:auto;max-height:92vh}
  .binnen-kop{display:flex;gap:16px;align-items:center;padding:16px 18px;border-bottom:1px solid #333}
  .binnen-kop h3{margin:0;font-family:'Anton','Oswald',sans-serif;font-weight:400;letter-spacing:1px;font-size:1.6rem;color:#F0C000}
  .binnen-kop p{margin:4px 0 0;color:#ccc}
  .binnen-body{display:grid;grid-template-columns:170px 1fr;gap:16px;padding:16px 18px}
  @media (max-width:640px){.binnen-body{grid-template-columns:1fr}}
  .pop-voorbeeld{background:#0006;border-radius:8px;padding:10px;text-align:center;position:sticky;top:0}
  .binnen-groep h4{margin:12px 0 6px;color:#C27BEA;font-size:.95rem}
  .binnen-items{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
  .b-item{background:#16161a;border:1px solid #3a3a42;border-radius:6px;padding:8px;text-align:center;display:flex;flex-direction:column;gap:5px;align-items:center}
  .b-item.aan{box-shadow:inset 0 0 0 2px #72CC72}
  .b-item .ic{font-size:1.7rem;line-height:1.2}.b-item .kl{width:34px;height:34px;border-radius:50%;border:3px solid #fff3}
  .b-item button{width:100%;padding:6px;font-size:.82rem}
  `;
  document.head.appendChild(css);
  const bg = document.createElement("div"); bg.className = "modal-bg"; bg.id = "modalBinnen";
  bg.innerHTML = `<div class="modal"><div id="binnenInhoud"></div></div>`; document.body.appendChild(bg);
  let winkel = null;

  function persoon() { if (!S.persoon) S.persoon = Object.assign({}, PERSOON_START); return S.persoon = Object.assign({}, PERSOON_START, S.persoon); }
  const heeft = w => w.prijs === 0 || S.game.gekocht.includes(w.id);
  const aan = w => w.zet && Object.keys(w.zet).every(k => persoon()[k] === w.zet[k]);
  function popSvg() {
    const p = persoon(), h = hx(p.haarKleur), sh = hx(p.shirtKleur), br = hx(p.broekKleur), sc = hx(p.schoenKleur), hu = hx(p.huid), pk = hx(p.petKleur);
    let haar = "";
    if (p.kapsel !== "kaal") haar += `<path d="M58 44 Q80 14 102 44 Z" fill="${h}"/>`;
    if (p.kapsel === "lang") haar += `<rect x="58" y="42" width="44" height="34" rx="8" fill="${h}" opacity=".95"/>`;
    if (p.kapsel === "kuif") haar += `<ellipse cx="88" cy="24" rx="14" ry="7" fill="${h}"/>`;
    if (p.kapsel === "krullen") for (let i = 0; i < 7; i++) haar += `<circle cx="${60 + i * 6.7}" cy="${28 + (i % 2) * 5}" r="7" fill="${h}"/>`;
    if (p.kapsel === "hanenkam") haar += `<rect x="76" y="10" width="8" height="22" rx="3" fill="${h}"/>`;
    let hoofd = "";
    if (p.hoofd === "pet") hoofd = `<path d="M57 38 Q80 12 103 38 Z" fill="${pk}"/><rect x="80" y="34" width="34" height="6" rx="3" fill="${pk}"/>`;
    if (p.hoofd === "muts") hoofd = `<path d="M56 42 Q80 6 104 42 Z" fill="${pk}"/><circle cx="80" cy="12" r="6" fill="#fff"/>`;
    if (p.hoofd === "cowboy") hoofd = `<ellipse cx="80" cy="34" rx="38" ry="6" fill="${pk}"/><rect x="64" y="14" width="32" height="22" rx="6" fill="${pk}"/>`;
    if (p.hoofd === "kroon") hoofd = `<path d="M62 32 L66 14 L74 26 L80 10 L86 26 L94 14 L98 32 Z" fill="#F5C542" stroke="#a07a00"/>`;
    const bril = p.bril ? `<rect x="64" y="46" width="32" height="8" rx="3" fill="#111"/>` : "";
    const jas = p.jas === "leer" ? `<rect x="54" y="74" width="52" height="58" rx="10" fill="#1a1a1a" opacity=".9"/><rect x="74" y="74" width="12" height="58" fill="${sh}"/>` : p.jas === "hoodie" ? `<path d="M58 76 Q80 62 102 76" stroke="${sh}" stroke-width="8" fill="none"/>` : "";
    return `<svg viewBox="0 0 160 220" width="150" height="206" aria-label="jouw poppetje">
      <ellipse cx="80" cy="212" rx="40" ry="6" fill="#0008"/>
      <rect x="64" y="128" width="14" height="70" rx="5" fill="${br}"/><rect x="82" y="128" width="14" height="70" rx="5" fill="${br}"/>
      <rect x="58" y="194" width="22" height="10" rx="5" fill="${sc}"/><rect x="80" y="194" width="22" height="10" rx="5" fill="${sc}"/>
      <rect x="56" y="74" width="48" height="60" rx="12" fill="${sh}"/>${jas}
      <rect x="42" y="78" width="12" height="48" rx="6" fill="${sh}"/><rect x="106" y="78" width="12" height="48" rx="6" fill="${sh}"/>
      <circle cx="48" cy="130" r="7" fill="${hu}"/><circle cx="112" cy="130" r="7" fill="${hu}"/>
      <rect x="74" y="64" width="12" height="12" fill="${hu}"/>
      <circle cx="80" cy="48" r="22" fill="${hu}"/>${haar}
      <circle cx="73" cy="49" r="2.6" fill="#222"/><circle cx="87" cy="49" r="2.6" fill="#222"/><path d="M73 58 Q80 63 87 58" stroke="#222" stroke-width="2" fill="none"/>
      ${bril}${hoofd}</svg>`;
  }
  window.popSvg = popSvg;
  function teken() {
    const W = WINKELS[winkel];
    const groepen = [...new Set(W.items.map(i => i.groep))];
    $("binnenInhoud").innerHTML = `
      <div class="binnen-kop" style="background:${W.achter}"><div style="flex:1"><h3>${W.titel}</h3><p>${esc(W.tekst)}</p></div>
        <div style="text-align:right"><b style="color:#F0C000;font-size:1.3rem">${S.game.munten} 🪙</b><br><button type="button" class="btn-primary" style="width:auto;margin-top:6px" id="binnenUit">🚪 Naar buiten</button></div></div>
      <div class="binnen-body"><div class="pop-voorbeeld">${popSvg()}<div class="klein">Zo zie jij eruit</div></div>
        <div>${groepen.map(g => `<div class="binnen-groep"><h4>${esc(g)}</h4><div class="binnen-items">${W.items.filter(i => i.groep === g).map(i => {
          const plaat = i.kleur != null ? `<div class="kl" style="background:${hx(i.kleur)}"></div>` : `<div class="ic">${i.icoon || "⭐"}</div>`;
          let knop;
          if (W.eten) knop = `<button class="btn-cyaan" ${S.game.munten >= i.prijs ? "" : "disabled"} data-koop="${i.id}">Kopen · ${i.prijs} 🪙</button><div class="klein">+${i.energie}% energie</div>`;
          else if (heeft(i)) knop = `<button class="btn-sec" ${aan(i) ? "disabled" : ""} data-koop="${i.id}">${aan(i) ? "✓ Aan" : "Aantrekken"}</button>`;
          else knop = `<button class="btn-cyaan" ${S.game.munten >= i.prijs ? "" : "disabled"} data-koop="${i.id}">Kopen · ${i.prijs} 🪙</button>`;
          return `<div class="b-item ${aan(i) ? "aan" : ""}">${plaat}<strong style="font-size:.85rem">${esc(i.naam)}</strong>${knop}</div>`;
        }).join("")}</div></div>`).join("")}
        ${winkel === "dieren" && persoon().huisdier ? `<div class="binnen-groep"><h4>Naam van je huisdier</h4><div style="display:flex;gap:8px;max-width:420px"><input id="dierNaam" maxlength="14" placeholder="bv. Bello" value="${esc(persoon().huisdierNaam || "")}" style="flex:1"><button class="btn-cyaan" style="width:auto" id="dierNaamOk">Opslaan</button></div><div class="klein">Alleen jij ziet de naam boven je huisdier.</div></div>` : ""}
        ${W.eten ? "" : `<p class="klein" style="margin-top:12px">🧮 Bij elke aankoop maak je eerst een rekenvraag. Goed = gekocht!</p>`}</div></div>`;
    $("binnenUit").onclick = () => sluitModal("modalBinnen");
    $("binnenInhoud").querySelectorAll("[data-koop]").forEach(b => b.onclick = () => koop(b.dataset.koop));
    const dn = $("dierNaamOk"); if (dn) dn.onclick = () => { persoon().huisdierNaam = $("dierNaam").value.trim().slice(0, 14); bewaar(); if (window.Stad) Stad.toast("🐾 Naam opgeslagen!"); teken(); };
  }
  function koop(id) {
    const W = WINKELS[winkel], i = W.items.find(x => x.id === id); if (!i) return;
    if (W.eten) {
      if (S.game.munten < i.prijs) return;
      S.game.munten -= i.prijs; S.energie = Math.min(100, (S.energie == null ? 100 : S.energie) + i.energie);
      updateHud(); bewaar(); teken(); if (window.Stad) Stad.toast(`${i.icoon} Lekker! +${i.energie}% energie`); return;
    }
    if (heeft(i)) { Object.assign(persoon(), i.zet); bewaar(); teken(); if (window.Stad && Stad.persoonBijwerken) Stad.persoonBijwerken(); return; }
    if (S.game.munten < i.prijs) return;
    const terug = winkel;
    sluitModal("modalBinnen");
    if (window.Spel && Spel.tanken) Spel.tanken("aankoop", { klaar: () => {
      if (S.game.munten >= i.prijs && !S.game.gekocht.includes(i.id)) { S.game.munten -= i.prijs; S.game.gekocht.push(i.id); }
      Object.assign(persoon(), i.zet); S.game.badges.mode = true; updateHud(); bewaar();
      if (window.Stad && Stad.persoonBijwerken) Stad.persoonBijwerken();
      if (window.Stad) Stad.toast(`🛍️ Gekocht: ${i.naam}!`);
      window.openWinkel(terug);
    } });
  }
  window.openWinkel = function (id) { if (!S || !WINKELS[id]) return; winkel = id; persoon(); teken(); openModal("modalBinnen"); };
})();
