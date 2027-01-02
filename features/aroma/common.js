/* Koldingbräu – Nasenspiel: gemeinsame Bausteine (Konstanten, Zustand, Helfer)
   Die Dateien teilen sich den globalen Gültigkeitsbereich der Seite; Reihenfolge: nasen → common → spiel → leitung → main.
   Spieler haben keinen Tabellenzugriff, sondern nutzen nur die nase_*-Funktionen der Datenbank. */
"use strict";
const {$, esc, isBM, isAdmin, siteUrl, toast, sheet, closeSheet, bestaetigen, sec, fehlertext, lsGet, lsSet} = KB;
const rpc = (name, args) => KB.sb.rpc(name, args);

const params = new URLSearchParams(location.search);
const code = (params.get("s") || "").trim().toLowerCase();
const spielId = params.get("id") || "";
const ansicht = code ? "spiel" : spielId ? "leitung" : "liste";
if(ansicht !== "liste") document.body.classList.add("ohne-leiste");   // im Spiel gehört der Platz bis unten dem Spiel
if(ansicht === "spiel") document.body.classList.add("ns-gast");   // Spieler: Kopf ohne Login und Menü, siehe aroma.css

/* Dieselben Aroma-Kacheln wie auf der Seite „Riechen“ im Bewertungsbogen (TAGS_GERUCH in features/tastings/common.js).
   Bewusst eine Kopie, weil Bereiche einander nicht benutzen: Wer dort ein Wort ändert, ändert es auch hier und in
   schema/ (private.nase_aromen.richtungen und nase_tippen). */
const RICHTUNGEN = [["zitronig","🍋"],["obstig","🍑"],["tropisch","🥭"],["blumig","🌸"],["kräuterig","🌾"],["würzig","🌶️"],["brotig","🍞"],["karamellig","🍯"],["röstig","☕"]];
const PHASEN = {vorbereitung: "Wird beklebt", offen: "Anmeldung offen", blind: "Blind raten", liste: "Mit Aromaliste", aufloesung: "Auflösung", rang: "Rangliste",
  flunkern: "Flunker-Finale", waehlen: "Flunker-Finale", flunkerende: "Flunker-Finale", ende: "Zu Ende"};
const FERTIG_ZAEHLT = ["blind", "liste", "flunkern", "waehlen"];   // hier wartet die Spielleitung auf alle

const main = () => $("#ns");
const mehrzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
const aufzaehlen = a => a.length > 1 ? a.slice(0, -1).join(", ") + " und " + a[a.length - 1] : a[0] || "";
const spielLink = c => siteUrl() + "nasenspiel.html?s=" + encodeURIComponent(c);
const kopf = (kicker, titel, text = "") => `<div class="ns-kopf"><p class="kicker">${esc(kicker)}</p><h2>${esc(titel)}</h2>${text ? `<p class="hint">${esc(text)}</p>` : ""}</div>`;

let timer = null;
function stopTimer(){ clearInterval(timer); timer = null; }
function startTimer(fn, abstand = 3000){ stopTimer(); timer = setInterval(() => { if(document.visibilityState === "visible") fn(); }, abstand); }

/* ---------- Mitspieler: der eigene Avatar, sonst der schlichte aus dem Namen ---------- */
const profilVon = l => ({...(l.profil || Dolden.ausName(l.name)), krug: false});
const avatar = (l, zug) => Dolden.dolde(profilVon(l), zug);
const nameVon = l => l.ich ? "Du" : l.name;
const leuteHtml = leute => `<ul class="ns-leute">${leute.map(l => `<li${l.ich ? ` class="ich"` : ""}>${avatar(l)}<b>${esc(nameVon(l))}</b></li>`).join("")}</ul>`;
/* Wer ist fertig? Die anderen stehen blass daneben. */
function wartenHtml(leute){
  const fertig = leute.filter(l => l.fertig).length, offen = leute.filter(l => !l.fertig && !l.ich);
  return `<div class="ns-warten"><p><b>${fertig} von ${leute.length} fertig</b></p>
    <div class="ns-koepfe">${leute.map(l => `<span class="${l.fertig ? "an" : ""}" title="${esc(l.name)}">${avatar(l)}</span>`).join("")}</div>
    <p class="hint">${offen.length ? `Es ${offen.length === 1 ? "schnuppert" : "schnuppern"} noch: ${esc(aufzaehlen(offen.map(l => l.name)))}.` : "Alle durch. Gleich geht es weiter."}</p></div>`;
}

