/* Koldingbräu – Verkostungen: Hopfendolden der Gäste – wiederfinden, auswählen, Tisch (schema/21_dolden.sql).
   Dolden sind Zugabe: Klappt hier etwas nicht, läuft die Verkostung ohne sie weiter. */
"use strict";
let tisch = null;                                  // Antwort von vk_tisch; null = keine Dolden verfügbar
let tischGesehen = 0;                              // so viele saßen beim letzten Zeichnen schon da (Neue hüpfen)
const doldeRpc = async (name, werte) => { try{ return await sb.rpc(name, {p_code: code, ...werte}); }catch(e){ return {data: null, error: e}; } };

async function tischLaden(){
  const g = gast(), {data, error} = await doldeRpc("vk_tisch", {p_token: g ? g.token : null});
  tisch = error || !Array.isArray(data) ? null : data;
}
const gleicherName = (a, b) => (a||"").trim().toLowerCase() === (b||"").trim().toLowerCase();

/* Alle am Tisch. Namen liefert die Datenbank nur an Teilnehmer. Wer alle Biere bewertet hat, bekommt einen Krug. */
function tischHtml(){
  if(!tisch || !tisch.length) return "";
  return `<div class="dolden-tisch" role="list">${tisch.map(l => `<span class="dt-platz${l.ich ? " ich" : ""}" role="listitem">${Dolden.dolde({...l.profil, krug: !!(l.fertig || (l.profil && l.profil.krug))})}<span class="dt-name">${
    l.name ? esc(l.ich ? "Du" : l.name) : `<span class="vh">Gast</span>`}${l.fertig ? `<span class="vh">, alles bewertet</span>` : ""}</span></span>`).join("")}</div>`;
}
function tischBewegen(){
  const p = [...main().querySelectorAll(".dt-platz")];
  if(tischGesehen) p.slice(tischGesehen).forEach(e => e.classList.add("neu"));
  tischGesehen = p.length;
}
const meinPlatz = () => (tisch || []).find(l => l.ich);

/* Direkt nach dem Beitreten: dasselbe Handy setzt seine Dolde ohne Nachfrage hin, sonst „Bist du das?“ oder gewürfelt */
async function doldeMitbringen(name){
  if(!tisch) return;
  const bekannt = Dolden.gemerkt();
  if(bekannt && gleicherName(bekannt.name, name)){ await doldeSetzen({p_schluessel: bekannt.token, p_profil: bekannt.profil}); return; }
  const {data, error} = await doldeRpc("vk_dolde_suchen", {p_token: gast().token});
  if(error) return;
  if(data && data.length) doldeAuswahl(data); else doldeNeu();
}
async function doldeSetzen(werte){
  const {data, error} = await doldeRpc("vk_dolde_setzen", {p_token: gast().token, ...werte});
  if(error) return fehlertext(error);
  Dolden.merken({token: data.token, name: gast().name || data.name, profil: data.profil});
}
function doldeAuswahl(liste){
  sheet("Bist du das?", `<p class="hint">Tippe deine Dolde an, dann sitzt sie wieder mit am Tisch.</p><div class="dolden-wahl">${liste.map(d =>
    `<button type="button" data-dolde="${esc(d.id)}"${d.besetzt ? " disabled" : ""}>${Dolden.dolde(d.profil)}<b>${esc(d.name)}</b>${d.besetzt ? "<small>sitzt schon am Tisch</small>" : ""}</button>`).join("")}</div><span class="err" id="dwErr"></span>`,
    `<button type="button" class="btn" id="dwNeu">Nein, ich bin neu</button>`);
  $("#dwNeu").onclick = doldeNeu;
  $("#sheetBody").querySelectorAll("[data-dolde]").forEach(b => b.onclick = async () => {
    b.disabled = true;
    const fehler = await doldeSetzen({p_dolde: b.dataset.dolde});
    if(fehler){ if(b.isConnected) $("#dwErr").textContent = fehler; return; }
    closeSheet(true); gastLaden();
  });
}
const doldeSpeichern = async profil => { const fehler = await doldeSetzen({p_profil: profil}); if(!fehler) gastLaden(); return fehler; };
function doldeNeu(){
  Dolden.baukasten({titel: "Deine Hopfendolde", text: "Frisch gewürfelt. Nimm sie so oder bau sie um, ändern geht jederzeit.", profil: Dolden.wuerfeln(), knopf: "Passt!", speichern: doldeSpeichern});
}
function doldeAendern(){
  const ich = meinPlatz();
  if(!ich || !ich.profil){ doldeNeu(); return; }
  Dolden.baukasten({titel: "Deine Hopfendolde", profil: ich.profil, speichern: doldeSpeichern});
}
