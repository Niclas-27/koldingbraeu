/* Koldingbräu – Nasenspiel: Spielleitung (nur Braumeister): Übersicht, Spiel anlegen, Fläschchen bekleben, QR-Code und die
   Leiste zum Weiterschalten. Auch die Spielleitung bekommt keine Lösung zu sehen – sie darf ja mitraten. */
"use strict";
/* ---------- Leiste unten: ein Schritt weiter ---------- */
let leisteHtml = "";
function weiterText(x){
  const s = x.spiel, naechste = x.flaschen.find(f => f.position === s.aktuell + 1);
  return {vorbereitung: "Alles klebt, Anmeldung öffnen", offen: "Los geht’s", blind: "Aromaliste aufdecken", liste: "Auflösen",
    aufloesung: naechste && naechste.runde === s.runde ? "Nächstes Fläschchen" : "Zur Rangliste", rang: s.runde < s.runden ? "Nächste Runde" : "Flunker-Finale",
    flunkern: "Lügen mischen", waehlen: "Auflösen", flunkerende: naechste ? "Nächstes Fläschchen" : "Siegerehrung"}[s.phase];
}
function leisteZeichnen(x, neuLaden){
  const el = $("#leiste"), text = weiterText(x), zaehlt = FERTIG_ZAEHLT.includes(x.spiel.phase), fertig = x.leute.filter(l => l.fertig).length;
  el.hidden = !x.leitung || !text || (x.spiel.phase === "vorbereitung" && ansicht === "spiel");
  if(el.hidden){ leisteHtml = ""; return; }
  const letzterRang = x.spiel.phase === "rang" && x.spiel.runde >= x.spiel.runden;   // hier ist das Finale freiwillig
  const h = `${x.spiel.phase === "vorbereitung" || letzterRang || (x.spiel.phase === "offen" && ansicht === "leitung") ? "" : `<button type="button" class="ns-stand" id="standBtn"><b>${zaehlt ? `${fertig} von ${x.leute.length} fertig` : mehrzahl(x.leute.length, "Nase dabei", "Nasen dabei")}</b><small>QR-Code zeigen</small></button>`}<span class="ns-knoepfe">${letzterRang ? `<button class="btn" id="schlussBtn">Siegerehrung</button>` : ""}<button class="btn primary" id="weiterBtn">${text}</button></span>`;
  if(h !== leisteHtml) el.innerHTML = leisteHtml = h;
  if($("#standBtn")) $("#standBtn").onclick = () => qrBlatt(x);
  const schalten = async funktion => {
    el.querySelectorAll("button").forEach(b => b.disabled = true);
    const {error} = await rpc(funktion, {p_code: x.code || code, p_stand: x.spiel.stand});
    if(error) toast(fehlertext(error));
    leisteHtml = ""; await neuLaden();
  };
  if(letzterRang) $("#schlussBtn").onclick = () => bestaetigen("Ohne Flunker-Finale aufhören?", "Dann kommt gleich die Siegerehrung, und die letzten zwei Fläschchen bleiben ungelöst.", "Ja, Siegerehrung", () => schalten("nase_ohne_finale"), false);
  $("#weiterBtn").onclick = () => {
    const weiter = () => schalten("nase_weiter");
    if(zaehlt && fertig < x.leute.length) bestaetigen("Schon weiter?", `Erst ${fertig} von ${x.leute.length} sind fertig. Was noch fehlt, zählt dann null Punkte.`, "Ja, weiter", weiter, false);
    else weiter();
  };
}

/* Für Nachzügler: QR-Code aus der Leiste, auch mitten im eigenen Mitspielen */
const qrHtml = c => `<div class="ns-qr"><div class="qr">${QR.svg(spielLink(c))}</div><p class="hint">Scannen oder auf kolding.de/nasenspiel.html den Code <b class="num">${esc(c)}</b> eingeben.</p></div>`;
function qrBlatt(x){ sheet("Mitmachen", qrHtml(x.code || code) + (FERTIG_ZAEHLT.includes(x.spiel.phase) ? wartenHtml(x.leute) : "")); }

