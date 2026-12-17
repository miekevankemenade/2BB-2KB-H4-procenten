/* =============================================================
   UITGAAN IN GEMINI CITY: 🪩 disco · 🎬 bios · 🎳 bowling · 🎤 karaoke
   Entree = eerst een rekenvraag (daarna 10 minuten vrij in- en uitlopen).
   Spelletjes geven een paar munten (per plek 1× per 2 minuten).
   Gebruikt globals uit gta.js: S, $, esc, updateHud, bewaar, openModal, sluitModal.
   ============================================================= */
"use strict";
(function () {
  const PLEK = {
    disco: { titel: "🪩 Disco", kleur: "#ff2bd6", achter: "linear-gradient(135deg,#3b0a3a,#12102a)", tekst: "Dans op Disco FM en speel de dansbattle!" },
    bios: { titel: "🎬 Bioscoop", kleur: "#d0201b", achter: "linear-gradient(135deg,#3a0f0f,#1b1b2e)", tekst: "Kies een film, pak popcorn en geniet." },
    bowling: { titel: "🎳 Bowling", kleur: "#2bf0ff", achter: "linear-gradient(135deg,#0f2a3a,#1b1b2e)", tekst: "Gooi zo veel mogelijk kegels om in 5 beurten." },
    karaoke: { titel: "🎤 Karaoke", kleur: "#7b2ff7", achter: "linear-gradient(135deg,#25103f,#1b1b2e)", tekst: "Zing mee en druk op de maat!" },
    school: { titel: "🏫 Gemini College", kleur: "#F0C000", achter: "linear-gradient(135deg,#0b2a5a,#1b1b2e)", tekst: "Welkom op school! Haal extra munten bij de huiswerkclub of eet iets in de kantine." },
    sport: { titel: "🏋️ Sportschool", kleur: "#39ff6a", achter: "linear-gradient(135deg,#0f3a1b,#1b1b2e)", tekst: "Loopband, gewichtheffen en boksen. Wie is de sterkste van de klas?" }
  };
  const css = document.createElement("style");
  css.textContent = `
  #modalUit .modal{max-width:900px;color:#eee;border:2px solid var(--uk,#F0C000);border-radius:6px;padding:0;overflow:auto;max-height:94vh;background:#0d0d12}
  .uit-kop{display:flex;gap:14px;align-items:center;padding:14px 18px;border-bottom:1px solid #333}
  .uit-kop h3{margin:0;font-family:'Anton','Oswald',sans-serif;font-weight:400;letter-spacing:1px;font-size:1.7rem;color:var(--uk)}
  .uit-body{padding:14px 18px 18px}
  .uit-knoppen{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.uit-knoppen button{width:auto}
  .uit-canvas{width:100%;max-width:640px;display:block;margin:8px auto;border-radius:8px;background:#000;touch-action:none}
  .dansvloer{position:relative;display:grid;grid-template-columns:repeat(10,1fr);gap:4px;padding:10px;border-radius:10px;background:#111;overflow:hidden;min-height:230px}
  .dansvloer i{display:block;aspect-ratio:1;border-radius:4px;animation:tegel 1.94s infinite steps(1)}
  @keyframes tegel{0%{background:#ff2bd6}25%{background:#2bf0ff}50%{background:#F0C000}75%{background:#39ff6a}}
  .danser{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);filter:drop-shadow(0 0 12px #ff2bd6)}
  .danser.bounce{animation:bounce .484s infinite ease-in-out}.danser.draai{animation:draai .968s infinite linear}.danser.spring{animation:spring .968s infinite ease-out}
  @keyframes bounce{50%{transform:translateX(-50%) translateY(-14px) scaleY(.96)}}
  @keyframes draai{to{transform:translateX(-50%) rotateY(360deg)}}
  @keyframes spring{30%{transform:translateX(-50%) translateY(-40px) rotate(-8deg)}60%{transform:translateX(-50%) translateY(0) rotate(8deg)}}
  .ritme-knoppen{display:flex;gap:8px;justify-content:center;margin-top:6px}.ritme-knoppen button{width:64px;height:54px;font-size:24px;padding:0}
  .film-keuze{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
  .film-keuze button{width:100%;text-align:left;padding:12px;font-size:1rem;line-height:1.3}
  .lied{font:700 22px Oswald,'Arial Narrow',sans-serif;text-align:center;min-height:34px;margin:6px 0}
  .lied span{color:#777}.lied span.nu{color:#F0C000;text-shadow:0 0 8px #F0C000}.lied span.al{color:#fff}`;
  document.head.appendChild(css);
  const bg = document.createElement("div"); bg.className = "modal-bg"; bg.id = "modalUit";
  bg.innerHTML = `<div class="modal"><div id="uitInhoud"></div></div>`; document.body.appendChild(bg);
  bg.addEventListener("click", e => { if (e.target === bg) sluit(); });
  new MutationObserver(() => { if (!bg.classList.contains("open")) { opruimen(); muziek(null); } }).observe(bg, { attributes: true, attributeFilter: ["class"] });

  let plek = null, stop = [];
  const entree = {}, beloond = {};
  const toast = t => { if (window.Stad && Stad.toast) Stad.toast(t); };
  const piep = (f, d, t, v, s) => { if (window.Stad && Stad.piep) Stad.piep(f, d, t, v, s); };
  const muziek = z => { if (window.Stad && Stad.muziek) Stad.muziek(z); };
  function opruimen() { stop.forEach(f => { try { f(); } catch (e) {} }); stop = []; }
  function sluit() { opruimen(); muziek(null); sluitModal("modalUit"); }
  function beloon(n, waarvoor) {
    const nu = Date.now();
    if (n <= 0) return "";
    if (beloond[plek] && nu - beloond[plek] < 120000) return `<br><span class="klein">Munten krijg je hier weer over ${Math.ceil((120000 - (nu - beloond[plek])) / 1000)} s.</span>`;
    beloond[plek] = nu; S.game.munten += n; updateHud(); bewaar(); toast(`🪙 +${n} munten voor ${waarvoor}!`);
    return `<br><b style="color:#F0C000">+${n} 🪙</b>`;
  }
  function kop(extra) {
    const P = PLEK[plek];
    return `<div class="uit-kop" style="background:${P.achter}"><div style="flex:1"><h3>${P.titel}</h3><p style="margin:4px 0 0;color:#ccc">${esc(P.tekst)}</p></div>
      <div style="text-align:right"><b style="color:#F0C000;font-size:1.3rem" id="uitMunten">${S.game.munten} 🪙</b><br><button type="button" class="btn-primary" style="width:auto;margin-top:6px" id="uitWeg">🚪 Naar buiten</button></div></div>${extra || ""}`;
  }
  function zet(html) { $("uitInhoud").innerHTML = html; $("uitWeg").onclick = sluit; }

  /* ---------------- ritme-spel (disco en karaoke) ---------------- */
  function ritme(cv, opts) {
    const g = cv.getContext("2d"), W = cv.width, H = cv.height, banen = opts.banen, lijnY = 60, snel = 230;
    const noten = opts.noten.map(n => Object.assign({ gedaan: false }, n));
    let t0 = performance.now() / 1000 + 1.2, score = 0, combo = 0, raak = 0, mis = 0, tekst = "", tekstT = 0, klaar = false;
    const PIJL = ["⬅️", "⬇️", "⬆️", "➡️"], KL = ["#ff2bd6", "#2bf0ff", "#39ff6a", "#F0C000"];
    const bx = i => banen === 1 ? W / 2 : W / 2 + (i - 1.5) * 90;
    function druk(baan) {
      if (klaar) return; const t = performance.now() / 1000 - t0;
      let best = null, bd = 1e9;
      noten.forEach(n => { if (!n.gedaan && n.baan === baan) { const d = Math.abs(n.t - t) * snel; if (d < bd) { bd = d; best = n; } } });
      if (best && bd < 70) { best.gedaan = true; combo++; raak++; const p = bd < 25 ? 3 : 2; score += p + Math.min(combo, 10) * 0.2; tekst = bd < 25 ? "PERFECT!" : "GOED!"; tekstT = 0.5; if (opts.bijRaak) opts.bijRaak(best); else piep(440 + baan * 110, 0.12, "triangle", 0.12); }
      else { combo = 0; tekst = "mis…"; tekstT = 0.4; }
    }
    const toetsen = e => { const m = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, " ": 0 }; if (e.key in m) { e.preventDefault(); e.stopPropagation(); druk(banen === 1 ? 0 : m[e.key]); } };
    addEventListener("keydown", toetsen, true);
    let raf = 0, vorige = performance.now();
    function frame(nu) {
      const dt = Math.min(0.05, (nu - vorige) / 1000); vorige = nu; tekstT -= dt;
      const t = nu / 1000 - t0;
      g.fillStyle = "#08080d"; g.fillRect(0, 0, W, H);
      for (let i = 0; i < banen; i++) { g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(bx(i) - 38, 0, 76, H); g.globalAlpha = 0.5; g.font = "34px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(banen === 1 ? "🎵" : PIJL[i], bx(i), lijnY); g.globalAlpha = 1; }
      g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, lijnY + 26); g.lineTo(W, lijnY + 26); g.stroke();
      noten.forEach(n => {
        if (n.gedaan) return; const y = lijnY + (n.t - t) * snel;
        if (y < lijnY - 70) { n.gedaan = true; combo = 0; mis++; return; }
        if (y > H + 40) return;
        g.fillStyle = KL[n.baan % 4]; g.beginPath(); g.arc(bx(n.baan), y, 26, 0, 7); g.fill();
        g.font = "28px sans-serif"; g.fillStyle = "#000"; g.fillText(banen === 1 ? "♪" : PIJL[n.baan], bx(n.baan), y + 1);
        if (n.woord && banen === 1) { g.font = "700 16px Oswald, sans-serif"; g.fillStyle = "#fff"; g.textAlign = "left"; g.fillText(n.woord, bx(0) + 36, y); g.textAlign = "center"; }
      });
      if (opts.elkFrame) opts.elkFrame(t);
      g.font = "700 20px Oswald, sans-serif"; g.textAlign = "left"; g.fillStyle = "#F0C000"; g.fillText("Score: " + Math.round(score), 12, H - 18);
      g.textAlign = "right"; g.fillStyle = "#fff"; g.fillText("Combo: " + combo, W - 12, H - 18);
      if (tekstT > 0) { g.textAlign = "center"; g.font = "700 30px Oswald, sans-serif"; g.fillStyle = tekst === "mis…" ? "#ff6a6a" : "#39ff6a"; g.fillText(tekst, W / 2, H / 2); }
      if (t > opts.duur && !klaar) { klaar = true; einde(); return; }
      raf = requestAnimationFrame(frame);
    }
    function einde() { removeEventListener("keydown", toetsen, true); opts.klaar(Math.round(score), raak, raak + mis); }
    raf = requestAnimationFrame(frame);
    stop.push(() => { cancelAnimationFrame(raf); removeEventListener("keydown", toetsen, true); });
    return druk;
  }

  /* ---------------- 🪩 DISCO ---------------- */
  function disco() {
    muziek("disco");
    const pop = window.popSvg ? window.popSvg() : "🕺";
    zet(kop(`<div class="uit-body">
      <div class="dansvloer">${Array.from({ length: 40 }, (_, i) => `<i style="animation-delay:-${(i * 0.37) % 1.94}s"></i>`).join("")}<div class="danser bounce" id="danser">${pop}</div></div>
      <div class="uit-knoppen"><button class="btn-sec" data-mv="bounce">🕺 Bounce</button><button class="btn-sec" data-mv="draai">💃 Draaien</button><button class="btn-sec" data-mv="spring">🤸 Springen</button>
      <button class="btn-primary" id="battle">🎮 Start de dansbattle (30 s)</button></div>
      <p class="klein">🎵 Je hoort Disco FM. Dansbattle: druk op het pijltje (of de knop) als de bol bij de lijn is. Hoe meer raak, hoe meer munten.</p></div>`));
    $("uitInhoud").querySelectorAll("[data-mv]").forEach(b => b.onclick = () => { $("danser").className = "danser " + b.dataset.mv; });
    $("battle").onclick = () => {
      const noten = []; const tel = 60 / 124;
      for (let i = 0; i < 52; i++) noten.push({ t: 1 + i * tel * (i % 8 === 7 ? 1 : 1) + (i % 4 === 3 ? tel / 2 : 0), baan: Math.floor(Math.random() * 4) });
      $("uitInhoud").querySelector(".uit-body").innerHTML = `<canvas class="uit-canvas" id="ritmeCv" width="640" height="380"></canvas>
        <div class="ritme-knoppen">${["⬅️", "⬇️", "⬆️", "➡️"].map((p, i) => `<button class="btn-sec" data-b="${i}">${p}</button>`).join("")}</div>`;
      const druk = ritme($("ritmeCv"), { banen: 4, noten, duur: 30, klaar: (score, raak, tot) => {
        const n = Math.min(10, Math.floor(score / 12));
        $("uitInhoud").querySelector(".uit-body").innerHTML = `<div style="text-align:center;padding:24px"><div style="font-size:60px">🏆</div><h3>Dansbattle klaar!</h3><p>Score <b>${score}</b> · ${raak} van de ${tot} raak${beloon(n, "de dansbattle")}</p><button class="btn-primary" style="width:auto" id="opnieuw">🔁 Nog een keer dansen</button></div>`;
        $("opnieuw").onclick = disco;
      } });
      $("uitInhoud").querySelectorAll("[data-b]").forEach(b => b.onpointerdown = e => { e.preventDefault(); druk(+b.dataset.b); });
    };
  }

  /* ---------------- 🎤 KARAOKE (eigen liedjes) ---------------- */
  const LIEDJES = [
    { naam: "Gemini City Nights", bpm: 110, regels: ["Ik rij door Gemini City, de lichten gaan aan", "Met mijn rekenmachine kom ik overal vandaan", "Procenten en meters, ik reken ze uit", "En elke goede som geeft mij een hoop buit!"] },
    { naam: "De Pi-dans", bpm: 120, regels: ["Drie komma één vier, dat is pi voor mij", "Rondje om de cirkel, iedereen doet mee", "Straal keer straal keer pi, dat is de oppervlakte", "Spring nu in de lucht, want wij zijn de slimste!"] }
  ];
  function karaoke() {
    muziek(null);
    zet(kop(`<div class="uit-body"><p>Kies een liedje. De woorden komen op de maat voorbij: druk op <b>spatie</b> (of de 🎵-knop) als het woord bij de lijn is. Zing hardop mee! 🎤</p>
      <div class="film-keuze">${LIEDJES.map((l, i) => `<button class="btn-cyaan" data-l="${i}">🎵 ${esc(l.naam)}</button>`).join("")}</div></div>`));
    $("uitInhoud").querySelectorAll("[data-l]").forEach(b => b.onclick = () => zing(LIEDJES[+b.dataset.l]));
  }
  function zing(L) {
    const tel = 60 / L.bpm, schaal = [262, 294, 330, 349, 392, 440, 494, 523], noten = []; let t = 1;
    const woorden = [];
    L.regels.forEach((r, ri) => { r.split(" ").forEach((w, wi) => { const f = schaal[(ri * 3 + wi * 2 + (wi % 3)) % 8]; noten.push({ t, baan: 0, woord: w, f, regel: ri, i: woorden.length }); woorden.push(w); t += tel * (w.length > 6 ? 1.5 : 1); }); t += tel * 2; });
    $("uitInhoud").querySelector(".uit-body").innerHTML = `<div class="lied" id="liedRegel"></div><canvas class="uit-canvas" id="ritmeCv" width="640" height="340"></canvas><div class="ritme-knoppen"><button class="btn-sec" data-b="0" style="width:160px">🎵 Druk op de maat</button></div>`;
    let gespeeld = -1, regelNu = -1;
    const druk = ritme($("ritmeCv"), { banen: 1, noten, duur: t + 1,
      bijRaak: n => piep(n.f * 2, 0.18, "triangle", 0.1),
      elkFrame: tt => {
        noten.forEach((n, i) => { if (i > gespeeld && n.t <= tt) { gespeeld = i; piep(n.f, tel * 0.8, "square", 0.07); piep(n.f / 2, tel * 0.8, "sine", 0.08); } });
        const nu = noten.filter(n => n.t <= tt + 0.3).pop(); const r = nu ? nu.regel : 0;
        if (r !== regelNu || true) {
          regelNu = r; const rn = noten.filter(n => n.regel === r);
          const h = rn.map(n => `<span class="${n.t <= tt - 0.1 ? "al" : n.t <= tt + 0.3 ? "nu" : ""}">${esc(n.woord)}</span>`).join(" ");
          const el = $("liedRegel"); if (el && el.innerHTML !== h) el.innerHTML = h;
        }
      },
      klaar: (score, raak, tot) => {
        const n = Math.min(10, Math.floor(raak / 3));
        $("uitInhoud").querySelector(".uit-body").innerHTML = `<div style="text-align:center;padding:24px"><div style="font-size:60px">🎤🌟</div><h3>Wat een ster!</h3><p>${raak} van de ${tot} woorden precies op de maat${beloon(n, "karaoke")}</p><button class="btn-primary" style="width:auto" id="opnieuw">🔁 Ander liedje</button></div>`;
        $("opnieuw").onclick = karaoke;
      } });
    $("uitInhoud").querySelector("[data-b]").onpointerdown = e => { e.preventDefault(); druk(0); };
  }

  /* ---------------- 🎳 BOWLING ---------------- */
  function bowling() {
    muziek("retro");
    zet(kop(`<div class="uit-body"><canvas class="uit-canvas" id="bowlCv" width="360" height="560" style="max-width:360px"></canvas>
      <div class="uit-knoppen" style="justify-content:center"><button class="btn-primary" id="bowlKnop" style="min-width:220px">🎯 Richten: klik / spatie</button></div>
      <p class="klein" style="text-align:center">1) De bal schuift heen en weer: klik (of spatie) om te richten. 2) Klik nog een keer voor de kracht. 5 beurten van 2 worpen.</p></div>`));
    const cv = $("bowlCv"), g = cv.getContext("2d"), W = cv.width, H = cv.height, L0 = 60, L1 = W - 60;
    const PIN = []; [[0, 0], [-1, 1], [1, 1], [-2, 2], [0, 2], [2, 2], [-3, 3], [-1, 3], [1, 3], [3, 3]].forEach(([a, r]) => PIN.push({ x0: W / 2 + a * 13, y0: 130 - r * 22 }));
    let pins, bal, fase = "richt", t = 0, beurt = 1, worp = 1, totaal = 0, strikes = 0, wacht = 0, bericht = "", berichtT = 0, kracht = 0;
    function nieuwRek() { pins = PIN.map(p => ({ x: p.x0, y: p.y0, vx: 0, vy: 0, om: false })); }
    function nieuweBal() { bal = { x: W / 2, y: H - 50, vx: 0, vy: 0, r: 12 }; fase = "richt"; t = 0; $("bowlKnop").textContent = "🎯 Richten: klik / spatie"; }
    nieuwRek(); nieuweBal();
    function klik() {
      if (fase === "richt") { fase = "kracht"; t = 0; $("bowlKnop").textContent = "💪 Kracht: klik / spatie"; }
      else if (fase === "kracht") { fase = "rol"; bal.vy = -(330 + kracht * 420); bal.vx = (W / 2 - bal.x) * 0.02 * (Math.random() - 0.5); $("bowlKnop").textContent = "🎳 …"; piep(110, 0.6, "sawtooth", 0.08); }
    }
    $("bowlKnop").onclick = klik;
    const toets = e => { if (e.key === " ") { e.preventDefault(); e.stopPropagation(); klik(); } };
    addEventListener("keydown", toets, true);
    function botsen(a, b, ra, rb, ma, mb) {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= ra + rb || d === 0) return false;
      const nx = dx / d, ny = dy / d, ov = ra + rb - d; a.x -= nx * ov * mb / (ma + mb); a.y -= ny * ov * mb / (ma + mb); b.x += nx * ov * ma / (ma + mb); b.y += ny * ov * ma / (ma + mb);
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv > 0) return true;
      const j = -(1.8) * rv / (1 / ma + 1 / mb); a.vx -= j * nx / ma; a.vy -= j * ny / ma; b.vx += j * nx / mb; b.vy += j * ny / mb; return true;
    }
    function tel() {
      const om = pins.filter(p => p.om && !p.weg).length; pins.forEach(p => { if (p.om) p.weg = true; });
      const staan = pins.filter(p => !p.weg).length; totaal += om;
      if (worp === 1 && staan === 0) { bericht = "STRIKE! 🎳"; strikes++; totaal += 5; piep(784, 0.3, "square", 0.12); piep(1047, 0.4, "square", 0.12, 0.15); volgendeBeurt(); }
      else if (worp === 2 && staan === 0) { bericht = "SPARE!"; totaal += 2; volgendeBeurt(); }
      else if (worp === 1) { bericht = om + " om"; worp = 2; nieuweBal(); }
      else { bericht = om + " om"; volgendeBeurt(); }
      berichtT = 1.4;
    }
    function volgendeBeurt() {
      if (beurt >= 5) { fase = "klaar"; setTimeout(eind, 1200); return; }
      beurt++; worp = 1; nieuwRek(); nieuweBal();
    }
    function eind() {
      opruimen(); const n = Math.min(10, Math.floor(totaal / 6));
      $("uitInhoud").querySelector(".uit-body").innerHTML = `<div style="text-align:center;padding:24px"><div style="font-size:60px">🎳</div><h3>${totaal} punten!</h3><p>${strikes} strike${strikes === 1 ? "" : "s"}${beloon(n, "bowlen")}</p><button class="btn-primary" style="width:auto" id="opnieuw">🔁 Nog een potje</button></div>`;
      $("opnieuw").onclick = bowling;
    }
    let raf = 0, vorige = performance.now();
    function frame(nu) {
      const dt = Math.min(0.033, (nu - vorige) / 1000); vorige = nu; t += dt; berichtT -= dt;
      if (fase === "richt") bal.x = W / 2 + Math.sin(t * 2.2) * (L1 - L0 - 30) / 2;
      if (fase === "kracht") kracht = (Math.sin(t * 3.2 - Math.PI / 2) + 1) / 2;
      if (fase === "rol") {
        bal.x += bal.vx * dt; bal.y += bal.vy * dt;
        if (bal.x < L0 + bal.r) { bal.x = L0 + bal.r; bal.vx = 0; bal.vy *= 0.9; } if (bal.x > L1 - bal.r) { bal.x = L1 - bal.r; bal.vx = 0; bal.vy *= 0.9; }
        pins.forEach(p => { if (!p.weg && botsen(bal, p, bal.r, 7, 6, 1)) { if (!p.om) piep(300 + Math.random() * 300, 0.08, "square", 0.1); p.om = true; } });
        for (let i = 0; i < pins.length; i++) for (let j = i + 1; j < pins.length; j++) { const a = pins[i], b = pins[j]; if (!a.weg && !b.weg && botsen(a, b, 7, 7, 1, 1)) { a.om = a.om || Math.hypot(a.vx, a.vy) > 30; b.om = b.om || Math.hypot(b.vx, b.vy) > 30; if (a.om) b.om = true; if (b.om) a.om = true; } }
        pins.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; if (Math.hypot(p.x - p.x0, p.y - p.y0) > 4) p.om = true; });
        if (bal.y < -20) { fase = "wacht"; wacht = 1.1; }
      }
      if (fase === "wacht") { pins.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; }); wacht -= dt; if (wacht <= 0) { fase = "tel"; tel(); } }
      // tekenen
      g.fillStyle = "#14141c"; g.fillRect(0, 0, W, H);
      const hout = g.createLinearGradient(L0, 0, L1, 0); hout.addColorStop(0, "#c9944f"); hout.addColorStop(0.5, "#e2b06b"); hout.addColorStop(1, "#c9944f");
      g.fillStyle = hout; g.fillRect(L0, 0, L1 - L0, H); g.fillStyle = "#2a2a33"; g.fillRect(L0 - 18, 0, 18, H); g.fillRect(L1, 0, 18, H);
      for (let i = 0; i < 7; i++) { g.fillStyle = "#7a4a18"; g.beginPath(); g.moveTo(W / 2 + (i - 3) * 22, 330); g.lineTo(W / 2 + (i - 3) * 22 - 6, 342); g.lineTo(W / 2 + (i - 3) * 22 + 6, 342); g.fill(); }
      pins.forEach(p => { if (p.weg) return; if (p.om) { g.fillStyle = "#bbb"; g.beginPath(); g.ellipse(p.x, p.y, 10, 5, 0.8, 0, 7); g.fill(); } else { g.fillStyle = "#fff"; g.beginPath(); g.arc(p.x, p.y, 7, 0, 7); g.fill(); g.strokeStyle = "#d0201b"; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 4.5, 0, 7); g.stroke(); } });
      if (fase !== "klaar") { const kg = g.createRadialGradient(bal.x - 4, bal.y - 4, 2, bal.x, bal.y, bal.r); kg.addColorStop(0, "#6fd0ff"); kg.addColorStop(1, "#0b3d91"); g.fillStyle = kg; g.beginPath(); g.arc(bal.x, bal.y, bal.r, 0, 7); g.fill(); }
      if (fase === "richt") { g.strokeStyle = "rgba(255,255,255,.5)"; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(bal.x, bal.y - 16); g.lineTo(bal.x, 150); g.stroke(); g.setLineDash([]); }
      if (fase === "kracht") { g.fillStyle = "#222"; g.fillRect(W - 40, H - 220, 22, 180); g.fillStyle = kracht > 0.75 ? "#ff3b30" : kracht > 0.4 ? "#F0C000" : "#39ff6a"; g.fillRect(W - 40, H - 40 - 180 * kracht, 22, 180 * kracht); }
      g.fillStyle = "rgba(0,0,0,.65)"; g.fillRect(0, H - 30, W, 30); g.fillStyle = "#fff"; g.font = "700 16px Oswald, sans-serif"; g.textAlign = "left"; g.textBaseline = "middle";
      g.fillText(`Beurt ${beurt}/5 · worp ${worp}`, 10, H - 15); g.textAlign = "right"; g.fillStyle = "#F0C000"; g.fillText(`Punten: ${totaal}`, W - 10, H - 15);
      if (berichtT > 0) { g.textAlign = "center"; g.font = "700 32px Oswald, sans-serif"; g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 5; g.strokeText(bericht, W / 2, 250); g.fillText(bericht, W / 2, 250); }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    stop.push(() => { cancelAnimationFrame(raf); removeEventListener("keydown", toets, true); });
  }

  /* ---------------- 🎬 BIOS: drie eigen korte films ---------------- */
  const FILMS = [
    { id: "taxi", naam: "🚕 Turbo de Taxi", info: "Actie · 30 sec", lucht: ["#14143a", "#3a1b4a"], scenes: [
      { tekst: "Turbo de taxi moest om acht uur bij het stadion zijn…", s: [["🌙", 560, 560, 60, 60, 50], ["🚕", 60, 330, 270, 270, 70]] },
      { tekst: "Maar de politie dacht dat hij veel te hard reed!", s: [["🚕", 330, 600, 270, 270, 70], ["🚓", -60, 330, 270, 270, 70], ["🚨", 120, 380, 200, 200, 40]] },
      { tekst: "Turbo rekende: 240 km in 3 uur = 80 km per uur. Keurig!", s: [["🧮", 320, 320, 190, 170, 60, 140]] },
      { tekst: "\"Klopt helemaal,\" zei de agent. \"Rij maar door!\"", s: [["👮", 230, 230, 250, 250, 80], ["✅", 400, 400, 230, 210, 70], ["🚓", 120, 120, 285, 285, 60]] },
      { tekst: "Turbo was precies op tijd voor de wedstrijd!", s: [["🏟️", 480, 480, 200, 200, 130], ["🚕", 0, 360, 290, 290, 60], ["🎉", 300, 300, 80, 60, 50]] },
      { tekst: "EINDE · een film uit Gemini City 🎬", s: [["⚽", 320, 320, 260, 140, 60]] }] },
    { id: "pi", naam: "🚀 Pi in de Ruimte", info: "Sci-fi · 30 sec", lucht: ["#020214", "#1a0b3a"], sterren: true, scenes: [
      { tekst: "Kapitein Pi vertrok naar planeet Cirkel.", s: [["🌍", 320, 320, 380, 380, 160], ["🚀", 320, 320, 280, 80, 60]] },
      { tekst: "Planeet Cirkel had een straal van 3 lichtjaar…", s: [["🪐", 460, 460, 170, 170, 130], ["🚀", 60, 300, 260, 220, 55]] },
      { tekst: "Een alien vroeg: \"Hoe groot is de omtrek van mijn planeet?\"", s: [["👽", 320, 320, 220, 200, 110]] },
      { tekst: "Pi rekende: 2 × π × 3 ≈ 18,8 lichtjaar!", s: [["🧮", 320, 320, 200, 200, 60, 130], ["⭐", 180, 460, 90, 90, 40]] },
      { tekst: "De aliens gaven een feest met ruimtepizza!", s: [["👽", 200, 240, 250, 230, 80], ["👾", 440, 400, 250, 230, 80], ["🍕", 320, 320, 120, 100, 60]] },
      { tekst: "EINDE · een film uit Gemini City 🎬", s: [["🚀", 100, 560, 300, 60, 60]] }] },
    { id: "pingo", naam: "🐧 Pingo Rekent", info: "Komedie · 30 sec", lucht: ["#8fd3ff", "#e8f7ff"], scenes: [
      { tekst: "Pingo de pinguïn had 12 vissen gevangen.", s: [["🐧", 200, 200, 280, 270, 90], ["🐟", 360, 380, 260, 250, 40], ["🐟", 420, 440, 290, 280, 40], ["🐟", 480, 500, 260, 250, 40]] },
      { tekst: "Hij gaf een kwart aan zijn vriend de zeehond.", s: [["🐧", 150, 150, 280, 280, 80], ["🦭", 500, 480, 290, 290, 90], ["🐟", 220, 440, 250, 260, 40]] },
      { tekst: "Een kwart van 12 is 3. Dus bleven er 9 over!", s: [["🧮", 320, 320, 200, 190, 60, 130]] },
      { tekst: "Toen kwam de ijsbeer… en die wilde er óók 3!", s: [["🐻‍❄️", 640, 430, 270, 270, 110], ["🐧", 180, 180, 280, 270, 80], ["😱", 180, 180, 190, 180, 40]] },
      { tekst: "Pingo gleed snel weg met de laatste 6 vissen. Slim!", s: [["🐧", 120, 600, 300, 300, 80], ["💨", 40, 520, 300, 300, 50]] },
      { tekst: "EINDE · een film uit Gemini City 🎬", s: [["🐧", 320, 320, 260, 240, 100], ["❤️", 320, 320, 140, 120, 50]] }] }
  ];
  function bios() {
    muziek(null);
    zet(kop(`<div class="uit-body"><h4 style="margin:0 0 8px;color:#C27BEA">🎞️ Nu in de zaal</h4>
      <div class="film-keuze">${FILMS.map((f, i) => `<button class="btn-cyaan" data-f="${i}" ${S.game.munten >= 5 ? "" : "disabled"}><b>${f.naam}</b><br><span class="klein">${f.info} · kaartje 5 🪙 · na afloop +20% energie</span></button>`).join("")}</div>
      <div class="uit-knoppen"><button class="btn-sec" id="popcorn" ${S.game.munten >= 3 ? "" : "disabled"}>🍿 Popcorn · 3 🪙 (+15% energie)</button></div></div>`));
    $("popcorn").onclick = () => { if (S.game.munten < 3) return; S.game.munten -= 3; if (window.Spel) Spel.zetEnergie(Spel.energie() + 15); updateHud(); bewaar(); toast("🍿 Smullen! +15% energie"); bios(); };
    $("uitInhoud").querySelectorAll("[data-f]").forEach(b => b.onclick = () => { if (S.game.munten < 5) return; S.game.munten -= 5; updateHud(); bewaar(); speelFilm(FILMS[+b.dataset.f]); });
  }
  function speelFilm(F) {
    muziek("chill");
    $("uitInhoud").querySelector(".uit-body").innerHTML = `<canvas class="uit-canvas" id="filmCv" width="640" height="360"></canvas><p class="klein" style="text-align:center">🍿 Geniet van de film… (${esc(F.naam)})</p>`;
    const cv = $("filmCv"), g = cv.getContext("2d"), W = 640, H = 360, SD = 5, sterren = Array.from({ length: 90 }, () => [Math.random() * W, Math.random() * H, Math.random() * 1.6 + 0.3]);
    const t0 = performance.now(); let raf = 0;
    const mix = (a, b, k) => a + (b - a) * k;
    function frame(nu) {
      const t = Math.max(0, (nu - t0) / 1000), si = Math.floor(t / SD), k = Math.min(1, (t % SD) / (SD * 0.85)), e = k * k * (3 - 2 * k);
      if (si >= F.scenes.length) { klaar(); return; }
      const sc = F.scenes[si], lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, F.lucht[0]); lg.addColorStop(1, F.lucht[1]); g.fillStyle = lg; g.fillRect(0, 0, W, H);
      if (F.sterren) sterren.forEach(([x, y, r]) => { g.fillStyle = `rgba(255,255,255,${0.5 + Math.sin(t * 3 + x) * 0.4})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
      if (F.id === "taxi") { g.fillStyle = "#222"; g.fillRect(0, 300, W, 60); g.fillStyle = "#F0C000"; for (let x = -((t * 120) % 80); x < W; x += 80) g.fillRect(x, 328, 40, 5); for (let i = 0; i < 8; i++) { g.fillStyle = "#1e1e3e"; g.fillRect(i * 85, 160 - (i % 3) * 30, 70, 140 + (i % 3) * 30); } }
      if (F.id === "pingo") { g.fillStyle = "#fff"; g.fillRect(0, 300, W, 60); g.fillStyle = "#cfefff"; g.beginPath(); g.ellipse(520, 310, 160, 30, 0, 0, 7); g.fill(); }
      g.textAlign = "center"; g.textBaseline = "middle";
      sc.s.forEach(([em, x0, x1, y0, y1, s0, s1]) => { const s = s1 ? mix(s0, s1, e) : s0; g.font = `${s}px "Segoe UI Emoji","Apple Color Emoji",sans-serif`; g.fillText(em, mix(x0, x1, e), mix(y0, y1, e) + Math.sin(t * 6 + x0) * 3); });
      const fade = Math.min(1, (t % SD) * 3, (SD - (t % SD)) * 3); g.fillStyle = `rgba(0,0,0,${1 - fade})`; g.fillRect(0, 0, W, H);
      g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(0, H - 50, W, 50); g.fillStyle = "#fff"; g.font = "600 19px system-ui, sans-serif"; g.fillText(sc.tekst, W / 2, H - 25);
      raf = requestAnimationFrame(frame);
    }
    function klaar() {
      if (window.Spel) Spel.zetEnergie(Spel.energie() + 20); updateHud(); bewaar();
      $("uitInhoud").querySelector(".uit-body").innerHTML = `<div style="text-align:center;padding:24px"><div style="font-size:60px">🎬👏</div><h3>Wat een film!</h3><p>Uitgerust: <b>+20% energie</b></p><button class="btn-primary" style="width:auto" id="opnieuw">🎞️ Terug naar de zaal</button></div>`;
      $("opnieuw").onclick = bios; muziek(null);
    }
    raf = requestAnimationFrame(frame);
    stop.push(() => cancelAnimationFrame(raf));
  }

  /* ---------------- binnenkomen (entree = rekenvraag) ---------------- */
  /* ---------------- 🏋️ SPORTSCHOOL ---------------- */
  function sport() {
    muziek("disco");
    zet(kop(`<div class="uit-body"><div class="film-keuze">
      <button class="btn-cyaan" id="spLoop"><b>🏃 Loopband</b><br><span class="klein">10 seconden: druk zo snel mogelijk om en om ⬅️ ➡️. Hoe hard liep je?</span></button>
      <button class="btn-cyaan" id="spHef"><b>🏋️ Gewichtheffen</b><br><span class="klein">Ram op spatie (of de knop) tot de halter boven is. Elke keer zwaarder!</span></button>
      <button class="btn-cyaan" id="spBoks"><b>🥊 Boksbal</b><br><span class="klein">15 seconden: klik zo snel mogelijk op de rode stip.</span></button></div>
      <p class="klein">💪 Goede prestaties = munten (1× per 2 minuten).</p></div>`));
    $("spLoop").onclick = loopband; $("spHef").onclick = heffen; $("spBoks").onclick = boksen;
  }
  function body(html) { $("uitInhoud").querySelector(".uit-body").innerHTML = html; }
  function klaarScherm(icoon, titel, tekst, n, waarvoor, opnieuw) {
    body(`<div style="text-align:center;padding:20px"><div style="font-size:56px">${icoon}</div><h3>${titel}</h3><p>${tekst}${beloon(n, waarvoor)}</p><div class="uit-knoppen" style="justify-content:center"><button class="btn-primary" id="spOpnieuw">🔁 Nog een keer</button><button class="btn-sec" id="spTerug">↩️ Ander toestel</button></div></div>`);
    $("spOpnieuw").onclick = opnieuw; $("spTerug").onclick = sport;
  }
  function loopband() {
    body(`<canvas class="uit-canvas" id="spCv" width="640" height="300"></canvas><div class="ritme-knoppen"><button class="btn-sec" data-k="0">⬅️</button><button class="btn-sec" data-k="1">➡️</button></div><p class="klein" style="text-align:center">Om en om ⬅️ ➡️ drukken!</p>`);
    const g = $("spCv").getContext("2d"); let laatste = -1, meter = 0, snel = 0, t0 = 0, klaar = false, raf = 0;
    const stap = k => { if (klaar) return; if (!t0) t0 = performance.now(); if (k !== laatste) { laatste = k; meter += 0.9; snel = Math.min(12, snel + 1.6); piep(300 + k * 80, 0.04, "square", 0.06); } };
    const toets = e => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); stap(e.key === "ArrowLeft" ? 0 : 1); } };
    addEventListener("keydown", toets, true);
    $("uitInhoud").querySelectorAll("[data-k]").forEach(b => b.onpointerdown = e => { e.preventDefault(); stap(+b.dataset.k); });
    let vorige = performance.now(), pos = 0;
    function frame(nu) {
      const dt = Math.min(0.05, (nu - vorige) / 1000); vorige = nu; snel *= Math.exp(-2.2 * dt); pos += snel * dt * 60;
      const t = t0 ? (nu - t0) / 1000 : 0, rest = Math.max(0, 10 - t);
      g.fillStyle = "#101418"; g.fillRect(0, 0, 640, 300);
      g.fillStyle = "#2a2f36"; g.fillRect(80, 220, 480, 30); g.fillStyle = "#555"; for (let x = -(pos % 40); x < 480; x += 40) g.fillRect(80 + x, 222, 4, 26);
      g.font = "110px 'Segoe UI Emoji','Apple Color Emoji',sans-serif"; g.textAlign = "center"; g.textBaseline = "bottom"; g.save(); g.translate(320, 228 - Math.abs(Math.sin(pos / 20)) * 10); g.scale(-1, 1); g.fillText("🏃", 0, 0); g.restore();
      g.fillStyle = "#39ff6a"; g.font = "700 26px Oswald, sans-serif"; g.textBaseline = "top"; g.textAlign = "left"; g.fillText(`${meter.toFixed(1).replace(".", ",")} m`, 20, 16);
      g.textAlign = "right"; g.fillStyle = "#F0C000"; g.fillText(t0 ? `⏱️ ${rest.toFixed(1).replace(".", ",")} s` : "Druk om te starten!", 620, 16);
      g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "600 18px system-ui"; g.fillText(`snelheid: ${(snel * 3.6).toFixed(0)} km/u`, 320, 60);
      if (t0 && rest <= 0 && !klaar) { klaar = true; einde(); return; }
      raf = requestAnimationFrame(frame);
    }
    function einde() {
      removeEventListener("keydown", toets, true);
      const ms = meter / 10, kmu = ms * 3.6;
      klaarScherm("🏃‍♂️💨", `${meter.toFixed(1).replace(".", ",")} meter!`, `In 10 seconden liep je ${meter.toFixed(1).replace(".", ",")} m.<br>Dat is ${ms.toFixed(2).replace(".", ",")} m per seconde = <b>${kmu.toFixed(1).replace(".", ",")} km/u</b> (× 3,6).<br>Usain Bolt haalt ongeveer 37 km/u!`, Math.min(8, Math.floor(meter / 8)), "de loopband", loopband);
    }
    raf = requestAnimationFrame(frame);
    stop.push(() => { cancelAnimationFrame(raf); removeEventListener("keydown", toets, true); });
  }
  function heffen() {
    const GEWICHTEN = [20, 40, 60, 80, 100, 120, 150];
    let niveau = 0, kracht = 0, t0 = performance.now(), raf = 0, vorige = performance.now(), klaar = false;
    body(`<canvas class="uit-canvas" id="spCv" width="640" height="320"></canvas><div class="ritme-knoppen"><button class="btn-sec" id="spRam" style="width:200px">💪 DUWEN (spatie)</button></div>`);
    const g = $("spCv").getContext("2d");
    const ram = () => { if (klaar) return; kracht = Math.min(1, kracht + 0.075); piep(200 + kracht * 300, 0.03, "square", 0.05); };
    const toets = e => { if (e.key === " ") { e.preventDefault(); e.stopPropagation(); ram(); } };
    addEventListener("keydown", toets, true); $("spRam").onpointerdown = e => { e.preventDefault(); ram(); };
    function frame(nu) {
      const dt = Math.min(0.05, (nu - vorige) / 1000); vorige = nu; const kg = GEWICHTEN[niveau];
      kracht = Math.max(0, kracht - dt * (0.18 + kg / 260)); const t = (nu - t0) / 1000, rest = Math.max(0, 8 - t);
      g.fillStyle = "#101418"; g.fillRect(0, 0, 640, 320);
      const y = 250 - kracht * 170;
      g.font = "90px 'Segoe UI Emoji','Apple Color Emoji',sans-serif"; g.textAlign = "center"; g.textBaseline = "bottom"; g.fillText("🏋️", 320, 300);
      g.fillStyle = "#ccc"; g.fillRect(180, y, 280, 10); g.fillStyle = "#333"; [[170, 40], [450, 40]].forEach(([x, w]) => g.fillRect(x, y - 30, 20, 70));
      g.fillStyle = "#39ff6a"; g.fillRect(40, 60 + 190 * (1 - kracht), 30, 190 * kracht); g.strokeStyle = "#fff"; g.strokeRect(40, 60, 30, 190); g.fillStyle = "#F0C000"; g.fillRect(36, 56, 38, 4);
      g.fillStyle = "#fff"; g.font = "700 26px Oswald, sans-serif"; g.textBaseline = "top"; g.fillText(`${kg} kg`, 320, 14); g.textAlign = "right"; g.fillStyle = "#F0C000"; g.fillText(`⏱️ ${rest.toFixed(1).replace(".", ",")} s`, 620, 14);
      if (kracht >= 0.96) { toast(`💪 ${kg} kg omhoog!`); niveau++; kracht = 0; t0 = nu; piep(784, 0.2, "square", 0.12); if (niveau >= GEWICHTEN.length) { klaar = true; einde(GEWICHTEN[GEWICHTEN.length - 1]); return; } }
      if (rest <= 0) { klaar = true; einde(niveau ? GEWICHTEN[niveau - 1] : 0); return; }
      raf = requestAnimationFrame(frame);
    }
    function einde(kg) { removeEventListener("keydown", toets, true); klaarScherm("🏋️‍♀️", kg ? `${kg} kg getild!` : "Te zwaar…", kg ? `Je zwaarste gewicht: <b>${kg} kg</b>. Dat is ${(kg * 1000).toLocaleString("nl-NL")} gram!` : "Probeer nog eens: ram zo snel je kunt op spatie.", Math.floor(kg / 20), "gewichtheffen", heffen); }
    raf = requestAnimationFrame(frame);
    stop.push(() => { cancelAnimationFrame(raf); removeEventListener("keydown", toets, true); });
  }
  function boksen() {
    body(`<canvas class="uit-canvas" id="spCv" width="640" height="360" style="cursor:crosshair"></canvas><p class="klein" style="text-align:center">Klik (of tik) op de rode stip!</p>`);
    const cv = $("spCv"), g = cv.getContext("2d"); let doel = null, raak = 0, tijden = [], t0 = performance.now(), sinds = performance.now(), raf = 0, klaar = false, schud = 0;
    const nieuw = () => { doel = { x: 230 + Math.random() * 180, y: 80 + Math.random() * 200 }; sinds = performance.now(); };
    nieuw();
    cv.onpointerdown = e => { if (klaar) return; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * 640 / r.width, y = (e.clientY - r.top) * 360 / r.height; if (Math.hypot(x - doel.x, y - doel.y) < 34) { raak++; tijden.push(performance.now() - sinds); schud = 0.2; piep(120, 0.12, "sawtooth", 0.15); nieuw(); } };
    let vorige = performance.now();
    function frame(nu) {
      const dt = Math.min(0.05, (nu - vorige) / 1000); vorige = nu; schud -= dt; const rest = Math.max(0, 15 - (nu - t0) / 1000);
      g.fillStyle = "#101418"; g.fillRect(0, 0, 640, 360); g.save(); if (schud > 0) g.translate(Math.sin(nu / 15) * 6, 0);
      g.fillStyle = "#333"; g.fillRect(316, 0, 8, 50); g.fillStyle = "#8a1f1f"; g.beginPath(); g.roundRect ? g.roundRect(220, 50, 200, 280, 40) : g.rect(220, 50, 200, 280); g.fill();
      g.fillStyle = "#ff3b30"; g.beginPath(); g.arc(doel.x, doel.y, 30, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 4; g.stroke(); g.restore();
      g.fillStyle = "#fff"; g.font = "700 26px Oswald, sans-serif"; g.textAlign = "left"; g.textBaseline = "top"; g.fillText(`🥊 ${raak}`, 20, 16); g.textAlign = "right"; g.fillStyle = "#F0C000"; g.fillText(`⏱️ ${rest.toFixed(1).replace(".", ",")} s`, 620, 16);
      if (rest <= 0) { klaar = true; const gem = tijden.length ? Math.round(tijden.reduce((a, b) => a + b, 0) / tijden.length) : 0; klaarScherm("🥊", `${raak} stoten!`, `Gemiddelde reactietijd: <b>${gem} ms</b> (= ${(gem / 1000).toFixed(2).replace(".", ",")} s).`, Math.min(8, Math.floor(raak / 4)), "boksen", boksen); return; }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame); stop.push(() => cancelAnimationFrame(raf));
  }

  /* ---------------- 🏫 SCHOOL ---------------- */
  let huiswerkTijd = 0;
  function school() {
    muziek(null);
    const wacht = Math.max(0, 300000 - (Date.now() - huiswerkTijd));
    zet(kop(`<div class="uit-body"><div class="film-keuze">
      <button class="btn-cyaan" id="scHuis" ${wacht ? "disabled" : ""}><b>📚 Huiswerkclub</b><br><span class="klein">Maak 3 rekenvragen achter elkaar goed: <b>+15 🪙</b>${wacht ? ` · weer open over ${Math.ceil(wacht / 60000)} min` : ""}</span></button>
      <button class="btn-cyaan" id="scAppel" ${S.game.munten >= 2 ? "" : "disabled"}><b>🍎 Kantine: appel</b><br><span class="klein">2 🪙 · +15% energie</span></button>
      <button class="btn-cyaan" id="scBrood" ${S.game.munten >= 3 ? "" : "disabled"}><b>🥪 Kantine: broodje kaas</b><br><span class="klein">3 🪙 · +25% energie</span></button></div>
      <p class="klein">🔔 Tip: op het schoolplein staan een basketbalpaal, een fietsenrek en een hinkelbaan.</p></div>`));
    const eet = (p, e, t) => { if (S.game.munten < p) return; S.game.munten -= p; if (window.Spel) Spel.zetEnergie(Spel.energie() + e); updateHud(); bewaar(); toast(t); school(); };
    $("scAppel").onclick = () => eet(2, 15, "🍎 Gezond! +15% energie"); $("scBrood").onclick = () => eet(3, 25, "🥪 Lekker! +25% energie");
    $("scHuis").onclick = () => huiswerk(1);
  }
  function huiswerk(n) {
    sluitModal("modalUit");
    if (!(window.Spel && Spel.tanken)) return;
    Spel.tanken("aankoop", { klaar: () => {
      if (n < 3) { toast(`📚 Vraag ${n} van 3 goed! Nog ${3 - n} te gaan.`); setTimeout(() => huiswerk(n + 1), 300); return; }
      huiswerkTijd = Date.now(); S.game.munten += 15; updateHud(); bewaar(); toast("📚 Huiswerkclub klaar: +15 🪙!");
      window.openUitgaan("school");
    } });
  }
  window.openSchool = () => window.openUitgaan("school");

  const SPEL = { disco, bios, bowling, karaoke, sport, school };
  window.openUitgaan = function (id) {
    if (!S || !PLEK[id]) return;
    opruimen(); plek = id; bg.style.setProperty("--uk", PLEK[id].kleur);
    if (id !== "school" && (!entree[id] || Date.now() - entree[id] > 600000)) {
      zet(kop(`<div class="uit-body" style="text-align:center;padding:28px"><div style="font-size:54px">🎟️</div><h3>Entree</h3><p>Los eerst een rekenvraag op, dan mag je 10 minuten lang naar binnen.</p><button class="btn-primary" style="width:auto" id="entreeKnop">🧮 Rekenvraag voor de entree</button></div>`));
      $("entreeKnop").onclick = () => { sluitModal("modalUit"); if (window.Spel && Spel.tanken) Spel.tanken("aankoop", { klaar: () => { entree[id] = Date.now(); window.openUitgaan(id); } }); };
      openModal("modalUit"); return;
    }
    openModal("modalUit"); SPEL[id]();
  };
})();
