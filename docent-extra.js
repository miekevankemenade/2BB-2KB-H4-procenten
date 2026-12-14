/* =========================================================
   DOCENT – ALLES ZIEN
   Extra kolommen in "Codes en voortgang" en per leerling een
   knop "Alles": route, uitleg, hulp, berekeningen, munten,
   badges en de eindtoets. Haakt aan op docent.html.
   ========================================================= */
(function(){
"use strict";
if (typeof toonVoortgang !== 'function') return;
const ROUTE = {o: 'Stap voor stap (ondersteunend)', d: 'Hoofdroute (doorlopend)', u: 'Sterrenroute (uitdagend)'};
const ROUTE_KORT = {o: 'Ondersteunend', d: 'Doorlopend', u: 'Uitdagend'};
const BADGE = {eerste: 'Eerste ster', ineens5: 'In één keer', reeks3: 'Reeks van 3', reeks5: 'Reeks van 5', doorzet: 'Doorzetter', uitleg: 'Goed opgelet', reken: 'Nette rekenaar',
  level: 'Level gehaald', zonder: 'Zonder hint', ster3: 'Drie sterren', spaar: 'Spaarder', alles: 'Alles af', toets: 'Toetsklaar', thuis: 'Eigen huis', dieren: 'Dierenvriend', opweg: 'Op weg', stijl: 'Eigen stijl'};
const WINKEL = {'k-juichen': 'Juichsprong', 'k-knipoog': 'Knipoog', 'k-strooien': 'Sterrenstrooier', 'k-toveren': 'Toverstaf', 'e-som': 'Plus en min', 'e-confetti': 'Confetti', 'e-pi': 'Pi-regen',
  'r-roze': 'Roze kader', 'r-cyaan': 'Blauw kader', 'r-goud': 'Gouden kader', 'r-regen': 'Regenboogkader',
  'c-roze': 'Roze vacht', 'c-blauw': 'Blauwe vacht', 'c-groen': 'Groene vacht', 'c-paars': 'Paarse vacht', 'c-goud': 'Gouden vacht', 'c-regen': 'Regenboogvacht',
  'd-kat': 'Kat', 'd-hond': 'Hond', 'd-konijn': 'Konijn', 'd-vogel': 'Parkiet', 'd-schild': 'Schildpad', 'd-uil': 'Uil',
  'h-huisje': 'Huisje', 'h-boomhut': 'Boomhut', 'h-iglo': 'Iglo', 'h-kasteel': 'Kasteel', 'h-ruimte': 'Ruimtehuis',
  'v-step': 'Step', 'v-skate': 'Skateboard', 'v-fiets': 'Fiets', 'v-scooter': 'Scooter', 'v-auto': 'Auto', 'v-ballon': 'Luchtballon', 'v-raket': 'Raket',
  't-oceaan': 'Thema Oceaan', 't-bos': 'Thema Bos', 't-snoep': 'Thema Snoep', 't-zon': 'Thema Zonsondergang', 't-ijs': 'Thema IJs', 't-nacht': 'Thema Nacht'};
const punten = x => { if (!x || !x.opgelost) return 0; if ('toetsGoed' in x) return x.toetsGoed ? 2 : 0; const f = (x.pogingen || []).filter(p => !p.goed).length; return (f === 0 && !x.hint) ? 2 : f <= 1 ? 1 : 0; };
const tijd = ms => { const s = Math.round((ms || 0) / 1000); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s'; };

function samenvatting(d){
  const items = Object.entries((d && d.items) || {}).filter(([, x]) => x);
  const uitleg = items.filter(([, x]) => 'uitlegStap' in x || x.uitlegKlaar);
  const opdr = items.filter(([id, x]) => !isToets(id, x) && x.pogingen && x.pogingen.length);
  const toets = items.filter(([id, x]) => isToets(id, x) && x.opgelost);
  const g = d.game || {};
  const tGoed = toets.filter(([, x]) => x.toetsGoed).length, tTot = d.aantalToets || toets.length;
  return {
    routes: Object.entries(d.route || {}).sort().map(([sec, r]) => ({level: sec.replace(/\D/g, ''), r, punten: (d.routePunten || {})[sec] || ''})),
    af: d.app === 'gta' && d.vragen ? d.vragen.totaal : opdr.filter(([, x]) => x.opgelost).length,
    totaal: d.app === 'gta' && d.vragen ? (d.vragenDoel || 60) : (d.aantalVragen || null),
    uitlegKlaar: uitleg.filter(([, x]) => x.uitlegKlaar).length, uitlegTot: uitleg.length, uitlegFout: uitleg.reduce((a, [, x]) => a + (x.uitlegFout || 0), 0),
    hints: opdr.reduce((a, [, x]) => a + (x.hint || 0), 0), hulp: opdr.reduce((a, [, x]) => a + (x.hulpPi || 0), 0),
    munten: g.munten || 0, verdiend: g.verdiend || 0, beste: g.beste || 0, badges: Object.keys(g.badges || {}), gekocht: g.gekocht || [], levels: g.levels || {},
    toetsKlaar: !!d.toetsKlaar, tGoed, tTot, cijfer: (d.toetsKlaar && tTot) ? (tGoed * 2 / (tTot * 2) * 9 + 1) : null, opdr, toets, uitleg
  };
}

// extra kolommen in de tabel met leerlingen
const kopRij = document.querySelector('#vRijen').closest('table').querySelector('thead tr');
const laatste = kopRij.lastElementChild;
['Niveau', 'Route', 'Uitleg', 'Hints', 'Hulp Pi Pluis', 'Munten', 'Badges', 'Eindtoets'].forEach(t => { const th = document.createElement('th'); th.textContent = t; kopRij.insertBefore(th, laatste); });
// kolom Score direct na de naam, en naam + score vast bij horizontaal scrollen
const vTabel = document.querySelector('#vRijen').closest('table'); vTabel.classList.add('vast-tabel');
{ const th = document.createElement('th'); th.textContent = 'Score'; th.className = 'vast2'; kopRij.children[1].classList.add('vast1'); kopRij.children[0].classList.add('vast0'); kopRij.children[1].after(th); }
const vastCss = document.createElement('style');
vastCss.textContent = `
.vast-tabel .vast0,.vast-tabel .vast1,.vast-tabel .vast2{position:sticky;background:#fff;z-index:2}
.vast-tabel thead .vast0,.vast-tabel thead .vast1,.vast-tabel thead .vast2{z-index:3}
.vast-tabel .vast0{left:0}
.vast-tabel .vast1{left:var(--v1,44px)}
.vast-tabel .vast2{left:var(--v2,200px);box-shadow:6px 0 6px -4px rgba(42,10,70,.18)}
.vast-tabel tbody tr:hover td{background:#FBF7FE}
.score-pt{font-weight:800;color:var(--paars);white-space:nowrap}
.score-bar{display:block;height:6px;border-radius:3px;background:var(--lijn);margin-top:4px;width:90px;overflow:hidden}
.score-bar i{display:block;height:100%;background:var(--goed)}
.score-sub{display:block;font-size:12px;color:var(--zacht);white-space:nowrap}
.score-cijfer{display:inline-block;margin-top:3px;font-size:12px;font-weight:800;border-radius:8px;padding:1px 7px;background:#eaf8f1;color:var(--goed)}
.score-cijfer.laag{background:#fdeced;color:var(--fout)}`;
document.head.appendChild(vastCss);
function zetVastePlekken(){
  const r = vTabel.querySelector('thead tr'); if (!r) return;
  const w0 = r.children[0].getBoundingClientRect().width, w1 = r.children[1].getBoundingClientRect().width;
  vTabel.style.setProperty('--v1', w0 + 'px'); vTabel.style.setProperty('--v2', (w0 + w1) + 'px');
}
addEventListener('resize', zetVastePlekken);

const _toonVoortgang = toonVoortgang;
toonVoortgang = function(){
  const r = _toonVoortgang.apply(this, arguments);
  try {
    document.querySelectorAll('#vRijen tr').forEach(tr => {
      const cb = tr.querySelector('input[data-code]'); if (!cb){ const td = tr.querySelector('td[colspan]'); if (td) td.colSpan = 16; return; }
      const rij = vData.find(x => x.code === cb.dataset.code); if (!rij) return;
      const d0 = rij.data || {}; const s = samenvatting(d0); const eind = tr.lastElementChild;
      if (s.totaal) tr.children[4].textContent = `${s.af} / ${s.totaal}`;
      // score-kolom na de naam
      const pnt = s.opdr.reduce((t, [, x]) => t + punten(x), 0), max = (s.totaal || s.opdr.length) * 2, pct = max ? Math.round(pnt / max * 100) : 0;
      const sc = document.createElement('td'); sc.className = 'vast2';
      sc.innerHTML = `<span class="score-pt">${pnt} / ${max} pt</span><span class="score-bar" aria-hidden="true"><i style="width:${pct}%"></i></span><span class="score-sub">${pct}% · ${s.af} opdr. af</span>${s.cijfer != null ? `<span class="score-cijfer${s.cijfer < 5.5 ? ' laag' : ''}">toets ${s.cijfer.toFixed(1).replace('.', ',')}</span>` : ''}`;
      tr.children[0].classList.add('vast0'); tr.children[1].classList.add('vast1'); tr.children[1].after(sc);
      [d0.niveau === 'k' ? 'Kader' : d0.niveau === 'b' ? 'Basis' : '–', s.routes.length ? s.routes.map(x => `L${x.level} ${ROUTE_KORT[x.r]}`).join(', ') : '–',
       s.uitlegTot ? `${s.uitlegKlaar} van 5 bekeken` + (s.uitlegFout ? ` (${s.uitlegFout}× fout)` : '') : '–',
       s.hints, s.hulp, s.munten, s.badges.length,
       s.cijfer != null ? s.cijfer.toFixed(1).replace('.', ',') : (s.toets.length ? 'bezig' : '–')
      ].forEach(v => { const td = document.createElement('td'); td.textContent = v; tr.insertBefore(td, eind); });
      const knop = document.createElement('button'); knop.className = 'licht'; knop.textContent = 'Overzicht'; knop.title = 'Bekijk alles wat deze leerling gemaakt heeft';
      knop.onclick = () => toonAlles(rij.code); eind.prepend(knop, ' ');
      const naamTd = tr.children[1]; if (naamTd && !naamTd.querySelector('.ov-naam')){ const nb = document.createElement('button'); nb.className = 'ov-naam'; nb.textContent = naamTd.textContent; nb.title = 'Bekijk wat deze leerling gemaakt heeft'; nb.onclick = () => toonAlles(rij.code); naamTd.textContent = ''; naamTd.appendChild(nb); }
    });
  zetVastePlekken();
  } catch (e) { console.error('Docent extra:', e); }
  return r;
};

/* =========================================================
   LEERLINGOVERZICHT – klik op een naam
   Per level elke opdracht: de vraag, elke poging van de leerling
   (goede vakjes groen, foute rood), het goede antwoord, de
   berekening, hints, hulp en tijd. Daarna de eindtoets en het spel.
   ========================================================= */
const UITLEG_LEVEL = {u1: 1, ub: 2, uc: 3, ud: 4, ue: 5, ka: 1, kb: 2, kc: 3, kd: 4, ke: 5};
const LEVEL_NAAM = {s1: 'Basis · § 4.1 Deel van een hoeveelheid', s2: 'Basis · § 4.2 Procenten', s3: 'Basis · § 4.3 Handige percentages', s4: 'Basis · § 4.4 Procenten en breuken', s5: 'Basis · § 4.5 Procenten en aantallen',
  k1: 'Kader · § 4.1 Van aantallen naar procenten', k2: 'Kader · § 4.2 Procenten vergelijken', k3: 'Kader · § 4.3 Rekenen met procenten', k4: 'Kader · § 4.4 Meer dan 100%', k5: 'Kader · § 4.5 Terug naar 100%', toets: 'Eindtoets'};
const UITLEG_VAN = {s1: 'u1', s2: 'ub', s3: 'uc', s4: 'ud', s5: 'ue', k1: 'ka', k2: 'kb', k3: 'kc', k4: 'kd', k5: 'ke'};
const breuk = t => String(t).replace(/\[(\d+)\/(\d+)\]/g, '$1/$2');
const getal = v => String(v).trim().replace(/\s/g, '').replace(',', '.').replace(/[^\d.\-]/g, '');
function secVan(id, x){
  if (x.sec) return x.sec;
  if (isToets(id, x)) return 'toets';
  const m = /^K(\d)-/.exec(id); if (m) return 'k' + m[1];
  const b = {'1': 's1', '2': 's1', '3': 's1', '4': 's1', '5': 's1', '6': 's1', 'O4': 's1', 'U1': 's1', 'U2': 's1'}[id]; if (b) return b;
  const c = /^([bcde])/.exec(id); if (c) return 's' + ({b: 2, c: 3, d: 4, e: 5})[c[1]];
  return 'overig';
}
/* een antwoord met [vakjes] mooi tonen; vergelijkt elk vakje met het goede antwoord */
function vakjes(antw, juist, isJuist){
  const regels = breuk(antw || '').split(' | '), jr = breuk(juist || '').split(' | ');
  return regels.map((r, k) => {
    const goed = ((jr[k] || '').match(/\[([^\]]*)\]/g) || []).map(v => v.slice(1, -1));
    let j = 0;
    const html = esc(r).replace(/\[([^\]]*)\]/g, (m, v) => {
      const g = goed[j++]; const leeg = v === '…' || v === '';
      const cls = isJuist ? 'vk juist' : leeg ? 'vk leeg' : (g != null && getal(v) === getal(g) && getal(v) !== '') || (g != null && v.trim().toLowerCase() === g.trim().toLowerCase()) ? 'vk ok' : 'vk nee';
      return `<span class="${cls}">${leeg ? '&nbsp;' : v}</span>`;
    });
    return `<div class="ov-regel">${html}</div>`;
  }).join('');
}
function statusVan(x){
  const f = (x.pogingen || []).filter(p => !p.goed).length;
  if ('toetsGoed' in x) return x.toetsGoed ? ['ok', 'Goed'] : ['nee', 'Fout'];
  if (!x.pogingen || !x.pogingen.length) return ['leeg', 'Bekeken, niet gemaakt'];
  if (!x.opgelost) return ['nee', `Nog niet goed · ${f} ${f === 1 ? 'fout' : 'fouten'}`];
  if (!f && !x.hint) return ['ok', 'In één keer goed'];
  return ['half', `Goed na ${f} ${f === 1 ? 'fout' : 'fouten'}${x.hint ? ' en hint' : ''}`];
}
function kaart(id, x, toets){
  const [cls, txt] = statusVan(x);
  const tekst = (x.tekst || x.vraag || '').split('\n').filter(Boolean).map(z => `<div>${esc(breuk(z))}</div>`).join('');
  const delen = (x.delen || []).map(d => `<div><b>${esc(d.letter)}</b> ${esc(breuk(d.vraag))}</div>`).join('');
  const pog = (x.pogingen || []).map((p, i) => `<div class="ov-pog ${p.goed ? 'g' : 'f'}">
      <div class="ov-pkop"><b>${toets ? 'Antwoord' : 'Poging ' + (i + 1)}</b> ${p.goed ? '<span class="ov-chip ok">✓ goed</span>' : '<span class="ov-chip nee">✗ fout</span>'}${p.cat && !p.goed ? ` <span class="ov-cat">${esc(p.cat)}</span>` : ''}${p.hint ? ' <span class="ov-cat">na hint</span>' : ''}${p.ms ? ` <span class="ov-tijd">${tijd(p.ms)}</span>` : ''}</div>
      ${vakjes((p.antw || '(niet bewaard)').split(' · berekening:')[0], x.juist, false)}</div>`).join('');
  return `<article class="ov-kaart" data-st="${cls}">
    <div class="ov-kkop"><span class="ov-nr">${esc(vraagNaam(id, x))}</span>${x.eind ? `<span class="ov-eind">${esc(x.eind)}</span>` : ''}<span class="ov-chip ${cls}">${txt}</span><span class="ov-pt">${punten(x)} / 2 pt</span></div>
    ${tekst || delen ? `<div class="ov-vraag">${tekst}${delen}</div>` : ''}
    <div class="ov-twee">
      <div><div class="ov-lab">Wat de leerling invulde</div>${pog || '<div class="vtekst">Nog niets ingevuld.</div>'}</div>
      <div><div class="ov-lab">Goede antwoord</div>${x.juist ? vakjes(x.juist, x.juist, true) : '<div class="vtekst">Niet bewaard (oudere voortgang).</div>'}
        ${(x.berekeningen || []).length ? `<div class="ov-lab" style="margin-top:10px">Berekening van de leerling</div>${x.berekeningen.map(b => `<div class="ov-regel">${esc(b)}</div>`).join('')}` : ''}</div>
    </div>
    <div class="ov-meta">Tijd ${tijd(x.tijd)} · ${x.hint || 0} ${x.hint === 1 ? 'hint' : 'hints'}${x.hulpPi ? ` · ${x.hulpPi}× hulp van Pi Pluis` : ''}${x.hulpGetoond ? ' · stap-voor-stap-hulp gezien' : ''}</div>
  </article>`;
}

const css = document.createElement('style');
css.textContent = `
.ov{position:fixed;inset:0;z-index:50;background:rgba(42,10,70,.5);display:flex;justify-content:center;align-items:flex-start;overflow:auto;padding:24px 12px}
.ov-doos{background:#fff;border-radius:18px;border-top:6px solid var(--roze);width:min(1100px,100%);padding:20px 22px 30px}
.ov-kop{display:flex;align-items:flex-start;gap:12px;flex-wrap:wrap}
.ov-kop h2{margin:0;color:var(--paars);font-size:22px}
.ov-kop .ov-sub{color:var(--zacht);font-size:14px}
.ov-x{margin-left:auto}
.ov-tegels{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:16px 0}
.ov-tegel{background:var(--bg);border-radius:12px;padding:10px 12px}
.ov-tegel b{display:block;font-size:22px;color:var(--paars)}
.ov-tegel span{font-size:12px;color:var(--zacht);text-transform:uppercase;letter-spacing:.5px}
.ov-filter{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
.ov-filter button[aria-pressed=true]{background:var(--paars);color:#fff}
.ov-level{margin-top:22px}
.ov-level h3{margin:0 0 4px;color:var(--paars);font-size:17px}
.ov-linfo{font-size:13px;color:var(--zacht);margin-bottom:8px}
.ov-kaart{border:1px solid var(--lijn);border-radius:14px;padding:12px 14px;margin:10px 0;border-left:6px solid var(--lijn)}
.ov-kaart[data-st=ok]{border-left-color:var(--goed)} .ov-kaart[data-st=half]{border-left-color:#E0A400} .ov-kaart[data-st=nee]{border-left-color:var(--fout)}
.ov-kkop{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.ov-nr{font-weight:800;font-size:16px;color:var(--roze)}
.ov-eind{font-size:12px;font-weight:700;background:#E3FCFF;color:var(--paars);border-radius:10px;padding:2px 8px}
.ov-pt{margin-left:auto;font-weight:800;color:var(--paars)}
.ov-chip{font-size:12px;font-weight:700;border-radius:10px;padding:2px 8px;background:var(--bg);color:var(--zacht)}
.ov-chip.ok{background:#eaf8f1;color:var(--goed)} .ov-chip.half{background:#fff4d6;color:#9a6a00} .ov-chip.nee{background:#fdeced;color:var(--fout)}
.ov-vraag{background:var(--bg);border-radius:10px;padding:8px 12px;margin:8px 0;font-size:14px;line-height:1.5}
.ov-twee{display:grid;grid-template-columns:1fr 1fr;gap:16px}
@media (max-width:760px){ .ov-twee{grid-template-columns:1fr} }
.ov-lab{font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;color:var(--zacht);margin-bottom:4px}
.ov-pog{border-radius:10px;padding:6px 10px;margin-bottom:6px;background:#fff7f8}
.ov-pog.g{background:#f3fbf7}
.ov-pkop{font-size:13px;margin-bottom:2px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.ov-cat{font-size:12px;color:var(--fout);font-weight:600}
.ov-tijd{font-size:12px;color:var(--zacht);margin-left:auto}
.ov-regel{font-size:14px;line-height:2;white-space:normal}
.vk{display:inline-block;min-width:30px;text-align:center;border:2px solid var(--lijn);border-radius:6px;padding:0 6px;margin:0 2px;font-weight:800;line-height:1.5}
.vk.ok{border-color:var(--goed);color:var(--goed);background:#eaf8f1}
.vk.nee{border-color:var(--fout);color:var(--fout);background:#fdeced}
.vk.leeg{border-style:dashed}
.vk.juist{border-color:var(--paars);color:var(--paars);background:#f4eafb}
.ov-meta{font-size:12px;color:var(--zacht);margin-top:6px}
.ov-naam{background:none;border:0;padding:0;color:var(--paars);font:inherit;font-weight:700;text-decoration:underline;cursor:pointer}
@media print{ body > *:not(.ov){display:none!important} .ov{position:static;background:none;padding:0} .ov-x,.ov-filter{display:none} }
`;
document.head.appendChild(css);

function toonAlles(code){
  const r = vData.find(x => x.code === code); if (!r) return;
  const d = r.data || {}, s = samenvatting(d), items = Object.entries(d.items || {}).filter(([, x]) => x);
  // groepeer per level
  const groepen = {};
  items.forEach(([id, x]) => { if (UITLEG_LEVEL[id] || (!x.pogingen) ) return; if (!x.pogingen.length && !isToets(id, x) && !x.juist) return;
    const g = secVan(id, x); (groepen[g] = groepen[g] || []).push([id, x]); });
  const volgorde = Object.keys(groepen).sort((a, b) => { const v = k => Math.min(...groepen[k].map(([, x]) => x.volg ?? 9999)); return a === 'toets' ? 1 : b === 'toets' ? -1 : v(a) - v(b); });
  const opdrAll = items.filter(([id, x]) => !isToets(id, x) && x.pogingen && x.pogingen.length);
  const pnt = opdrAll.reduce((t, [, x]) => t + punten(x), 0);
  const ineens = opdrAll.filter(([, x]) => x.opgelost && !x.pogingen.some(p => !p.goed) && !x.hint).length;
  const levelHtml = volgorde.map(g => {
    const lijst = groepen[g].sort((p, q) => (p[1].volg ?? 9999) - (q[1].volg ?? 9999));
    const titel = (lijst[0][1].secTitel) || LEVEL_NAAM[g] || 'Overige opdrachten';
    const ul = UITLEG_VAN[g] && (d.items || {})[UITLEG_VAN[g]];
    const route = (d.route || {})[g];
    const sterren = (d.game && d.game.levels || {})[g];
    const info = g === 'toets'
      ? (s.cijfer != null ? `Ingeleverd · cijfer <b>${s.cijfer.toFixed(1).replace('.', ',')}</b> (${s.tGoed} van ${s.tTot} goed)` : 'Nog niet ingeleverd')
      : [ul ? (ul.uitlegKlaar ? 'Uitleg helemaal bekeken' : `Uitleg bij stap ${(ul.uitlegStap || 0) + 1}`) + (ul.uitlegFout ? `, controlevraag ${ul.uitlegFout}× fout` : '') : 'Uitleg nog niet geopend',
         route ? `Route: ${ROUTE[route]} (instap ${esc((d.routePunten || {})[g] || '')} punten)` : 'Route nog niet gekozen',
         sterren != null ? `Level gehaald: ${'★'.repeat(sterren)}${'☆'.repeat(3 - sterren)}` : ''].filter(Boolean).join(' · ');
    return `<section class="ov-level" data-g="${esc(g)}"><h3>${esc(titel)}</h3><div class="ov-linfo">${info}</div>${lijst.map(([id, x]) => kaart(id, x, g === 'toets')).join('')}</section>`;
  }).join('');

  document.querySelectorAll('.ov').forEach(o => o.remove());
  const ov = document.createElement('div'); ov.className = 'ov';
  ov.innerHTML = `<div class="ov-doos" role="dialog" aria-modal="true" aria-label="Overzicht van ${esc(r.leerling)}">
    <div class="ov-kop"><div><h2>${esc(r.leerling)}</h2><div class="ov-sub">${esc(r.klas || '')} · code ${esc(r.code)} · ${d.niveau === 'k' ? 'Kader' : d.niveau === 'b' ? 'Basis' : 'niveau onbekend'}${r.bijgewerkt ? ' · bijgewerkt ' + new Date(r.bijgewerkt).toLocaleString('nl-NL') : ''}</div></div>
      <button class="licht ov-x" id="ovSluit">Sluiten ✕</button></div>
    <div class="ov-tegels">
      <div class="ov-tegel"><b>${s.af}${s.totaal ? ' / ' + s.totaal : ''}</b><span>opdrachten af</span></div>
      <div class="ov-tegel"><b>${ineens}</b><span>in één keer goed</span></div>
      <div class="ov-tegel"><b>${pnt}</b><span>punten opdrachten</span></div>
      <div class="ov-tegel"><b>${s.hints}</b><span>hints</span></div>
      <div class="ov-tegel"><b>${s.hulp}</b><span>hulp Pi Pluis</span></div>
      <div class="ov-tegel"><b>${s.cijfer != null ? s.cijfer.toFixed(1).replace('.', ',') : '–'}</b><span>cijfer eindtoets</span></div>
      <div class="ov-tegel"><b>${s.munten}</b><span>munten · ${s.badges.length} badges</span></div>
    </div>
    <div class="ov-filter" role="group" aria-label="Filter">
      <button class="licht" data-f="alle" aria-pressed="true">Alles</button>
      <button class="licht" data-f="moeite" aria-pressed="false">Alleen fout of met hulp</button>
      <button class="licht" data-f="toets" aria-pressed="false">Alleen eindtoets</button>
    </div>
    ${levelHtml || '<p>Deze leerling heeft nog niets gemaakt.</p>'}
    <div class="ov-level"><h3>Spel</h3><div class="ov-linfo">Munten nu ${s.munten} (in totaal verdiend ${s.verdiend}) · langste reeks ${s.beste}<br>
      Badges: ${s.badges.map(b => esc(BADGE[b] || b)).join(', ') || 'geen'}<br>Gekocht: ${s.gekocht.map(w => esc(WINKEL[w] || w)).join(', ') || 'niets'}</div></div>
    <p class="vtekst" style="max-width:none">Groen vakje: goed ingevuld. Rood vakje: fout. Een getypte berekening wordt niet nagekeken; je ziet wat de leerling opschreef.</p>
  </div>`;
  document.body.appendChild(ov);
  const sluit = () => ov.remove();
  ov.querySelector('#ovSluit').onclick = sluit;
  ov.addEventListener('click', e => { if (e.target === ov) sluit(); });
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') sluit(); });
  ov.querySelectorAll('[data-f]').forEach(b => b.onclick = () => {
    ov.querySelectorAll('[data-f]').forEach(x => x.setAttribute('aria-pressed', x === b));
    const f = b.dataset.f;
    ov.querySelectorAll('.ov-level[data-g]').forEach(sec => { sec.hidden = f === 'toets' && sec.dataset.g !== 'toets'; });
    ov.querySelectorAll('.ov-kaart').forEach(k => { k.hidden = f === 'moeite' && (k.dataset.st === 'ok' || k.dataset.st === 'leeg'); });
  });
  ov.querySelector('#ovSluit').focus();
}
window.toonAlles = toonAlles;
})();
