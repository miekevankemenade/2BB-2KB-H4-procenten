/* =============================================================
   GTA PRIJSJACHT — Gemini City · 2BB & 2KB Procenten
   Rijd langs drie winkels, reken de prijzen uit en koop bij de
   goedkoopste. 4 wijken × 6 missies + eindbaas-toets (12 vragen).
   Opslaan gaat via hetzelfde Supabase-project als de Pi Pluis-app
   (config.js): voortgang met een leerlingcode en de uitslag van
   de eindtoets in de tabel "resultaten".
   ============================================================= */
"use strict";

const MODULE = "2BB/2KB GTA Prijsjacht";
const OPSLAG = "gta-prijsjacht";
const CFG = window.APP_CONFIG || {};

/* ---------------- hulpjes ---------------- */
const $ = id => document.getElementById(id);
const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
const getal = x => String(r2(x)).replace(".", ",");                       // 0,75 · 61,6
const geld = x => Number.isInteger(r2(x)) ? String(r2(x)) : r2(x).toFixed(2).replace(".", ","); // 60 · 61,60
const eur = x => "€ " + geld(x);
function leesGetal(t) {
  let s = String(t || "").trim().replace(/€|euro|eur|%|\s/gi, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "");        // 1.960,20
  s = s.replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return parseFloat(s);
}
const zelfde = (a, b) => a != null && Math.abs(a - b) < 0.006;

/* ---------------- wijken ---------------- */
const WIJKEN = [
  { id: 0, sec: "w1", naam: "Wijk 1: Centrum", sub: "Korting & prijsverhoging", eind: "WI/K/5.4 · korting en prijsverhoging",
    gras: "#2F5D3A", weg: "#3A3F47", accent: "#E924D5" },
  { id: 1, sec: "w2", naam: "Wijk 2: Havenkwartier", sub: "Euro vs. procent", eind: "WI/K/5.4 · euro's en procenten vergelijken",
    gras: "#1F4E6B", weg: "#363B44", accent: "#45EDFF" },
  { id: 2, sec: "w3", naam: "Wijk 3: Boulevard", sub: "Dubbele stappen & btw", eind: "WI/K/5.4 · btw en meerdere stappen",
    gras: "#8A7342", weg: "#4A4038", accent: "#F59E0B" },
  { id: 3, sec: "w4", naam: "Wijk 4: VIP-District", sub: "Tijdsdruk & eindstrijd", eind: "WI/K/5.2 · gemengd rekenen met procenten",
    gras: "#3B1D5E", weg: "#2B2236", accent: "#E924D5" }
];

/* Parkeerplekken voor de drie winkels (canvas 520 × 520) */
const SPOTS = [{ x: 105, y: 172 }, { x: 415, y: 172 }, { x: 260, y: 348 }];
const KLEUREN = ["#F0C000", "#3FA9F5", "#6FCF4B"];   // GTA-kleuren: goud, blauw, groen

/* ---------------- aanbiedingen ----------------
   t: k  = korting in %          v  = percentage
      v  = prijsverhoging in %
      e  = korting in euro's     v  = bedrag
      btw= prijs excl. 21% btw
      kk = korting v%, daarna nog v2% extra korting
      kb = excl. btw, v% korting, daarna 21% btw erbij
      kv = v% duurder, daarna v2% korting
   De eindprijs rekent het spel zelf uit, dus het antwoord klopt altijd. */
function prijsVan(o) {
  const { t, p, v, v2 } = o;
  if (t === "k") return r2(p * (100 - v) / 100);
  if (t === "v") return r2(p * (100 + v) / 100);
  if (t === "e") return r2(p - v);
  if (t === "btw") return r2(p * 1.21);
  if (t === "kk") return r2(r2(p * (100 - v) / 100) * (100 - v2) / 100);
  if (t === "kb") return r2(r2(p * (100 - v) / 100) * 1.21);
  if (t === "kv") return r2(r2(p * (100 + v) / 100) * (100 - v2) / 100);
  return NaN;
}
function tekstVan(o) {
  const { t, p, v, v2 } = o, P = eur(p);
  if (t === "k") return `${P} met ${v}% korting`;
  if (t === "v") return `${P} + ${v}% prijsverhoging`;
  if (t === "e") return `${P} met ${eur(v)} korting`;
  if (t === "btw") return `${P} excl. 21% btw`;
  if (t === "kk") return `${P} met ${v}% korting, daarna nog ${v2}% extra korting`;
  if (t === "kb") return `${P} excl. btw, met ${v}% korting (daarna komt er 21% btw bij)`;
  if (t === "kv") return `${P} + ${v}% prijsverhoging, daarna ${v2}% korting`;
  return "";
}
/* Berekening per winkel. niveau "b" rekent met "...% van", "k" met de factor. leeg = hint zonder uitkomsten. */
function stappenVan(o, niv, leeg) {
  const { t, p, v, v2 } = o, R = x => leeg ? "…" : geld(x), P = geld(p);
  const van = (pr, pc) => r2(pr * pc / 100);
  if (t === "k") return niv === "b" ? `${v}% van ${P} = ${R(van(p, v))} → ${P} − ${R(van(p, v))} = ${R(prijsVan(o))}`
                                    : `${getal(1 - v / 100)} × ${P} = ${R(prijsVan(o))}`;
  if (t === "v") return niv === "b" ? `${v}% van ${P} = ${R(van(p, v))} → ${P} + ${R(van(p, v))} = ${R(prijsVan(o))}`
                                    : `${getal(1 + v / 100)} × ${P} = ${R(prijsVan(o))}`;
  if (t === "e") return `${P} − ${geld(v)} = ${R(prijsVan(o))}`;
  if (t === "btw") return niv === "b" ? `21% van ${P} = ${R(van(p, 21))} → ${P} + ${R(van(p, 21))} = ${R(prijsVan(o))}`
                                      : `1,21 × ${P} = ${R(prijsVan(o))}`;
  const a = t === "kv" ? r2(p * (100 + v) / 100) : r2(p * (100 - v) / 100);
  if (t === "kk") return niv === "b" ? `${v}% van ${P} = ${R(van(p, v))} → ${P} − ${R(van(p, v))} = ${R(a)} → ${v2}% van ${R(a)} = ${R(van(a, v2))} → ${R(a)} − ${R(van(a, v2))} = ${R(prijsVan(o))}`
                                     : `${getal(1 - v / 100)} × ${P} = ${R(a)} → ${getal(1 - v2 / 100)} × ${R(a)} = ${R(prijsVan(o))}`;
  if (t === "kb") return `${getal(1 - v / 100)} × ${P} = ${R(a)} → 1,21 × ${R(a)} = ${R(prijsVan(o))}`;
  if (t === "kv") return `${getal(1 + v / 100)} × ${P} = ${R(a)} → ${getal(1 - v2 / 100)} × ${R(a)} = ${R(prijsVan(o))}`;
  return "";
}
/* Bedragen die je krijgt bij een veelgemaakte fout, om de fout een naam te geven */
function foutWaarden(o) {
  const { t, p, v, v2 } = o, uit = [];
  const add = (w, cat) => uit.push({ w: r2(w), cat });
  add(p, "Oude prijs genomen (korting of verhoging vergeten)");
  if (t === "k") { add(p * v / 100, "Alleen het procentbedrag uitgerekend"); add(p * (100 + v) / 100, "Korting erbij opgeteld in plaats van eraf"); }
  if (t === "v") { add(p * v / 100, "Alleen het procentbedrag uitgerekend"); add(p * (100 - v) / 100, "Verhoging eraf gehaald in plaats van erbij"); }
  if (t === "e") { add(p * (100 - v) / 100, "Euro's korting als procent gerekend"); add(p + v, "Korting erbij opgeteld in plaats van eraf"); }
  if (t === "btw") { add(p * 0.21, "Alleen de btw uitgerekend"); add(p * 0.79, "Btw eraf gehaald in plaats van erbij"); }
  if (t === "kk") { add(p * (100 - v) / 100, "Tweede korting vergeten"); add(p * (100 - v - v2) / 100, "Kortingen bij elkaar opgeteld"); }
  if (t === "kb") { add(p * (100 - v) / 100, "Btw vergeten"); add(p * 1.21, "Korting vergeten"); }
  if (t === "kv") { add(p * (100 + v) / 100, "Korting vergeten"); add(p * (100 - v2) / 100, "Verhoging vergeten"); add(p * (100 + v - v2) / 100, "Procenten bij elkaar opgeteld"); }
  return uit.filter(x => x.cat);
}

/* ---------------- 24 missies ----------------
   b = 2 Basis (2BB), k = 2 Kader (2KB). Volgorde van de winkels = parkeerplek 1, 2, 3. */