/* ---------- Rangliste: alle klettern an einer Hopfenranke (seit 02.01.2027) ----------
   Wer führt, hängt oben, bei Gleichstand auf einer Höhe. Links und rechts wechseln sich ab und dürfen sich in der Höhe
   überlappen, damit auch viele Leute auf ein Handy passen. rankeHtml zeichnet den Stand vor dem letzten Zuwachs,
   rankeKlettern schiebt alle an ihren neuen Platz. */
const FUSS = 12;
function rankeOrte(leute, wert, gross, seiten){
  const orte = new Map(), frei = [FUSS, FUSS], schritt = Math.round(gross * .52); let y = FUSS, vor = null, zuletztSeite = 1;
  [...new Set(leute.map(wert))].sort((a, b) => a - b).forEach(p => {
    if(vor !== null) y += schritt + Math.min(3, p - vor - 1) * (leute.length > 8 ? 2 : 8);
    vor = p;
    const stufe = leute.filter(l => wert(l) === p), basis = stufe.length > 1 && !seiten ? Math.max(y, ...frei) : y;
    stufe.forEach(l => {
      const s = seiten ? seiten.get(l.nr).s : frei[0] === frei[1] ? 1 - zuletztSeite : +(frei[1] < frei[0]), hoch = Math.max(basis, frei[s]);
      orte.set(l.nr, {s, y: hoch}); frei[s] = hoch + gross + 4; zuletztSeite = s; y = Math.max(y, hoch);
    });
  });
  return {orte, h: y + gross + 12};
}
const STIEL_SCHRITT = 24;
function stielHtml(h){
  const n = Math.ceil(h / STIEL_SCHRITT);
  const blatt = (y, s) => `<path transform="translate(30 ${y}) rotate(${s * 62}) scale(1.25)" d="M0 0C-5-1-9-6-7-11C-4-11-3-10-2-8C-3-13-1-16 0-18C1-16 3-13 2-8C3-10 4-11 7-11C9-6 5-1 0 0Z"/>`;
  return `<svg class="rk-stiel" width="60" height="${h}" viewBox="0 0 60 ${h}" aria-hidden="true" focusable="false"><path d="M30 ${h}${Array.from({length: n}, (_, i) => `Q${i % 2 ? 20 : 40} ${h - 12 - i * STIEL_SCHRITT} 30 ${h - STIEL_SCHRITT * (i + 1)}`).join("")}" fill="none" stroke="#7ba34c" stroke-width="4"/><g fill="#5b8a3a">${Array.from({length: Math.max(0, n - 1)}, (_, i) => blatt(h - 10 - i * STIEL_SCHRITT, i % 2 ? 1 : -1)).join("")}</g></svg>`;
}
function rankeHtml(leute, klettern){
  const gross = leute.length <= 8 ? 54 : leute.length <= 14 ? 46 : 38, max = Math.max(0, ...leute.map(l => l.punkte));
  const ziel = rankeOrte(leute, l => l.punkte, gross), start = klettern ? rankeOrte(leute, l => l.vorher, gross, ziel.orte) : ziel, h = Math.max(ziel.h, start.h);
  const sortiert = leute.slice().sort((a, b) => b.punkte - a.punkte || a.nr - b.nr);
  return `<div class="ns-ranke" style="height:${h}px;--gross:${gross}px">${stielHtml(h)}<ol>${sortiert.map(l => { const o = ziel.orte.get(l.nr), plus = l.punkte - l.vorher;
    return `<li class="${o.s ? "rechts" : "links"}${l.ich ? " ich" : ""}" data-nr="${l.nr}" data-y="${o.y}" style="--y:${start.orte.get(l.nr).y}px"><span class="rk-bild">${Dolden.dolde({...profilVon(l), krug: max > 0 && l.punkte === max})}</span><span class="rk-text"><b title="${esc(l.name)}">${esc(nameVon(l))}</b><span class="num">${l.punkte}${klettern && plus ? ` <small>+${plus}</small>` : ""}</span></span></li>`; }).join("")}</ol></div>`;
}
/* Wer im Flunker-Finale auf eine Lüge hereinfiel (reingefallen = Namen), rutscht vorher kurz ab. Kostet keine Punkte. */
function rankeKlettern(wurzel, leute, reingefallen = [], gleich){
  const r = wurzel.querySelector(".ns-ranke"); if(!r) return;
  const alle = [...r.querySelectorAll("li")], hoch = () => alle.forEach(e => e.style.setProperty("--y", e.dataset.y + "px"));
  if(gleich || matchMedia("(prefers-reduced-motion: reduce)").matches){ r.classList.add("fest"); hoch(); return; }
  const los = () => {
    const faller = alle.filter(e => reingefallen.includes(leute.find(l => l.nr === +e.dataset.nr)?.name));
    faller.forEach(e => { const l = leute.find(x => x.nr === +e.dataset.nr), bild = e.querySelector(".rk-bild"), vorher = bild.innerHTML;
      bild.innerHTML = Dolden.dolde({...profilVon(l), gesicht: "erstaunt"}); e.classList.add("faellt");
      setTimeout(() => { bild.innerHTML = vorher; e.classList.remove("faellt"); }, 1700); });
    setTimeout(hoch, faller.length ? 1500 : 350);
  };
  // Steht die Ranke weiter unten, klettern alle erst los, wenn man sie sieht
  if(!window.IntersectionObserver){ los(); return; }
  const o = new IntersectionObserver(e => { if(e.some(x => x.isIntersecting)){ o.disconnect(); los(); } }, {rootMargin: "0px 0px -130px 0px"}); o.observe(r);
}
function rangTitel(leute){
  const s = leute.slice().sort((a, b) => b.punkte - a.punkte);
  if(!s.length || !s[0].punkte) return "Noch hängen alle unten";
  if(s.length === 1) return `${s[0].name} klettert ganz allein`;
  if(s[0].punkte === s[1].punkte) return "Kopf an Kopf!";
  return s[0].punkte - s[1].punkte === 1 ? `${s[0].name} führt um eine Blattlänge` : `${s[0].name} hängt alle ab`;
}

