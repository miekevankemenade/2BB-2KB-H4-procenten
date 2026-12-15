/* =============================================================
   MINI-GAMES voor extra energie ⚡
   - 🐦 Flappy Pi: tik / spatie om te vliegen, vlieg tussen de palen door
   - 🐟 Vissen vangen: klik zoveel mogelijk vissen in 30 seconden
   Elke goede actie geeft wat energie (max +40% per spel). Na een spel
   moet je 2 minuten wachten: rekenvragen blijven de snelste manier
   om je accu vol te krijgen.
   Gebruikt globals uit gta.js: S, $, updateHud, bewaar, openModal, sluitModal.
   ============================================================= */
"use strict";
(function () {
  const MAX_ENERGIE = 40, WACHT_MS = 2 * 60 * 1000;
  const css = document.createElement("style");
  css.textContent = `
  #modalMini .modal{max-width:560px;background:#16161a;color:#eee;border:2px solid #F0C000;border-radius:6px;padding:16px}
  #miniKop{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px}
  #miniKop b{font-family:'Anton','Oswald',sans-serif;font-weight:400;letter-spacing:1px;font-size:1.3rem;color:#F0C000}
  #miniCanvas{display:block;width:100%;aspect-ratio:4/3;background:#0d1b2a;border-radius:4px;touch-action:none;cursor:pointer}
  .mini-keuze{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .mini-keuze button{background:#1b1b20;color:#fff;border:2px solid #444;border-radius:6px;padding:16px 10px;font-size:1rem;font-weight:700;cursor:pointer}
  .mini-keuze button:hover{border-color:#F0C000}
  .mini-keuze button span{display:block;font-size:2.2rem}
  #miniInfo{margin-top:8px;font-size:.9rem;color:#ccc;min-height:1.4em}
  `;
  document.head.appendChild(css);
  const bg = document.createElement("div");
  bg.className = "modal-bg"; bg.id = "modalMini";
  bg.innerHTML = `<div class="modal"><div id="miniKop"><b>🎮 MINI-GAMES · extra energie</b><button type="button" class="btn-sec" style="padding:5px 10px" id="miniSluit">✕</button></div><div id="miniInhoud"></div><div id="miniInfo"></div></div>`;
  document.body.appendChild(bg);
  const $m = id => document.getElementById(id);
  let spel = null, raf = 0, verdiend = 0;

  function wachtNog() { const t = (S && S.miniTijd) || 0; return Math.max(0, t + WACHT_MS - Date.now()); }
  function geefEnergie(n) {
    if (!S || verdiend >= MAX_ENERGIE) return;
    const erbij = Math.min(n, MAX_ENERGIE - verdiend); verdiend += erbij;
    S.energie = Math.min(100, (S.energie == null ? 100 : S.energie) + erbij);
    updateHud();
  }
  function keuze() {
    stop();
    const w = wachtNog();
    $m("miniInhoud").innerHTML = w > 0
      ? `<p style="margin:10px 0">⏳ Je kunt over <b>${Math.ceil(w / 1000)} seconden</b> weer een mini-game spelen.</p><p class="klein">Snel energie nodig? Een goede rekenvraag (⚡) maakt je accu meteen helemaal vol!</p>`
      : `<div class="mini-keuze"><button type="button" data-spel="flappy"><span>🐦</span>Flappy Pi</button><button type="button" data-spel="vis"><span>🐟</span>Vissen vangen</button></div>
         <p class="klein" style="margin-top:10px">Je kunt maximaal +${MAX_ENERGIE}% energie verdienen per spel. Daarna 2 minuten wachten. Een goede rekenvraag maakt je accu meteen helemaal vol.</p>`;
    $m("miniInfo").textContent = "";
    $m("miniInhoud").querySelectorAll("[data-spel]").forEach(b => b.onclick = () => start(b.dataset.spel));
  }
  function stop() { cancelAnimationFrame(raf); spel = null; }
  function klaar(tekst) {
    stop();
    if (S) { S.miniTijd = Date.now(); S.game.minigames = (S.game.minigames || 0) + 1; bewaar(); }
    if (window.Stad && verdiend > 0) Stad.toast("🎮 +" + verdiend + "% energie uit de mini-game!");
    $m("miniInhoud").innerHTML = `<p style="font-size:1.1rem;margin:12px 0">${tekst}</p><p>Je verdiende <b>+${verdiend}% energie</b> ⚡ (nu ${Math.round(S ? S.energie : 0)}%).</p>
      <button type="button" class="btn-primary" style="width:auto;margin-top:10px" id="miniTerug">🚗 Verder rijden</button>`;
    $m("miniTerug").onclick = sluit;
  }
  function start(soort) {
    verdiend = 0;
    $m("miniInhoud").innerHTML = `<canvas id="miniCanvas" width="480" height="360"></canvas>`;
    const cv = $m("miniCanvas"), g = cv.getContext("2d");
    spel = soort === "flappy" ? flappy(cv, g) : vissen(cv, g);
    let vorige = performance.now();
    const lus = nu => { if (!spel) return; const dt = Math.min(0.05, (nu - vorige) / 1000); vorige = nu; spel.stap(dt); spel.teken(); raf = requestAnimationFrame(lus); };
    raf = requestAnimationFrame(lus);
  }

  /* ---------------- 🐦 Flappy Pi ---------------- */
  function flappy(cv, g) {
    const W = cv.width, H = cv.height;
    let y = H / 2, vy = 0, palen = [], t = 0, score = 0, dood = false, begonnen = false;
    const flap = () => { if (dood) return; begonnen = true; vy = -260; };
    cv.onpointerdown = e => { e.preventDefault(); flap(); };
    spelToets = e => { if (e.code === "Space" || e.key === "ArrowUp") { e.preventDefault(); flap(); } };
    $m("miniInfo").textContent = "Tik op het scherm of druk op spatie om te vliegen. Elke paal = +5% energie.";
    return {
      stap(dt) {
        if (!begonnen || dood) return;
        t += dt; vy += 700 * dt; y += vy * dt;
        if (t > 1.6) { t = 0; const gat = 120, mid = 90 + Math.random() * (H - 180); palen.push({ x: W + 30, boven: mid - gat / 2, onder: mid + gat / 2, geteld: false }); }
        palen.forEach(p => {
          p.x -= 150 * dt;
          if (!p.geteld && p.x + 30 < 90) { p.geteld = true; score++; geefEnergie(5); }
          if (p.x < 112 && p.x + 50 > 78 && (y - 14 < p.boven || y + 14 > p.onder)) dood = true;
        });
        palen = palen.filter(p => p.x > -60);
        if (y < 14) { y = 14; vy = Math.max(vy, 0); }        // tegen het plafond: niet dood, gewoon stoppen
        if (y > H - 14) dood = true;
        if (dood || verdiend >= MAX_ENERGIE) setTimeout(() => klaar(verdiend >= MAX_ENERGIE ? `🏆 Super! ${score} palen gehaald: maximale bonus!` : `💥 Botsing! Je haalde ${score} ${score === 1 ? "paal" : "palen"}.`), 500);
        if (dood || verdiend >= MAX_ENERGIE) { dood = true; }
      },
      teken() {
        const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#1b3a6b"); gr.addColorStop(1, "#ff9a5a"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
        g.fillStyle = "#2b1450"; for (let i = 0; i < 8; i++) g.fillRect(i * 62 - (performance.now() / 30 % 62), H - 70 - (i % 3) * 25, 50, 70 + (i % 3) * 25);
        palen.forEach(p => { g.fillStyle = "#72CC72"; g.fillRect(p.x, 0, 50, p.boven); g.fillRect(p.x, p.onder, 50, H - p.onder); g.fillStyle = "#3e8e3e"; g.fillRect(p.x - 4, p.boven - 16, 58, 16); g.fillRect(p.x - 4, p.onder, 58, 16); });
        g.save(); g.translate(95, y); g.rotate(Math.max(-0.5, Math.min(1, vy / 500)));
        g.fillStyle = "#F0C000"; g.beginPath(); g.ellipse(0, 0, 17, 13, 0, 0, 7); g.fill(); g.strokeStyle = "#000"; g.lineWidth = 2; g.stroke();
        g.fillStyle = "#fff"; g.beginPath(); g.arc(7, -4, 5, 0, 7); g.fill(); g.fillStyle = "#000"; g.beginPath(); g.arc(8, -4, 2.3, 0, 7); g.fill();
        g.fillStyle = "#ff7a00"; g.beginPath(); g.moveTo(15, 1); g.lineTo(25, 4); g.lineTo(15, 7); g.fill();
        g.fillStyle = "#e0a800"; g.beginPath(); g.ellipse(-5, 3, 9, 5, -0.4 + Math.sin(performance.now() / 60) * 0.4, 0, 7); g.fill();
        g.font = "700 10px Arial"; g.fillStyle = "#000"; g.fillText("π", -4, 10);
        g.restore();
        g.fillStyle = "#fff"; g.font = "700 22px Oswald, Arial"; g.fillText(`Palen: ${score}   ⚡ +${verdiend}%`, 12, 30);
        if (!begonnen) { g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, H / 2 - 30, W, 60); g.fillStyle = "#F0C000"; g.textAlign = "center"; g.fillText("Tik of druk op spatie om te starten", W / 2, H / 2 + 8); g.textAlign = "left"; }
      }
    };
  }

  /* ---------------- 🐟 Vissen vangen ---------------- */
  function vissen(cv, g) {
    const W = cv.width, H = cv.height, KLEUR = ["#ff7a00", "#F0C000", "#45EDFF", "#E924D5", "#72CC72"];
    let vis = [], tijd = 30, gevangen = 0, plons = [];
    const nieuw = () => { const r = Math.random() < 0.5; vis.push({ x: r ? -30 : W + 30, y: 60 + Math.random() * (H - 100), v: (r ? 1 : -1) * (60 + Math.random() * 90), k: KLEUR[Math.floor(Math.random() * KLEUR.length)], s: 0.8 + Math.random() * 0.6, golf: Math.random() * 6 }); };
    for (let i = 0; i < 5; i++) nieuw();
    cv.onpointerdown = e => {
      e.preventDefault();
      const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W, y = (e.clientY - b.top) / b.height * H;
      const i = vis.findIndex(f => Math.hypot(f.x - x, f.y - y) < 26 * f.s);
      plons.push({ x, y, t: 0.5 });
      if (i >= 0) { vis.splice(i, 1); gevangen++; geefEnergie(4); nieuw(); }
    };
    spelToets = null;
    $m("miniInfo").textContent = "Klik of tik op de vissen. Elke vis = +4% energie. Je hebt 30 seconden.";
    return {
      stap(dt) {
        tijd -= dt;
        vis.forEach(f => { f.x += f.v * dt; f.golf += dt * 4; });
        vis = vis.filter(f => f.x > -60 && f.x < W + 60); while (vis.length < 5) nieuw();
        plons.forEach(p => p.t -= dt); plons = plons.filter(p => p.t > 0);
        if (tijd <= 0 || verdiend >= MAX_ENERGIE) { spel = null; setTimeout(() => klaar(`🎣 Je ving ${gevangen} ${gevangen === 1 ? "vis" : "vissen"}!`), 300); }
      },
      teken() {
        const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#1e6fa8"); gr.addColorStop(1, "#0b2c4a"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
        g.fillStyle = "rgba(255,255,255,.08)"; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse((i * 97 + performance.now() / 40) % (W + 80) - 40, 20 + i * 9, 40, 4, 0, 0, 7); g.fill(); }
        g.fillStyle = "#c9a26b"; g.fillRect(0, H - 22, W, 22); g.fillStyle = "#2f8f4f"; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(i * 42 + 10, H - 22); g.quadraticCurveTo(i * 42 + 20 + Math.sin(performance.now() / 500 + i) * 8, H - 60, i * 42 + 14, H - 80); g.lineTo(i * 42 + 18, H - 22); g.fill(); }
        vis.forEach(f => {
          g.save(); g.translate(f.x, f.y + Math.sin(f.golf) * 4); g.scale(f.v > 0 ? f.s : -f.s, f.s);
          g.fillStyle = f.k; g.beginPath(); g.ellipse(0, 0, 20, 11, 0, 0, 7); g.fill();
          g.beginPath(); g.moveTo(-16, 0); g.lineTo(-30, -10); g.lineTo(-30, 10); g.closePath(); g.fill();
          g.fillStyle = "#fff"; g.beginPath(); g.arc(10, -3, 4, 0, 7); g.fill(); g.fillStyle = "#000"; g.beginPath(); g.arc(11, -3, 2, 0, 7); g.fill();
          g.restore();
        });
        plons.forEach(p => { g.strokeStyle = `rgba(255,255,255,${p.t * 2})`; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, (0.5 - p.t) * 60, 0, 7); g.stroke(); });
        g.fillStyle = "#fff"; g.font = "700 22px Oswald, Arial"; g.fillText(`🐟 ${gevangen}   ⏱ ${Math.max(0, Math.ceil(tijd))} s   ⚡ +${verdiend}%`, 12, 30);
      }
    };
  }
  let spelToets = null;
  addEventListener("keydown", e => { if (spelToets && bg.classList.contains("open")) spelToets(e); }, true);
  function sluit() { stop(); sluitModal("modalMini"); }
  $m("miniSluit").onclick = sluit;
  bg.addEventListener("click", e => { if (e.target === bg) stop(); });
  window.openMini = function () { if (!S) return; keuze(); openModal("modalMini"); };
})();