const M = (wijk, titel, verhaal, vraag, b, k) => ({ wijk, titel, verhaal, vraag, b, k });
const W = (n, t, p, v, v2) => ({ n, t, p, v, v2 });
const MISSIES = [
  /* --- Wijk 1: Centrum --- */
  M(0, "Nieuwe gaming headset", ["Je hebt een nieuwe gaming headset nodig voor vanavond.", "Drie winkels in het Centrum hebben precies hetzelfde model."],
    "Wat is de laagste prijs (in euro's) die je betaalt?",
    [W("MediaPlaza", "k", 80, 25), W("GameZone", "v", 50, 20), W("ElectroCity", "k", 120, 50)],
    [W("MediaPlaza", "k", 84, 25), W("GameZone", "v", 55, 12), W("ElectroCity", "k", 95, 35)]),
  M(0, "Stevig scooterslot", ["In Gemini City moet je jouw scooter goed op slot zetten.", "Bij alle drie de winkels staat een bord op de stoep."],
    "Hoeveel euro betaal je bij de goedkoopste winkel?",
    [W("ScooterShop", "k", 60, 10), W("BikeKing", "v", 40, 25), W("SlotenHuis", "k", 100, 50)],
    [W("ScooterShop", "k", 68, 15), W("BikeKing", "v", 48, 18), W("SlotenHuis", "k", 88, 35)]),
  M(0, "Nieuwe sneakers", ["Je zoekt witte sneakers voor het schoolfeest.", "Let op: één winkel heeft de prijs juist verhoogd!"],
    "Wat is de laagste prijs voor de sneakers?",
    [W("SneakerLab", "k", 120, 25), W("FootStyle", "v", 80, 10), W("SportDirect", "k", 160, 50)],
    [W("SneakerLab", "k", 125, 28), W("FootStyle", "v", 78, 15), W("SportDirect", "k", 145, 38)]),
  M(0, "Powerbank voor onderweg", ["Je telefoon is bijna leeg tijdens je missie.", "Koop een snelle powerbank voor de laagste prijs."],
    "Wat betaal je voor de goedkoopste powerbank?",
    [W("TelecomPunt", "k", 40, 20), W("HandyShop", "v", 25, 20), W("KabelKiosk", "k", 60, 50)],
    [W("TelecomPunt", "k", 42, 24), W("HandyShop", "v", 28, 14), W("KabelKiosk", "k", 54, 42)]),
  M(0, "Rugzak voor school", ["Je oude schooltas is gescheurd.", "Vergelijk de drie tassenwinkels in het Centrum."],
    "Wat is de laagste prijs voor de rugzak?",
    [W("BagStore", "k", 80, 75), W("SchoolSpul", "v", 20, 25), W("TravelPro", "k", 50, 50)],
    [W("BagStore", "k", 85, 68), W("SchoolSpul", "v", 24, 15), W("TravelPro", "k", 46, 40)]),
  M(0, "Fietshelm", ["Je gaat elke dag op de fiets naar school.", "Een goede helm is slim. Waar is hij het goedkoopst?"],
    "Wat is de laagste prijs voor de fietshelm?",
    [W("HelmHuis", "k", 50, 10), W("SafetyFirst", "v", 40, 10), W("SportMax", "k", 90, 50)],
    [W("HelmHuis", "k", 52, 18), W("SafetyFirst", "v", 38, 12), W("SportMax", "k", 70, 39)]),

  /* --- Wijk 2: Havenkwartier — euro's korting tegen procenten --- */
  M(1, "Nieuwe voetbal", ["Het Havenkwartier heeft een voetbalkooi.", "Eén winkel geeft korting in euro's, een andere in procenten."],
    "Wat is de laagste prijs voor de voetbal?",
    [W("BalBazaar", "e", 40, 8), W("GoalGear", "k", 40, 25), W("KadeSport", "v", 30, 10)],
    [W("BalBazaar", "e", 42, 9), W("GoalGear", "k", 44, 22), W("KadeSport", "v", 29, 15)]),
  M(1, "Zonnebril", ["De zon schijnt fel op het water.", "Tijd voor een coole zonnebril."],
    "Wat is de laagste prijs voor de zonnebril?",
    [W("ShadeShop", "e", 60, 15), W("OptiKade", "k", 50, 10), W("HavenStyle", "k", 80, 50)],
    [W("ShadeShop", "e", 64, 14), W("OptiKade", "k", 58, 13), W("HavenStyle", "v", 44, 14)]),
  M(1, "Skateboard", ["Bij de haven ligt een nieuw skatepark.", "Je wilt een eigen skateboard."],
    "Wat is de laagste prijs voor het skateboard?",
    [W("BoardRoom", "e", 90, 25), W("SkateDock", "k", 100, 30), W("WaveRiders", "v", 50, 20)],
    [W("BoardRoom", "e", 88, 19.5), W("SkateDock", "k", 96, 29), W("WaveRiders", "v", 59, 16)]),
  M(1, "Warme hoodie", ["Aan de kade waait het hard.", "Je wilt een warme hoodie."],
    "Wat is de laagste prijs voor de hoodie?",
    [W("Kade Kleding", "k", 45, 20), W("Hoodie Haven", "e", 40, 5), W("StreetWear", "v", 30, 25)],
    [W("Kade Kleding", "k", 47, 26), W("Hoodie Haven", "e", 39, 4.5), W("StreetWear", "v", 31, 11)]),
  M(1, "Gamecontroller", ["Je controller doet het niet meer.", "Drie winkels hebben dezelfde controller."],
    "Wat is de laagste prijs voor de controller?",
    [W("PixelPort", "k", 70, 50), W("GameDok", "e", 45, 10), W("JoyStore", "v", 30, 10)],
    [W("PixelPort", "k", 68, 47), W("GameDok", "e", 49, 13), W("JoyStore", "v", 33, 9)]),
  M(1, "Bluetooth-speaker", ["Je wilt muziek op het strand.", "Vergelijk de prijzen van de speaker."],
    "Wat is de laagste prijs voor de speaker?",
    [W("SoundShip", "k", 120, 25), W("BassBoot", "e", 100, 15), W("Havenmuziek", "v", 80, 10)],
    [W("SoundShip", "k", 118, 27), W("BassBoot", "e", 99, 12.9), W("Havenmuziek", "v", 77, 12)]),

  /* --- Wijk 3: Boulevard — btw en twee stappen --- */
  M(2, "Fietslampjes", ["Het wordt vroeg donker.", "Je hebt een set fietslampjes nodig. Let op de btw!"],
    "Wat is de laagste prijs voor de fietslampjes?",
    [W("LichtLijn", "btw", 20), W("BoulevardBike", "k", 30, 25), W("FietsFabriek", "kk", 50, 50, 10)],
    [W("LichtLijn", "btw", 20), W("BoulevardBike", "kk", 40, 30, 20), W("FietsFabriek", "kb", 20, 5)]),
  M(2, "Smartwatch", ["Je wilt je stappen bijhouden.", "Elke winkel rekent op een andere manier."],
    "Wat is de laagste prijs voor de smartwatch?",
    [W("TimeTech", "btw", 100), W("WatchWorld", "kk", 200, 50, 10), W("PolsPunt", "v", 80, 25)],
    [W("TimeTech", "btw", 78), W("WatchWorld", "kk", 160, 25, 20), W("PolsPunt", "kb", 100, 23)]),
  M(2, "Gamestoel", ["Je rug doet pijn na het gamen.", "Een echte gamestoel moet het oplossen."],
    "Wat is de laagste prijs voor de gamestoel?",
    [W("SitPro", "kk", 150, 50, 20), W("ChairKing", "btw", 50), W("Strandmeubel", "k", 80, 25)],
    [W("SitPro", "kk", 140, 35, 10), W("ChairKing", "btw", 68), W("Strandmeubel", "kb", 100, 33)]),
  M(2, "Laptoptas", ["Je laptop gaat elke dag mee naar school.", "Hij moet veilig in een tas."],
    "Wat is de laagste prijs voor de laptoptas?",
    [W("TasTotaal", "btw", 60), W("Boulevard Bags", "kk", 100, 25, 10), W("Office Plus", "v", 50, 40)],
    [W("TasTotaal", "btw", 55), W("Boulevard Bags", "kk", 90, 20, 8), W("Office Plus", "kv", 70, 10, 14)]),
  M(2, "Gamemuis", ["Je muis klikt niet meer goed.", "Je wilt een nieuwe gamemuis."],
    "Wat is de laagste prijs voor de gamemuis?",
    [W("ClickShop", "kk", 40, 50, 10), W("MuisMarkt", "btw", 15), W("Pier Pixels", "k", 24, 25)],
    [W("ClickShop", "kb", 30, 30), W("MuisMarkt", "kk", 40, 25, 15), W("Pier Pixels", "v", 22, 15)]),
  M(2, "Sporttas", ["Je gaat op voetbal.", "Je hebt een grote sporttas nodig."],
    "Wat is de laagste prijs voor de sporttas?",
    [W("SportStrand", "btw", 75), W("TeamTas", "kk", 200, 50, 10), W("Duin Sport", "k", 120, 25)],
    [W("SportStrand", "btw", 71), W("TeamTas", "kk", 130, 20, 15), W("Duin Sport", "kb", 100, 28)]),

  /* --- Wijk 4: VIP-District — alles door elkaar, met tijdsdruk --- */
  M(3, "VIP-sneakers", ["Welkom in het VIP-District!", "Hier gaat het snel: reken binnen 2 minuten voor bonusmunten."],
    "Wat is de laagste prijs voor de VIP-sneakers?",
    [W("Luxe Laces", "k", 200, 25), W("Golden Kicks", "e", 160, 15), W("VIP Shoes", "btw", 100)],
    [W("Luxe Laces", "k", 210, 37), W("Golden Kicks", "btw", 110), W("VIP Shoes", "kk", 180, 20, 8)]),
  M(3, "Gaming-laptop", ["Je hebt gespaard voor een echte gaming-laptop.", "Dit is een groot bedrag: reken extra goed!"],
    "Wat is de laagste prijs voor de laptop?",
    [W("TechTower", "k", 1000, 25), W("Byte Palace", "v", 600, 20), W("Silicon VIP", "k", 800, 10)],
    [W("TechTower", "k", 980, 26), W("Byte Palace", "btw", 600), W("Silicon VIP", "v", 640, 13)]),
  M(3, "Elektrische step", ["Met een step ben je sneller door de stad.", "Drie dure winkels, drie verschillende acties."],
    "Wat is de laagste prijs voor de step?",
    [W("StepStar", "kk", 400, 50, 10), W("E-Ride", "v", 150, 20), W("Rolling VIP", "k", 190, 10)],
    [W("StepStar", "k", 380, 45), W("E-Ride", "btw", 175), W("Rolling VIP", "kk", 240, 10, 3)]),
  M(3, "Nieuwe telefoon", ["Je oude telefoon is kapot gevallen.", "Vergelijk goed: de verschillen zijn klein!"],
    "Wat is de laagste prijs voor de telefoon?",
    [W("PhoneFame", "k", 300, 20), W("Mobile Mansion", "e", 250, 20), W("Glam Gadgets", "v", 200, 25)],
    [W("PhoneFame", "k", 329, 27), W("Mobile Mansion", "btw", 199), W("Glam Gadgets", "e", 260, 19.95)]),
  M(3, "Drone", ["Je wilt filmpjes maken vanuit de lucht.", "Een drone is het perfecte cadeau voor jezelf."],
    "Wat is de laagste prijs voor de drone?",
    [W("SkyShop", "kk", 250, 50, 20), W("Fly High", "v", 80, 25), W("Drone Deluxe", "k", 120, 25)],
    [W("SkyShop", "kb", 125, 32), W("Fly High", "v", 90, 14), W("Drone Deluxe", "kk", 150, 20, 15)]),
  M(3, "Outfit voor het VIP-feest", ["Laatste missie! Vanavond is het VIP-feest.", "Je hebt nog een outfit nodig."],
    "Wat is de laagste prijs voor de outfit?",
    [W("Red Carpet", "k", 150, 75), W("Style Suite", "e", 40, 5), W("Party Palace", "btw", 30)],
    [W("Red Carpet", "kv", 50, 20, 40), W("Style Suite", "btw", 30), W("Party Palace", "k", 47, 24)])
];
MISSIES.forEach((m, i) => { m.id = "G" + (i + 1); m.nr = i + 1; });

