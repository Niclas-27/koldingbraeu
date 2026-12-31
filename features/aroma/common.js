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

/* ---------- Rangliste nach Nasenlänge ---------- */
const NASE_KURZ = 14, NASE_LANG = 215;
function nasenMass(leute){ const max = Math.max(12, ...leute.map(l => l.punkte)); return p => NASE_KURZ + p * (NASE_LANG - NASE_KURZ) / max; }
function rangHtml(leute, wachsen){
  const lang = nasenMass(leute), sortiert = leute.slice().sort((a, b) => b.punkte - a.punkte || a.nr - b.nr);
  return `<ol class="ns-rang">${sortiert.map(l => { const plus = l.punkte - l.vorher;
    return `<li${l.ich ? ` class="ich"` : ""}><span class="nr-z"><b>${esc(l.name)}${l.ich ? " (du)" : ""}</b><span class="num">${l.punkte}${wachsen && plus ? ` <small>+${plus}</small>` : ""}</span></span>
      <span data-nase="${esc(l.nase)}" data-von="${lang(wachsen ? l.vorher : l.punkte)}" data-bis="${lang(l.punkte)}">${Nasen.gesicht(l.nase, lang(wachsen ? l.vorher : l.punkte), Nasen.farbe(l.nr), NASE_LANG)}</span></li>`; }).join("")}</ol>`;
}
function nasenWachsen(wurzel){
  Nasen.wachsen([...wurzel.querySelectorAll("[data-nase]")].filter(e => e.dataset.von !== e.dataset.bis).map(e => ({svg: e.querySelector("svg"), sorte: e.dataset.nase, von: +e.dataset.von, bis: +e.dataset.bis})));
}
function rangTitel(leute){
  const s = leute.slice().sort((a, b) => b.punkte - a.punkte);
  if(!s.length || !s[0].punkte) return "Noch sind alle Nasen kurz";
  if(s.length === 1) return `${s[0].name} riecht allein auf weiter Flur`;
  if(s[0].punkte === s[1].punkte) return "Nase an Nase!";
  return s[0].punkte - s[1].punkte === 1 ? `${s[0].name} führt um eine Nasenlänge` : `${s[0].name} hat die Nase vorn`;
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
  dazu("Goldene Nase", beste(l => l.punkte), n => `längste Nase des Abends mit ${mehrzahl(n, "Punkt", "Punkten")}`);
  if(d.satz){ const l = leute.find(x => x.nr === d.satz.nr); if(l) titel.push({titel: "Omas-Keller-Preis", wer: [l], text: `„${d.satz.text}“`}); }
  dazu("Lügenbaron", beste(von("reingelegt")), n => `${n === 1 ? "eine Nase" : n + " Nasen"} an der Nase herumgeführt`);
  dazu("Spürnase", beste(von("genau")), n => `blind ${n === 1 ? "einen Duft" : n + " Düfte"} genau erkannt`);
  dazu("Nietenmagnet", beste(von("nieten")), n => `${n === 1 ? "einmal" : n + "-mal"} auf einen Duft getippt, den es gar nicht gab`);
  let i = 0;
  leute.filter(l => !titel.some(t => t.wer.includes(l))).forEach(l => { const [name, text] = TROSTTITEL[i++ % TROSTTITEL.length]; titel.push({titel: name, wer: [l], text}); });
  return titel;
}
