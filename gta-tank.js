/* =============================================================
   OPLAADSTATION — vragen maken voor energie
   Leerlingen rijden op energie (⚡). Die loopt leeg tijdens het
   rijden. Opladen = een vraag goed maken met een verhoudingstabel,
   zoals in H6 van het boek:
     6.1 rekenen met een verhoudingstabel (prijzen)
     6.2 van aantallen naar procenten
     6.3 korting
     6.4 prijsverhoging
   Basis (2BB) krijgt handige getallen, kader (2KB) lastigere.
   De goede antwoorden rekent het spel zelf uit.
   Gebruikt globals uit gta.js: S, N, $, esc, eur, geld, getal,
   leesGetal, r2, spreek, openModal, sluitModal, bewaar, updateHud.
   ============================================================= */
"use strict";

const ENERGIE_GOED = 45, ENERGIE_LATER = 30;
const ONDERWERP = {
  tabel: "6.1 Rekenen met een verhoudingstabel",
  procent: "6.2 Van aantallen naar procenten",
  korting: "6.3 Korting",
  verhoging: "6.4 Prijsverhoging"
};
const RND = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const KIES = arr => arr[Math.floor(Math.random() * arr.length)];

/* ---------------- vragen maken ---------------- */
function maakTankvraag(soort) {
  const k = N() === "k";
  soort = soort || KIES(["tabel", "procent", "korting", "verhoging"]);
  if (soort === "tabel") return k || Math.random() < 0.5 ? (Math.random() < 0.5 ? tabelStuks(k) : tabelGram(k)) : tabelStuks(k);
  if (soort === "procent") return procentVraag(k);
  return prijsVraag(soort, k);
}
function tabelStuks(k) {
  const items = [["croissants", "croissant"], ["blikjes cola", "blikje"], ["energydrinks", "blikje"], ["tennisballen", "bal"], ["pakjes kauwgom", "pakje"], ["stripboeken", "boek"], ["bekers milkshake", "beker"], ["kaartjes voor de bios", "kaartje"]];
  const [item] = KIES(items);
  const n = k ? RND(3, 12) : KIES([2, 4, 5, 10]);
  let m; do { m = k ? RND(2, 15) : KIES([3, 6, 7, 8, 9, 12, 15]); } while (m === n);
  const u = k ? RND(7, 60) * 0.05 : RND(6, 40) * 0.05;          // prijs per stuk (max € 3)
  const totaal = r2(n * u), antw = r2(totaal / n * m);
  return {
    soort: "tabel",
    tekst: [`${n} ${item} kosten samen ${eur(totaal)}.`],
    vraag: `Hoeveel kosten ${m} ${item}?`, regel: "Geld rond je af op twee decimalen.",
    rijen: [`aantal ${item}`, "bedrag in euro's"],
    boven: [{ v: n }, { in: true, def: "1", juist: 1, tussen: true }, { v: m }],
    onder: [{ v: totaal }, { in: true, juist: r2(totaal / n), tussen: true, leeg: true }, { in: true, antw: true, juist: antw }],
    pijl: { deel: n, keer: m, rij: 0 }, eenheid: "euro", antwoord: antw,
    hint: `Reken eerst uit wat 1 stuk kost: ${geld(totaal)} : ${n}. Daarna keer ${m}. Dus: ${geld(totaal)} : ${n} × ${m} = …`,
    uitleg: `${geld(totaal)} : ${n} × ${m} = ${geld(antw)}. ${m} ${item} kosten ${eur(antw)}.`
  };
}
function tabelGram(k) {
  const items = ["kaas", "drop", "studentenhaver", "koffiebonen", "snoep", "kipfilet", "gehakt"];
  const item = KIES(items);
  const p = k ? RND(150, 450) * 0.05 : RND(12, 40) * 0.5;       // prijs per kilo
  const g = k ? RND(30, 180) * 5 : KIES([100, 200, 250, 300, 400, 500, 750]);
  const exact = p / 1000 * g, antw = r2(exact);
  return {
    soort: "tabel",
    tekst: [`1 kilogram ${item} kost ${eur(p)}.`, `Je koopt ${g} gram ${item}.`],
    vraag: "Hoeveel moet je betalen?", regel: "Let op: 1 kilogram = 1000 gram. Geld rond je af op twee decimalen.",
    rijen: ["aantal grammen", "bedrag in euro's"],
    boven: [{ v: 1000 }, { in: true, def: "1", juist: 1, tussen: true }, { v: g }],
    onder: [{ v: p }, { in: true, juist: p / 1000, tussen: true, leeg: true }, { in: true, antw: true, juist: antw, exact }],
    pijl: { deel: 1000, keer: g, rij: 0 }, eenheid: "euro", antwoord: antw, exact,
    hint: `1 kilogram is 1000 gram. Dus: ${geld(p)} : 1000 × ${g} = …`,
    uitleg: `${geld(p)} : 1000 × ${g} = ${String(Math.round(exact * 1000) / 1000).replace(".", ",")}${Math.abs(exact - antw) > 1e-9 ? ` ≈ ${geld(antw)}` : ""}. Je betaalt ${eur(antw)}.`
  };
}
function procentVraag(k) {
  const ctx = [
    ["leerlingen", (n, d) => `In een klas zitten ${n} leerlingen. Hiervan komen er ${d} met de fiets naar school.`, "Hoeveel procent van de leerlingen komt met de fiets?", [20, 25], 18, 32],
    ["auto's", (n, d) => `Op een parkeerplaats staan ${n} auto's. Daarvan zijn er ${d} wit.`, "Hoeveel procent van de auto's is wit?", [20, 25, 50], 30, 90],
    ["bloembollen", (n, d) => `Je plant ${n} bloembollen. In het voorjaar komen er ${d} uit.`, "Hoeveel procent van de bloembollen is uitgekomen?", [10, 20, 25, 50], 15, 80],
    ["bezoekers", (n, d) => `Op de skatebaan zijn ${n} bezoekers. ${d} van hen dragen een helm.`, "Hoeveel procent draagt een helm?", [20, 25, 50], 20, 96],
    ["snoepjes", (n, d) => `In een zak zitten ${n} snoepjes. Daarvan zijn er ${d} rood.`, "Hoeveel procent van de snoepjes is rood?", [20, 25, 50], 30, 96],
    ["gamers", (n, d) => `Van de ${n} gamers in een toernooi spelen er ${d} op een console.`, "Hoeveel procent speelt op een console?", [20, 25, 50], 16, 64],
    ["leerlingen", (n, d) => `Van de ${n} leerlingen die een toets maakten, hadden er ${d} een voldoende.`, "Hoeveel procent had een voldoende?", [20, 25, 50], 20, 60]
  ];
  const [wat, zin, vraag, basisN, kMin, kMax] = KIES(ctx);
  let n, d, exact, poging = 0;
  do {
    n = k ? RND(kMin, kMax) : KIES(basisN); d = RND(Math.max(1, Math.round(n * 0.1)), n - 1);
    exact = 100 / n * d; poging++;
  } while (poging < 50 && Math.abs(exact % 1 - 0.5) < 0.001);           // geen ,5 (twijfel bij afronden)
  const antw = Math.round(exact);
  return {
    soort: "procent",
    tekst: [zin(n, d)], vraag, regel: Number.isInteger(exact) ? "" : "Rond je antwoord af op hele procenten.",
    rijen: [`aantal ${wat}`, "procenten"],
    boven: [{ v: n }, { in: true, def: "1", juist: 1, tussen: true }, { v: d }],
    onder: [{ v: 100 }, { leegVak: true }, { in: true, antw: true, juist: antw, exact }],
    pijl: { deel: n, keer: d, rij: 0 }, eenheid: "procent", antwoord: antw, exact,
    hint: `Het totaal (${n}) hoort bij 100%. Reken via 1 naar ${d}: 100 : ${n} × ${d} = …`,
    uitleg: `100 : ${n} × ${d} = ${getal(Math.round(exact * 1000) / 1000)}${Number.isInteger(exact) ? "" : ` ≈ ${antw}`}. Dat is ${antw}%.`
  };
}
function prijsVraag(soort, k) {
  const korting = soort === "korting";
  // [wat, laagste prijs, hoogste prijs] — realistische prijzen
  const items = korting ? [["sneakers", 60, 180], ["een hoodie", 30, 90], ["een koptelefoon", 40, 350], ["een skateboard", 50, 160], ["een fiets", 300, 1400], ["een jas", 60, 250], ["een game", 20, 80], ["een spelcomputer", 250, 600]]
                        : [["een maandabonnement", 10, 60], ["een concertkaartje", 30, 120], ["een scooter", 900, 2500], ["een laptop", 400, 1500], ["een boormachine", 50, 200], ["een telefoon", 200, 1200], ["een wasmachine", 350, 900]];
  const [item, lo, hi] = KIES(items);
  let P, pct;
  if (k) { pct = RND(4, 45); P = RND(lo, hi); }
  else {
    pct = KIES(korting ? [10, 20, 25, 30, 40, 50, 75, 5] : [10, 20, 25, 50, 5]);
    const stap = 20; P = Math.max(stap, Math.round(RND(lo, hi) / stap) * stap);   // veelvoud van 20: handige uitkomsten
  }
  const bedrag = r2(P / 100 * pct), nieuw = r2(korting ? P - bedrag : P + bedrag);
  const vraagNieuw = Math.random() < 0.7;
  const tekst = korting ? [`Je koopt ${item} van ${eur(P)}.`, `Je krijgt ${pct}% korting.`] : [`${item[0].toUpperCase() + item.slice(1)} kost ${eur(P)}.`, `De prijs gaat met ${pct}% omhoog.`];
  return {
    soort,
    tekst,
    vraag: vraagNieuw ? "Bereken met de verhoudingstabel eerst het bedrag, en dan de nieuwe prijs." : (korting ? "Hoeveel euro korting krijg je?" : "Hoeveel euro wordt het duurder?"),
    regel: "Geld rond je af op twee decimalen.",
    rijen: ["aantal euro's", "procenten"],
    boven: [{ v: P }, { leegVak: true }, { in: true, antw: true, juist: bedrag, verplichtAls: !vraagNieuw }],
    onder: [{ v: 100 }, { v: 1 }, { v: pct }],
    pijl: { deel: 100, keer: pct, rij: 1 },
    eenheid: "euro", antwoord: vraagNieuw ? nieuw : bedrag, bedrag,
    extra: vraagNieuw ? { label: "Nieuwe prijs in euro's", juist: nieuw } : null,
    hint: `100% hoort bij ${eur(P)}. Reken via 1%: ${geld(P)} : 100 × ${pct} = … Dat is het ${korting ? "kortingsbedrag" : "bedrag erbij"}.${vraagNieuw ? (korting ? " Daarna: oude prijs − korting = nieuwe prijs." : " Daarna: oude prijs + verhoging = nieuwe prijs.") : ""}`,
    uitleg: `${geld(P)} : 100 × ${pct} = ${geld(bedrag)}.${vraagNieuw ? ` Nieuwe prijs: ${geld(P)} ${korting ? "−" : "+"} ${geld(bedrag)} = ${eur(nieuw)}.` : ` Het ${korting ? "kortingsbedrag" : "bedrag erbij"} is ${eur(bedrag)}.`}`
  };
}

