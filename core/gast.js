/* Koldingbräu – „Deine Seite“ für Gäste ohne Konto: Zahlen, alle Abende mit Noten und Kommentaren, Avatar, persönlicher Link.
   Öffnet sich beim Tippen auf den eigenen Avatar oben rechts oder über den Link (…#gast=<schlüssel>, openGast in core.js).
   Aufbau und Bausteine wie die Kontoseite (konto.js). Wer was sehen darf, regelt supabase/gaeste.sql. */
(function () {
"use strict";
const {$, esc, sheet, closeSheet, toast, fehlertext, bestaetigen, fmtDateLong, fmtZahl, gradeCls, gaesteGemerkt, gastMerken, gastVergessen, renderChrome} = KB;
const {seite, abschnitt, zeile, klicks, zeichen, kopf, BILD, STIFT, sammeln} = KB.konto;
const LINK = zeichen("M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"),
  WECHSEL = zeichen("M4 8.500h14M14.500 5l3.500 3.500-3.500 3.500M20 15.500H6M9.500 12 6 15.500 9.500 19"), RUNTER = zeichen("M6 9.500l6 6 6-6");

/* --- Zahlen und Abende, auch für „Deine Abende“ im Konto --- */
const schnitt = l => l.length ? l.reduce((a, b) => a + b.note, 0) / l.length : null;
function zahlen(abende) {
  const biere = abende.flatMap(a => a.biere), n = new Set(abende.map(a => a.id)).size;
  return `<dl class="gs-zahlen"><div><dd>${fmtZahl(schnitt(biere))}</dd><dt>Ø Note</dt></div><div><dd>${n}</dd><dt>${n === 1 ? "Abend" : "Abende"}</dt></div><div><dd>${biere.length}</dd><dt>${biere.length === 1 ? "Bier" : "Biere"}</dt></div></dl>`;
}
const bier = b => `<li>${Bilder.bier(b)}<b>${esc(b.name)}</b><span class="grade ${gradeCls(b.note)}">${esc(b.note)}</span>${b.kommentar ? `<p>„${esc(b.kommentar)}“</p>` : ""}</li>`;
const abend = (a, i) => `<details class="gs-abend"${i ? "" : " open"}><summary><span class="name">${esc(a.titel)}<small>${esc(fmtDateLong(a.datum))} · ${a.biere.length} ${a.biere.length === 1 ? "Bier" : "Biere"}</small></span>${
  a.biere.length ? `<small>Ø ${fmtZahl(schnitt(a.biere))}</small>` : ""}${RUNTER}</summary>
  ${a.biere.length ? `<ul>${a.biere.map(bier).join("")}</ul>` : `<p class="hint">An diesem Abend hast du kein Bier bewertet.</p>`}<a href="verkostung.html?e=${encodeURIComponent(a.id)}">So hat die Runde bewertet</a></details>`;
const abendeHtml = abende => abschnitt("Deine Abende", abende.length ? abende.map(abend).join("") : `<p class="hint">Hier stehen deine Noten und Kommentare, sobald deine erste Verkostung aufgedeckt ist.</p>`);
const bilderLaden = () => typeof Bilder === "undefined" ? KB.nachladen("lib/bilder.js") : null;

/* --- Die Seite --- */
let schluessel = null, d = null, eigen = true;     // eigen: dieses Handy merkt sich den Gast (nicht, wenn ein Braumeister den Link ansieht)
const profil = () => d.profil || Dolden.ausName(d.name);
const offen = () => !$("#sheet").hidden && !!$("#gsSeite");
const bild = () => { const b = $("#ktDolde"); if (b) { b.classList.add("mit-dolde"); b.innerHTML = Dolden.dolde(profil()); } };
function merken() {
  if (!eigen) return;
  gastMerken({schluessel, name: d.name, profil: d.profil});
  if (d.profil && d.dolde_token) Dolden.merken({token: d.dolde_token, name: d.name, profil: d.profil});   // sitzt so beim nächsten Abend gleich am Tisch
  renderChrome();
}
async function oeffnen(k) {
  schluessel = k; d = null; eigen = !KB.state.session;
  seite("Deine Seite", `<div id="gsSeite">${KB.ladeHtml()}</div>`);
  const [{data, error}] = await Promise.all([KB.sb.rpc("gast_seite", {p_schluessel: k}), KB.doldenLaden(), bilderLaden()]);
  if (!offen() || schluessel !== k) return;
  if (error) {
    if (error.code === "P0002") { gastVergessen(k); renderChrome(); }
    $("#gsSeite").innerHTML = `<p class="empty">${esc(fehlertext(error))}</p>`; return;
  }
  d = data; merken(); zeigen();
  if (!d.profil && eigen) vorstellen();
}
function zeigen() {
  const andere = eigen ? gaesteGemerkt().filter(g => g.schluessel !== schluessel) : [];
  seite("Deine Seite", `${kopf(`<button type="button" class="kt-dolde" data-ziel="avatar" aria-label="Avatar gestalten">${BILD}</button>`)}<div id="gsSeite" hidden></div>
    ${zahlen(d.abende)}${abendeHtml(d.abende)}
    ${abschnitt("Für dich", `<ul class="vw-liste">${zeile("avatar", STIFT, "Avatar gestalten", "Farbe, Gesicht, Haare, Bart, Extras")}${zeile("link", LINK, "Link sichern", "Damit kommst du auch auf einem neuen Handy hierher")}
      ${andere.map(g => `<li><button type="button" data-gast="${esc(g.schluessel)}">${WECHSEL}<span class="name">Zu ${esc(g.name)} wechseln</span></button></li>`).join("")}</ul>`)}
    ${eigen ? `<p class="gs-unten"><button type="button" class="linkbtn" id="gsWeg">Nicht ${esc(d.name)}?</button><button type="button" class="linkbtn" id="gsLogin">Als Braumeister anmelden</button></p>` : ""}`);
  bild(); name();
  klicks("ziel", z => ({avatar: gestalten, link: linkSeite})[z]());
  klicks("gast", k => oeffnen(k));
  if (!eigen) return;
  $("#gsWeg").onclick = () => bestaetigen(`Du bist nicht ${d.name}?`, `Dann vergisst dieses Handy die Seite von ${d.name}. Zurück geht es nur über den persönlichen Link.`, "Ja, vergessen", () => {
    gastVergessen(schluessel); const g = Dolden.gemerkt(); if (g && g.token === d.dolde_token) Dolden.merken(null);
    closeSheet(true); renderChrome();
  });
  $("#gsLogin").onclick = () => { closeSheet(true); setTimeout(KB.openLogin, 0); };   // erst nach dem Klick, sonst schließt er das Feld gleich wieder
}
const zurueck = () => ["Deine Seite", () => { speicher.sichern(); zeigen(); }];

/* --- Name --- */
function name(fokus) {
  $("#ktName").innerHTML = `<button type="button" class="kt-name" id="ktStift" aria-label="Name ändern: ${esc(d.name)}"><b>${esc(d.name)}</b>${STIFT}</button>`;
  $("#ktStift").onclick = nameAendern;
  if (fokus) $("#ktStift").focus({preventScroll: true});
}
function nameAendern() {
  $("#ktName").innerHTML = `<form class="kt-form" id="ktForm" novalidate><label class="f" for="gs_name">Name<input id="gs_name" maxlength="40" autocomplete="given-name" value="${esc(d.name)}"></label>
    <span class="err" id="gsErr" role="alert"></span><div class="acc-row"><button type="button" class="btn ghost" id="ktDoch">Abbrechen</button><button class="btn primary" type="submit" id="gsOk">Speichern</button></div></form>`;
  $("#gs_name").focus(); $("#ktDoch").onclick = () => name(true);
  $("#ktForm").onsubmit = async e => {
    e.preventDefault();
    const n = $("#gs_name").value.trim();
    if (!n) { $("#gsErr").textContent = "Bitte einen Namen eintragen."; return; }
    $("#gsOk").disabled = true;
    const {data, error} = await KB.sb.rpc("gast_name", {p_schluessel: schluessel, p_name: n});
    if (error) { if ($("#gsOk")) { $("#gsOk").disabled = false; $("#gsErr").textContent = fehlertext(error); } return; }
    d.name = data; merken(); if ($("#ktForm")) { bild(); name(true); } toast("Gespeichert");
  };
}

/* --- Avatar: wie auf der Kontoseite gilt jede Wahl sofort --- */
async function avatarSetzen(p) {
  const {data, error} = await KB.sb.rpc("gast_avatar", {p_schluessel: schluessel, p_profil: p});
  if (error) return fehlertext(error);
  d.dolde_token = data.token; d.profil = d.profil || data.profil; merken();
}
const speicher = sammeln(avatarSetzen, fehler => toast(`Dein Avatar ist nicht gespeichert. ${fehler}`));
function gestalten() {
  seite("Avatar gestalten", `${kopf(BILD)}<div class="db"><div class="db-reiter" id="dbReiter"></div><div id="dbMitte"></div></div>`, zurueck(), {onClose: speicher.sichern});
  name(); $("#ktDolde").classList.add("mit-dolde");
  Dolden.auswahl({bild: $("#ktDolde"), reiter: $("#dbReiter"), mitte: $("#dbMitte")}, profil(), {punkte: true,
    aendern: p => { d.profil = p; merken(); speicher.merken(p); }});
}
/* Beim ersten Öffnen sitzt dort noch der schlichte Avatar: einmal zeigen, dass man würfeln und gestalten kann. Wer „Passt“
   tippt, behält ihn; damit ist er gespeichert und die Karte kommt nicht wieder. */
function vorstellen() {
  Dolden.vorstellen({titel: `Moin, ${d.name}!`, text: "Das ist dein Avatar. Würfle dir einen neuen oder gestalte ihn selbst.", profil,
    wuerfeln: async () => { const p = Dolden.wuerfeln(), fehler = await avatarSetzen(p); if (fehler) return fehler; d.profil = p; merken(); bild(); },
    gestalten, ueber: true, zu: () => { if (!d.profil) avatarSetzen(profil()); }});
}

/* --- Persönlicher Link --- */
async function teilen(url, titel) {
  if (navigator.share) { try { await navigator.share({title: titel, url}); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  kopieren(url);
}
async function kopieren(url) { try { await navigator.clipboard.writeText(url); toast("Link kopiert"); } catch (_) { window.prompt("Persönlicher Link:", url); } }
function linkSeite() {
  const url = KB.gastLink(schluessel);
  seite("Link sichern", `<p class="gs-text">Über deinen persönlichen Link kommst du jederzeit zurück, auch auf einem neuen Handy. Schick ihn dir am besten selbst.</p>
    <div class="gs-knoepfe"><button type="button" class="btn primary" id="gsTeilen">Link an mich schicken</button><button type="button" class="btn" id="gsKopie">Link kopieren</button></div>
    <p class="hint">Wer den Link hat, sieht deine Noten und Kommentare und kann deinen Avatar ändern. Gib ihn nicht weiter. Ist er weg, bekommst du von den Braumeistern einen neuen.</p>`, zurueck());
  $("#gsTeilen").onclick = () => teilen(url, "Meine Seite bei Koldingbräu"); $("#gsKopie").onclick = () => kopieren(url);
}

/* --- „Deine Abende“ auf der Kontoseite: dasselbe für mitspielende Braumeister, gefunden über das Konto --- */
async function konto(zurueckZumKonto) {
  seite("Deine Abende", `<div id="gsSeite">${KB.ladeHtml()}</div>`, zurueckZumKonto);
  const [{data, error}] = await Promise.all([KB.sb.rpc("konto_abende"), bilderLaden()]);
  if (!offen()) return;
  $("#gsSeite").innerHTML = error ? `<p class="empty">${esc(fehlertext(error))}</p>` : `<div class="vw">${zahlen(data)}${abendeHtml(data)}</div>`;
}

KB.gast = {oeffnen, konto, teilen};
})();