/* ---------------- eindbaas-toets: 12 vragen ---------------- */
const TOETS = {
  b: [
    ["Een jas kost € 80. Je krijgt 25% korting.", "Hoeveel euro korting krijg je?", 20],
    ["Een spel kost € 60. Er is 10% korting.", "Wat is de nieuwe prijs in euro's?", 54],
    ["Een abonnement kost € 20 per maand. De prijs gaat 15% omhoog.", "Wat is de nieuwe prijs in euro's?", 23],
    ["Een fiets kost € 400 exclusief 21% btw.", "Hoeveel euro betaal je inclusief btw?", 484],
    ["Schoenen kosten € 90. In de uitverkoop kosten ze € 45.", "Hoeveel procent korting is dat?", 50],
    ["Winkel A: € 50 met 20% korting. Winkel B: € 35 + 10% prijsverhoging.", "Wat is de laagste prijs in euro's?", 38.5],
    ["Een tablet kost € 300. Eerst krijg je 50% korting, daarna nog 10% extra korting.", "Hoeveel euro betaal je?", 135],
    ["Een koptelefoon kost € 75. Je krijgt € 15 korting.", "Hoeveel procent korting is dat?", 20],
    ["Een pizza kost € 12. Door de bezorgkosten wordt hij 25% duurder.", "Hoeveel euro betaal je?", 15],
    ["Een broek kost € 40. Winkel A geeft € 8 korting. Winkel B geeft 25% korting.", "Hoeveel euro betaal je bij de goedkoopste winkel?", 30],
    ["Een laptop kost € 500 exclusief btw.", "Hoeveel euro is de 21% btw?", 105],
    ["Een concertkaartje kostte € 40. Nu kost het € 50.", "Met hoeveel procent is de prijs verhoogd?", 25]
  ],
  k: [
    ["Een jas kost € 84. Je krijgt 35% korting.", "Wat is de nieuwe prijs in euro's?", 54.6],
    ["Een spel kost € 64. De prijs gaat 12% omhoog.", "Wat is de nieuwe prijs in euro's?", 71.68],
    ["Een fiets kost € 650 exclusief 21% btw.", "Hoeveel euro betaal je inclusief btw?", 786.5],
    ["Een koptelefoon kost € 121 inclusief 21% btw.", "Wat is de prijs exclusief btw in euro's?", 100],
    ["Na 20% korting kost een jas nog € 64.", "Wat was de prijs vóór de korting in euro's?", 80],
    ["Schoenen kosten € 120. In de uitverkoop kosten ze € 90.", "Hoeveel procent korting is dat?", 25],
    ["Een tablet kost € 350. Eerst krijg je 30% korting, daarna nog 15% extra korting.", "Hoeveel euro betaal je?", 208.25],
    ["Winkel A: € 78 met 18% korting. Winkel B: € 53 excl. 21% btw. Winkel C: € 70 met € 6,50 korting.", "Wat is de laagste prijs in euro's?", 63.5],
    ["Een abonnement wordt 8% duurder en kost nu € 27.", "Wat kostte het abonnement eerst in euro's?", 25],
    ["De prijs van een game gaat van € 45 naar € 54.", "Met hoeveel procent is de prijs verhoogd?", 20],
    ["Een scooter kost € 1800 excl. btw. Je krijgt 10% korting, daarna komt er 21% btw bij.", "Hoeveel euro betaal je?", 1960.2],
    ["Een hoodie kost € 70. Eerst wordt hij 20% duurder, daarna krijg je 20% korting.", "Hoeveel euro betaal je?", 67.2]
  ]
};

/* ---------------- garage: zie gta-garage.js (pimp je auto) ---------------- */

/* =============================================================
   TOESTAND
   ============================================================= */
let S = null;          // alles wat we opslaan
let niveauKeuze = "b";
let huidig = 0;        // index in MISSIES
let missieStart = 0;   // tijd van openen missie
let timerEind = 0;

function nieuweStaat(naam, klas, niv, proef) {
  return {
    app: "gta", module: MODULE, naam, klas, niveau: niv, proef: !!proef, code: null,
    start: new Date().toISOString(), huidig: 0, items: {}, bezocht: {},
    game: { munten: 0, verdiend: 0, reeks: 0, beste: 0, badges: {}, gekocht: [], levels: {} },
    wanted: 0, bespaard: 0, kleur: "#F8FAFC", auto: null,
    aantalVragen: 60, vragenDoel: 60, vragen: { totaal: 0, inEens: 0, soort: {} }, aantalToets: 12, toetsKlaar: false, toetsOpgeslagen: false
  };
}
const N = () => (S && S.niveau) || "b";
const winkelsVan = m => (N() === "k" ? m.k : m.b);
const antwoordVan = m => Math.min(...winkelsVan(m).map(prijsVan));

function item(id) {
  if (!S.items[id]) S.items[id] = { pogingen: [], hint: 0, hulpPi: 0, opgelost: false, tijd: 0, berekeningen: [] };
  const x = S.items[id];
  const m = MISSIES.find(q => q.id === id);
  if (m && !x.label) {
    const w = WIJKEN[m.wijk], ws = winkelsVan(m);
    x.label = `Missie ${m.nr}: ${m.titel}`;
    x.vraag = m.vraag;
    x.tekst = m.verhaal.concat(ws.map(o => `${o.n}: ${tekstVan(o)}`), [m.vraag]).join("\n");
    x.juist = "[" + geld(antwoordVan(m)) + "]";
    x.sec = w.sec; x.secTitel = (N() === "k" ? "Kader · " : "Basis · ") + w.naam;
    x.eind = w.eind; x.toets = false; x.volg = m.nr;
  }
  return x;
}

/* =============================================================
   OPSLAAN: lokaal + Supabase (via config.js)
   ============================================================= */