/* ---------- Übersicht ohne Parameter ---------- */
async function listeLaden(){
  stopTimer();
  let h = `<div class="vk-head"><h2>Nase des Abends</h2>
      ${KB.darf("nasenspiel") ? `<div class="top-actions"><button class="btn primary neu-knopf" id="neuBtn">+ Neues Spiel</button></div>` : ""}</div>
    ${KB.darf("nasenspiel") ? "" : `<form id="codeForm" class="vk-card" novalidate><label class="f" for="c_code">Code vom Spiel<input id="c_code" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="z. B. nase-q7x2pmz"></label><button class="btn primary" type="submit">Mitriechen</button></form>`}`;
  if(KB.darf("nasenspiel")){
    const {data, error} = await KB.sb.from("nase_spiele").select("id,titel,phase,angelegt").order("angelegt", {ascending: false});
    h += error ? `<p class="empty">${esc(fehlertext(error))}</p>` : data.length
      ? sec("Spiele", `<div class="ns-spiele">${data.map(s => `<a href="nasenspiel.html?id=${esc(s.id)}"><span><b>${esc(s.titel)}</b><small>${esc(new Date(s.angelegt).toLocaleDateString("de-DE"))}</small></span><span class="vk-status ${s.phase === "ende" ? "abgeschlossen" : s.phase === "vorbereitung" ? "vorbereitung" : "laeuft"}">${PHASEN[s.phase]}</span></a>`).join("")}</div>`)
      : `<p class="empty">Noch kein Spiel. Leg über das Plus eins an.</p>`;
  }
  main().innerHTML = h;
  if($("#codeForm")) $("#codeForm").onsubmit = e => { e.preventDefault(); const c = $("#c_code").value.trim().toLowerCase(); if(c) location.href = "nasenspiel.html?s=" + encodeURIComponent(c); };
  if($("#neuBtn")) $("#neuBtn").onclick = neuesSpiel;
}
function neuesSpiel(){
  sheet("Neues Nasenspiel", `<form id="nsForm" class="stack" novalidate>
      <label class="f" for="ns_titel">Titel<input id="ns_titel" maxlength="100" value="Nase des Abends"></label>
      <fieldset><legend>Wie lang?</legend>
        <label class="check"><input type="radio" name="lang" value="0" checked><span><b>Kurz: 8 Fläschchen</b><br><span class="hint">Eine Runde mit sechs, zwei fürs Flunker-Finale</span></span></label>
        <label class="check"><input type="radio" name="lang" value="1"><span><b>Lang: alle 12 Fläschchen</b><br><span class="hint">Zwei Runden mit je fünf, zwei fürs Flunker-Finale</span></span></label></fieldset>
      <p class="hint">Ob ihr das Finale spielt, entscheidest du nach der letzten Rangliste.</p>
      <span class="err" id="nsErr" role="alert"></span></form>`,
    `<button class="btn" id="nsAb">Abbrechen</button><button class="btn primary" id="nsOk" form="nsForm" type="submit">Anlegen</button>`);
  $("#nsAb").onclick = closeSheet;
  $("#nsForm").onsubmit = async e => { e.preventDefault(); $("#nsOk").disabled = true;
    const {data, error} = await rpc("nase_anlegen", {p_titel: $("#ns_titel").value, p_lang: $("[name=lang]:checked").value === "1"});
    if(error){ $("#nsOk").disabled = false; $("#nsErr").textContent = fehlertext(error); return; }
    location.href = "nasenspiel.html?id=" + encodeURIComponent(data.id); };
}

