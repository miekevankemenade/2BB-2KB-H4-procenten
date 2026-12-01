/* =========================================================
   PROFESSOR PI PLUIS – spellaag voor de oefenapp
   ---------------------------------------------------------
   Dit bestand haakt aan op de bestaande app. De code in
   index.html blijft zoals hij is. Haal je de regel
   <script src="pipluis.js"></script> weg, dan is de app weer
   precies de oude.

   Wat het doet:
   - Pi Pluis staat in beeld en reageert op goed, fout en hints.
   - Elk tabblad met opdrachten is een level met 1 tot 3 sterren.
   - Leerlingen verdienen munten, reeksen en badges.
   - In de winkel kopen ze kunstjes, tovereffecten en kaders.
   Alles wordt bewaard in S.game en gaat dus mee met de
   leerlingcode (localStorage en Supabase).
   De oefentoets blijft een toets: Pi Pluis verklapt daar niets.
   ========================================================= */
(function(){
"use strict";
if (typeof ITEMS === 'undefined' || typeof render !== 'function') return;

/* ---------- instellingen (pas gerust aan) ---------- */
const MAP = 'pipluis/';
const MUNTEN = {ineens: 10, tweede: 5, daarna: 2, reeksBonus: 5, perSter: 10};
const STER3 = 0.85, STER2 = 0.6;            // deel van de punten voor 3 en 2 sterren
const LEVELS = SECTIES.filter(s => !s.toets);
const levelsNu = () => LEVELS.filter(l => !window.lesSecActief || window.lesSecActief(l));

const WINKEL = [
  {id: 'k-juichen',  soort: 'kunstje', naam: 'Juichsprong',     prijs: 30, pose: 'juichen',  tekst: 'Pi Pluis springt als je het goed hebt.'},
  {id: 'k-knipoog',  soort: 'kunstje', naam: 'Knipoog',         prijs: 40, pose: 'knipoog',  tekst: 'Pi Pluis geeft je een knipoog.'},
  {id: 'k-strooien', soort: 'kunstje', naam: 'Sterrenstrooier', prijs: 60, pose: 'strooien', tekst: 'Pi Pluis strooit met sterren.'},
  {id: 'k-toveren',  soort: 'kunstje', naam: 'Toverstaf',       prijs: 90, pose: 'toveren',  tekst: 'Pi Pluis tovert met zijn staf.'},
  {id: 'e-som',      soort: 'effect',  naam: 'Plus en min',     prijs: 20, tekens: ['➕', '➖', '✖️', '➗'], tekst: 'Rekentekens in plaats van sterren.'},
  {id: 'e-confetti', soort: 'effect',  naam: 'Confetti',        prijs: 40, tekens: ['🟣', '🔵', '🟡', '🩷', '🟢'], tekst: 'Gekleurde confetti.'},
  {id: 'e-pi',       soort: 'effect',  naam: 'Pi-regen',        prijs: 60, tekens: ['π', 'π', '✨'], tekst: 'Het regent π.'},
  {id: 'r-roze',     soort: 'kader',   naam: 'Roze kader',      prijs: 15, kleur: '#E924D5', tekst: 'Een roze rand om Pi Pluis.'},
  {id: 'r-cyaan',    soort: 'kader',   naam: 'Blauw kader',     prijs: 15, kleur: '#45EDFF', tekst: 'Een lichtblauwe rand om Pi Pluis.'},
  {id: 'r-goud',     soort: 'kader',   naam: 'Gouden kader',    prijs: 70, kleur: '#F2B90E', tekst: 'Een gouden rand om Pi Pluis.'},
  {id: 'r-regen',     soort: 'kader',   naam: 'Regenboogkader',  prijs: 120, kleur: 'regenboog', tekst: 'Een rand in alle kleuren.'},
  {id: 'c-roze',     soort: 'kleur',   naam: 'Roze vacht',      prijs: 40,  draai: 290, tekst: 'Pi Pluis wordt roze.'},
  {id: 'c-blauw',    soort: 'kleur',   naam: 'Blauwe vacht',    prijs: 40,  draai: 175, tekst: 'Pi Pluis wordt blauw.'},
  {id: 'c-groen',    soort: 'kleur',   naam: 'Groene vacht',    prijs: 40,  draai: 85,  tekst: 'Pi Pluis wordt groen.'},
  {id: 'c-paars',    soort: 'kleur',   naam: 'Paarse vacht',    prijs: 60,  draai: 245, tekst: 'Pi Pluis wordt paars.'},
  {id: 'c-goud',     soort: 'kleur',   naam: 'Gouden vacht',    prijs: 100, draai: 10,  extra: 'saturate(1.6) brightness(1.1)', tekst: 'Pi Pluis glanst als goud.'},
  {id: 'c-regen',    soort: 'kleur',   naam: 'Regenboogvacht',  prijs: 200, draai: 'regenboog', tekst: 'Pi Pluis verandert steeds van kleur.'},
  {id: 'd-kat',      soort: 'dier',    naam: 'Kat',             prijs: 60,  dier: 'kat',       tekst: 'Een kat die met Pi Pluis meeloopt.'},
  {id: 'd-hond',     soort: 'dier',    naam: 'Hond',            prijs: 60,  dier: 'hond',      tekst: 'Een vrolijke hond.'},
  {id: 'd-konijn',   soort: 'dier',    naam: 'Konijn',          prijs: 80,  dier: 'konijn',    tekst: 'Een zacht konijn.'},
  {id: 'd-vogel',    soort: 'dier',    naam: 'Parkiet',         prijs: 80,  dier: 'vogel',     tekst: 'Een groene parkiet.'},
  {id: 'd-schild',   soort: 'dier',    naam: 'Schildpad',       prijs: 100, dier: 'schildpad', tekst: 'Een rustige schildpad.'},
  {id: 'd-uil',      soort: 'dier',    naam: 'Uil',             prijs: 150, dier: 'uil',       tekst: 'Een slimme uil, net als Pi Pluis.'},
  {id: 'h-huisje',   soort: 'huis',    naam: 'Huisje',          prijs: 80,  huis: 'huisje',    tekst: 'Een gezellig huisje met een rood dak.'},
  {id: 'h-boomhut',  soort: 'huis',    naam: 'Boomhut',         prijs: 120, huis: 'boomhut',   tekst: 'Een hut hoog in de boom.'},
  {id: 'h-iglo',     soort: 'huis',    naam: 'Iglo',            prijs: 150, huis: 'iglo',      tekst: 'Een iglo onder het noorderlicht.'},
  {id: 'h-kasteel',  soort: 'huis',    naam: 'Kasteel',         prijs: 250, huis: 'kasteel',   tekst: 'Een kasteel met vlaggen.'},
  {id: 'h-ruimte',   soort: 'huis',    naam: 'Ruimtehuis',      prijs: 300, huis: 'ruimte',    tekst: 'Een huis op de maan.'},
  {id: 'v-step',     soort: 'voertuig', naam: 'Step',           prijs: 50,  voertuig: 'step',    tekst: 'Een snelle step.'},
  {id: 'v-skate',    soort: 'voertuig', naam: 'Skateboard',     prijs: 70,  voertuig: 'skate',   tekst: 'Een skateboard met roze wielen.'},
  {id: 'v-fiets',    soort: 'voertuig', naam: 'Fiets',          prijs: 90,  voertuig: 'fiets',   tekst: 'Een fiets met een bel.'},
  {id: 'v-scooter',  soort: 'voertuig', naam: 'Scooter',        prijs: 150, voertuig: 'scooter', tekst: 'Een cyaan scooter.'},
  {id: 'v-auto',     soort: 'voertuig', naam: 'Auto',           prijs: 220, voertuig: 'auto',    tekst: 'Een kleine paarse auto.'},
  {id: 'v-ballon',   soort: 'voertuig', naam: 'Luchtballon',    prijs: 280, voertuig: 'ballon',  tekst: 'Een luchtballon die zweeft.'},
  {id: 'v-raket',    soort: 'voertuig', naam: 'Raket',          prijs: 350, voertuig: 'raket',   tekst: 'Een raket naar de maan.'},
  {id: 't-oceaan',   soort: 'thema', naam: 'Oceaan',          prijs: 80,  kleuren: {paars: '#0B4F8A', roze: '#0FA3B1', cyaan: '#7FE7F2', bg: '#EEF8FC', lijn: '#CFE6F0', tekst: '#0B2A40', zacht: '#4D6B80', 'paars-licht': '#E1EFF8', 'roze-licht': '#DDF5F7', 'cyaan-licht': '#E4FBFD'}, tekst: 'Blauw en zeegroen, zoals de zee.'},
  {id: 't-bos',      soort: 'thema', naam: 'Bos',             prijs: 80,  kleuren: {paars: '#1F6B3A', roze: '#D9692A', cyaan: '#A8E6A1', bg: '#F2F8EE', lijn: '#D3E6CB', tekst: '#173322', zacht: '#56705C', 'paars-licht': '#E3F1E6', 'roze-licht': '#FBEADF', 'cyaan-licht': '#EAF8E7'}, tekst: 'Groen en oranje, zoals in het bos.'},
  {id: 't-snoep',    soort: 'thema', naam: 'Snoep',           prijs: 100, kleuren: {paars: '#B0287A', roze: '#F2508F', cyaan: '#FFD35C', bg: '#FFF4F8', lijn: '#F6D6E4', tekst: '#4A1033', zacht: '#8A5A72', 'paars-licht': '#FBE3F0', 'roze-licht': '#FFE4EE', 'cyaan-licht': '#FFF6D9'}, tekst: 'Roze en geel, zo zoet als snoep.'},
  {id: 't-zon',      soort: 'thema', naam: 'Zonsondergang',   prijs: 120, kleuren: {paars: '#9A2E1C', roze: '#E8592A', cyaan: '#FFC857', bg: '#FFF6EE', lijn: '#F4DCC8', tekst: '#3E1A10', zacht: '#80594A', 'paars-licht': '#F8E4DE', 'roze-licht': '#FDE6DC', 'cyaan-licht': '#FFF2D6'}, tekst: 'Warme kleuren van de avondzon.'},
  {id: 't-ijs',      soort: 'thema', naam: 'IJs',             prijs: 120, kleuren: {paars: '#3C4FA8', roze: '#7B8CE0', cyaan: '#BFEFFF', bg: '#F5F8FF', lijn: '#DCE3F7', tekst: '#1B2350', zacht: '#5B6490', 'paars-licht': '#E6EAFA', 'roze-licht': '#ECEFFD', 'cyaan-licht': '#EAF9FF'}, tekst: 'Koel blauw, zo fris als ijs.'},
  {id: 't-nacht',    soort: 'thema', naam: 'Nacht',           prijs: 200, kleuren: {paars: '#2E2378', roze: '#D63CB8', cyaan: '#8FE3FF', bg: '#E8E5F6', lijn: '#C9C2E6', tekst: '#1A1240', zacht: '#5A5285', 'paars-licht': '#DCD7F2', 'roze-licht': '#F4DDF0', 'cyaan-licht': '#E0F7FF'}, tekst: 'Donkerblauw en sterren, zoals de nacht.'}
];
const PP_SRC = n => (typeof PP_PLAATJES !== 'undefined' ? PP_PLAATJES[n] : MAP + n + '.webp');
const STANDAARD = {kunstje: {naam: 'Blij', pose: 'blij'}, effect: {naam: 'Sterren', tekens: ['⭐', '✨']}, kader: {naam: 'Paars kader', kleur: '#5E0696'},
  kleur: {naam: 'Oranje vacht', draai: 0}, dier: {naam: 'Geen dier', dier: ''}, huis: {naam: 'Geen huis', huis: ''}, voertuig: {naam: 'Geen voertuig', voertuig: ''}, thema: {naam: 'Huisstijl', kleuren: null}};
/* ---------- tekeningen voor dieren en huizen (eigen SVG, viewBox 0 0 100 100) ---------- */
const DIER_SVG = {
  kat: `<ellipse cx="55" cy="72" rx="26" ry="18" fill="#9AA0AC"/><path d="M78 70 Q96 60 90 40" stroke="#9AA0AC" stroke-width="7" fill="none" stroke-linecap="round"/>
    <circle cx="40" cy="48" r="20" fill="#AEB4BF"/><path d="M24 38 L26 18 L38 30 Z M56 38 L54 18 L42 30 Z" fill="#AEB4BF"/><path d="M27 33 L28 23 L35 30 Z M53 33 L52 23 L45 30 Z" fill="#F3B6C8"/>
    <ellipse cx="33" cy="46" rx="3.5" ry="5" fill="#2A0A46"/><ellipse cx="47" cy="46" rx="3.5" ry="5" fill="#2A0A46"/><circle cx="34" cy="44.5" r="1.2" fill="#fff"/><circle cx="48" cy="44.5" r="1.2" fill="#fff"/>
    <path d="M38 54 L42 54 L40 57 Z" fill="#E87A9A"/><path d="M22 55 H33 M22 59 L33 57 M58 55 H47 M58 59 L47 57" stroke="#555" stroke-width="1"/>`,
  hond: `<ellipse cx="58" cy="72" rx="25" ry="17" fill="#C98A4B"/><path d="M80 66 Q92 58 88 48" stroke="#C98A4B" stroke-width="6" fill="none" stroke-linecap="round"/>
    <circle cx="40" cy="48" r="20" fill="#E0A464"/><ellipse cx="22" cy="48" rx="7" ry="15" fill="#8B5A2B" transform="rotate(15 22 48)"/><ellipse cx="58" cy="48" rx="7" ry="15" fill="#8B5A2B" transform="rotate(-15 58 48)"/>
    <ellipse cx="40" cy="57" rx="11" ry="8" fill="#F5D7B0"/><ellipse cx="40" cy="53" rx="4" ry="3" fill="#2A0A46"/><circle cx="33" cy="44" r="3.5" fill="#2A0A46"/><circle cx="47" cy="44" r="3.5" fill="#2A0A46"/>
    <circle cx="34" cy="43" r="1.1" fill="#fff"/><circle cx="48" cy="43" r="1.1" fill="#fff"/><path d="M40 57 Q40 62 44 62" stroke="#2A0A46" stroke-width="1.5" fill="none"/><ellipse cx="44" cy="64" rx="3" ry="2.4" fill="#E87A9A"/>`,
  konijn: `<ellipse cx="54" cy="74" rx="22" ry="16" fill="#F4F0EA"/><circle cx="74" cy="76" r="6" fill="#fff"/>
    <ellipse cx="32" cy="22" rx="6" ry="18" fill="#F4F0EA"/><ellipse cx="48" cy="22" rx="6" ry="18" fill="#F4F0EA"/><ellipse cx="32" cy="22" rx="3" ry="13" fill="#F3B6C8"/><ellipse cx="48" cy="22" rx="3" ry="13" fill="#F3B6C8"/>
    <circle cx="40" cy="52" r="17" fill="#FBF8F3"/><circle cx="34" cy="50" r="3" fill="#2A0A46"/><circle cx="46" cy="50" r="3" fill="#2A0A46"/><circle cx="35" cy="49" r="1" fill="#fff"/><circle cx="47" cy="49" r="1" fill="#fff"/>
    <path d="M38 57 L42 57 L40 59.5 Z" fill="#E87A9A"/><circle cx="29" cy="57" r="3" fill="#F7C9D6"/><circle cx="51" cy="57" r="3" fill="#F7C9D6"/>`,
  vogel: `<rect x="10" y="84" width="80" height="5" rx="2.5" fill="#8B5A2B"/><path d="M60 62 L84 74 L66 76 Z" fill="#1E9E6A"/>
    <ellipse cx="48" cy="58" rx="22" ry="24" fill="#3CC47C"/><ellipse cx="50" cy="66" rx="13" ry="14" fill="#F5E66A"/><path d="M40 60 Q58 56 66 70 Q50 74 40 60 Z" fill="#23A365"/>
    <circle cx="40" cy="48" r="4" fill="#2A0A46"/><circle cx="41" cy="47" r="1.3" fill="#fff"/><path d="M26 50 L34 46 L34 55 Z" fill="#F29A0E"/><path d="M44 82 V86 M54 82 V86" stroke="#F29A0E" stroke-width="2.5"/>`,
  schildpad: `<ellipse cx="22" cy="70" rx="10" ry="8" fill="#7CC36B"/><circle cx="19" cy="68" r="2" fill="#2A0A46"/><path d="M15 73 Q19 75 22 73" stroke="#2A0A46" stroke-width="1.2" fill="none"/>
    <ellipse cx="34" cy="82" rx="6" ry="4" fill="#7CC36B"/><ellipse cx="72" cy="82" rx="6" ry="4" fill="#7CC36B"/><path d="M80 74 L90 77 L80 79 Z" fill="#7CC36B"/>
    <path d="M28 78 Q30 46 54 44 Q78 46 80 78 Z" fill="#4E8F3A"/><path d="M42 50 L54 58 L66 50 M54 58 V78 M36 66 L54 58 L72 66" stroke="#2F6B23" stroke-width="2.5" fill="none"/><rect x="26" y="76" width="56" height="5" rx="2.5" fill="#B6873E"/>`,
  uil: `<ellipse cx="50" cy="60" rx="26" ry="30" fill="#8C6A4F"/><path d="M28 36 L32 20 L42 32 Z M72 36 L68 20 L58 32 Z" fill="#8C6A4F"/><ellipse cx="50" cy="70" rx="15" ry="17" fill="#D9C2A3"/>
    <circle cx="39" cy="46" r="10" fill="#fff"/><circle cx="61" cy="46" r="10" fill="#fff"/><circle cx="39" cy="47" r="5.5" fill="#2A0A46"/><circle cx="61" cy="47" r="5.5" fill="#2A0A46"/><circle cx="41" cy="45" r="1.8" fill="#fff"/><circle cx="63" cy="45" r="1.8" fill="#fff"/>
    <path d="M46 54 L54 54 L50 61 Z" fill="#F29A0E"/><path d="M42 66 L46 70 L50 66 L54 70 L58 66" stroke="#A88A6A" stroke-width="1.5" fill="none"/><path d="M40 90 V94 M60 90 V94" stroke="#F29A0E" stroke-width="3"/>`
};
const HUIS_SVG = {
  huisje: `<rect width="100" height="100" fill="#BDEBFF"/><circle cx="84" cy="16" r="8" fill="#FFE27A"/><rect y="74" width="100" height="26" fill="#7CCB6A"/>
    <rect x="18" y="44" width="64" height="38" fill="#FFF4E0" stroke="#C9A87C" stroke-width="1.5"/><path d="M12 46 L50 18 L88 46 Z" fill="#E24B4B"/><rect x="42" y="58" width="16" height="24" rx="2" fill="#8B5A2B"/>
    <rect x="24" y="52" width="12" height="12" fill="#BDEBFF" stroke="#fff" stroke-width="2"/><rect x="64" y="52" width="12" height="12" fill="#BDEBFF" stroke="#fff" stroke-width="2"/><rect x="66" y="22" width="7" height="14" fill="#9B3A3A"/>`,
  boomhut: `<rect width="100" height="100" fill="#CFF3FF"/><rect y="80" width="100" height="20" fill="#6DBB5C"/><rect x="44" y="38" width="12" height="46" fill="#8B5A2B"/>
    <circle cx="50" cy="24" r="22" fill="#3FA34D"/><circle cx="30" cy="32" r="14" fill="#4DB45A"/><circle cx="70" cy="32" r="14" fill="#4DB45A"/>
    <rect x="28" y="44" width="44" height="22" fill="#C98A4B" stroke="#8B5A2B" stroke-width="2"/><path d="M24 46 L50 32 L76 46 Z" fill="#9B5E2E"/><rect x="45" y="52" width="10" height="14" fill="#6B3E1A"/>
    <rect x="33" y="50" width="8" height="7" fill="#FFF4C2"/><path d="M66 66 V84 M74 66 V84 M66 70 H74 M66 75 H74 M66 80 H74" stroke="#8B5A2B" stroke-width="1.8"/>`,
  kasteel: `<rect width="100" height="100" fill="#E7DBFF"/><rect y="82" width="100" height="18" fill="#7CCB6A"/>
    <rect x="22" y="40" width="56" height="44" fill="#C9C3D6"/><rect x="12" y="28" width="16" height="56" fill="#B7B0C8"/><rect x="72" y="28" width="16" height="56" fill="#B7B0C8"/>
    <path d="M12 28 h4 v-5 h4 v5 h4 v-5 h4 v5 M72 28 h4 v-5 h4 v5 h4 v-5 h4 v5 M22 40 h6 v-5 h6 v5 h6 v-5 h6 v5 h6 v-5 h6 v5 h6 v-5 h6 v5" fill="#B7B0C8" stroke="#B7B0C8"/>
    <path d="M42 84 V66 Q50 56 58 66 V84 Z" fill="#6B3E1A"/><path d="M20 12 V28 M20 12 L30 16 L20 20" stroke="#5E0696" stroke-width="2" fill="#E924D5"/><path d="M80 12 V28 M80 12 L90 16 L80 20" stroke="#5E0696" stroke-width="2" fill="#45EDFF"/>
    <rect x="17" y="42" width="6" height="9" rx="3" fill="#5E0696"/><rect x="77" y="42" width="6" height="9" rx="3" fill="#5E0696"/>`,
  iglo: `<rect width="100" height="100" fill="#1E2A5A"/><circle cx="20" cy="18" r="1.4" fill="#fff"/><circle cx="70" cy="12" r="1.2" fill="#fff"/><circle cx="88" cy="30" r="1.4" fill="#fff"/><circle cx="44" cy="24" r="1" fill="#fff"/>
    <path d="M0 40 Q25 30 50 42 T100 36" stroke="#45EDFF" stroke-width="4" fill="none" opacity=".6"/><path d="M0 48 Q30 38 60 50 T100 44" stroke="#E924D5" stroke-width="3" fill="none" opacity=".45"/>
    <rect y="76" width="100" height="24" fill="#EAF6FF"/><path d="M16 80 Q16 44 50 44 Q84 44 84 80 Z" fill="#F7FCFF"/><path d="M22 70 H78 M18 60 H82 M28 52 H72 M40 46 V52 M60 46 V52 M34 52 V60 M66 52 V60 M30 60 V70 M70 60 V70 M50 60 V70" stroke="#BFD9EA" stroke-width="1.5"/>
    <path d="M40 80 V68 Q50 60 60 68 V80 Z" fill="#2A3B70"/>`,
  ruimte: `<rect width="100" height="100" fill="#140A2E"/><circle cx="14" cy="14" r="1.3" fill="#fff"/><circle cx="40" cy="8" r="1" fill="#fff"/><circle cx="86" cy="20" r="1.5" fill="#fff"/><circle cx="66" cy="34" r="1" fill="#fff"/><circle cx="10" cy="44" r="1" fill="#fff"/>
    <circle cx="80" cy="66" r="14" fill="#E924D5" opacity=".85"/><ellipse cx="80" cy="66" rx="24" ry="5" fill="none" stroke="#45EDFF" stroke-width="2"/>
    <ellipse cx="38" cy="88" rx="46" ry="14" fill="#5B5577"/><circle cx="22" cy="86" r="4" fill="#4A4566"/><circle cx="52" cy="92" r="3" fill="#4A4566"/>
    <path d="M24 80 Q24 52 40 52 Q56 52 56 80 Z" fill="#DDE6F5"/><circle cx="40" cy="66" r="8" fill="#45EDFF" stroke="#5E0696" stroke-width="2"/><rect x="38" y="42" width="4" height="10" fill="#9AA0AC"/><circle cx="40" cy="41" r="3" fill="#E924D5"/>`
};
const VOERTUIG_SVG = {
  step: `<rect x="18" y="74" width="58" height="6" rx="3" fill="#E924D5"/><path d="M72 76 L66 22" stroke="#5E0696" stroke-width="5" stroke-linecap="round"/><path d="M56 22 H76" stroke="#2A0A46" stroke-width="6" stroke-linecap="round"/>
    <circle cx="24" cy="84" r="9" fill="#2A0A46"/><circle cx="24" cy="84" r="4" fill="#C9C3D6"/><circle cx="74" cy="84" r="9" fill="#2A0A46"/><circle cx="74" cy="84" r="4" fill="#C9C3D6"/>`,
  skate: `<path d="M10 64 Q14 74 24 74 H76 Q86 74 90 64" stroke="#5E0696" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M20 70 H80" stroke="#45EDFF" stroke-width="3"/>
    <rect x="24" y="76" width="8" height="5" fill="#9AA0AC"/><rect x="68" y="76" width="8" height="5" fill="#9AA0AC"/><circle cx="28" cy="86" r="7" fill="#E924D5"/><circle cx="72" cy="86" r="7" fill="#E924D5"/><circle cx="28" cy="86" r="2.5" fill="#fff"/><circle cx="72" cy="86" r="2.5" fill="#fff"/>`,
  fiets: `<circle cx="24" cy="70" r="16" fill="none" stroke="#2A0A46" stroke-width="4"/><circle cx="76" cy="70" r="16" fill="none" stroke="#2A0A46" stroke-width="4"/><circle cx="24" cy="70" r="2.5" fill="#2A0A46"/><circle cx="76" cy="70" r="2.5" fill="#2A0A46"/>
    <path d="M24 70 L42 44 L68 44 L76 70 M42 44 L50 70 L68 44 M50 70 L24 70" stroke="#E924D5" stroke-width="4.5" fill="none" stroke-linejoin="round"/><path d="M40 36 H50 M66 44 L62 30 H72" stroke="#5E0696" stroke-width="4.5" stroke-linecap="round" fill="none"/><circle cx="72" cy="30" r="3" fill="#F2B90E"/>`,
  scooter: `<path d="M20 74 Q20 56 36 56 H58 L66 34 H74" stroke="#2BB7C9" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 70 Q16 54 40 54 H60 Q76 54 82 70 Z" fill="#45EDFF"/><rect x="30" y="46" width="22" height="7" rx="3.5" fill="#2A0A46"/>
    <circle cx="72" cy="31" r="4" fill="#FFE27A"/><circle cx="24" cy="78" r="10" fill="#2A0A46"/><circle cx="24" cy="78" r="4" fill="#C9C3D6"/><circle cx="76" cy="78" r="10" fill="#2A0A46"/><circle cx="76" cy="78" r="4" fill="#C9C3D6"/>`,
  auto: `<path d="M8 72 V58 Q8 52 16 50 L28 36 Q32 32 40 32 H64 Q72 32 76 38 L84 50 Q92 52 92 60 V72 Z" fill="#5E0696"/><path d="M32 38 H48 V50 H22 Z M54 38 H66 Q70 38 72 42 L78 50 H54 Z" fill="#BDEBFF"/>
    <rect x="84" y="56" width="8" height="5" rx="2" fill="#FFE27A"/><rect x="8" y="56" width="6" height="5" rx="2" fill="#E24B4B"/><path d="M50 52 V70" stroke="#4A0478" stroke-width="1.5"/>
    <circle cx="28" cy="74" r="10" fill="#2A0A46"/><circle cx="28" cy="74" r="4.5" fill="#C9C3D6"/><circle cx="72" cy="74" r="10" fill="#2A0A46"/><circle cx="72" cy="74" r="4.5" fill="#C9C3D6"/>`,
  ballon: `<path d="M50 8 C24 8 18 34 30 50 L42 64 H58 L70 50 C82 34 76 8 50 8 Z" fill="#E924D5"/><path d="M50 8 C40 14 38 40 44 64 M50 8 C60 14 62 40 56 64" stroke="#45EDFF" stroke-width="5" fill="none"/>
    <path d="M42 64 L42 74 M58 64 L58 74" stroke="#8B5A2B" stroke-width="1.5"/><rect x="38" y="74" width="24" height="16" rx="3" fill="#C98A4B" stroke="#8B5A2B" stroke-width="1.5"/><path d="M38 80 H62" stroke="#8B5A2B" stroke-width="1.2"/>`,
  raket: `<path d="M50 6 Q68 20 66 58 H34 Q32 20 50 6 Z" fill="#F4F0EA" stroke="#C9C3D6" stroke-width="1.5"/><path d="M50 6 Q60 12 63 26 H37 Q40 12 50 6 Z" fill="#E924D5"/><circle cx="50" cy="38" r="7" fill="#45EDFF" stroke="#5E0696" stroke-width="2.5"/>
    <path d="M34 46 L20 64 L34 60 Z M66 46 L80 64 L66 60 Z" fill="#5E0696"/><rect x="40" y="58" width="20" height="6" fill="#9AA0AC"/><path d="M42 64 Q50 92 58 64 Z" fill="#F29A0E"/><path d="M46 64 Q50 80 54 64 Z" fill="#FFE27A"/>`
};
const svg = (inhoud, extra) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" ${extra || ''}>${inhoud}</svg>`;
const huisAchtergrond = id => HUIS_SVG[id] ? `url("data:image/svg+xml,${encodeURIComponent(svg(HUIS_SVG[id], 'preserveAspectRatio="xMidYMid slice"'))}")` : '';


const BADGES = [
  {id: 'eerste',   icoon: '⭐', naam: 'Eerste ster',    tekst: 'Je eerste opdracht goed.'},
  {id: 'ineens5',  icoon: '🎯', naam: 'In één keer',    tekst: '5 opdrachten in één keer goed.'},
  {id: 'reeks3',   icoon: '🔥', naam: 'Reeks van 3',    tekst: '3 keer achter elkaar in één keer goed.'},
  {id: 'reeks5',   icoon: '🚀', naam: 'Reeks van 5',    tekst: '5 keer achter elkaar in één keer goed.'},
  {id: 'doorzet',  icoon: '💪', naam: 'Doorzetter',     tekst: 'Goed na 3 of meer foute pogingen.'},
  {id: 'uitleg',   icoon: '👀', naam: 'Goed opgelet',   tekst: 'Een uitleg helemaal bekeken.'},
  {id: 'reken',    icoon: '✏️', naam: 'Nette rekenaar', tekst: '5 keer je berekening opgeschreven.'},
  {id: 'level',    icoon: '🏁', naam: 'Level gehaald',  tekst: 'Je eerste level af.'},
  {id: 'zonder',   icoon: '🧠', naam: 'Zonder hint',    tekst: 'Een heel level zonder hint.'},
  {id: 'ster3',    icoon: '🌟', naam: 'Drie sterren',   tekst: 'Een level met 3 sterren.'},
  {id: 'spaar',    icoon: '🪙', naam: 'Spaarder',       tekst: '100 munten verdiend.'},
  {id: 'alles',    icoon: '🏆', naam: 'Alles af',       tekst: 'Alle levels gehaald.'},
  {id: 'toets',    icoon: '🎓', naam: 'Toetsklaar',     tekst: 'De eindtoets ingeleverd.'},
  {id: 'thuis',    icoon: '🏠', naam: 'Eigen huis',     tekst: 'Een huis gekocht voor Pi Pluis.'},
  {id: 'dieren',   icoon: '🐾', naam: 'Dierenvriend',   tekst: '3 huisdieren gekocht.'},
  {id: 'opweg',    icoon: '🚀', naam: 'Op weg',         tekst: 'Een voertuig gekocht voor Pi Pluis.'},
  {id: 'stijl',    icoon: '🎨', naam: 'Eigen stijl',    tekst: 'Een thema gekocht voor de pagina.'}
];

const ZEG = {
  welkom:  ['Hoi! Ik ben Pi Pluis. Ik help je met oefenen.'],
  terug:   ['Fijn dat je er weer bent!'],
  nieuw:   ['Nieuwe opdracht. Lees eerst goed.', 'Deze kun jij. Lees rustig.', 'Welke getallen heb je nodig?'],
  goed2:   ['Top! In één keer goed.', 'Wauw, meteen raak!', 'Knap gedaan!', 'Yes! Dat is hem.'],
  goed1:   ['Goed zo! Je gaf niet op.', 'Mooi, nu klopt het.', 'Goed gedaan!'],
  goed0:   ['Het is gelukt. Doorzetten loont!', 'Goed dat je bleef proberen.'],
  fout:    ['Nog niet goed. Kijk nog eens.', 'Bijna. Probeer het nog een keer.', 'Hmm, dat klopt nog niet.'],
  fout2:   ['Zit je vast? Klik op Hint.'],
  leeg:    ['Vul eerst een antwoord in.'],
  hint:    ['Hier is een hint. Lees hem rustig.', 'Ik help je een stukje op weg.'],
  hulp:    ['Kijk, ik laat het stap voor stap zien.'],
  vast:    ['Neem de tijd. Lukt het niet? Klik op Hint.'],
  pepper:  ['Jij kunt dit!', 'Fouten maken mag. Zo leer je.', 'Stap voor stap kom je er.', 'Ik denk met je mee.'],
  toets:   ['Dit is de eindtoets. Succes! Ik help nu niet.'],
  toetsOk: ['Opgeslagen. Door naar de volgende.'],
  einde:   ['Goed gewerkt! Tot de volgende keer.'],
  gekocht: ['Dank je! Die is mooi.'],
  al:      ['Deze had je al goed.']
};
const kies = a => a[Math.floor(Math.random() * a.length)];
const stil = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- bewaarde spelstand ---------- */
function G(){
  if (!S.game) S.game = {};
  const g = S.game;
  if (typeof g.munten !== 'number') g.munten = 0;
  if (typeof g.verdiend !== 'number') g.verdiend = 0;
  if (typeof g.reeks !== 'number') g.reeks = 0;
  if (typeof g.beste !== 'number') g.beste = 0;
  if (!g.beloond) g.beloond = {};
  if (!g.badges) g.badges = {};
  if (!g.levels) g.levels = {};
  if (!g.gekocht) g.gekocht = [];
  if (!g.aan) g.aan = {};
  return g;
}
const heeft = id => G().gekocht.includes(id);
function actief(soort){ const id = G().aan[soort]; const w = id && heeft(id) && WINKEL.find(x => x.id === id); return w || STANDAARD[soort]; }
function besteKunstje(){ const k = WINKEL.filter(w => w.soort === 'kunstje' && heeft(w.id)); return k.length ? k[k.length - 1].pose : 'juichen'; }
function opgelost(it){ const s = S.items[it.id]; return !!(s && s.opgelost); }
function levelStand(sec){
  const v = sec.items.filter(i => !i.theorie && (!window.lesActief || window.lesActief(i)));
  const af = v.filter(opgelost).length;
  const pnt = v.reduce((a, i) => a + (opgelost(i) ? puntenVan(S.items[i.id]) : 0), 0);
  const klaar = v.length > 0 && af === v.length;
  const deel = v.length ? pnt / (2 * v.length) : 0;
  const sterren = !klaar ? 0 : deel >= STER3 ? 3 : deel >= STER2 ? 2 : 1;
  const hints = v.some(i => S.items[i.id] && S.items[i.id].hint);
  return {aantal: v.length, af, klaar, sterren, hints};
}
const sterTekst = n => '★'.repeat(n) + '☆'.repeat(3 - n);

/* ---------- opmaak ---------- */
const css = document.createElement('style');
css.textContent = `
.pp{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:calc(72px + env(safe-area-inset-bottom));z-index:40;display:flex;flex-direction:column;align-items:flex-end;gap:8px;pointer-events:none;font-family:var(--font)}
.pp>*{pointer-events:auto}
.pp-bol{position:relative;width:132px;height:132px;border-radius:50%;background:#F6F1E7;border:4px solid var(--pp-rand,#5E0696);padding:0;cursor:pointer;box-shadow:0 6px 18px rgba(42,10,70,.25);overflow:visible}
.pp-bol.regenboog{border-color:transparent;background:linear-gradient(#F6F1E7,#F6F1E7) padding-box,conic-gradient(#E924D5,#F2B90E,#16965A,#45EDFF,#5E0696,#E924D5) border-box}
.pp-lijf{position:absolute;inset:-10px -6px 2px;display:block;transform-origin:50% 100%}
.pp-lijf img{width:100%;height:100%;object-fit:contain;object-position:center bottom;display:block;transform-origin:50% 90%}
.pp-klein .pp-bol{width:64px;height:64px;border-width:3px}
body.thema-donker .lees,body.thema-donker input.inv,body.thema-donker .optie,body.thema-donker .zet-uit-tabel,body.thema-donker .stap select,body.thema-donker input.asvak,
body.thema-donker .ov-doos,body.thema-donker .tegel,body.thema-donker .analyse,body.thema-donker .pp-ballon,body.thema-donker .pp-niv,body.thema-donker select,body.thema-donker input,body.thema-donker textarea{background:var(--vlak)!important;color:var(--tekst)!important}
body.thema-donker .pp-rij button:disabled{background:var(--lijn)}
body.thema-donker .pp-wissel{background:var(--vlak)}
.pp-staal{display:flex;gap:2px;width:46px;height:46px;flex:none;border-radius:10px;overflow:hidden;border:1px solid rgba(0,0,0,.08)}
.pp-staal i{flex:1}
.pp-bol{background-size:cover;background-position:center}
.pp img.pp-regen,.pp-ov img.pp-regen{animation:pp-regen 4s linear infinite!important}
@keyframes pp-regen{from{filter:hue-rotate(0deg) saturate(1.3)}to{filter:hue-rotate(360deg) saturate(1.3)}}
.pp-dier{position:absolute;left:-30px;bottom:-6px;width:58px;height:58px;pointer-events:none;animation:pp-dier 2.6s ease-in-out infinite;filter:drop-shadow(0 2px 3px rgba(0,0,0,.25))}
.pp-dier svg{width:100%;height:100%;display:block}
.pp-klein .pp-dier{width:32px;height:32px;left:-18px}
.pp-voertuig{position:absolute;left:-84px;bottom:-8px;width:62px;height:62px;pointer-events:none;filter:drop-shadow(0 2px 3px rgba(0,0,0,.25));animation:pp-rij 3s ease-in-out infinite}
.pp-voertuig svg{width:100%;height:100%;display:block}
.pp-voertuig[data-v=ballon],.pp-voertuig[data-v=raket]{bottom:auto;top:-14px;left:-56px;animation-name:pp-zweef2}
.pp-klein .pp-voertuig{width:34px;height:34px;left:-50px}
.pp-klein .pp-voertuig[data-v=ballon],.pp-klein .pp-voertuig[data-v=raket]{left:-36px;top:-10px}
@keyframes pp-rij{0%,100%{transform:translateX(0)}50%{transform:translateX(4px)}}
@keyframes pp-zweef2{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
.pp-huis .pp-h-voertuig{position:absolute;left:42%;bottom:4px;width:22%;aspect-ratio:1}
.pp-huis .pp-h-voertuig[data-v=ballon],.pp-huis .pp-h-voertuig[data-v=raket]{bottom:auto;top:6%;left:46%;animation:pp-zweef2 3s ease-in-out infinite}
.pp-huis .pp-h-voertuig svg{width:100%;height:100%;display:block}
@keyframes pp-dier{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
.pp-huis{position:relative;height:270px;border-radius:16px;overflow:hidden;background-size:cover;background-position:center;background-color:#CFF3FF;border:3px solid var(--paars)}
.pp-huis .pp-h-pi{position:absolute;left:6%;bottom:4px;height:62%;filter:drop-shadow(0 4px 6px rgba(0,0,0,.25))}
.pp-huis .pp-h-dieren{position:absolute;right:3%;bottom:4px;display:flex;gap:2px;align-items:flex-end;justify-content:flex-end;width:58%}
.pp-huis .pp-h-dieren span{flex:0 1 60px;min-width:0;aspect-ratio:1;display:block}
.pp-huis .pp-h-dieren svg{width:100%;height:100%;display:block}
.pp-huis .pp-h-leeg{position:absolute;inset:auto 0 12px 0;text-align:center;font-weight:700;color:var(--paars)}
.pp-voorbeeld{width:46px;height:46px;flex:none;border-radius:10px;overflow:hidden;background:#F6F1E7;display:grid;place-items:center}
.pp-voorbeeld svg{width:100%;height:100%;display:block}
.pp-voorbeeld img{width:100%;height:100%;object-fit:contain}
@media (max-width:860px){ .pp-dier{width:40px;height:40px;left:-22px} .pp-voertuig{width:42px;height:42px;left:-62px} .pp-voertuig[data-v=ballon],.pp-voertuig[data-v=raket]{left:-44px} }
.pp-klein .pp-lijf{inset:-4px -2px 1px}
.pp-wissel{position:absolute;left:-6px;top:-6px;width:26px;height:26px;border-radius:50%;border:2px solid var(--paars);background:#fff;color:var(--paars);font-weight:800;font-size:14px;line-height:1;cursor:pointer;padding:0}
.pp-ballon{max-width:230px;background:#fff;color:var(--tekst);border:3px solid var(--paars);border-radius:16px 16px 4px 16px;padding:9px 12px;font-weight:700;font-size:14px;line-height:1.35;box-shadow:0 6px 18px rgba(42,10,70,.18)}
.pp-ballon.goed{border-color:var(--goed)} .pp-ballon.fout{border-color:var(--fout)} .pp-ballon.hint{border-color:var(--roze)}
.pp-ballon .pp-plus{display:block;color:var(--paars);font-weight:800;margin-top:2px}
.pp-lijf.pop{animation:pp-pop .45s cubic-bezier(.3,1.5,.5,1)}
.pp-lijf.wiebel{animation:pp-wiebel .6s ease}
.pp img[data-pose=blij]{animation:pp-zwaai 2.2s ease-in-out infinite}
.pp img[data-pose=vraag]{animation:pp-toon 2.6s ease-in-out infinite}
.pp img[data-pose=denken]{animation:pp-adem 3.4s ease-in-out infinite}
.pp img[data-pose=verward]{animation:pp-schud 2.8s ease-in-out infinite}
.pp img[data-pose=juichen]{animation:pp-spring .75s cubic-bezier(.3,0,.4,1) infinite}
.pp img[data-pose=strooien]{animation:pp-zweef 2.4s ease-in-out infinite}
.pp img[data-pose=toveren]{animation:pp-zwaai 1.8s ease-in-out infinite}
.pp img[data-pose=knipoog]{animation:pp-toon 1.6s ease-in-out infinite}
@keyframes pp-pop{from{transform:scale(.8) translateY(14px);opacity:.3}to{transform:none;opacity:1}}
@keyframes pp-wiebel{0%,100%{transform:rotate(0)}25%{transform:rotate(-7deg) translateY(-6px)}60%{transform:rotate(6deg)}}
@keyframes pp-zwaai{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(3deg) translateY(-4px)}}
@keyframes pp-toon{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px) rotate(2deg)}}
@keyframes pp-adem{0%,100%{transform:scale(1,1) rotate(-1deg)}50%{transform:scale(1.02,.975) rotate(1.5deg)}}
@keyframes pp-schud{0%,45%,100%{transform:rotate(0)}8%{transform:rotate(-5deg)}16%{transform:rotate(5deg)}24%{transform:rotate(-4deg)}32%{transform:rotate(3deg)}}
@keyframes pp-spring{0%,100%{transform:translateY(0) scale(1.05,.93)}50%{transform:translateY(-16px) scale(1,1) rotate(3deg)}}
@keyframes pp-zweef{0%,100%{transform:translate(0,0) rotate(-2deg)}50%{transform:translate(4px,-8px) rotate(2deg)}}
.pp-ster{position:fixed;z-index:60;pointer-events:none;font-size:22px;color:var(--paars);font-weight:800;animation:pp-ster 1.2s ease-out forwards}
@keyframes pp-ster{from{transform:translate(0,0) scale(.4) rotate(0);opacity:1}to{transform:translate(var(--dx),var(--dy)) scale(1.2) rotate(200deg);opacity:0}}
.pp-hud{background:var(--cyaan)!important;color:var(--paars)!important;font-weight:800!important;white-space:nowrap}
.tab .pp-st{margin-left:6px;letter-spacing:1px;font-size:12px}
.pp-ov{position:fixed;inset:0;z-index:70;background:rgba(42,10,70,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:var(--font)}
.pp-doos{background:var(--vlak);color:var(--tekst);border-radius:18px;border-top:6px solid var(--roze);width:min(640px,100%);max-height:calc(100dvh - 32px);overflow:auto;padding:18px 20px 20px;font-size:15px}
.pp-doos h2{margin:0;font-size:20px;font-weight:800;color:var(--paars)}
.pp-kop{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.pp-kop .pp-x{margin-left:auto;border:0;background:var(--paars-licht);color:var(--paars);font-weight:800;border-radius:50%;width:36px;height:36px;font-size:16px;cursor:pointer}
.pp-stand{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
.pp-stand span{background:var(--paars-licht);border-radius:999px;padding:5px 12px;font-weight:700}
.pp-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}
.pp-tabs button{border:2px solid var(--paars);background:var(--vlak);color:var(--paars);font-weight:700;border-radius:999px;padding:6px 14px;cursor:pointer}
.pp-tabs button[aria-selected=true]{background:var(--paars);color:#fff}
.pp-lijst{display:grid;gap:8px}
.pp-rij{display:flex;gap:12px;align-items:center;border:1px solid var(--lijn);border-radius:12px;padding:10px 12px;min-width:0}
.pp-rij .pp-ic{font-size:26px;width:36px;text-align:center;flex:none}
.pp-rij .pp-t{flex:1;min-width:0}
.pp-rij b{display:block}
.pp-rij small{color:var(--zacht);font-size:13px}
.pp-rij.dicht{opacity:.55}
.pp-rij .pp-sterren{font-size:20px;color:var(--roze);letter-spacing:2px;white-space:nowrap}
.pp-rij button{flex:none;border:0;border-radius:10px;padding:8px 12px;font-weight:800;cursor:pointer;background:var(--roze);color:#fff}
.pp-rij button.aan{background:var(--goed)}
.pp-rij button.kies{background:var(--paars)}
.pp-rij button:disabled{background:var(--lijn);color:var(--zacht);cursor:default}
.pp-balk{height:8px;border-radius:4px;background:var(--paars-licht);overflow:hidden;margin-top:6px}
.pp-balk i{display:block;height:100%;background:var(--roze)}
.pp-soort{font-weight:800;color:var(--paars);margin:12px 0 2px;text-transform:uppercase;letter-spacing:.06em;font-size:12px}
.pp-feest{text-align:center}
.pp-feest img{width:220px;max-width:70%;height:auto}
.pp-feest .pp-groot{font-size:44px;color:var(--roze);letter-spacing:6px;line-height:1.1}
.pp-feest .knop{margin-top:12px}
.pp :focus-visible,.pp-ov :focus-visible{outline:3px solid var(--cyaan);outline-offset:2px}
@media (max-width:860px){
  .pp-bol{width:68px;height:68px;border-width:3px}
  .pp-lijf{inset:-5px -3px 1px}
  .pp-ballon{max-width:190px;font-size:13px}
}
@media (min-width:861px){ body.pp-groot #main #feedback,body.pp-groot #main #hintvak{margin-right:150px} }
@media (max-width:860px){ #main .rechts{padding-bottom:110px} }
@media (prefers-reduced-motion:reduce){ .pp img,.pp-lijf.pop,.pp-lijf.wiebel{animation:none!important} .pp-ster{display:none} }
@media print{ .pp,.pp-ov{display:none!important} }
`;
document.head.appendChild(css);

/* ---------- Pi Pluis in beeld ---------- */
const pp = document.createElement('div');
pp.className = 'pp';
pp.innerHTML = `<div class="pp-ballon" id="ppBallon" role="status" aria-live="polite" hidden></div>
<div style="position:relative">
  <button class="pp-bol" id="ppBol" type="button" aria-label="Pi Pluis. Klik voor een oppepper.">
    <span class="pp-lijf" id="ppLijf"><img id="ppImg" data-pose="blij" src="${MAP}blij.webp" alt=""></span>
  </button>
  <button class="pp-wissel" id="ppWissel" type="button"></button>
</div>`;
document.body.appendChild(pp);
const ppImg = pp.querySelector('#ppImg'), ppLijf = pp.querySelector('#ppLijf'), ppBallon = pp.querySelector('#ppBallon'), ppBol = pp.querySelector('#ppBol'), wissel = pp.querySelector('#ppWissel');
['blij', 'vraag', 'denken', 'verward', 'juichen', 'strooien', 'toveren', 'knipoog'].forEach(n => { new Image().src = MAP + n + '.webp'; });

let ballonTimer = null, vastTimer = null;
function zeg(pose, tekst, soort, extra){
  if (ppImg.dataset.pose !== pose){
    ppImg.src = MAP + pose + '.webp'; ppImg.dataset.pose = pose;
    ppLijf.classList.remove('pop', 'wiebel'); void ppLijf.offsetWidth; ppLijf.classList.add('pop');
  }
  if (tekst){
    ppBallon.className = 'pp-ballon' + (soort ? ' ' + soort : '');
    ppBallon.textContent = tekst;
    if (extra){ const e = document.createElement('span'); e.className = 'pp-plus'; e.textContent = extra; ppBallon.appendChild(e); }
    ppBallon.hidden = false;
    clearTimeout(ballonTimer); ballonTimer = setTimeout(() => { ppBallon.hidden = true; }, extra ? 9000 : 7000);
  }
}
function effect(n){
  if (stil()) return;
  const tekens = actief('effect').tekens; const r = ppBol.getBoundingClientRect();
  for (let i = 0; i < n; i++){
    const s = document.createElement('span'); s.className = 'pp-ster'; s.setAttribute('aria-hidden', 'true'); s.textContent = tekens[i % tekens.length];
    s.style.left = (r.left + r.width * (.2 + Math.random() * .6)) + 'px'; s.style.top = (r.top + r.height * (.2 + Math.random() * .4)) + 'px';
    s.style.setProperty('--dx', (Math.random() * 260 - 200) + 'px'); s.style.setProperty('--dy', (-60 - Math.random() * 160) + 'px');
    s.style.animationDelay = (i * 45) + 'ms';
    document.body.appendChild(s); setTimeout(() => s.remove(), 1900);
  }
}
function zetKleur(im, kl){
  im.classList.toggle('pp-regen', kl.draai === 'regenboog');
  im.style.filter = kl.draai === 'regenboog' || !kl.draai ? '' : `hue-rotate(${kl.draai}deg) saturate(1.15)${kl.extra ? ' ' + kl.extra : ''}`;
}
const THEMA_VARS = ['paars', 'roze', 'cyaan', 'bg', 'vlak', 'lijn', 'tekst', 'zacht', 'paars-licht', 'roze-licht', 'cyaan-licht', 'goed', 'fout'];
function zetThema(t){
  const root = document.documentElement;
  THEMA_VARS.forEach(v => root.style.removeProperty('--' + v));
  if (t && t.kleuren) Object.entries(t.kleuren).forEach(([k, v]) => root.style.setProperty('--' + k, v));
  document.body.classList.toggle('thema-donker', !!(t && t.donker));
  root.style.colorScheme = t && t.donker ? 'dark' : '';
}
function zetUiterlijk(){
  const g = G(); const k = actief('kader');
  pp.classList.toggle('pp-klein', !!g.klein);
  document.body.classList.toggle('pp-groot', !g.klein);
  ppBol.classList.toggle('regenboog', k.kleur === 'regenboog');
  ppBol.style.setProperty('--pp-rand', k.kleur === 'regenboog' ? 'transparent' : k.kleur);
  zetThema(actief('thema'));
  // vacht, dier en huis
  const kl = actief('kleur');
  document.querySelectorAll('.pp img').forEach(im => zetKleur(im, kl));
  const h = actief('huis'); ppBol.style.backgroundImage = h.huis ? huisAchtergrond(h.huis) : '';
  const dr = actief('dier'); let dEl = pp.querySelector('.pp-dier');
  if (dr.dier){ if (!dEl){ dEl = document.createElement('span'); dEl.className = 'pp-dier'; dEl.setAttribute('aria-hidden', 'true'); ppBol.parentElement.appendChild(dEl); } if (dEl.dataset.d !== dr.dier){ dEl.innerHTML = svg(DIER_SVG[dr.dier]); dEl.dataset.d = dr.dier; } }
  else if (dEl) dEl.remove();
  const vt = actief('voertuig'); let vEl = pp.querySelector('.pp-voertuig');
  if (vt.voertuig){ if (!vEl){ vEl = document.createElement('span'); vEl.className = 'pp-voertuig'; vEl.setAttribute('aria-hidden', 'true'); ppBol.parentElement.appendChild(vEl); } if (vEl.dataset.v !== vt.voertuig){ vEl.innerHTML = svg(VOERTUIG_SVG[vt.voertuig]); vEl.dataset.v = vt.voertuig; } }
  else if (vEl) vEl.remove();
  wissel.textContent = g.klein ? '+' : '–';
  wissel.setAttribute('aria-label', g.klein ? 'Maak Pi Pluis groter' : 'Maak Pi Pluis kleiner');
}
wissel.onclick = () => { const g = G(); g.klein = !g.klein; bewaar(); zetUiterlijk(); };
ppBol.onclick = () => {
  ppLijf.classList.remove('pop', 'wiebel'); void ppLijf.offsetWidth; ppLijf.classList.add('wiebel');
  const it = ITEMS[S.huidig]; const inToets = S.gestart && !S.klaar && it && it.toets && !S.toetsKlaar;
  ppBallon.className = 'pp-ballon'; ppBallon.textContent = inToets ? 'Succes met de toets!' : kies(ZEG.pepper); ppBallon.hidden = false;
  clearTimeout(ballonTimer); ballonTimer = setTimeout(() => { ppBallon.hidden = true; }, 5000);
  effect(4);
};

/* ---------- badges, munten, levels ---------- */
function geefBadge(id, nieuw){ const g = G(); if (g.badges[id]) return; g.badges[id] = new Date().toISOString(); nieuw.push(BADGES.find(b => b.id === id)); }
function geefMunten(n){ const g = G(); g.munten += n; g.verdiend += n; }

function beloon(it, s){
  const g = G(); if (g.beloond[it.id] != null) return;
  const p = puntenVan(s); const nieuw = [];
  let munten = p === 2 ? MUNTEN.ineens : p === 1 ? MUNTEN.tweede : MUNTEN.daarna;
  let extra = '';
  if (p === 2){ g.reeks++; g.beste = Math.max(g.beste, g.reeks); if (g.reeks % 3 === 0){ munten += MUNTEN.reeksBonus; extra = ` · reeks van ${g.reeks}!`; } }
  else g.reeks = 0;
  g.beloond[it.id] = munten; geefMunten(munten);
  geefBadge('eerste', nieuw);
  if (VRAGEN.filter(v => opgelost(v) && puntenVan(S.items[v.id]) === 2).length >= 5) geefBadge('ineens5', nieuw);
  if (g.reeks >= 3) geefBadge('reeks3', nieuw);
  if (g.reeks >= 5) geefBadge('reeks5', nieuw);
  if (s.pogingen.filter(x => !x.goed).length >= 3) geefBadge('doorzet', nieuw);
  if (VRAGEN.filter(v => opgelost(v) && S.items[v.id].ber).length >= 5) geefBadge('reken', nieuw);
  if (g.verdiend >= 100) geefBadge('spaar', nieuw);

  // level gehaald?
  const sec = LEVELS.find(x => x.id === it.sectie); let feest = null;
  if (sec && g.levels[sec.id] == null){
    const st = levelStand(sec);
    if (st.klaar){
      g.levels[sec.id] = st.sterren; const bonus = st.sterren * MUNTEN.perSter; geefMunten(bonus);
      geefBadge('level', nieuw); if (!st.hints) geefBadge('zonder', nieuw); if (st.sterren === 3) geefBadge('ster3', nieuw);
      if (levelsNu().every(l => g.levels[l.id] != null)) geefBadge('alles', nieuw);
      if (g.verdiend >= 100) geefBadge('spaar', nieuw);
      feest = {sec, sterren: st.sterren, bonus};
    }
  }
  bewaar();
  const pose = p === 2 ? actief('kunstje').pose : 'blij';
  zeg(pose, kies(ZEG['goed' + p]), 'goed', `+${munten} munten${extra}`);
  effect(p === 2 ? 12 : 6);
  toonHud();
  if (feest) setTimeout(() => levelFeest(feest, nieuw), 900);
  else if (nieuw.length) setTimeout(() => badgeMelding(nieuw), 1600);
}
function badgeMelding(nieuw){
  if (!nieuw.length) return;
  const b = nieuw[0];
  zeg(ppImg.dataset.pose, `Nieuwe badge: ${b.icoon} ${b.naam}`, 'hint', nieuw.length > 1 ? `en nog ${nieuw.length - 1} meer` : '');
  effect(6);
}

/* ---------- vensters ---------- */
let ov = null;
function sluit(){ if (ov){ ov.remove(); ov = null; } }
function venster(html){
  sluit();
  ov = document.createElement('div'); ov.className = 'pp-ov';
  ov.innerHTML = `<div class="pp-doos" role="dialog" aria-modal="true" aria-label="Professor Pi Pluis">${html}</div>`;
  ov.addEventListener('click', e => { if (e.target === ov) sluit(); });
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') sluit(); });
  document.body.appendChild(ov);
  return ov.querySelector('.pp-doos');
}
function levelFeest(f, nieuw){
  const nr = levelsNu().indexOf(f.sec) + 1;
  const d = venster(`<div class="pp-feest">
    <img src="${MAP}${besteKunstje()}.webp" alt="">
    <h2>Level ${nr} gehaald!</h2>
    <div class="pp-groot" aria-label="${f.sterren} van 3 sterren">${sterTekst(f.sterren)}</div>
    <p><b>+${f.bonus} munten</b> voor je sterren.${f.sterren < 3 ? '<br>Wil je 3 sterren? Dan moet bijna alles in één keer goed.' : '<br>Meer kan niet. Super!'}</p>
    ${nieuw.length ? `<p>Nieuwe ${nieuw.length === 1 ? 'badge' : 'badges'}: ${nieuw.map(b => `${b.icoon} <b>${esc(b.naam)}</b>`).join(' · ')}</p>` : ''}
    <button class="knop hoofd" id="ppVerder">Verder</button> <button class="knop paars" id="ppWinkel">Naar de winkel</button>
  </div>`);
  d.querySelectorAll('img').forEach(im => zetKleur(im, actief('kleur')));
  d.querySelector('#ppVerder').onclick = sluit;
  d.querySelector('#ppWinkel').onclick = () => paneel('winkel');
  d.querySelector('#ppVerder').focus();
  effect(16); render();
}
let paneelTab = 'levels';
function voorbeeld(soort, id){
  const w = id ? WINKEL.find(x => x.id === id) : STANDAARD[soort]; if (!w) return '';
  if (soort === 'dier') return `<div class="pp-voorbeeld">${w.dier ? svg(DIER_SVG[w.dier]) : ''}</div>`;
  if (soort === 'huis') return `<div class="pp-voorbeeld">${w.huis ? svg(HUIS_SVG[w.huis], 'preserveAspectRatio="xMidYMid slice"') : ''}</div>`;
  if (soort === 'thema'){ const k = Object.assign({paars: '#5E0696', roze: '#E924D5', cyaan: '#45EDFF', bg: '#FBF7FE'}, w.kleuren || {}); return `<div class="pp-staal" aria-hidden="true"><i style="background:${k.bg}"></i><i style="background:${k.paars}"></i><i style="background:${k.roze}"></i><i style="background:${k.cyaan}"></i></div>`; }
  if (soort === 'voertuig') return `<div class="pp-voorbeeld">${w.voertuig ? svg(VOERTUIG_SVG[w.voertuig]) : ''}</div>`;
  if (soort === 'kleur') return `<div class="pp-voorbeeld"><img class="${w.draai === 'regenboog' ? 'pp-regen' : ''}" src="${PP_SRC('blij')}" alt="" style="${w.draai && w.draai !== 'regenboog' ? `filter:hue-rotate(${w.draai}deg) saturate(1.15)${w.extra ? ' ' + w.extra : ''}` : ''}"></div>`;
  return '';
}
function paneel(tab){
  if (tab) paneelTab = tab;
  const g = G();
  const kop = `<div class="pp-kop"><h2>Professor Pi Pluis</h2><button class="pp-x" id="ppX" aria-label="Sluiten">✕</button></div>
    <div class="pp-stand"><span>🪙 ${g.munten} munten</span><span>🔥 reeks ${g.reeks}</span><span>🏅 ${Object.keys(g.badges).length} van ${BADGES.length} badges</span></div>
    <div class="pp-tabs" role="tablist">${[['levels', 'Levels'], ['badges', 'Badges'], ['winkel', 'Winkel'], ['huis', 'Mijn huis']].map(([id, n]) => `<button role="tab" data-tab="${id}" aria-selected="${paneelTab === id}">${n}</button>`).join('')}</div>`;
  let inhoud = '';
  if (paneelTab === 'levels'){
    inhoud = '<div class="pp-lijst">' + levelsNu().map((sec, k) => { const st = levelStand(sec);
      return `<div class="pp-rij"><div class="pp-ic">${st.klaar ? '🏁' : k + 1}</div><div class="pp-t"><b>Level ${k + 1} · ${esc(sec.titel)}</b><small>${st.af} van ${st.aantal} opdrachten af</small><div class="pp-balk"><i style="width:${st.aantal ? Math.round(100 * st.af / st.aantal) : 0}%"></i></div></div><div class="pp-sterren" aria-label="${st.sterren} van 3 sterren">${sterTekst(st.sterren)}</div></div>`; }).join('')
      + `</div><p style="color:var(--zacht);font-size:13px;margin-bottom:0">Sterren krijg je als een level af is. In één keer goed geeft de meeste sterren en munten.</p>`;
  } else if (paneelTab === 'badges'){
    inhoud = '<div class="pp-lijst">' + BADGES.map(b => { const h = !!g.badges[b.id];
      return `<div class="pp-rij ${h ? '' : 'dicht'}"><div class="pp-ic">${h ? b.icoon : '🔒'}</div><div class="pp-t"><b>${esc(b.naam)}</b><small>${esc(b.tekst)}</small></div>${h ? '<small>gehaald</small>' : ''}</div>`; }).join('') + '</div>';
  } else if (paneelTab === 'huis'){
    const h = actief('huis'); const dieren = WINKEL.filter(w => w.soort === 'dier' && heeft(w.id));
    inhoud = `<div class="pp-huis" style="${h.huis ? `background-image:${huisAchtergrond(h.huis).replace(/"/g, "'")}` : ''}">
      ${actief('voertuig').voertuig ? `<span class="pp-h-voertuig" data-v="${actief('voertuig').voertuig}">${svg(VOERTUIG_SVG[actief('voertuig').voertuig])}</span>` : ''}
      <img class="pp-h-pi" src="${PP_SRC('blij')}" alt="Pi Pluis">
      <div class="pp-h-dieren">${dieren.map(w => `<span title="${esc(w.naam)}">${svg(DIER_SVG[w.dier])}</span>`).join('')}</div>
      ${!h.huis && !dieren.length && !actief('voertuig').voertuig ? '<div class="pp-h-leeg">Koop een huis, dieren en een voertuig in de winkel.</div>' : ''}</div>
      <p style="color:var(--zacht);font-size:13px;margin:10px 0 0">${h.huis ? `Pi Pluis woont in: <b>${esc(h.naam)}</b>.` : 'Pi Pluis heeft nog geen huis.'} ${dieren.length ? `Huisdieren: ${dieren.map(w => esc(w.naam)).join(', ')}.` : 'Nog geen huisdieren.'} ${actief('voertuig').voertuig ? `Voertuig: ${esc(actief('voertuig').naam)}.` : ''}<br>Het dier dat je kiest in de winkel loopt mee met Pi Pluis.</p>`;
  } else {
    const soorten = [['thema', 'Thema: de kleuren van de hele pagina'], ['kleur', 'Kleur van Pi Pluis'], ['dier', 'Huisdieren: dit dier loopt met Pi Pluis mee'], ['huis', 'Huizen: hier woont Pi Pluis'], ['voertuig', 'Voertuigen: hiermee gaat Pi Pluis op pad'], ['kunstje', 'Kunstjes: dit doet Pi Pluis als je het in één keer goed hebt'], ['effect', 'Tovereffecten'], ['kader', 'Kaders']];
    inhoud = soorten.map(([soort, titel]) => {
      const std = STANDAARD[soort]; const aanId = (g.aan[soort] && heeft(g.aan[soort])) ? g.aan[soort] : '';
      const rij = (id, naam, tekst, prijs) => { const mijn = !id || heeft(id); const aan = aanId === id;
        const knop = aan ? '<button class="aan" disabled>In gebruik</button>' : mijn ? `<button class="kies" data-kies="${soort}:${id}">Gebruik</button>` : `<button data-koop="${id}" ${g.munten < prijs ? 'disabled' : ''}>🪙 ${prijs}</button>`;
        return `<div class="pp-rij">${voorbeeld(soort, id)}<div class="pp-t"><b>${esc(naam)}</b><small>${esc(tekst)}${!mijn && g.munten < prijs ? ` Nog ${prijs - g.munten} munten sparen.` : ''}</small></div>${knop}</div>`; };
      return `<div class="pp-soort">${titel}</div><div class="pp-lijst">${rij('', std.naam, 'Deze heb je al.', 0)}${WINKEL.filter(w => w.soort === soort).map(w => rij(w.id, w.naam, w.tekst, w.prijs)).join('')}</div>`;
    }).join('');
  }
  const d = venster(kop + inhoud);
  d.querySelector('#ppX').onclick = sluit;
  d.querySelectorAll('.pp-huis img').forEach(im => zetKleur(im, actief('kleur')));
  d.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => paneel(b.dataset.tab));
  d.querySelectorAll('[data-koop]').forEach(b => b.onclick = () => {
    const w = WINKEL.find(x => x.id === b.dataset.koop); const g2 = G(); if (!w || heeft(w.id) || g2.munten < w.prijs) return;
    g2.munten -= w.prijs; g2.gekocht.push(w.id); g2.aan[w.soort] = w.id;
    const nb = []; if (w.soort === 'huis') geefBadge('thuis', nb); if (w.soort === 'voertuig') geefBadge('opweg', nb); if (w.soort === 'thema') geefBadge('stijl', nb); if (WINKEL.filter(x => x.soort === 'dier' && g2.gekocht.includes(x.id)).length >= 3) geefBadge('dieren', nb);
    bewaar(); if (nb.length) setTimeout(() => badgeMelding(nb), 1500);
    zetUiterlijk(); toonHud(); paneel('winkel');
    zeg(w.pose || 'blij', kies(ZEG.gekocht), 'goed'); effect(8);
  });
  d.querySelectorAll('[data-kies]').forEach(b => b.onclick = () => { const [soort, id] = b.dataset.kies.split(':'); G().aan[soort] = id; bewaar(); zetUiterlijk(); paneel('winkel'); effect(4); });
  d.querySelector('#ppX').focus();
}

/* ---------- munten in de kop, sterren op de tabbladen ---------- */
function toonHud(){
  const kop = document.querySelector('#app header .kop-rechts'); if (!kop) return;
  let b = document.getElementById('ppHud');
  if (!b){ b = document.createElement('button'); b.className = 'knop-klein pp-hud'; b.id = 'ppHud'; b.title = 'Jouw munten, levels, badges en de winkel'; b.onclick = () => paneel(); kop.prepend(b); }
  const g = G(); b.textContent = `🪙 ${g.munten}${g.reeks >= 2 ? ' · 🔥 ' + g.reeks : ''}`;
  b.setAttribute('aria-label', `${g.munten} munten. Open levels, badges en winkel.`);
}
function toonTabSterren(){
  document.querySelectorAll('#app .tab[data-sec]').forEach(t => {
    const sec = LEVELS.find(s => s.id === t.dataset.sec); if (!sec || t.querySelector('.pp-st')) return;
    const st = levelStand(sec); if (!st.klaar) return;
    const sp = document.createElement('span'); sp.className = 'pp-st'; sp.textContent = sterTekst(st.sterren); sp.setAttribute('aria-label', `${st.sterren} van 3 sterren`); t.appendChild(sp);
  });
}

/* ---------- aanhaken op de app ---------- */
let laatsteId = null, scherm = '';
function startVast(it){
  clearTimeout(vastTimer);
  vastTimer = setTimeout(() => { if (ITEMS[S.huidig] === it && !opgelost(it) && !it.toets && S.gestart && !S.klaar) zeg('denken', kies(ZEG.vast)); }, 45000);
}
function naRender(){
  zetUiterlijk();
  if (!S.gestart){ if (scherm !== 'start'){ scherm = 'start'; laatsteId = null; zeg('blij', kies(S.naam ? ZEG.terug : ZEG.welkom)); } return; }
  if (S.klaar){ if (scherm !== 'eind'){ scherm = 'eind'; zeg(besteKunstje(), kies(ZEG.einde), 'goed'); effect(10); } return; }
  if (S.toetsScherm){
    if (scherm !== 'toets'){ scherm = 'toets'; const nieuw = []; geefBadge('toets', nieuw); if (nieuw.length) bewaar(); zeg('knipoog', 'De toets is ingeleverd. Goed gedaan!', 'goed', nieuw.length ? `Nieuwe badge: ${nieuw[0].icoon} ${nieuw[0].naam}` : ''); effect(10); }
    return;
  }
  scherm = 'werk';
  toonHud(); toonTabSterren();
  const it = ITEMS[S.huidig]; if (!it || it.id === laatsteId) return;
  laatsteId = it.id;
  if (it.theorie) return;   // de uitleg regelt les.js
  if (it.toets && !S.toetsKlaar) return zeg('blij', kies(ZEG.toets));
  if (opgelost(it)) return zeg('blij', kies(ZEG.al));
  zeg('vraag', kies(ZEG.nieuw)); startVast(it);
}

const _render = render;
render = function(){ const r = _render.apply(this, arguments); try { naRender(); } catch (e) { console.error('Pi Pluis:', e); } return r; };

const _controleer = controleer;
controleer = function(it){
  const s = st(it.id); const was = s.opgelost; const n = s.pogingen.length;
  const r = _controleer.apply(this, arguments);
  try {
    const s2 = st(it.id);
    if (it.toets && !S.toetsKlaar){ if (!was && s2.opgelost) zeg('blij', kies(ZEG.toetsOk)); }
    else if (it.toets){ /* nakijken na de toets: geen munten */ }
    else if (!was && s2.opgelost) beloon(it, s2);
    else if (s2.pogingen.length > n){
      const g = G(); g.reeks = 0; bewaar(); toonHud();
      const fouten = s2.pogingen.filter(x => !x.goed).length;
      if (!document.getElementById('overlay').hidden) zeg('toveren', kies(ZEG.hulp), 'hint');
      else zeg('verward', fouten >= 2 && !s2.hint ? kies(ZEG.fout2) : kies(ZEG.fout), 'fout');
      startVast(it);
    } else if (!was){ const fb = document.getElementById('feedback'); zeg('denken', (fb && fb.innerText.split('\n')[0].trim()) || kies(ZEG.leeg)); }
  } catch (e) { console.error('Pi Pluis:', e); }
  return r;
};

const _toonHint = toonHint;
toonHint = function(it){
  const r = _toonHint.apply(this, arguments);
  try { if (!opgelost(it)){ zeg('denken', kies(ZEG.hint), 'hint'); effect(4); startVast(it); } } catch (e) { console.error('Pi Pluis:', e); }
  return r;
};

/* voor les.js: Pi Pluis laten praten en een badge geven */
window.PiPluis = {zeg, effect, kies,
  badge(id){ const nieuw = []; geefBadge(id, nieuw); if (nieuw.length){ bewaar(); setTimeout(() => badgeMelding(nieuw), 1800); } },
  kunstje: () => actief('kunstje').pose};

naRender();
})();