let DB = null;
function db() {
  if (!DB && CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && window.supabase) {
    try { DB = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY); } catch (e) { DB = null; }
  }
  return DB;
}
function nieuweCode() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; const r = new Uint32Array(8); crypto.getRandomValues(r);
  const t = Array.from(r, x => abc[x % abc.length]).join(""); return t.slice(0, 4) + "-" + t.slice(4);
}
function normCode(c) { const t = String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); return t.length === 8 ? t.slice(0, 4) + "-" + t.slice(4) : ""; }
let wolkTimer = null;
function status(t, kleur) { const e = $("opslaanStatus"); if (e) { e.textContent = t; e.style.color = kleur || "var(--groen)"; } }
function bewaar() {
  if (!S || S.proef) return;
  S.huidig = huidig;
  try { localStorage.setItem(OPSLAG, JSON.stringify(S)); } catch (e) {}
  if (S.code && db()) { clearTimeout(wolkTimer); status("Opslaan…", "var(--grijs)"); wolkTimer = setTimeout(wolkNu, 1200); }
}
async function wolkNu() {
  clearTimeout(wolkTimer);
  if (!S || S.proef || !S.code || !db()) return;
  try {
    const { error } = await db().rpc("voortgang_opslaan", { p_code: S.code, p_leerling: S.naam || "onbekend", p_klas: S.klas || null, p_data: S });
    if (error) throw error;
    status("✓ Opgeslagen");
  } catch (e) { status("⚠ Niet opgeslagen (geen internet?)", "var(--rood)"); }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") wolkNu(); });

/* =============================================================
   START / LADEN
   ============================================================= */
function kiesNiveau(n) {
  niveauKeuze = n === "kader" ? "k" : "b";
  $("btnKiesBasis").classList.toggle("actief", niveauKeuze === "b");
  $("btnKiesKader").classList.toggle("actief", niveauKeuze === "k");
}
function melding(el, soort, tekst) { const e = $(el); e.className = "feedback " + soort; e.textContent = tekst; }

function startNieuwSpel() {
  const naam = $("inNaam").value.trim(), klas = $("inKlas").value.trim();
  if (!naam) { $("inNaam").focus(); $("inNaam").style.borderColor = "var(--rood)"; return; }
  S = nieuweStaat(naam.slice(0, 100), klas.slice(0, 40), niveauKeuze, false);
  if (db()) S.code = nieuweCode();
  huidig = 0;
  naarSpel();
  bewaar(); wolkNu();
  if (S.code) { $("codeGroot").textContent = S.code; openModal("modalCode"); }
  else status("Online opslaan staat uit — je voortgang blijft alleen op deze computer.", "var(--grijs)");
}
function startProefModus() {
  S = nieuweStaat("Docent (proef)", "", niveauKeuze, true);
  huidig = 0; naarSpel();
  status("Proefmodus: er wordt niets opgeslagen.", "var(--grijs)");
}
async function laadVoortgang() {
  const code = normCode($("inCode").value);
  if (!code) return melding("loginMelding", "fout", "Een code heeft 8 tekens, bijvoorbeeld ABCD-2345.");
  if (!db()) return melding("loginMelding", "fout", "Online opslaan staat uit, dus laden met een code lukt hier niet.");
  melding("loginMelding", "hint", "Bezig met laden…");
  try {
    const { data, error } = await db().rpc("voortgang_laden", { p_code: code });
    if (error) throw error;
    if (!data) return melding("loginMelding", "fout", "Deze code bestaat niet. Kijk of je hem goed hebt overgeschreven, of vraag je docent.");
    if (!data.data || data.data.module !== MODULE) return melding("loginMelding", "fout", "Deze code hoort bij een andere oefenapp. Gebruik de code die je bij GTA Prijsjacht hebt gekregen.");
    S = Object.assign(nieuweStaat(data.leerling, data.klas, "b", false), data.data, { code, proef: false });
    S.game = Object.assign(nieuweStaat("", "", "b").game, S.game || {});
    huidig = Math.min(Math.max(0, S.huidig || 0), MISSIES.length - 1);
    naarSpel(); bewaar();
    status("✓ Voortgang geladen");
  } catch (e) { melding("loginMelding", "fout", "Laden lukt niet. Heb je internet?"); }
}

function naarSpel() {
  $("schermLogin").classList.add("hidden");
  $("schermToets").classList.add("hidden");
  $("schermSpel").classList.remove("hidden");
  $("hudBalk").style.display = "flex";
  $("toonCode").textContent = S.proef ? "PROEF" : (S.code || "geen (offline)");
  if (!huidigOpen()) huidig = eersteOpen();
  if (typeof autoVan === "function") autoVan();
  Stad.start(); Stad.zetWanted(S.wanted || 0);
  updateHud(); tekenTabs(); toonMissie();
}

/* =============================================================
   WIJKEN EN MISSIES
   ============================================================= */
const afgerond = m => { const x = S.items[m.id]; return !!(x && (x.opgelost || x.overgeslagen)); };
function wijkOpen(w) {
  if (S.proef || w === 0) return true;
  return MISSIES.filter(m => m.wijk === w - 1).every(afgerond);
}
const huidigOpen = () => wijkOpen(MISSIES[huidig].wijk);
function eersteOpen() { const i = MISSIES.findIndex(m => wijkOpen(m.wijk) && !afgerond(m)); return i < 0 ? 0 : i; }
const opgelostAantal = () => MISSIES.filter(m => S.items[m.id] && S.items[m.id].opgelost).length;
const TOETS_NODIG = 18;
/* =============================================================
   60 VRAGEN: elke leerling maakt minstens 60 vragen in de missies.
   Elke goede vraag levert munten op (in één keer goed: +5 🪙, anders +2 🪙).
   Energie- en checkpointvragen geven ook munten (+3 / +1), maar tellen niet mee voor de 60.
   De eindtoets gaat pas open als de 60 vragen gemaakt zijn.
   ============================================================= */
const VRAGEN_DOEL = 60;
function vraagGemaakt(soort, eersteKeer, telt) {
  if (!S) return 0;
  if (!S.vragen) S.vragen = { totaal: 0, inEens: 0, soort: {} };
  const munt = telt ? (eersteKeer ? 5 : 2) : (eersteKeer ? 3 : 1);
  S.game.munten += munt; S.game.verdiend += munt; S.game.vraagMunten = (S.game.vraagMunten || 0) + munt;
  if (telt) {
    S.vragen.totaal++; if (eersteKeer) S.vragen.inEens++; S.vragen.soort[soort] = (S.vragen.soort[soort] || 0) + 1;
    if (S.vragen.totaal === VRAGEN_DOEL && !S.proef && window.Stad && Stad.toast) Stad.toast("🏆 60 vragen gemaakt! De Eindbaas-toets is open.");
  }
  updateHud(); if (typeof tekenTabs === "function" && telt) tekenTabs();
  return munt;
}
const vragenAantal = () => (S && S.vragen ? S.vragen.totaal : 0);
const toetsOpen = () => !!S && (S.proef || vragenAantal() >= VRAGEN_DOEL || S.toetsKlaar);
const muntTekst = (munt, telt) => ` <span class="munt-erbij">+${munt} 🪙</span>${telt ? ` <span class="klein">· 📝 ${vragenAantal()}/${VRAGEN_DOEL} vragen</span>` : ""}`;


function tekenTabs() {
  $("wijkTabs").innerHTML = WIJKEN.map(w => {
    const ms = MISSIES.filter(m => m.wijk === w.id), af = ms.filter(m => S.items[m.id] && S.items[m.id].opgelost).length;
    const open = wijkOpen(w.id), act = MISSIES[huidig].wijk === w.id;
    return `<button class="tab-btn ${act ? "actief" : ""}" ${open ? "" : "disabled"} onclick="kiesWijk(${w.id})" title="${esc(w.sub)}">${open ? "" : "🔒 "}${esc(w.naam)} · ${af}/6</button>`;
  }).join("");
  const kan = toetsOpen();
  const b = $("btnEindtoets");
  b.textContent = S.toetsKlaar ? "🏆 Eindtoets (ingeleverd)" : kan ? "🏆 Eindtoets (open!)" : `🔒 Eindtoets (${vragenAantal()}/${VRAGEN_DOEL} vragen)`;
  b.disabled = !kan;
}
function kiesWijk(w) {
  if (!wijkOpen(w)) return;
  const ms = MISSIES.filter(m => m.wijk === w);
  const m = ms.find(x => !afgerond(x)) || ms[0];
  bewaarTijd(); huidig = MISSIES.indexOf(m); toonMissie(); tekenTabs(); bewaar();
}

function bewaarTijd() {
  if (!S || !missieStart) return;
  const x = item(MISSIES[huidig].id); x.tijd = (x.tijd || 0) + (Date.now() - missieStart); missieStart = Date.now();
}

function toonMissie() {
  const m = MISSIES[huidig], w = WIJKEN[m.wijk], x = item(m.id);
  const inWijk = MISSIES.filter(q => q.wijk === m.wijk).indexOf(m) + 1;
  $("missieEindterm").textContent = w.eind;
  $("missieTeller").textContent = `Missie ${inWijk} / 6 · ${w.naam.split(":")[1].trim()}`;
  $("missieTitel").textContent = `🎯 Missie ${m.nr}: ${m.titel}`;
  $("missieDoel").innerHTML = `Zoek de <b>laagste prijs</b> voor: <b>${esc(m.titel.toLowerCase())}</b>.<span class="vraag">${esc(m.vraag)}</span>`;
  $("missieTekst").innerHTML = m.verhaal.map(t => `<p>${esc(t)}</p>`).join("");
  $("inBerekening").value = x.laatsteBerekening || "";
  $("inAntwoord").value = "";
  $("feedbackBox").className = "feedback"; $("feedbackBox").innerHTML = "";
  $("piPluisBox").style.display = "none";
  missieStart = Date.now();
  timerEind = (m.wijk === 3 && !x.opgelost) ? Date.now() + 120000 : 0;
  toonWinkels(); Stad.nieuweMissie(); zetRekenmachine("rmPlekMissie");
  if (x.opgelost) toonGoedUitleg(m, x, true);
  $("naMissie").style.display = x.opgelost ? "block" : "none";
  if (!x.opgelost || $("naMissie").style.display === "block") openMissie();
}

function bezochtVan(m) { if (!S.bezocht[m.id]) S.bezocht[m.id] = [false, false, false]; return S.bezocht[m.id]; }
function wpVan(x) { if (!x.winkelPrijzen) x.winkelPrijzen = ["", "", ""]; return x.winkelPrijzen; }
function toonWinkels(dik) {
  const m = MISSIES[huidig], ws = winkelsVan(m), bz = bezochtVan(m), x = item(m.id), wp = wpVan(x);
  const getallen = wp.map(v => leesGetal(v)), gevuld = getallen.filter((v, i) => bz[i] && v != null);
  const laagste = gevuld.length >= 2 ? Math.min(...gevuld) : null;
  $("winkelsLijst").innerHTML = ws.map((o, i) => {
    let t = esc(tekstVan(o));
    if (dik) t = t.replace(/(\d+(?:,\d+)?)/g, '<span class="dik-getal">$1</span>');
    const v = getallen[i], goedkoopst = bz[i] && laagste != null && v === laagste && gevuld.length === 3;
    let check = "";
    if (x.wpCheck && bz[i] && v != null && !x.opgelost) check = zelfde(v, prijsVan(o)) ? '<span class="ok">✓ klopt</span>' : '<span class="nee">✗ reken nog eens</span>';
    return `<div class="winkel-item ${bz[i] ? "bezocht" : ""} ${goedkoopst ? "goedkoopst" : ""}">
      <div><span class="winkel-badge" style="background:${KLEUREN[i]}; color:#1E162B;">P${i + 1}</span> <strong>${esc(o.n)}</strong></div>
      <div class="winkel-prijs">${bz[i] ? t : '<span style="color:var(--grijs); font-weight:600;">Rijd naar P' + (i + 1) + '</span><button type="button" class="gps" onclick="Stad.route(' + i + '); sluitMissie()">📍 GPS</button>'}</div>
      ${bz[i] ? `<label class="wp">② Prijs bij ${esc(o.n)}: € <input class="wp-in" data-i="${i}" inputmode="decimal" autocomplete="off" value="${esc(wp[i])}" placeholder="?"> ${goedkoopst ? '<span class="tag">← jouw laagste</span>' : ""} ${check}</label>` : ""}
    </div>`;
  }).join("");
  $("winkelsLijst").querySelectorAll(".wp-in").forEach(inp => {
    inp.addEventListener("change", () => { wp[+inp.dataset.i] = inp.value.trim(); x.wpCheck = false; bewaar(); toonWinkels(dik); toonStappen(); });
    inp.addEventListener("keydown", e => { if (e.key === "Enter") inp.blur(); });
  });
  toonStappen();
}
function toonStappen() {
  const m = MISSIES[huidig], bz = bezochtVan(m), x = item(m.id), wp = wpVan(x);
  const bezocht = bz.filter(Boolean).length, ingevuld = wp.filter((v, i) => bz[i] && leesGetal(v) != null).length;
  const klaar = [bezocht === 3, ingevuld === 3 || x.opgelost, !!x.opgelost], nu = klaar.indexOf(false);
  const stappen = [
    ["🚗 Rijd naar P1, P2 en P3", `${bezocht}/3`],
    ["🧮 Reken bij elke winkel de prijs uit", `${ingevuld}/3`],
    ["🛒 Kies de laagste prijs en koop de deal", x.opgelost ? "✓" : ""]
  ];
  $("missieStappen").innerHTML = stappen.map(([t, tel], i) => `<li class="${klaar[i] ? "klaar" : i === nu ? "nu" : ""}"><span class="nr">${klaar[i] ? "✓" : i + 1}</span>${t}<span class="tel">${tel}</span></li>`).join("");
}
const alleBezocht = m => bezochtVan(m).every(Boolean);

/* ---------------- antwoord controleren ---------------- */
function controleerAntwoord() {
  const m = MISSIES[huidig], x = item(m.id), fb = $("feedbackBox");
  if (x.opgelost) return volgendeMissie();
  if (!alleBezocht(m)) { fb.className = "feedback hint"; fb.textContent = "🚗 Rijd eerst langs alle drie de winkels. Pas dan weet je welke het goedkoopst is!"; return; }
  const wp = wpVan(x), wpTekst = winkelsVan(m).map((o, i) => leesGetal(wp[i]) != null ? `${o.n}: ${wp[i]}` : "").filter(Boolean);
  const eigen = $("inBerekening").value.trim(), ber = [eigen, wpTekst.length ? "Prijzen: " + wpTekst.join("; ") : ""].filter(Boolean).join(" | ");
  if (wpTekst.length < 3 && (eigen.length < 3 || !/\d/.test(eigen))) { fb.className = "feedback hint"; fb.textContent = "✍️ Vul eerst bij elke winkel de prijs in (stap ②), of schrijf je berekening op. Dat is verplicht!"; const leeg = document.querySelector('.wp-in[value=""]') || $("inBerekening"); leeg.focus(); return; }
  const a = leesGetal($("inAntwoord").value);
  if (a == null) { fb.className = "feedback hint"; fb.textContent = "Typ alleen een getal, bijvoorbeeld 61,60."; $("inAntwoord").focus(); return; }
  bewaarTijd();
  x.laatsteBerekening = eigen;
  if (!x.berekeningen.includes(ber)) x.berekeningen.push(ber.slice(0, 300));
  const goedAntw = antwoordVan(m), goed = zelfde(a, goedAntw);
  const ms = Date.now() - (x.geopend || missieStart);
  x.geopend = Date.now();
  const p = { goed, antw: "[" + geld(a) + "]", ms, hint: x.hint > 0 };
  if (!goed) p.cat = foutCategorie(m, a);
  x.pogingen.push(p);

  if (goed) {
    x.opgelost = true;
    const fouten = x.pogingen.filter(q => !q.goed).length;
    x.punten = (fouten === 0 && !x.hint) ? 2 : fouten <= 1 ? 1 : 0;
    let munt = x.punten === 2 ? 20 : 10;
    const optijd = timerEind && Date.now() <= timerEind;
    if (optijd) munt += 10;
    S.game.munten += munt; S.game.verdiend += munt;
    const vraagMunt = vraagGemaakt("hoofdvraag", fouten === 0 && !x.hint, true);
    const berExtra = berekeningBeloning(eigen);
    S.game.reeks = fouten === 0 ? S.game.reeks + 1 : 0; S.game.beste = Math.max(S.game.beste, S.game.reeks);
    const prijzen = winkelsVan(m).map(prijsVan);
    S.bespaard = r2((S.bespaard || 0) + Math.max(...prijzen) - goedAntw);
    badges(m);
    timerEind = 0;
    fb.className = "feedback goed";
    fb.innerHTML = `✅ <strong>Deal gekocht voor ${eur(goedAntw)}!</strong> +${x.punten} punten · +${munt + vraagMunt} 🪙${optijd ? " (tijdbonus!)" : ""} <span class="klein">· 📝 ${vragenAantal()}/${VRAGEN_DOEL} vragen</span>${berExtra}`;
    toonGoedUitleg(m, x, false); toonStappen();
    $("naMissie").style.display = "block";
    Stad.geslaagd(munt, m.nr);
    tekenTabs();
  } else {
    S.wanted = Math.min(5, (S.wanted || 0) + 1); S.game.reeks = 0; Stad.alarm(S.wanted);
    const fouten = x.pogingen.filter(q => !q.goed).length;
    fb.className = "feedback fout";
    let t = `🚨 <strong>Alarm! Dat klopt niet.</strong> ${esc(p.cat)}.`;
    t += `<br>🚔 Je hebt ${S.wanted} Wanted-${S.wanted === 1 ? "ster" : "sterren"}: de politie komt eraan. Rijd weg of ga naar SPUIT & WIS.`;
    if (wpTekst.length) { x.wpCheck = true; toonWinkels(); t += "<br>Kijk bij de winkels: bij ✗ klopt jouw prijs nog niet."; }
    if (fouten === 1) t += "<br>Controleer je berekening per winkel. Gebruik eventueel de 💡 hint.";
    if (fouten >= 2) t += "<br>Kijk nog eens naar de 💡 hint of vraag 🦉 hulp van Pi Pluis.";
    fb.innerHTML = t;
  }
  updateHud(); bewaar();
}
function foutCategorie(m, a) {
  const ws = winkelsVan(m), best = antwoordVan(m);
  for (const o of ws) { const pr = prijsVan(o); if (!zelfde(pr, best) && zelfde(a, pr)) return `Niet de goedkoopste winkel gekozen (${o.n})`; }
  for (const o of ws) for (const f of foutWaarden(o)) if (zelfde(a, f.w)) return f.cat;
  if (Math.abs(a - best) < 1) return "Bijna goed: kleine rekenfout of afrondfout";
  return "Rekenfout";
}
function toonGoedUitleg(m, x, stil) {
  const ws = winkelsVan(m), best = antwoordVan(m);
  const regels = ws.map(o => `<div>${prijsVan(o) === best ? "⭐" : "•"} <strong>${esc(o.n)}:</strong> ${esc(stappenVan(o, N(), false))}</div>`).join("");
  const fb = $("feedbackBox");
  if (stil) { fb.className = "feedback goed"; fb.innerHTML = `✅ Deze missie heb je al gehaald: ${eur(best)}.`; }
  fb.innerHTML += `<div style="margin-top:8px; font-weight:500;">${regels}</div>`;
}
function badges(m) {
  const g = S.game.badges, n = opgelostAantal();
  if (n >= 1) g.eerste = true;
  if (S.game.reeks >= 3) g.reeks3 = true;
  if (S.game.reeks >= 5) g.reeks5 = true;
  if (MISSIES.filter(q => S.items[q.id] && S.items[q.id].punten === 2).length >= 5) g.ineens5 = true;
  if (S.bespaard >= 100) g.spaar = true;
  if (n === MISSIES.length) g.alles = true;
  const ms = MISSIES.filter(q => q.wijk === m.wijk);
  if (ms.every(q => S.items[q.id] && S.items[q.id].opgelost)) {
    g.level = true;
    const pt = ms.reduce((t, q) => t + (S.items[q.id].punten || 0), 0);
    S.game.levels[WIJKEN[m.wijk].sec] = pt >= 11 ? 3 : pt >= 8 ? 2 : 1;
  }
}

function geefHint() {
  const m = MISSIES[huidig], x = item(m.id), fb = $("feedbackBox");
  if (x.opgelost) return;
  x.hint = (x.hint || 0) + 1;
  const ws = winkelsVan(m), bz = bezochtVan(m);
  const regels = ws.map((o, i) => bz[i] ? `<div>• <strong>${esc(o.n)}:</strong> ${esc(stappenVan(o, N(), true))}</div>` : `<div>• <strong>${esc(o.n)}:</strong> rijd eerst naar P${i + 1}.</div>`).join("");
  fb.className = "feedback hint";
  fb.innerHTML = `💡 <strong>Hint:</strong> reken bij elke winkel uit wat je echt betaalt. Vul de puntjes in:${regels}<div style="margin-top:6px;">Kies daarna de <strong>laagste</strong> prijs.</div>`;
  bewaar();
}
function hulpPiPluis() {
  const m = MISSIES[huidig], x = item(m.id);
  x.hulpPi = (x.hulpPi || 0) + 1;
  const kader = N() === "k";
  const plan = [
    "Lees per winkel de oude prijs en het percentage.",
    kader ? "Maak er een vermenigvuldigingsfactor van: 25% korting → × 0,75 · 12% erbij → × 1,12 · btw erbij → × 1,21."
          : "Reken eerst 10% uit (deel door 10). Daarmee kun je 20%, 25% (= ¼) of 50% (= de helft) vinden.",
    "Korting? Haal het eraf. Prijsverhoging of btw? Tel het erbij.",
    "Twee acties? Reken eerst de eerste stap uit en ga dan verder met de nieuwe prijs.",
    "Vergelijk de drie eindprijzen en kies de laagste."
  ];
  const box = $("piPluisBox");
  box.style.display = "flex";
  box.innerHTML = `<img class="pi-img" src="pipluis/denken.webp" alt="Pi Pluis" onerror="this.style.display='none'">
    <div><strong>Pi Pluis helpt je:</strong><ol style="margin:6px 0 0 18px;">${plan.map(p => `<li>${esc(p)}</li>`).join("")}</ol>
    <div class="klein" style="margin-top:6px;">De belangrijke getallen zijn geel gemaakt.</div></div>`;
  toonWinkels(true);
  spreek([m.vraag].concat(plan).join(". "));
  bewaar();
}
function slaOver() {
  const m = MISSIES[huidig], x = item(m.id);
  if (!x.opgelost) { x.overgeslagen = true; bewaarTijd(); }
  volgendeMissie();
}
function volgendeMissie() {
  bewaarTijd();
  const volgende = MISSIES.findIndex((m, i) => i > huidig && wijkOpen(m.wijk) && !afgerond(m));
  const ergens = MISSIES.findIndex(m => wijkOpen(m.wijk) && !afgerond(m));
  if (volgende >= 0) huidig = volgende;
  else if (ergens >= 0) huidig = ergens;
  else if (huidig < MISSIES.length - 1 && wijkOpen(MISSIES[huidig + 1].wijk)) huidig++;
  toonMissie(); tekenTabs(); updateHud(); bewaar();
  if (!S.proef && vragenAantal() >= VRAGEN_DOEL && !S.toetsKlaar && !S.toetsMelding) {
    S.toetsMelding = true;
    const fb = $("feedbackBox"); fb.className = "feedback goed";
    fb.innerHTML = "🏆 <strong>De Eindbaas-toets is open!</strong> Klik bovenaan op Eindtoets als je er klaar voor bent.";
  }
}

function updateHud() {
  $("hudLeerling").textContent = "👤 " + S.naam + (S.klas ? " · " + S.klas : "") + (S.niveau === "k" ? " · Kader" : " · Basis");
  $("hudBudget").textContent = "💵 Bespaard " + eur(S.bespaard || 0);
  $("hudMunten").textContent = "🪙 " + S.game.munten;
  $("hudVragen").textContent = `📝 ${vragenAantal()}/${VRAGEN_DOEL} vragen`; $("hudVragen").classList.toggle("klaar", vragenAantal() >= VRAGEN_DOEL);
  const pt = MISSIES.reduce((t, m) => t + ((S.items[m.id] && S.items[m.id].punten) || 0), 0);
  $("hudPunten").textContent = `⭐ ${pt} pt`;
  $("hudWanted").textContent = `🚨 Wanted ${S.wanted || 0}/5`;
}

/* ---------------- voorlezen ---------------- */
function spreek(t) {
  try {
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(t).replace(/€\s?/g, "").replace(/(\d+),(\d+)/g, "$1 komma $2").replace(/%/g, " procent").replace(/×/g, " keer ").replace(/−/g, " min "));
    u.lang = "nl-NL"; u.rate = 0.95; speechSynthesis.speak(u);
  } catch (e) {}
}
function leesVoor() {
  const m = MISSIES[huidig], ws = winkelsVan(m), bz = bezochtVan(m);
  spreek(m.verhaal.concat(ws.filter((o, i) => bz[i]).map(o => `${o.n}: ${tekstVan(o)} euro`), [m.vraag]).join(". "));
}