/* ---------- Ein Spiel leiten (?id=) ---------- */
let lt = null, leitungHtml = "";
async function leitungLaden(){
  if(!KB.darf("nasenspiel")){ stopTimer(); main().innerHTML = `<p class="empty">Das Spiel leiten nur Braumeister. Zum Mitspielen brauchst du den Code oder QR-Code.</p>`; return; }
  if(!lt){
    const {data, error} = await KB.sb.from("nase_spiele").select("id,titel,code").eq("id", spielId).maybeSingle();
    if(error || !data){ main().innerHTML = `<p class="empty">${error ? esc(fehlertext(error)) : "Dieses Nasenspiel gibt es nicht (mehr)."}</p><p class="empty"><a href="nasenspiel.html">Zur Übersicht</a></p>`; return; }
    lt = data;
  }
  const {data, error} = await rpc("nase_laden", {p_code: lt.code, p_token: null});
  if(error){ if(!leitungHtml) main().innerHTML = `<p class="empty">${esc(fehlertext(error))}</p>`; return; }
  data.code = lt.code;
  const vb = data.spiel.phase === "vorbereitung", schritt = klebeSchritt(data);
  const ph = data.spiel.phase, selbst = `<a class="btn${ph === "offen" ? "" : " primary"} akt-haupt" href="nasenspiel.html?s=${encodeURIComponent(lt.code)}">${ph === "ende" ? "Siegerehrung ansehen" : "Selbst mitriechen"}</a>`;
  const zeile = KB.aktionenZeile(["nasenspiel.html", "Alle Spiele"], data.spiel.titel, [
    !vb && ph !== "ende" && {id: "linkBtn", zeichen: "text", titel: "Link verschicken", tun: linkTeilen},
    isAdmin() && {id: "wegBtn", zeichen: "loeschen", titel: "Spiel löschen", gefahr: true, tun: spielLoeschen}]);
  // Je Phase nur, was gerade dran ist (wie beim Leiten einer Verkostung)
  const h = `${zeile}
    <div class="vk-head"><div><p class="kicker">Nasenspiel leiten</p><h2>${esc(data.spiel.titel)}</h2></div><span class="vk-status ${vb ? "vorbereitung" : ph === "ende" ? "abgeschlossen" : "laeuft"}">${PHASEN[ph]}</span></div>
    ${vb ? klebenHtml(data, schritt)
      : ph === "offen" ? `<div class="vk-grid"><div class="vk-card">${qrHtml(lt.code)}</div><div class="vk-card"><h3>${mehrzahl(data.leute.length, "Nase", "Nasen")} dabei</h3>${data.leute.length ? leuteHtml(data.leute) : `<p class="hint">Noch niemand. Zeig den QR-Code herum.</p>`}${selbst}</div></div>`
      : `<div class="ns-laeuft">${selbst}${FERTIG_ZAEHLT.includes(ph) ? wartenHtml(data.leute) : sec(rangTitel(data.leute), rankeHtml(data.leute, false))}</div>`}`;
  if(h !== leitungHtml){ main().innerHTML = leitungHtml = h; leitungVerdrahten(data, schritt); }
  leisteZeichnen(data, leitungLaden);
  if(vb && schritt <= data.flaschen.length) $("#leiste").hidden = true;   // erst weiter, wenn alles klebt
  if(data.spiel.phase === "ende" || vb) stopTimer(); else if(!timer) startTimer(leitungLaden);
}
const klebeKey = () => "kb_nase_klebt_" + spielId;
const klebeSchritt = x => Math.min(x.flaschen.length + 1, Math.max(1, +(lsGet(klebeKey()) || 1)));
function klebenHtml(x, n){
  const f = x.flaschen[n - 1], gesamt = x.flaschen.length;
  return `<div class="vk-card ns-kleben"><h3>${f ? `Kleb das ${f.buchstabe} auf diese Flasche` : "Alle Fläschchen beklebt"}</h3>
      ${f ? `<div class="ns-klebefeld">${Nasen.flasche(f.buchstabe)}<output id="klebeNr" aria-live="polite">?</output><button type="button" class="btn" id="haltBtn">Gedrückt halten: Nummer zeigen</button></div>
        <p class="hint">Der Buchstabe soll Nummer und Namen auf dem Fläschchen verdecken.</p>` : `<p class="hint">Fläschchen mischen und bereitstellen. Danach unten die Anmeldung öffnen, ab dann verrät die App nichts mehr.</p>`}
      <div class="ns-schritte" role="img" aria-label="${n - 1} von ${gesamt} beklebt">${x.flaschen.map((_, i) => `<i class="${i < n - 1 ? "an" : i === n - 1 ? "jetzt" : ""}"></i>`).join("")}</div>
      <div class="top-actions">${n > 1 ? `<button class="btn ghost" id="klebZurueck">Zurück</button>` : ""}${f ? `<button class="btn primary" id="klebWeiter">Klebt, weiter</button>` : ""}</div></div>
    <div class="vk-card"><h3>Du willst selbst mitraten?</h3><p>Dann gib das Handy jetzt jemand anderem zum Kleben und schau weg. Wer klebt, kennt die Lösung und sollte nicht mitraten.</p></div>`;
}
function leitungVerdrahten(x, n){
  const setze = k => { lsSet(klebeKey(), String(k)); leitungLaden(); };
  if($("#klebWeiter")) $("#klebWeiter").onclick = () => setze(n + 1);
  if($("#klebZurueck")) $("#klebZurueck").onclick = () => setze(n - 1);
  const halt = $("#haltBtn");
  if(halt){
    let haelt = false; const aus = $("#klebeNr");
    const an = async () => { if(haelt) return; haelt = true; aus.textContent = "…";
      const {data, error} = await rpc("nase_kleben", {p_spiel: spielId, p_position: n});
      if(error){ toast(fehlertext(error)); ab(); return; }
      if(haelt) aus.textContent = "Nr. " + data.nr; };
    const ab = () => { haelt = false; aus.textContent = "?"; };
    halt.onpointerdown = e => { halt.setPointerCapture?.(e.pointerId); an(); };
    halt.onpointerup = halt.onpointercancel = halt.onblur = ab;
    halt.oncontextmenu = e => e.preventDefault();
    halt.onkeydown = e => { if((e.key === " " || e.key === "Enter") && !e.repeat){ e.preventDefault(); an(); } };
    halt.onkeyup = e => { if(e.key === " " || e.key === "Enter") ab(); };
  }
}
async function linkTeilen(){
  const url = spielLink(lt.code);
  if(navigator.share){ try{ await navigator.share({title: lt.titel, url}); return; }catch(e){ if(e && e.name === "AbortError") return; } }
  try{ await navigator.clipboard.writeText(url); toast("Link kopiert"); }catch(_){ toast(url); }
}
function spielLoeschen(){
  bestaetigen("Nasenspiel löschen?", "Alle Tipps, Sätze und Punkte dieses Spiels sind dann weg.", "Ja, löschen", async () => {
    const {error} = await KB.sb.from("nase_spiele").delete().eq("id", spielId);
    if(error){ toast(fehlertext(error)); return; } location.href = "nasenspiel.html"; });
}