/* ---------------- nakijken ---------------- */
function goedGeld(a, juist, exact) { return a != null && (Math.abs(a - juist) < 0.006 || (exact != null && Math.abs(a - exact) < 0.0006)); }
function kijkNa(q, inv) {
  // inv: { antw, extra, deel, keer, tussen }
  const uit = { goed: false, bericht: "", cat: "" };
  const a = inv.antw, e = inv.extra;
  if (q.soort === "procent") {
    if (a == null) return { ...uit, bericht: "Vul je antwoord in het lege vakje rechtsonder in.", leeg: true };
    if (a === q.antwoord) return { ...uit, goed: true };
    if (Math.abs(a - q.exact) < 0.01 && !Number.isInteger(q.exact)) return { ...uit, bericht: `Bijna! Rond nog af op hele procenten.`, cat: "Niet afgerond", afronden: true };
    if (a === q.boven[2].v) return { ...uit, bericht: "Je vulde het aantal in. Gevraagd is het percentage.", cat: "Aantal in plaats van procent" };
    if (Math.abs(a - Math.round(q.boven[0].v / 100 * q.boven[2].v)) < 0.6) return { ...uit, bericht: "Je deelde het verkeerde getal. Het totaal hoort bij 100%: reken 100 : totaal × deel.", cat: "Verkeerd gedeeld" };
    return { ...uit, bericht: pijlTip(q, inv) || "Dat klopt niet. Kijk naar je pijlen: deel 100 door het totaal en vermenigvuldig met het deel.", cat: "Rekenfout" };
  }
  if (q.soort === "tabel") {
    if (a == null) return { ...uit, bericht: "Vul het bedrag in het lege vakje rechtsonder in.", leeg: true };
    if (goedGeld(a, q.antwoord, q.exact)) return { ...uit, goed: true };
    if (q.exact != null && Math.abs(a - Math.floor(q.exact * 100) / 100) < 0.0006) return { ...uit, bericht: "Bijna! Let op het afronden: kijk naar het derde cijfer achter de komma.", cat: "Verkeerd afgerond", afronden: true };
    return { ...uit, bericht: pijlTip(q, inv) || "Dat klopt niet. Deel eerst (naar 1) en vermenigvuldig dan.", cat: "Rekenfout" };
  }
  // korting / verhoging
  const korting = q.soort === "korting", P = q.boven[0].v, pct = q.onder[2].v;
  if (q.extra) {
    if (e == null) return { ...uit, bericht: "Vul ook de nieuwe prijs in.", leeg: true };
    const tabelOk = a == null || goedGeld(a, q.bedrag);
    if (goedGeld(e, q.extra.juist) && tabelOk) return { ...uit, goed: true };
    if (goedGeld(e, q.bedrag)) return { ...uit, bericht: `Dat is het ${korting ? "kortingsbedrag" : "bedrag erbij"}. ${korting ? "Haal het nog van de oude prijs af." : "Tel het nog bij de oude prijs op."}`, cat: "Alleen het bedrag" };
    if (goedGeld(e, korting ? P + q.bedrag : P - q.bedrag)) return { ...uit, bericht: korting ? "Bij korting haal je het bedrag eraf, niet erbij." : "Bij een prijsverhoging tel je het bedrag erbij.", cat: korting ? "Korting erbij opgeteld" : "Verhoging eraf gehaald" };
    if (!tabelOk) return { ...uit, bericht: pijlTip(q, inv) || `Het bedrag in de tabel klopt niet. Reken ${geld(P)} : 100 × ${pct}.`, cat: "Verkeerd bedrag in de tabel" };
    return { ...uit, bericht: "De nieuwe prijs klopt niet. Controleer je aftrek- of optelsom.", cat: "Rekenfout bij nieuwe prijs" };
  }
  if (a == null) return { ...uit, bericht: "Vul het bedrag in het lege vakje rechtsboven in.", leeg: true };
  if (goedGeld(a, q.bedrag)) return { ...uit, goed: true };
  if (goedGeld(a, korting ? P - q.bedrag : P + q.bedrag)) return { ...uit, bericht: `Je rekende de nieuwe prijs uit. Gevraagd is alleen het ${korting ? "kortingsbedrag" : "bedrag erbij"}.`, cat: "Nieuwe prijs in plaats van bedrag" };
  if (goedGeld(a, P * pct)) return { ...uit, bericht: "Je vergat eerst door 100 te delen.", cat: "Niet door 100 gedeeld" };
  return { ...uit, bericht: pijlTip(q, inv) || `Reken ${geld(P)} : 100 × ${pct}.`, cat: "Rekenfout" };
}
function pijlTip(q, inv) {
  const { deel, keer } = inv;
  if (deel == null && keer == null) return "";
  const p = q.pijl;
  if (deel != null && Math.abs(deel - p.deel) > 1e-9 && inv.tussen === 1) return `Kijk naar de pijl links: om van ${getal(p.deel)} naar 1 te gaan, deel je door ${getal(p.deel)}, niet door ${getal(deel)}.`;
  if (keer != null && Math.abs(keer - p.keer) > 1e-9 && inv.tussen === 1) return `Kijk naar de pijl rechts: van 1 naar ${getal(p.keer)} doe je keer ${getal(p.keer)}, niet keer ${getal(keer)}.`;
  return "";
}