/* =============================================================
   KOPPELING MET DE 3D-STAD (gta3d.js)
   ============================================================= */
function bezoekWinkel(i) {
  const m = MISSIES[huidig], bz = bezochtVan(m);
  if (bz[i]) return tekstVan(winkelsVan(m)[i]);
  bz[i] = true; toonWinkels(); bewaar();
  if (alleBezocht(m) && !item(m.id).opgelost) {
    const fb = $("feedbackBox"); fb.className = "feedback hint";
    fb.textContent = "🛍️ Alle drie de winkels bezocht! Reken nu uit waar het het goedkoopst is.";  setTimeout(openMissie, 1200);
  }
  return tekstVan(winkelsVan(m)[i]);
}
function gepakt() {
  const boete = 0;   // je raakt nooit munten kwijt als straf
  S.wanted = 0;
  Stad.zetWanted(0); updateHud(); bewaar(); return boete;
}
function ontsnapt() { S.wanted = 0; Stad.zetWanted(0); /* politie gelost: alle sterren weg */ updateHud(); bewaar(); }
function muntGepakt(n) { S.game.munten += n; S.game.verdiend += n; S.game.straat = (S.game.straat || 0) + n; updateHud(); bewaar(); }
window.Spel = {
  staat: () => S, missie: () => (S ? MISSIES[huidig] : null), winkels: winkelsVan, bezocht: bezochtVan,
  bezoek: bezoekWinkel, gepakt, ontsnapt, munt: muntGepakt, garage: () => openGarage(), db,
  overtreding: tekst => { if (!S) return; S.wanted = Math.min(5, (S.wanted || 0) + 1); Stad.alarm(S.wanted, tekst); updateHud(); bewaar(); },
  strafGehad: () => { if (!S) return; S.game.straffen = (S.game.straffen || 0) + 1; bewaar(); },
  info: () => ({ missies: opgelostAantal(), punten: MISSIES.reduce((t, m) => t + ((S.items[m.id] && S.items[m.id].punten) || 0), 0) })
};
function tickTimer() {
  const el = $("missieTimer");
  if (!timerEind) { el.textContent = ""; return; }
  const s = Math.max(0, Math.ceil((timerEind - Date.now()) / 1000));
  el.textContent = s > 0 ? `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} bonus` : "⏱ tijd voorbij";
}
setInterval(tickTimer, 500);

