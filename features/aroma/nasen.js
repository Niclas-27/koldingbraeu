/* Koldingbräu – Nasenspiel: gezeichnete Kronkorken-Gesichter mit Nase und die Duftfläschchen.
   Die Nase ist der Punktestand: Nasen.gesicht(nase, länge, farbe) zeichnet sie beliebig lang. */
"use strict";
const Nasen = (() => {
  const SORTEN = [["knolle","Knolle"],["stups","Stups"],["haken","Haken"],["ruessel","Rüssel"],["schnauze","Schnauze"],["karotte","Karotte"]];
  // Kronkorken-Farben der Spieler in der Reihenfolge des Beitritts
  const FARBEN = ["#e59a3a","#94c26f","#b9c7cf","#e8c35a","#d98f7a","#c9b79a","#9fb7e0","#cfa3c4"];
  const farbe = nr => FARBEN[(nr - 1) % FARBEN.length];
  const TINTE = "#1f1a14", HAUT = "#e8967c";
  const zack = Array.from({length: 42}, (_, i) => { const r = i % 2 ? 25.5 : 30, a = i * Math.PI / 21;
    return (31 + r * Math.cos(a)).toFixed(1) + "," + (31 + r * Math.sin(a)).toFixed(1); }).join(" ");

  // Form der Nase bei Länge L: d = Umriss, d2 = Details, tx/ty/tr = Nasenspitze (Knolle, Schnauze)
  function form(sorte, L){
    const e = 44 + L, m = 44 + L / 2; let d, d2 = "", tx = 0, ty = 0, tr = 0, f = HAUT, tf = HAUT;
    if(sorte === "knolle"){ d = `M40 26H${e}V41H40Z`; tx = e + 2; ty = 34; tr = 13; d2 = `M${e} 40q4 4 8 0`; }
    else if(sorte === "stups"){ d = `M40 23Q${m} 32 ${e} 13q14 2 9 17Q${m} 45 40 43Z`; d2 = `M${e+1} 26q3 3 6 0`; }
    else if(sorte === "haken"){ d = `M40 20Q${m+4} 12 ${e+4} 26q9 15 -1 25q-9 -1 -11 -9Q${m} 40 40 43Z`; d2 = `M${e} 40q3 3 6 0`; }
    else if(sorte === "ruessel"){ f = "#9aa3a0"; d = `M40 20Q${m} 20 ${e} 36q7 7 9 -5q6 -1 9 2q0 19 -18 17Q${m} 42 40 45Z`;
      for(let i = 52; i < e - 14; i += 9){ const k = (i - 40) / (L + 4); d2 += `M${i} ${(24 + 16*k*k).toFixed(1)}q3 5 0 10`; } }
    else if(sorte === "schnauze"){ f = "#c98a4b"; tf = TINTE; d = `M40 20L${e} 27Q${e+7} 35 ${e} 43L40 47Z`; tx = e + 2; ty = 29; tr = 7; d2 = `M${e} 37q-5 5 -11 3`; }
    else { f = "#ef8427"; d = `M40 21L${e+15} 35L40 47Z`;
      for(let i = 54; i < e - 10; i += 16){ const h = 10 * (1 - (i - 40) / (L + 19)); d2 += `M${i} ${(35-h).toFixed(1)}l2 ${h.toFixed(1)}`; } }
    return {d, d2, tx, ty, tr, f, tf};
  }
  // platz = größte Länge, für die im Bild Raum bleibt (damit sich beim Wachsen nichts verschiebt)
  function gesicht(sorte, L, farbwert, platz = L){
    const n = form(sorte, L);
    return `<svg class="nase" viewBox="0 0 ${Math.round(66 + platz + 20)} 62" aria-hidden="true" focusable="false"><polygon points="${zack}" fill="${farbwert}"/><circle cx="31" cy="31" r="20.5" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.5"/>
      <path class="n-d" d="${n.d}" fill="${n.f}" stroke="${TINTE}" stroke-width="2" stroke-linejoin="round"/><circle class="n-t" cx="${n.tx}" cy="${n.ty}" r="${n.tr}" fill="${n.tf}" stroke="${TINTE}" stroke-width="${n.tr ? 2 : 0}"/>
      <path d="M41 25V42" stroke="${farbwert}" stroke-width="4"/><path class="n-d2" d="${n.d2}" fill="none" stroke="${TINTE}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="35" cy="20" r="6.5" fill="#fff" stroke="${TINTE}" stroke-width="2"/><circle cx="37.5" cy="20" r="2.8" fill="${TINTE}"/><path d="M27 49q7 4 13 0" fill="none" stroke="${TINTE}" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  function setzen(svg, sorte, L){
    const n = form(sorte, L), t = svg.querySelector(".n-t");
    svg.querySelector(".n-d").setAttribute("d", n.d); svg.querySelector(".n-d2").setAttribute("d", n.d2);
    t.setAttribute("cx", n.tx); t.setAttribute("cy", n.ty);
  }
  // Nasen wachsen lassen: liste = [{svg, sorte, von, bis}], mit etwas Nachfedern
  function wachsen(liste){
    if(matchMedia("(prefers-reduced-motion: reduce)").matches){ liste.forEach(x => setzen(x.svg, x.sorte, x.bis)); return; }
    const start = performance.now() + 400;
    const lauf = jetzt => {
      const k = Math.max(0, Math.min(1, (jetzt - start) / 1500)), g = k === 1 ? 1 : 1 - Math.pow(1 - k, 3) * Math.cos(k * 9);
      if(!liste.some(x => x.svg.isConnected)) return;
      liste.forEach(x => setzen(x.svg, x.sorte, Math.max(8, x.von + (x.bis - x.von) * g)));
      if(k < 1) requestAnimationFrame(lauf);
    };
    requestAnimationFrame(lauf);
  }
  const flasche = b => `<svg class="duftflasche" viewBox="0 0 44 66" aria-hidden="true" focusable="false"><rect class="df-kappe" x="13" y="1" width="18" height="13" rx="3"/><path fill="#d6cdb8" d="M16 14h12v7q11 4 11 15v22q0 6-6 6H11q-6 0-6-6V36q0-11 11-15Z"/><path fill="#e59a3a" d="M5 44q8-4 17 0t17 0v14q0 6-6 6H11q-6 0-6-6Z"/><rect x="10" y="33" width="24" height="22" rx="3" fill="#fbfbf8"/><text x="22" y="50" text-anchor="middle" fill="${TINTE}">${b}</text></svg>`;
  const korken = (text = "", f = "#e59a3a") => `<svg class="korken" viewBox="0 0 62 62" aria-hidden="true" focusable="false"><polygon points="${zack}" fill="${f}"/><circle cx="31" cy="31" r="20" fill="none" stroke="${TINTE}" stroke-opacity=".3" stroke-width="2"/><text x="31" y="40" text-anchor="middle" fill="${TINTE}">${text}</text></svg>`;
  return {SORTEN, FARBEN, farbe, gesicht, wachsen, flasche, korken};
})();