/* ---------- Titel am Ende ----------
   Rein aus den Zahlen berechnet (d = Antwort von nase_laden in der Phase „ende“). Bei Gleichstand teilen sich alle den
   Titel. Wer keinen bekommt, erhält einen Trosttitel: Niemand geht leer aus. */
const TROSTTITEL = [["Nasenbär", "hat sich tapfer durchgerochen"], ["Duftdiplomat", "wollte keinem Fläschchen zu nahe treten"], ["Stille Nase", "genießt und schweigt"],
  ["Schnupperkurs bestanden", "die Nase ist jetzt offiziell eingerochen"], ["Freigeist", "riecht, was sonst keiner riecht"]];
function titelVergeben(d){
  const bilanz = new Map((d.bilanz || []).map(b => [b.nr, b])), leute = d.leute.slice().sort((a, b) => b.punkte - a.punkte || a.nr - b.nr), titel = [];
  const beste = wert => { const max = Math.max(...leute.map(wert)); return max > 0 ? {max, wer: leute.filter(l => wert(l) === max)} : null; };
  const von = k => l => (bilanz.get(l.nr) || {})[k] || 0;
  const dazu = (name, b, text) => { if(b) titel.push({titel: name, wer: b.wer, text: text(b.max)}); };
  dazu("Goldene Nase", beste(l => l.punkte), n => `ganz oben an der Ranke mit ${mehrzahl(n, "Punkt", "Punkten")}`);
  if(d.satz){ const l = leute.find(x => x.nr === d.satz.nr); if(l) titel.push({titel: "Omas-Keller-Preis", wer: [l], text: `„${d.satz.text}“`}); }
  dazu("Lügenbaron", beste(von("reingelegt")), n => `${n === 1 ? "eine Nase" : n + " Nasen"} an der Nase herumgeführt`);
  dazu("Spürnase", beste(von("genau")), n => `blind ${n === 1 ? "einen Duft" : n + " Düfte"} genau erkannt`);
  dazu("Nietenmagnet", beste(von("nieten")), n => `${n === 1 ? "einmal" : n + "-mal"} auf einen Duft getippt, den es gar nicht gab`);
  let i = 0;
  leute.filter(l => !titel.some(t => t.wer.includes(l))).forEach(l => { const [name, text] = TROSTTITEL[i++ % TROSTTITEL.length]; titel.push({titel: name, wer: [l], text}); });
  return titel;
}