/* =============================================================
   REKENMACHINE
   ============================================================= */
let calc = "", calcHist = [], laatsteVak = null, calcNaIs = false;
const mooi = s => String(s).replace(/\./g, ",").replace(/\*/g, " × ").replace(/\//g, " : ").replace(/\+/g, " + ").replace(/(\d|\))-/g, "$1 − ");
function calcToon() { $("calcDisp").textContent = (calc || "0").replace(/\./g, ",").replace(/\*/g, "×").replace(/\//g, "÷"); }
function tekenHist() { $("calcHist").innerHTML = calcHist.map((h, i) => `<div data-i="${i}" title="Gebruik ${esc(mooi(h.u))}">${esc(mooi(h.s))} = <b>${esc(mooi(h.u))}</b></div>`).join(""); $("calcHist").scrollTop = 9999; }
$("calcHist").addEventListener("click", e => { const d = e.target.closest("[data-i]"); if (!d) return; const h = calcHist[+d.dataset.i]; if (h) { calc = h.u; calcNaIs = true; calcToon(); } });
/* De rekenmachine staat altijd naast de opdracht: bij de missie, bij een som en bij de toets */
function zetRekenmachine(plek) { const p = $(plek), r = $("rm"); if (p && r && r.parentNode !== p) p.appendChild(r); }
/* Onthoud het laatste invulvak, zodat "Zet in vak" de uitkomst daar kan neerzetten */
document.addEventListener("focusin", e => { const t = e.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA") && !t.readOnly && t.closest("#missiePaneel, #modalTank, #schermToets")) laatsteVak = t; });
function calcZetIn() {
  const v = laatsteVak && document.body.contains(laatsteVak) && laatsteVak.offsetParent !== null ? laatsteVak : null;
  if (!v || !calc || calc === "Fout") { const k = $("calcZet"); k.textContent = !calc || calc === "Fout" ? "Reken eerst iets uit" : "Klik eerst op een vakje"; setTimeout(() => k.textContent = "↵ Zet in vak", 1600); return; }
  const w = String(calc).replace(/\./g, ",");
  if (v.tagName === "TEXTAREA") v.value = (v.value ? v.value.replace(/\s+$/, "") + " " : "") + w; else v.value = w;
  v.dispatchEvent(new Event("input", { bubbles: true })); v.dispatchEvent(new Event("change", { bubbles: true }));
  v.classList.remove("vak-gevuld"); void v.offsetWidth; v.classList.add("vak-gevuld");
}
function calcAdd(t) { if (calc === "Fout" || (calcNaIs && /[0-9.(]/.test(t))) calc = ""; calcNaIs = false; calc += t; calcToon(); }   // na "=" begint een nieuw getal opnieuw
function calcClear() { calc = ""; calcNaIs = false; calcToon(); }
function calcBack() { calc = calc === "Fout" || calcNaIs ? "" : calc.slice(0, -1); calcNaIs = false; calcToon(); }
function calcEval() {
  if (!/^[0-9+\-*/().]+$/.test(calc)) { calc = calc ? "Fout" : ""; return calcToon(); }
  const som = calc;
  try { const u = Function('"use strict";return (' + calc + ")")(); calc = Number.isFinite(u) ? String(Math.round(u * 1e8) / 1e8) : "Fout"; }
  catch (e) { calc = "Fout"; }
  calcToon(); calcNaIs = true;
  if (calc !== "Fout" && som !== calc) { calcHist.push({ s: som, u: calc }); if (calcHist.length > 6) calcHist.shift(); tekenHist(); }
  if (S && !$("schermSpel").classList.contains("hidden")) { const x = item(MISSIES[huidig].id); x.rekenmachine = (x.rekenmachine || 0) + 1; }
}
/* Typen op het toetsenbord werkt als je in de rekenmachine hebt geklikt */
$("rm").addEventListener("pointerdown", () => setTimeout(() => { const a = document.activeElement; if (!a || !$("rm").contains(a)) $("rm").focus({ preventScroll: true }); }, 0));
addEventListener("keydown", e => {
  const a = document.activeElement; if (!a || !$("rm").contains(a)) return;
  let ok = true;
  if (/^[0-9+\-*/().]$/.test(e.key)) calcAdd(e.key); else if (e.key === "," ) calcAdd("."); else if (e.key === "x" || e.key === "X") calcAdd("*"); else if (e.key === ":") calcAdd("/");
  else if (e.key === "Enter" || e.key === "=") calcEval(); else if (e.key === "Backspace") calcBack(); else if (e.key === "Escape" || e.key === "Delete") calcClear(); else ok = false;
  if (ok) { e.preventDefault(); e.stopPropagation(); }
}, true);

/* =============================================================
   MODALS + GARAGE
   ============================================================= */
function openModal(id) { $(id).classList.add("open"); if (window.Stad) Stad.loslaten(); }
function sluitModal(id) { $(id).classList.remove("open"); if (id === "modalTank") zetRekenmachine($("schermToets").classList.contains("hidden") ? "rmPlekMissie" : "rmPlekToets"); const a = document.activeElement; if (a && a.blur && $(id).contains(a)) a.blur(); }
document.querySelectorAll(".modal-bg").forEach(b => b.addEventListener("click", e => { if (e.target === b && b.id !== "modalCode" && b.dataset.vast !== "1") sluitModal(b.id); }));

/* =============================================================
   EINDBAAS-TOETS
   ============================================================= */
let toetsStart = 0;
const toetsVragen = () => TOETS[N()].map((v, i) => ({ id: "T" + (i + 1), nr: i + 1, context: v[0], vraag: v[1], antwoord: v[2] }));
function openEindtoets() {
  if (!toetsOpen()) return;
  bewaarTijd();
  $("schermSpel").classList.add("hidden"); $("schermToets").classList.remove("hidden");
  toetsStart = Date.now(); zetRekenmachine("rmPlekToets"); tekenToets(); scrollTo(0, 0);
}
function sluitEindtoets() { $("schermToets").classList.add("hidden"); zetRekenmachine("rmPlekMissie"); naarSpel(); }
function tekenToets() {
  const vs = toetsVragen(), el = $("toetsInhoud");
  if (S.toetsKlaar) {
    const goed = vs.filter(v => S.items[v.id] && S.items[v.id].toetsGoed).length, cijfer = cijferVan(goed, vs.length);
    el.innerHTML = `<div class="feedback ${cijfer >= 5.5 ? "goed" : "fout"}" style="display:block; font-size:1.05rem;">
        🏆 Je cijfer: <strong>${cijfer.toFixed(1).replace(".", ",")}</strong> · ${goed} van ${vs.length} goed</div>
      <p id="toetsOpslag" class="klein" style="margin:8px 0 14px;">${S.proef ? "Proefmodus: niet opgeslagen." : S.toetsOpgeslagen ? "✓ Je uitslag is opgeslagen bij je docent." : ""}</p>` +
      vs.map(v => { const x = S.items[v.id] || {}; const p = (x.pogingen || [])[0] || {};
        return `<div class="toets-vraag ${x.toetsGoed ? "goed" : "fout"}"><strong>Vraag ${v.nr}.</strong> ${esc(v.context)} <strong>${esc(v.vraag)}</strong>
          <div style="margin-top:6px;">Jouw antwoord: <strong>${esc((p.antw || "[–]").slice(1, -1))}</strong> ${x.toetsGoed ? "✅" : `❌ · goed antwoord: <strong>${geld(v.antwoord)}</strong>`}</div></div>`; }).join("") +
      `<button class="btn-cyaan" onclick="openExport()">📋 Kopieer resultaten voor Forms</button>`;
    if (!S.toetsOpgeslagen && !S.proef) toetsNaarDocent();
    return;
  }
  el.innerHTML = `<div class="feedback hint" style="display:block; margin-bottom:14px;">⚠️ Je hebt <strong>één poging</strong>. Er zijn geen hints. Schrijf bij elke vraag je berekening op en typ dan alleen het getal als antwoord. De rekenmachine mag je gebruiken.</div>
    ` +
    vs.map(v => `<div class="toets-vraag"><strong>Vraag ${v.nr}.</strong> ${esc(v.context)}<div style="font-weight:700; color:var(--paars-donker); margin-top:4px;">${esc(v.vraag)}</div>
      <textarea id="tb${v.nr}" placeholder="Jouw berekening"></textarea>
      <input id="ta${v.nr}" type="text" inputmode="decimal" placeholder="Antwoord" autocomplete="off"></div>`).join("") +
    `<button class="btn-primary" onclick="leverToetsIn()">Lever de toets in 🏁</button><div id="toetsMelding" class="feedback"></div>`;
}
const cijferVan = (goed, tot) => Math.round((goed / tot * 9 + 1) * 10) / 10;
function leverToetsIn() {
  const vs = toetsVragen();
  const leeg = vs.filter(v => leesGetal($("ta" + v.nr).value) == null).length;
  if (leeg && !confirm(`Je hebt ${leeg} ${leeg === 1 ? "vraag" : "vragen"} nog niet (goed) ingevuld. Toch inleveren?`)) return;
  if (!leeg && !confirm("Weet je zeker dat je de toets wilt inleveren? Je hebt maar één poging.")) return;
  const ms = Date.now() - toetsStart;
  vs.forEach(v => {
    const a = leesGetal($("ta" + v.nr).value), goed = zelfde(a, v.antwoord), ber = $("tb" + v.nr).value.trim();
    S.items[v.id] = { label: "Toets " + v.nr, vraag: v.vraag, tekst: v.context + "\n" + v.vraag, toets: true, sec: "toets", secTitel: "Eindbaas-toets",
      volg: 100 + v.nr, juist: "[" + geld(v.antwoord) + "]", opgelost: true, toetsGoed: goed, hint: 0, tijd: Math.round(ms / vs.length),
      berekeningen: ber ? [ber.slice(0, 300)] : [],
      pogingen: [{ goed, antw: "[" + (a == null ? ($("ta" + v.nr).value.trim() || "…") : geld(a)) + "]", cat: goed ? undefined : (a == null ? "Niet ingevuld" : "Fout antwoord") }] };
  });
  S.toetsKlaar = true; Stad.toetsKlaar();
  const goed = vs.filter(v => S.items[v.id].toetsGoed).length;
  if (goed >= 9) S.game.badges.toets = true;
  bewaar(); wolkNu(); tekenToets(); scrollTo(0, 0);
}
async function toetsNaarDocent() {
  const el = $("toetsOpslag"), vs = toetsVragen();
  if (!db()) { if (el) el.textContent = "Online opslaan staat uit. Gebruik de kopieerknop."; return; }
  const goed = vs.filter(v => S.items[v.id] && S.items[v.id].toetsGoed).length, cijfer = cijferVan(goed, vs.length);
  try {
    const { error } = await db().from(CFG.TABEL || "resultaten").insert({
      leerling: S.naam, klas: S.klas || null, module: MODULE + " · eindtoets", cijfer, score: goed, totaal: vs.length, gokkans: null,
      samenvatting: `Eindbaas-toets (${S.niveau === "k" ? "kader" : "basis"}): ${goed} van ${vs.length} goed. Missies: ${opgelostAantal()} van ${MISSIES.length} gehaald.`,
      export_tekst: exportTekst(), sessie_start: S.start, code: S.code || null,
      details: { niveau: S.niveau, vragen: vs.map(v => ({ id: v.id, goed: !!S.items[v.id].toetsGoed, antwoord: S.items[v.id].pogingen[0].antw })) }
    });
    if (error) throw error;
    S.toetsOpgeslagen = true; bewaar();
    if (el) { el.style.color = "var(--groen)"; el.textContent = "✓ Je uitslag is opgeslagen bij je docent."; }
  } catch (e) { if (el) { el.style.color = "var(--rood)"; el.textContent = "Opslaan bij je docent lukte niet. Gebruik de kopieerknop."; } }
}

/* =============================================================
   EXPORT VOOR FORMS
   ============================================================= */
function exportTekst() {
  const regels = [
    `GTW Prijsjacht (Grand Theft Wiskunde) – ${MODULE}`,
    `Leerling: ${S.naam}`, `Klas: ${S.klas || "-"}`, `Niveau: ${S.niveau === "k" ? "2 Kader (2KB)" : "2 Basis (2BB)"}`,
    `Code: ${S.code || "-"}`, `Datum: ${new Date().toLocaleString("nl-NL")}`, "",
    `Vragen gemaakt: ${vragenAantal()} van ${VRAGEN_DOEL} (${(S.vragen && S.vragen.inEens) || 0} in één keer goed)`,
    `Missies gehaald: ${opgelostAantal()} van ${MISSIES.length}`,
    `Punten missies: ${MISSIES.reduce((t, m) => t + ((S.items[m.id] && S.items[m.id].punten) || 0), 0)} van ${MISSIES.length * 2}`,
    `Bespaard: ${eur(S.bespaard || 0)} · Munten: ${S.game.munten}`, ""
  ];
  WIJKEN.forEach(w => {
    regels.push(w.naam);
    MISSIES.filter(m => m.wijk === w.id).forEach(m => {
      const x = S.items[m.id];
      const st = !x || (!x.pogingen.length && !x.overgeslagen) ? "nog niet gemaakt" : x.opgelost ? `goed (${x.punten} pt, ${x.pogingen.length} ${x.pogingen.length === 1 ? "poging" : "pogingen"}${x.hint ? ", hint" : ""})` : x.overgeslagen ? "overgeslagen" : "nog niet goed";
      regels.push(`  Missie ${m.nr} ${m.titel}: ${st}`);
    });
  });
  if (S.toetsKlaar) {
    const vs = toetsVragen(), goed = vs.filter(v => S.items[v.id] && S.items[v.id].toetsGoed).length;
    regels.push("", `Eindbaas-toets: ${goed} van ${vs.length} goed · cijfer ${cijferVan(goed, vs.length).toFixed(1).replace(".", ",")}`);
    vs.forEach(v => regels.push(`  Vraag ${v.nr}: ${S.items[v.id].toetsGoed ? "goed" : "fout"}`));
  } else regels.push("", "Eindbaas-toets: nog niet gemaakt");
  return regels.join("\n") + (typeof tankSamenvatting === "function" ? tankSamenvatting() : "");
}
function openExport() { $("exportTekst").value = exportTekst(); $("exportMelding").textContent = ""; openModal("modalExport"); }
async function kopieerExport() {
  const t = $("exportTekst");
  try { await navigator.clipboard.writeText(t.value); $("exportMelding").textContent = "Gekopieerd! Plak het met Ctrl+V in Forms of Teams."; }
  catch (e) { t.select(); $("exportMelding").textContent = "Kopiëren lukte niet automatisch. De tekst is geselecteerd: druk op Ctrl+C."; }
}
function downloadTxt() {
  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([exportTekst()], { type: "text/plain" }));
    a.download = "gta-prijsjacht_" + (S.naam || "leerling").replace(/[^A-Za-z0-9_-]+/g, "_") + ".txt";
    document.body.appendChild(a); a.click(); a.remove();
    $("exportMelding").textContent = "Bestand gedownload.";
  } catch (e) { $("exportMelding").textContent = "Downloaden lukt hier niet. Gebruik de kopieerknop."; }
}

/* =============================================================
   OPSTART
   ============================================================= */
$("inCode").addEventListener("keydown", e => { if (e.key === "Enter") laadVoortgang(); });
$("inAntwoord").addEventListener("keydown", e => { if (e.key === "Enter") controleerAntwoord(); });
$("inNaam").addEventListener("input", () => { $("inNaam").style.borderColor = ""; });
// Op een gedeelde computer altijd eerst het startscherm; wel een knop om verder te gaan als jezelf.
(function () {
  let oud = null; try { oud = JSON.parse(localStorage.getItem(OPSLAG)); } catch (e) {}
  if (!oud || !oud.naam || oud.module !== MODULE) return;
  const box = document.createElement("div");
  box.style.marginTop = "12px";
  box.innerHTML = `<button class="btn-sec" style="width:100%;">Verder als ${esc(oud.naam)}${oud.code ? " (" + esc(oud.code) + ")" : ""}</button>`;
  box.firstChild.onclick = () => { S = oud; S.game = Object.assign(nieuweStaat("", "", "b").game, S.game || {}); huidig = Math.min(S.huidig || 0, MISSIES.length - 1); naarSpel(); };
  $("loginMelding").before(box);
})();

/* =============================================================
   POP-UP: de missie en de vragen verschijnen als pop-up boven de stad.
   Het spel pauzeert zolang de pop-up open is. Klik op de missie linksboven
   in de stad (of op 📋 Missie) om hem weer te openen.
   ============================================================= */
function openMissie() {
  if (!S || $("schermSpel").classList.contains("hidden")) return;
  zetRekenmachine("rmPlekMissie");
  if (!$("modalMissie").classList.contains("open")) openModal("modalMissie");
}
function sluitMissie() { sluitModal("modalMissie"); }

/* =============================================================
   EXTRA MUNTEN VOOR JE BEREKENING: schrijf je berekening op (met een
   getal en een rekenteken, bijv. 3,5 × 1000 = 3500) en je krijgt +2 🪙 extra
   bij een goed antwoord.
   ============================================================= */
const BEREKENING_BONUS = 2;
const berekeningOk = s => { s = String(s || ""); return /\d/.test(s) && /[x×*:\/+\-−=÷]/.test(s) && s.replace(/\s/g, "").length >= 3; };
function berekeningBeloning(ber) {
  if (!S || !berekeningOk(ber)) return "";
  S.game.munten += BEREKENING_BONUS; S.game.verdiend += BEREKENING_BONUS; S.game.berekeningBonus = (S.game.berekeningBonus || 0) + 1;
  updateHud();
  return ` <span class="munt-erbij">+${BEREKENING_BONUS} 🪙 voor je berekening</span>`;
}
const BER_LABEL = `✍️ Je berekening <span class="ber-bonus">+${2} 🪙 extra als je hem opschrijft!</span>`;
