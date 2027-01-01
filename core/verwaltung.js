/* Koldingbräu – Verwaltung (nur Admin), Aufbau: kurze Übersicht, jede Zeile öffnet eine Unterseite.
   Lädt core.js erst beim Öffnen nach (openAdmin). Alles läuft im Seitenblatt, damit es auf jeder Seite aufgeht.
   Was jemand darf, setzt die Datenbank durch (supabase/rechte.sql); hier wird es nur eingestellt. */
(function () {
"use strict";
const {$, esc, state, isAdmin, ROLLEN, RECHTE, siteUrl, sheet, closeSheet, toast, fehlertext, bestaetigen, loadPeople, doldenLaden, doldeFinden} = KB;

const zeichen = d => `<svg class="vw-z" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const LEUTE = zeichen("M9 11a3.500 3.500 0 1 0 0-7a3.500 3.500 0 0 0 0 7zM2.500 20c0-4 2.500-6.500 6.500-6.500s6.500 2.500 6.500 6.500M16 4.500a3.500 3.500 0 0 1 0 6M18 14c2.300.800 3.500 3 3.500 6"),
  BRIEF = zeichen("M3.500 6h17v12.500h-17zM4 6.500l8 6.500 8-6.500"), ANLAGE = zeichen("M4.500 10h15v7.500a2.500 2.500 0 0 1-2.500 2.500H7a2.500 2.500 0 0 1-2.500-2.500zM3 10h18M7 10c0-3 2.200-4 5-4s5 1 5 4M12 6V3.500"),
  STILE = zeichen("M6.500 4h11l-1.200 14.500a2 2 0 0 1-2 1.500H9.700a2 2 0 0 1-2-1.500zM7 9.500h10"), PFEIL = zeichen("M9.500 5.500 16 12l-6.500 6.500"), ZURUECK = zeichen("M14.500 5.500 8 12l6.500 6.500");

let dolden = [], stile = null, biereJeStil = null, anlage = null;
const sb = () => KB.sb;
const person = id => state.people.find(p => p.id === id);
const nameVon = p => p.name || p.email || "Ohne Namen";
const kannRechte = () => state.people.some(p => "rechte_aus" in p); // fehlt die Spalte noch, bleiben die Schalter gesperrt
const aus = p => (p.rechte_aus || []).filter(r => RECHTE[r]);
const und = l => l.join(", ").replace(/, ([^,]*)$/, " und $1");
const abschnitt = (titel, inhalt) => `<section class="sec"><h3>${esc(titel)}</h3>${inhalt}</section>`;
const schalter = (titel, zusatz, an, daten, zu) => `<li><button type="button" class="schalter" role="switch" aria-checked="${an}" ${daten}${zu ? " disabled" : ""}><span class="name">${esc(titel)}${zusatz ? `<small>${esc(zusatz)}</small>` : ""}</span><i></i></button></li>`;

function dolde(p, klasse = "") {
  if (typeof Dolden === "undefined") return `<span class="avatar ${klasse}">${esc((nameVon(p)[0] || "?").toUpperCase())}</span>`;
  const ruf = nameVon(p).trim().split(/\s+/)[0];
  return `<span class="avatar mit-dolde ${klasse}" aria-hidden="true">${Dolden.dolde({...(doldeFinden(dolden, nameVon(p)) || Dolden.ausName(ruf.toLowerCase())), krug: false})}</span>`;
}
/* Eine Seite im Blatt zeigen. zurueck = [Beschriftung, Funktion] für die Unterseiten */
function seite(titel, inhalt, zurueck) {
  sheet(titel, `${zurueck ? `<button type="button" class="vw-zurueck" id="vwZurueck">${ZURUECK}${esc(zurueck[0])}</button>` : ""}<div class="vw">${inhalt}</div>`);
  if (zurueck) { $("#vwZurueck").onclick = zurueck[1]; $("#vwZurueck").focus({preventScroll: true}); }
}
const klicks = (attr, f) => $("#sheetBody").querySelectorAll(`[data-${attr}]`).forEach(b => b.onclick = () => f(b.dataset[attr], b));

/* --- Übersicht --- */
async function oeffnen() {
  if (!isAdmin()) return;
  const [, d, s, b, a] = await Promise.all([loadPeople(), sb().from("dolden").select("name, profil, geaendert").order("geaendert", {ascending: false}),
    sb().from("bierstile").select("id,name,reihenfolge").order("reihenfolge").order("name"), sb().from("biere").select("stil_id"),
    sb().from("anlagen").select("*").order("id").limit(1).maybeSingle(), doldenLaden().catch(() => {})]);
  dolden = d.data || []; stile = s.data || []; anlage = a.data || null;
  biereJeStil = new Map(); (b.data || []).forEach(x => biereJeStil.set(x.stil_id, (biereJeStil.get(x.stil_id) || 0) + 1));
  uebersicht();
}
function uebersicht() {
  const zu = state.people.filter(p => !p.rolle).length, n = state.people.length - zu;
  const zeile = (ziel, bild, titel, zusatz) => `<li><button type="button" data-ziel="${ziel}">${bild}<span class="name">${titel}<small>${esc(zusatz)}</small></span>${PFEIL}</button></li>`;
  seite("Verwaltung", `<p class="hint">Das siehst nur du als Admin.</p>
    ${abschnitt("Leute", `<ul class="vw-liste">${zeile("leute", LEUTE, "Wer darf was?", `${n} ${n === 1 ? "Zugang" : "Zugänge"}${zu ? `, ${zu} gesperrt` : ""}`)}${zeile("einladen", BRIEF, "Braumeister einladen", "Per E-Mail, mit eigenem Passwort")}</ul>`)}
    ${abschnitt("Brauerei", `<ul class="vw-liste">${zeile("stile", STILE, "Bierstile", `${stile.length} Stile zur Auswahl bei den Bieren`)}
      <li><a href="rezepte.html?anlage=1">${ANLAGE}<span class="name">Anlagenprofil<small>${esc(anlage?.sudhausausbeute != null ? `Ausbeute ${KB.fmtZahl(anlage.sudhausausbeute, 0)} %, üblich ${KB.fmtZahl(anlage.standard_menge, 0)} Liter` : "Ausbeute, Verdampfung, übliche Menge")}</small></span>${PFEIL}</a></li></ul>`)}`);
  klicks("ziel", z => ({leute, einladen, stile: stileSeite})[z]());
}

/* --- Wer darf was? --- */
function darfText(p) {
  if (!p.rolle) return "Kein Zugriff";
  if (p.rolle === "admin") return "Darf alles";
  const weg = aus(p);
  return !weg.length ? "Alle Rechte" : weg.length === Object.keys(RECHTE).length ? "Darf nur ansehen" : `Ohne ${und(weg.map(r => RECHTE[r].kurz))}`;
}
function leute() {
  const rang = p => p.rolle === "admin" ? 0 : p.rolle ? 1 : 2;
  const liste = state.people.slice().sort((a, b) => rang(a) - rang(b) || nameVon(a).localeCompare(nameVon(b), "de"));
  seite("Wer darf was?", `<ul class="vw-liste leute">${liste.map(p => `<li><button type="button" data-person="${esc(p.id)}">${dolde(p)}<span class="name">${esc(nameVon(p))}${p.id === state.profile.id ? " (du)" : ""}<small>${esc(darfText(p))}</small></span><span class="role ${p.rolle || "zu"}">${ROLLEN[p.rolle] || "Gesperrt"}</span>${PFEIL}</button></li>`).join("")}</ul>
    <p class="hint">Tippe auf eine Person, um es zu ändern. Wer neu eingeladen wird, ist erst einmal Braumeister.</p>`, ["Verwaltung", uebersicht]);
  klicks("person", personSeite);
}
function personSeite(id) {
  const p = person(id); if (!p) return leute();
  const ich = p.id === state.profile.id, name = nameVon(p), kurz = name.split(/\s+/)[0], bereit = kannRechte();
  const rollen = [["admin", "Admin"], ["braumeister", "Braumeister"], ["", "Gesperrt"]];
  seite(name, `<div class="vw-kopf">${dolde(p, "avatar-lg")}<div><b>${esc(name)}${ich ? " (du)" : ""}</b><span>${esc(p.email || "")}</span></div></div>
    ${ich ? `<p class="hint">Du bist Admin und darfst alles. Deine eigene Rolle kannst du nicht ändern, damit du dich nicht aussperrst.</p>` : `
    <div class="vw-rollen" role="group" aria-label="Rolle von ${esc(name)}">${rollen.map(([r, t]) => `<button type="button" data-rolle="${r}" aria-pressed="${(p.rolle || "") === r}">${t}</button>`).join("")}</div>
    ${p.rolle === "admin" ? `<p class="hint">${esc(kurz)} darf alles: auch löschen, einladen, Rechte vergeben und Bewertungen korrigieren.</p>`
      : !p.rolle ? `<p class="hint">${esc(kurz)} kommt nicht in den Bereich für Braumeister. Was ${esc(kurz)} eingetragen hat, bleibt erhalten.</p>`
      : `${abschnitt(`Darf ${kurz} immer`, `<p class="hint">Sude, Rezepte, Biere und Ergebnisse ansehen, auch interne, und den eigenen Namen und das Passwort ändern.</p>`)}
      ${abschnitt(`Darf ${kurz} auch`, `<ul class="vw-liste">${Object.entries(RECHTE).map(([r, x]) => schalter(x.titel, x.zusatz, !aus(p).includes(r), `data-recht="${r}"`, !bereit)).join("")}</ul>${bereit ? "" : `<p class="hint">Die Schalter gehen, sobald die Datenbank dafür vorbereitet ist (supabase/rechte.sql).</p>`}`)}
      <p class="hint">Löschen, einladen und Bewertungen korrigieren kann nur ein Admin.</p>`}`}`, ["Wer darf was?", leute]);
  klicks("rolle", r => {
    if ((p.rolle || "") === r) return;
    const los = () => aendern(p, {rolle: r || null}, "Rolle gespeichert");
    if (r === "admin") bestaetigen(`${name} zum Admin machen?`, `${kurz} kann dann alles löschen, Leute einladen und auch dir die Rechte nehmen.`, "Zum Admin machen", los, false);
    else los();
  });
  klicks("recht", r => aendern(p, {rechte_aus: aus(p).includes(r) ? aus(p).filter(x => x !== r) : [...aus(p), r]}, "Gespeichert", `[data-recht="${r}"]`));
}
async function aendern(p, neu, meldung, fokus) {
  $("#sheetBody").querySelectorAll("[data-rolle],[data-recht]").forEach(b => b.disabled = true);
  const {data, error} = await sb().from("profile").update(neu).eq("id", p.id).select("id");
  if (error || !data?.length) toast(error ? fehlertext(error) : "Das darf nur ein Admin.");
  else { Object.assign(p, neu); toast(meldung); }
  if ($("#sheet").hidden || $("#sheetTitle").textContent !== nameVon(p)) return; // inzwischen woanders
  const oben = $("#sheetBody").scrollTop; personSeite(p.id); $("#sheetBody").scrollTop = oben;
  if (fokus) $(fokus)?.focus({preventScroll: true});
}

/* --- Einladen --- */
function einladen() {
  seite("Braumeister einladen", `<form id="invForm" class="stack" novalidate>
      <p class="hint">Die Person bekommt eine E-Mail mit einem Link, legt ihr Passwort fest und ist dann Braumeister. Was sie darf, stellst du danach unter „Wer darf was?“ ein.</p>
      <label class="f" for="inv_name">Name<input id="inv_name" autocomplete="off"></label>
      <label class="f" for="inv_email">E-Mail<input id="inv_email" type="email" autocomplete="off"></label>
      <span class="err" id="invErr" role="alert"></span><span class="ok" id="invOk" role="status"></span>
      <button class="btn primary" id="doInv" type="submit" style="align-self:flex-start">Einladung schicken</button>
    </form>`, ["Verwaltung", uebersicht]);
  $("#invForm").onsubmit = async e => {
    e.preventDefault();
    const name = $("#inv_name").value.trim(), email = $("#inv_email").value.trim(), err = $("#invErr"), ok = $("#invOk"), knopf = $("#doInv");
    err.textContent = ""; ok.textContent = "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = "Bitte eine gültige E-Mail-Adresse eingeben."; return; }
    knopf.disabled = true;
    const {data, error} = await sb().functions.invoke("einladen", {body: {email, name, redirectTo: siteUrl()}});
    knopf.disabled = false;
    if (error) { let m = "Die Einladung hat nicht geklappt."; try { const j = await error.context.json(); if (j && j.fehler) m = j.fehler; } catch (_) {} err.textContent = m; return; }
    if (data && data.ok) { ok.textContent = `Einladung an ${email} ist unterwegs.`; e.target.reset(); await loadPeople(); }
  };
}

/* --- Bierstile: ergänzen und umbenennen. Gelöscht wird nicht, an den Stilen hängen Biere. --- */
function stileSeite() {
  seite("Bierstile", `<form id="stilForm" class="vw-stil neu" novalidate><label class="f" for="stilNeu">Neuer Stil<input id="stilNeu" maxlength="60" autocomplete="off"></label><button class="btn primary" type="submit">Anlegen</button></form>
    <span class="err" id="stilErr" role="alert"></span>
    <ul class="vw-liste">${stile.map(s => { const n = biereJeStil.get(s.id) || 0; return `<li><button type="button" data-stil="${s.id}"><span class="name">${esc(s.name)}<small>${n ? `${n} ${n === 1 ? "Bier" : "Biere"}` : "Noch kein Bier"}</small></span><span class="vw-tun">Umbenennen</span></button></li>`; }).join("")}</ul>`, ["Verwaltung", uebersicht]);
  const speichern = async (q, name, dann) => {
    if (!name) { $("#stilErr").textContent = "Bitte einen Namen eingeben."; return; }
    const {data, error} = await q().select("id,name,reihenfolge").single();
    if (error) { $("#stilErr").textContent = error.code === "23505" ? "Diesen Stil gibt es schon." : fehlertext(error); return; }
    dann(data); stile.sort((a, b) => a.reihenfolge - b.reihenfolge || a.name.localeCompare(b.name, "de")); stileSeite();
  };
  $("#stilForm").onsubmit = e => { e.preventDefault(); const name = $("#stilNeu").value.trim(); speichern(() => sb().from("bierstile").insert({name}), name, d => { stile.push(d); toast("Stil angelegt"); }); };
  klicks("stil", (id, b) => {
    const s = stile.find(x => String(x.id) === id), li = b.parentElement;
    li.innerHTML = `<form class="vw-stil" novalidate><label class="f">Name<input maxlength="60" autocomplete="off" value="${esc(s.name)}"></label><button class="btn primary" type="submit">Speichern</button></form>`;
    const feld = li.querySelector("input"); feld.focus(); feld.select();
    li.firstElementChild.onsubmit = e => { e.preventDefault(); const name = feld.value.trim(); if (name === s.name) return stileSeite(); speichern(() => sb().from("bierstile").update({name}).eq("id", s.id), name, d => { Object.assign(s, d); toast("Gespeichert"); }); };
  });
}

KB.verwaltung = {oeffnen};
})();