/* ---------------- het oplaadscherm ---------------- */
let TQ = null, tankPogingen = 0, tankHint = false, tankStart = 0;
function tankStaat() {
  if (S.energie == null) S.energie = 100;
  if (!S.tank) S.tank = { gemaakt: 0, goed: 0, inEens: 0, fout: 0, soort: {}, log: [] };
  return S.tank;
}
/* modus: "leeg" (energie op), "zelf" (⚡-knop), "checkpoint" (ring op de weg), "winkel" (bij P1/P2/P3).
   Bij checkpoint en winkel is de som verplicht: het scherm gaat pas dicht als hij goed is. */
let tankModus = "zelf", tankOpties = {};
const TANK_VERPLICHT = m => m === "checkpoint" || m === "winkel" || m === "stunt";
function openTank(modus, opties) {
  if (!S) return;
  if (modus === true) modus = "leeg"; else if (modus === false) modus = "zelf";
  if (modus) { tankModus = modus; tankOpties = opties || {}; }
  tankStaat();
  TQ = maakTankvraag(); tankPogingen = 0; tankHint = false; tankStart = Date.now();
  $("tankTitel").textContent = { leeg: "⚡ Energie op! Laad je auto op", zelf: "⚡ Oplaadstation", checkpoint: "🏁 Checkpoint! Los de som op", stunt: "🔥 STUNT! Los de som op voor +50 🪙", borg: "🚔 Borg betalen: reken dit uit en je bent vrij", aankoop: "🛍️ Reken deze som uit om te betalen", winkel: `🛍️ ${tankOpties.naam || "Winkel"}: eerst een som` }[tankModus];
  const vast = TANK_VERPLICHT(tankModus);
  $("tankSluit").style.display = vast ? "none" : ""; $("modalTank").dataset.vast = vast ? "1" : "";
  tekenTank(); zetRekenmachine("rmPlekTank"); openModal("modalTank");
  if (tankModus === "winkel") { const fb = $("tankFeedback"); fb.className = "feedback hint"; fb.textContent = `Los deze som goed op, dan zie je de aanbieding van ${tankOpties.naam || "de winkel"}.`; }
  setTimeout(() => { const i = document.querySelector("#tankTabel input.antw, #tankTabel input"); if (i) i.focus(); }, 80);
}
function celHtml(c, rij, kol, geldRij) {
  if (!c) return "<td></td>";
  if (c.leegVak) return `<td class="vt-cel vt-leeg"></td>`;
  if (!c.in) return `<td class="vt-cel">${geldRij && !Number.isInteger(c.v) ? geld(c.v) : getal(c.v)}</td>`;
  const id = c.antw ? "tankAntw" : c.tussen && rij === 0 ? "tankTussen" : "tankOnder";
  return `<td class="vt-cel"><input id="${id}" class="vt-in ${c.antw ? "antw" : "hulp"}" inputmode="decimal" autocomplete="off" value="${c.def || ""}" placeholder="${c.antw ? "?" : ""}" aria-label="${c.antw ? "Antwoord" : "Tussenstap"}"></td>`;
}
function tekenTank() {
  const q = TQ, t = tankStaat();
  const boven = q.pijl.rij === 0;
  const pijl = (kol, teken, inhoud, onder) => `<div class="vt-pijl ${onder ? "vt-onder" : ""}" style="grid-column:${kol}">${onder ? `<i class="vt-boog"></i>` : ""}<span>${teken} ${inhoud}</span>${onder ? "" : `<i class="vt-boog"></i>`}</div>`;
  const invul = (onder) => pijl("2/4", "÷", `<input id="tankDeel" class="vt-pijlin" inputmode="decimal" autocomplete="off" aria-label="Delen door">`, onder) + pijl("3/5", "×", `<input id="tankKeer" class="vt-pijlin" inputmode="decimal" autocomplete="off" aria-label="Keer">`, onder);
  const spiegelHtml = (onder) => pijl("2/4", "÷", `<b id="tankDeel2">…</b>`, onder) + pijl("3/5", "×", `<b id="tankKeer2">…</b>`, onder);
  $("tankInhoud").innerHTML = `
    <div class="tank-meter"><span>Energie</span><div class="tank-balk"><i style="width:${Math.round(S.energie)}%"></i></div><b>${Math.round(S.energie)}%</b></div>
    <span class="eindterm-tag">${esc(ONDERWERP[q.soort])}</span>
    <div class="vraag-tekst">${q.tekst.map(z => `<p>${esc(z)}</p>`).join("")}<p class="opdracht-lijn">${esc(q.vraag)}${q.regel ? `<br><span class="klein">${esc(q.regel)}</span>` : ""}</p></div>
    <div class="vt" id="tankTabel">
      <div class="vt-rij-pijl">${boven ? invul(false) : spiegelHtml(false)}</div>
      <table><tr><th>${esc(q.rijen[0])}</th>${q.boven.map((c, i) => celHtml(c, 0, i, /euro/.test(q.rijen[0]))).join("")}</tr>
             <tr><th>${esc(q.rijen[1])}</th>${q.onder.map((c, i) => celHtml(c, 1, i, /euro/.test(q.rijen[1]))).join("")}</tr></table>
      <div class="vt-rij-pijl">${boven ? spiegelHtml(true) : invul(true)}</div>
    </div>
    <label class="tank-lab" for="tankBer">${BER_LABEL}</label>
    <input id="tankBer" class="tank-ber" autocomplete="off" placeholder="${q.soort === "procent" ? "bijv. 100 : 60 × 11 = 18,33" : "bijv. 6,50 : 500 × 400 = 5,20"}">
    ${q.extra ? `<label class="tank-lab" for="tankExtra">${esc(q.extra.label)}:</label><input id="tankExtra" class="tank-ber antw" inputmode="decimal" autocomplete="off" placeholder="?">` : ""}
    <div class="hulp-balk" style="margin-top:12px">
      <button type="button" class="btn-primary" style="width:auto" onclick="controleerTank()">⚡ Opladen!</button>
      <button type="button" class="btn-sec" onclick="tankHintGeven()">💡 Hint</button>
      <button type="button" class="btn-sec" onclick="spreek(TQ.tekst.concat([TQ.vraag, TQ.regel]).join('. '))">🔊 Lees voor</button>
    </div>
    <div id="tankFeedback" class="feedback"></div>
    <p class="klein" id="tankTeller" style="margin-top:8px">Goed antwoord = accu helemaal vol ⚡ (+3 🪙 als hij in één keer goed is) · vandaag ${t.goed} van ${t.gemaakt} goed</p>`;
  const spiegelen = () => { const d = $("tankDeel"), k = $("tankKeer"); $("tankDeel2").textContent = d.value || "…"; $("tankKeer2").textContent = k.value || "…"; };
  ["tankDeel", "tankKeer"].forEach(id => $(id).addEventListener("input", spiegelen));
  $("tankInhoud").querySelectorAll("input").forEach(i => i.addEventListener("keydown", e => { if (e.key === "Enter") controleerTank(); }));
}
function tankVerder() {
  $("modalTank").dataset.vast = ""; sluitModal("modalTank");
  const klaar = tankOpties.klaar; tankOpties = {}; tankModus = "zelf";
  if (typeof klaar === "function") klaar();
}
function tankHintGeven() {
  tankHint = true;
  const fb = $("tankFeedback"); fb.className = "feedback hint"; fb.innerHTML = "💡 " + esc(TQ.hint);
}
function controleerTank() {
  const q = TQ, t = tankStaat(), fb = $("tankFeedback");
  const lees = id => { const e = $(id); return e ? leesGetal(e.value) : null; };
  const inv = { antw: lees("tankAntw"), extra: lees("tankExtra"), deel: lees("tankDeel"), keer: lees("tankKeer"), tussen: lees("tankTussen") };
  if (inv.tussen == null) inv.tussen = 1;
  const r = kijkNa(q, inv);
  if (r.leeg) { fb.className = "feedback hint"; fb.textContent = r.bericht; return; }
  tankPogingen++;
  const ber = ($("tankBer").value || "").trim();
  if (r.goed) {
    const eersteKeer = tankPogingen === 1 && !tankHint, erbij = Math.max(0, Math.round(100 - (S.energie || 0)));   // goed antwoord = accu helemaal vol
    S.energie = Math.min(100, (S.energie || 0) + erbij);
    t.gemaakt++; t.goed++; if (eersteKeer) t.inEens++;
    const s = t.soort[q.soort] = t.soort[q.soort] || { gemaakt: 0, goed: 0, inEens: 0 }; s.gemaakt++; s.goed++; if (eersteKeer) s.inEens++;
    logTank(q, inv, true, ber);
    const telt = tankModus === "winkel", munt = vraagGemaakt(telt ? "winkelsom" : "energie", eersteKeer, telt);
    fb.className = "feedback goed";
    fb.innerHTML = `✅ <strong>Goed! Je accu is weer helemaal vol ⚡100%.</strong>${muntTekst(munt, telt)}${berekeningBeloning(ber)} ${esc(q.uitleg)}`;
    if (window.Stad) Stad.energieBijgewerkt(erbij);
    updateHud(); bewaar();
    const vol = S.energie >= 100;
    const verder = tankModus === "winkel" ? "🛍️ Bekijk de aanbieding" : "🚗 Verder rijden";
    $("tankInhoud").querySelector(".hulp-balk").innerHTML = `<button type="button" class="btn-primary" style="width:auto" onclick="tankVerder()">${verder}</button>` +
      (vol || TANK_VERPLICHT(tankModus) ? "" : `<button type="button" class="btn-sec" onclick="openTank('zelf')">⚡ Nog een vraag (+energie)</button>`);
    $("tankTeller").textContent = `Goed antwoord = accu helemaal vol ⚡ (+3 🪙 als hij in één keer goed is) · vandaag ${t.goed} van ${t.gemaakt} goed`;
    $("tankInhoud").querySelector(".tank-meter").innerHTML = `<span>Energie</span><div class="tank-balk"><i style="width:${Math.round(S.energie)}%"></i></div><b>${Math.round(S.energie)}%</b>`;
    return;
  }
  if (r.afronden) { tankPogingen--; fb.className = "feedback hint"; fb.textContent = r.bericht; return; }
  logTank(q, inv, false, ber, r.cat);
  if (tankPogingen >= 2) {
    t.gemaakt++; t.fout++; const s = t.soort[q.soort] = t.soort[q.soort] || { gemaakt: 0, goed: 0, inEens: 0 }; s.gemaakt++;
    fb.className = "feedback fout";
    fb.innerHTML = `❌ ${esc(r.bericht)}<br><strong>Zo reken je het uit:</strong> ${esc(q.uitleg)}<br>Probeer nu een nieuwe vraag om op te laden.`;
    $("tankInhoud").querySelector(".hulp-balk").innerHTML = `<button type="button" class="btn-primary" style="width:auto" onclick="openTank()">⚡ Nieuwe vraag</button>`;
    bewaar();
  } else { fb.className = "feedback fout"; fb.innerHTML = `❌ ${esc(r.bericht)} Probeer het nog een keer.`; }
}
function logTank(q, inv, goed, ber, cat) {
  const t = tankStaat();
  t.log.push({ soort: q.soort, vraag: q.tekst.join(" ") + " " + q.vraag, antw: q.extra ? inv.extra : inv.antw, juist: q.antwoord, goed, cat: cat || null, ber: ber.slice(0, 120), tijd: Math.round((Date.now() - tankStart) / 1000), niveau: N() });
  if (t.log.length > 60) t.log.splice(0, t.log.length - 60);
}
function tankSamenvatting() {
  const t = S && S.tank; if (!t || !t.gemaakt) return "";
  const regels = ["", `Oplaadvragen (energie): ${t.goed} van ${t.gemaakt} goed, ${t.inEens} in één keer goed`];
  Object.keys(ONDERWERP).forEach(k => { const s = t.soort[k]; if (s) regels.push(`  ${ONDERWERP[k]}: ${s.goed} van ${s.gemaakt} goed (${s.inEens} in één keer)`); });
  return regels.join("\n");
}
if (window.Spel) { Spel.tanken = openTank; Spel.energie = () => (S ? (S.energie == null ? 100 : S.energie) : 100); Spel.zetEnergie = v => { if (S) { S.energie = Math.max(0, Math.min(100, v)); } }; }
