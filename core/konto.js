/* Koldingbräu – Kontoseite: öffnet sich beim Tippen auf die eigene Dolde oben rechts (openKonto in core.js lädt sie nach).
   Oben Dolde und Name, darunter Brauerei, Für dich, Als Admin. Jede Zeile führt auf eine Unterseite oder einen Bereich.
   Alles läuft im Seitenblatt, damit beim Bearbeiten nichts verloren geht. Der Admin-Teil steht in verwaltung.js. */
(function () {
"use strict";
const {$, esc, state, isBM, isAdmin, darf, ROLLEN, sheet, closeSheet, toast, fehlertext} = KB;

const zeichen = d => `<svg class="vw-z" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const PFEIL = zeichen("M9.500 5.500 16 12l-6.500 6.500"), ZURUECK = zeichen("M14.500 5.500 8 12l6.500 6.500"),
  STIFT = zeichen("M4 20l1-4.500L16.500 4a2 2 0 0 1 3 0l.500.500a2 2 0 0 1 0 3L8.500 19zM14.500 6l3.500 3.500"),
  SCHLOSS = zeichen("M5.500 10.500h13v9.500h-13zM8.500 10.500V7.500a3.500 3.500 0 0 1 7 0v3M12 14v2.500"),
  KELLER = zeichen("M9.500 3.500h5M10 3.500V8c0 1.500-2.500 2.500-2.500 5v7.500h9V13c0-2.500-2.500-3.500-2.500-5V3.500M7.500 13.500h9M7.500 17h9"),
  NASE = zeichen("M13 4c0 4-5 7.500-5 11a2.500 2.500 0 0 0 3 2.500c.500 1.500 2 2.500 3.500 2s2-1.500 2-2.500M17 8c1-.800 1-1.800 0-2.600M20 10c1.800-1.500 1.800-4.500 0-6"),
  GLAS = zeichen("M6.500 4h11l-1.200 14.500a2 2 0 0 1-2 1.500H9.700a2 2 0 0 1-2-1.500zM7 9.500h10"),
  LEUTE = zeichen("M9 11a3.500 3.500 0 1 0 0-7a3.500 3.500 0 0 0 0 7zM2.500 20c0-4 2.500-6.500 6.500-6.500s6.500 2.500 6.500 6.500M16 4.500a3.500 3.500 0 0 1 0 6M18 14c2.300.800 3.500 3 3.500 6"),
  SICHERN = zeichen("M12 4v11M7.500 10.500 12 15l4.500-4.500M4.500 19.500h15");
const ZEICHEN = {bierkeller: KELLER, nasenspiel: NASE, sichern: SICHERN};
const ZUSATZ = {bierkeller: "Alle Biere, auch nie verkostete", nasenspiel: "Duftfläschchen erraten"};

/* --- Bausteine, auch für verwaltung.js --- */
const abschnitt = (titel, inhalt, klasse = "") => `<section class="sec${klasse}"><h3>${esc(titel)}</h3>${inhalt}</section>`;
const text = (titel, zusatz) => `<span class="name">${esc(titel)}${zusatz ? `<small>${esc(zusatz)}</small>` : ""}</span>`;
const zeile = (ziel, bild, titel, zusatz) => `<li><button type="button" data-ziel="${ziel}">${bild}${text(titel, zusatz)}${PFEIL}</button></li>`;
const link = (href, bild, titel, zusatz, rest = "") => `<li${rest}><a href="${esc(href)}">${bild}${text(titel, zusatz)}${PFEIL}</a></li>`;
const klicks = (attr, f) => $("#sheetBody").querySelectorAll(`[data-${attr}]`).forEach(b => b.onclick = () => f(b.dataset[attr], b));
/* Eine Seite im Blatt zeigen. Statt des Schließen-Knopfs steht oben links der Weg zurück: [Beschriftung, Funktion],
   von der Kontoseite aus zurück zu dem Bereich, in dem man war. */
function seite(titel, inhalt, zurueck, opts) {
  sheet(titel, `<div class="vw">${inhalt}</div>`, "", opts);
  const [wohin, tun] = zurueck || [document.querySelector('.menu a[aria-current="page"]')?.textContent || "Zurück", () => closeSheet()];
  $(".sheet-head").insertAdjacentHTML("afterbegin", `<button type="button" class="vw-zurueck" id="vwZurueck">${ZURUECK}${esc(wohin)}</button>`);
  $("#vwZurueck").onclick = tun; if (zurueck) $("#vwZurueck").focus({preventScroll: true});
}

/* --- Kontoseite --- */
const offen = () => !$("#sheet").hidden && !!$("#ktAdmin");
/* Dolde und Name stehen auf der Kontoseite und beim Gestalten an derselben Stelle */
const kopf = bild => `<div class="kt-kopf" id="ktKopf">${bild}<div id="ktName"></div></div>`, BILD = `<span class="avatar avatar-xl" id="ktDolde"></span>`;
async function oeffnen() {
  start();
  if (!isAdmin()) return;
  await KB.nachladen("core/verwaltung.js");
  if (offen()) adminTeil();                     // sofort tippbar, die Kurzstände folgen
  await KB.verwaltung.laden();
  if (offen()) adminTeil();
}
function adminTeil() {
  $("#ktAdmin").innerHTML = abschnitt("Als Admin", KB.verwaltung.zeilen());
  $("#ktAdmin").querySelectorAll("[data-ziel]").forEach(b => b.onclick = () => KB.verwaltung.zeigen(b.dataset.ziel));
}
/* Bierkeller und Nasenspiel immer; die vier Bereiche der unteren Leiste nur, wo sie an Handy und iPad fehlt (.nur-ohne-leiste) */
function brauerei() {
  const bereiche = [...document.querySelectorAll(".menu a[data-seite]")], eigene = (isBM() && KB.seite && KB.seite.konto) || [];
  const als = (a, rest) => link(a.getAttribute("href"), ZEICHEN[a.dataset.seite] || KB.leisteZeichen(a.dataset.seite), a.textContent, ZUSATZ[a.dataset.seite], rest);
  const innen = bereiche.filter(a => a.classList.contains("nur-bm") && isBM() && (a.dataset.seite !== "nasenspiel" || darf("nasenspiel")));
  const zeilen = innen.map(a => als(a, "")).join("") + eigene.map((e, i) => `<li><button type="button" data-eigen="${i}">${ZEICHEN[e.zeichen] || ""}${text(e.titel, e.zusatz)}</button></li>`).join("") + (darf("verkostungen") ? zeile("gaeste", LEUTE, "Gäste", "Abende und persönliche Links") : "");
  const rest = bereiche.filter(a => !a.classList.contains("nur-bm")).map(a => als(a, ' data-leiste')).join("");
  return abschnitt("Brauerei", `<ul class="vw-liste">${zeilen}${rest}</ul>`, zeilen ? "" : " nur-ohne-leiste");
}
function start() {
  const p = state.profile;
  if (!state.session || !p) return;
  seite("Dein Konto", `${kopf(isBM() ? `<button type="button" class="kt-dolde" data-ziel="dolde" aria-label="Avatar gestalten">${BILD}</button>` : BILD)}
    ${brauerei()}
    ${abschnitt("Für dich", `<ul class="vw-liste">${isBM() ? zeile("dolde", STIFT, "Avatar gestalten", "Farbe, Gesicht, Haare, Bart, Extras") + zeile("abende", GLAS, "Deine Abende", "Deine Noten und Kommentare bei Verkostungen") : ""}${zeile("passwort", SCHLOSS, "Passwort ändern", "")}</ul>`)}
    <div id="ktAdmin"></div>
    <button type="button" class="btn ghost danger kt-ab" id="ktAbmelden">Abmelden</button>`);
  KB.avatarSetzen(p); name();
  klicks("ziel", z => ({dolde, passwort, abende, gaeste})[z]());
  klicks("eigen", i => { closeSheet(); KB.seite.konto[i].tun(); });
  $("#ktAbmelden").onclick = async e => { e.currentTarget.disabled = true; await KB.sb.auth.signOut(); closeSheet(true); toast("Abgemeldet"); };
  if (isAdmin() && KB.verwaltung) adminTeil();
}
/* Zwei eigene Dateien, geladen beim ersten Antippen */
const extra = async (datei, tun) => { try { await KB.nachladen(datei); await tun(); } catch (e) { toast(fehlertext(e)); } };
const abende = () => extra("core/gast.js", () => KB.gast.konto(zurueck())), gaeste = () => extra("core/gaeste.js", () => KB.gaeste.zeigen());
const zurueck = () => ["Konto", () => { sichern(); start(); }];

/* --- Name: Stift daneben, ändern an Ort und Stelle --- */
function name(fokus) {
  const p = state.profile;
  $("#ktName").innerHTML = `<button type="button" class="kt-name" id="ktStift" aria-label="Name ändern: ${esc(p.name || "ohne Namen")}"><b>${esc(p.name || "Ohne Namen")}</b>${STIFT}</button>
    <span>${esc(state.session.user?.email || p.email || "")}${p.rolle ? ` · ${esc(ROLLEN[p.rolle])}` : ""}</span>`;
  $("#ktStift").onclick = nameAendern;
  if (fokus) $("#ktStift").focus({preventScroll: true});
}
function nameAendern() {
  const p = state.profile;
  $("#ktName").innerHTML = `<form class="kt-form" id="ktForm" novalidate><label class="f" for="acc_name">Name<input id="acc_name" maxlength="60" autocomplete="name" value="${esc(p.name || "")}"></label>
    <span class="err" id="accErr" role="alert"></span><div class="acc-row"><button type="button" class="btn ghost" id="ktDoch">Abbrechen</button><button class="btn primary" type="submit" id="doAcc">Speichern</button></div></form>`;
  $("#acc_name").focus(); $("#ktDoch").onclick = () => name(true);
  $("#ktForm").onsubmit = async e => {
    e.preventDefault();
    const n = $("#acc_name").value.trim();
    if (!n) { $("#accErr").textContent = "Bitte einen Namen eintragen."; return; }
    if (n !== p.name) {
      $("#doAcc").disabled = true;
      const {error} = await KB.sb.from("profile").update({name: n}).eq("id", p.id);
      if (error) { if ($("#doAcc")) { $("#doAcc").disabled = false; $("#accErr").textContent = fehlertext(error); } return; }
      p.name = n; const q = state.people.find(x => x.id === p.id); if (q) q.name = n;
      KB.avatarNeu(); KB.renderChrome(); toast("Gespeichert");
    }
    if ($("#ktForm")) name(true);
  };
}

/* --- Passwort --- */
function passwort() {
  seite("Passwort ändern", `<form id="accForm" class="stack" novalidate>
      <input type="email" autocomplete="username" value="${esc(state.session.user?.email || "")}" hidden>
      <label class="f" for="acc_pw">Neues Passwort (mindestens 8 Zeichen)<input id="acc_pw" type="password" autocomplete="new-password" minlength="8"></label>
      <label class="f" for="acc_pw2">Passwort wiederholen<input id="acc_pw2" type="password" autocomplete="new-password" minlength="8"></label>
      <span class="err" id="accErr" role="alert"></span>
      <button class="btn primary" id="doAcc" type="submit" style="align-self:flex-start">Passwort speichern</button>
    </form>`, zurueck());
  $("#accForm").onsubmit = async e => {
    e.preventDefault();
    const pw = $("#acc_pw").value, err = $("#accErr"), knopf = $("#doAcc");
    err.textContent = pw.length < 8 ? "Bitte mindestens 8 Zeichen." : pw !== $("#acc_pw2").value ? "Die beiden Passwörter stimmen nicht überein." : "";
    if (err.textContent) return;
    knopf.disabled = true;
    const {error} = await KB.sb.auth.updateUser({password: pw});
    if (error) { knopf.disabled = false; err.textContent = fehlertext(error); return; }
    toast("Passwort gespeichert"); if (knopf.isConnected) start();
  };
}

/* --- Dolde gestalten: gehört fest zum Konto (supabase/konto_dolde.sql) und gilt auch am Verkostungstisch --- */
async function setzen(werte) {
  const {data, error} = await KB.sb.rpc("konto_dolde_setzen", werte);
  if (error) return {fehler: fehlertext(error)};
  state.profile.dolde_id = data.id; const q = state.people.find(x => x.id === state.profile.id); if (q) q.dolde_id = data.id;
  // Dieses Handy merkt sie sich auch ohne Anmeldung, außer es gehört gerade der Dolde von jemand anderem
  const g = Dolden.gemerkt(); if (!g || KB.rufname(g.name) === KB.rufname(state.profile.name)) Dolden.merken({token: data.token, name: state.profile.name || data.name, profil: data.profil});
  return {data};
}
/* Jede Wahl gilt sofort: gleich zeichnen, kurz danach speichern. Wer weitertippt, schickt nur den letzten Stand. */
function sammeln(senden, schief, fertig) {        // senden(profil) liefert eine Fehlermeldung oder nichts; auch für gast.js
  let wartet = null, uhr = 0, laeuft = null;
  const sichern = () => {
    clearTimeout(uhr);
    return laeuft = laeuft || (async () => {
      while (wartet) {
        const p = wartet; wartet = null;
        const fehler = await senden(p).catch(() => fehlertext({message: "network"}));
        if (fehler && !wartet) schief(fehler);
      }
      laeuft = null; if (fertig) fertig();
    })();
  };
  addEventListener("pagehide", sichern);
  return {sichern, merken(profil) { wartet = profil; clearTimeout(uhr); uhr = setTimeout(sichern, 400); }, laeuft: () => laeuft};
}
const speicher = sammeln(async p => (await setzen({p_profil: p})).fehler,
  fehler => { toast(`Dein Avatar ist nicht gespeichert. ${fehler}`); KB.avatarNeu(); }, () => { if (KB.verwaltung) KB.verwaltung.laden(); });
const merken = profil => { KB.avatarNeu(profil); speicher.merken(profil); }, sichern = speicher.sichern;
async function dolde() {
  const knopf = $("#ktDolde"); await speicher.laeuft();
  const [{data, error}] = await Promise.all([KB.sb.rpc("konto_dolde"), KB.doldenLaden().catch(() => {})]);
  if (!knopf.isConnected) return;
  if (error || typeof Dolden === "undefined") { toast(fehlertext(error || {message: "network"})); return; }
  if (data.eigene) gestalten(data.eigene.profil); else if (data.auswahl.length) auswahl(data.auswahl); else neu();
}
const neu = () => gestalten(Dolden.ausName(KB.rufname(state.profile.name)));
function gestalten(profil) {
  seite("Avatar gestalten", `${kopf(BILD)}<div class="db"><div class="db-reiter" id="dbReiter"></div><div id="dbMitte"></div></div>`, zurueck(), {onClose: sichern});
  name(); $("#ktDolde").classList.add("mit-dolde");
  Dolden.auswahl({bild: $("#ktDolde"), reiter: $("#dbReiter"), mitte: $("#dbMitte")}, profil, {aendern: merken, punkte: true});
}
function auswahl(liste) {
  seite("Ist das deiner?", `<p class="hint">Tippe deinen Avatar an, dann gehört er fest zu deinem Konto. Danach kannst du ihn umbauen.</p>
    <div class="dolden-wahl">${liste.map(d => `<button type="button" data-dolde="${esc(d.id)}">${Dolden.dolde({...d.profil, krug: false})}<b>${esc(d.name)}</b></button>`).join("")}</div>
    <span class="err" id="dwErr" role="alert"></span><button type="button" class="btn" id="dwNeu" style="align-self:flex-start">Nein, ein neuer</button>`, zurueck());
  $("#dwNeu").onclick = neu;
  klicks("dolde", async (id, b) => {
    b.disabled = true;
    const {data, fehler} = await setzen({p_dolde: id});
    if (!b.isConnected) return;
    if (fehler) { b.disabled = false; $("#dwErr").textContent = fehler; } else { KB.avatarNeu(data.profil); gestalten(data.profil); toast("Gehört jetzt zu deinem Konto"); }
  });
}

KB.konto = {oeffnen, start, seite, abschnitt, zeile, link, klicks, zeichen, kopf, sammeln, BILD, STIFT, PFEIL};
})();
