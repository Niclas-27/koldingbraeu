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

/* Gruppenbild: alle stehen auf einem Brett, bei vielen in mehreren Reihen auf Lücke (seit 29.12.2026). Vorn stehen die
   meisten, jede Reihe dahinter hat eine Dolde weniger. Die Breite rechnet CSS (--n Plätze zu höchstens --platz). */
const gruppeProfil = (l, i) => l.profil || Dolden.ausName(l.name || "Gast " + i);
function gruppeHtml(leute, {namen = false} = {}){
  const n = leute.length, reihen = n <= 6 ? 1 : n <= 15 ? 2 : n <= 33 ? 3 : 4, hoehe = [n > 4 ? 56 : 66, 58, 47, 40][reihen - 1];
  const vorn = Math.ceil((n + reihen * (reihen - 1) / 2) / reihen), stufe = Math.round(hoehe * .56), plaetze = [];
  // die eigene Dolde zuerst, sie steht vorn in der Mitte
  const rest = leute.map((l, i) => ({l, i})).sort((a, b) => !!b.l.ich - !!a.l.ich);
  let versatz = vorn % 2 ? 0 : .5;
  for(let r = 0; r < reihen; r++, versatz = .5 - versatz)
    rest.splice(0, vorn - r).forEach((x, i) => plaetze.push({...x, r, x: (i % 2 ? -(i + 1) / 2 : i / 2) + versatz}));
  const x = plaetze.map(p => p.x), links = Math.min(...x), breite = Math.max(...x) - links + 1;
  const platz = p => `<span class="dt-platz${p.l.ich ? " ich" : ""}" data-i="${p.i}" style="--x:${p.x - links - (breite - 1) / 2};bottom:${p.r * stufe}px;z-index:${reihen - p.r}">${
    Dolden.dolde({...gruppeProfil(p.l, p.i), krug: reihen === 1 && !!(p.l.fertig || (p.l.profil && p.l.profil.krug))})}</span>`;
  return `<span class="dt-gruppe" style="--n:${breite};--platz:${Math.round(hoehe * 1.02)}px;--h:${hoehe}px"><span class="dt-bild" style="height:${hoehe + stufe * (reihen - 1)}px">${plaetze.map(platz).join("")}</span><span class="dt-brett"></span>${
    namen ? `<span class="dt-namen">${plaetze.slice().sort((a, b) => a.x - b.x).map(p => `<span>${esc(p.l.ich ? "Du" : p.l.name)}</span>`).join("")}</span>` : ""}</span>`;
}
/* „Du, Anna, Ben und 9 weitere“ */
function gruppeSatz(leute){
  const namen = leute.slice().sort((a, b) => !!b.ich - !!a.ich).map(l => esc(l.ich ? "Du" : l.name)), n = namen.length;
  return namen.slice(0, 3).join(", ") + ` und <span class="dt-mehr">${n - 3} weitere</span>`;
}
/* Alle einzeln mit Namen, nach dem Antippen des Gruppenbilds */
function gruppeListe(titel, leute){
  sheet(`${titel} · ${leute.length}`, `<ul class="dt-liste">${leute.map((l, i) => `<li>${Dolden.dolde({...gruppeProfil(l, i), krug: !!l.fertig})}<b>${esc(l.ich ? "Du" : l.name)}</b>${l.fertig ? "<small>alles bewertet</small>" : ""}</li>`).join("")}</ul>`);
}

/* Alle am Tisch. Namen liefert die Datenbank nur an Teilnehmer; ohne Namen gibt es auch nichts zum Antippen.
   Bis sechs Leute hält einen Krug, wer alle Biere bewertet hat, danach steht die Zahl darunter. */
function tischHtml(){
  if(!tisch || !tisch.length) return "";
  const n = tisch.length, fertig = tisch.filter(l => l.fertig).length;
  if(!tisch.every(l => l.name)) return `<div class="dolden-tisch" role="img" aria-label="${n === 1 ? "Eine Person sitzt" : n + " Leute sitzen"} schon am Tisch">${gruppeHtml(tisch)}</div>`;
  return `<button type="button" class="dolden-tisch" id="tischBtn" aria-label="Am Tisch: ${n} ${n === 1 ? "Person" : "Leute"}, ${fertig} mit allem fertig. Alle mit Namen ansehen">${gruppeHtml(tisch, {namen: n <= 6})}${
    n > 6 ? `<span class="dt-satz">${gruppeSatz(tisch)}${fertig ? `<br>${fertig} von ${n} ${fertig === 1 ? "hat" : "haben"} schon alles bewertet` : ""}</span>` : ""}</button>`;
}
function tischBewegen(){
  const p = [...main().querySelectorAll(".dt-platz")];
  if(tischGesehen) p.filter(e => +e.dataset.i >= tischGesehen).forEach(e => e.classList.add("neu"));
  tischGesehen = p.length;
  const b = $("#tischBtn"); if(b) b.onclick = () => gruppeListe("Am Tisch", tisch);
}

/* Ergebnisseite: die Runde des Abends (vk_runde, schema/22). null = nicht verfügbar oder niemand hatte eine Dolde;
   dann bleibt es bei den Namen. */
let runde = null;
async function rundeLaden(id){
  try{ const {data, error} = await sb.rpc("vk_runde", {p_id: id});
    runde = !error && Array.isArray(data) && data.some(l => l.profil) ? data : null; }catch(_){ runde = null; }
}
/* Kleine Dolde neben „von Anna“ an den Fotos. Nur, wenn der Name in der Runde eindeutig ist. */
function doldeAmFoto(f){
  const da = (runde || tisch || []).filter(l => l.name && (f.mein && l.ich || gleicherName(l.name, f.von)));
  return da.length === 1 ? Dolden.dolde({...gruppeProfil(da[0]), krug: false}) : "";
}
const meinPlatz = () => (tisch || []).find(l => l.ich);

/* Willkommenskarte am unteren Rand (seit 29.12.2026): die eigene Dolde macht zweimal eine Geste, dann geht die Karte von
   selbst. Sie kommt erst, wenn feststeht, welche Dolde es ist, also nach „Bist du das?“ oder dem Baukasten. */
const WILLKOMMEN_ZUEGE = ["prosten", "huepfen", "zwinkern", "schaum"];
function willkommen(name, wieder){
  document.querySelector(".willkommen")?.remove();
  const g = Dolden.gemerkt(), eigene = g && gleicherName(g.name, name);
  const zug = WILLKOMMEN_ZUEGE[Math.floor(Math.random() * WILLKOMMEN_ZUEGE.length)];
  const k = document.createElement("div"); k.className = "willkommen"; k.setAttribute("role", "status");
  document.body.appendChild(k);
  k.innerHTML = `${Dolden.dolde(eigene ? g.profil : Dolden.ausName(name), zug)}<span><b>Willkommen, ${esc(name)}!</b><small>${
    !eigene ? "Schön, dass du dabei bist." : wieder ? "Deine Dolde hat dir den Platz freigehalten." : "Du sitzt jetzt mit am Tisch."}</small></span>`;
  const weg = () => { clearTimeout(uhr); k.classList.add("geht"); setTimeout(() => k.remove(), 300); };
  const uhr = setTimeout(weg, 6600);
  k.onclick = weg;
}

/* Direkt nach dem Beitreten: dasselbe Handy setzt seine Dolde ohne Nachfrage hin, sonst „Bist du das?“ oder gewürfelt */
async function doldeMitbringen(name){
  if(!tisch){ toast("Willkommen, " + name + "!"); return; }
  // Angemeldet mit eigener Dolde: die des Kontos sitzt ohne Nachfrage am Tisch, auf jedem Gerät
  const p = KB.state.profile;
  if(KB.isBM() && p.dolde_id && KB.rufname(p.name) === KB.rufname(name)){
    const {data} = await sb.rpc("konto_dolde");
    if(data && data.eigene && !await doldeSetzen({p_schluessel: data.eigene.token})){ willkommen(name, true); return; }
  }
  const bekannt = Dolden.gemerkt();
  if(bekannt && gleicherName(bekannt.name, name)){ await doldeSetzen({p_schluessel: bekannt.token, p_profil: bekannt.profil}); willkommen(name, true); return; }
  const {data, error} = await doldeRpc("vk_dolde_suchen", {p_token: gast().token});
  if(error){ willkommen(name); return; }
  if(data && data.length) doldeAuswahl(data, name); else doldeNeu(() => willkommen(name));
}
async function doldeSetzen(werte){
  const {data, error} = await doldeRpc("vk_dolde_setzen", {p_token: gast().token, ...werte});
  if(error) return fehlertext(error);
  Dolden.merken({token: data.token, name: gast().name || data.name, profil: data.profil});
}
function doldeAuswahl(liste, name){
  let gewaehlt = false;
  sheet("Bist du das?", `<p class="hint">Tippe deine Dolde an, dann sitzt sie wieder mit am Tisch.</p><div class="dolden-wahl">${liste.map(d =>
    `<button type="button" data-dolde="${esc(d.id)}"${d.besetzt ? " disabled" : ""}>${Dolden.dolde(d.profil)}<b>${esc(d.name)}</b>${d.besetzt ? "<small>sitzt schon am Tisch</small>" : ""}</button>`).join("")}</div><span class="err" id="dwErr"></span>`,
    `<button type="button" class="btn" id="dwNeu">Nein, ich bin neu</button>`, {onClose: () => willkommen(name, gewaehlt)});
  $("#dwNeu").onclick = () => doldeNeu(() => willkommen(name));
  $("#sheetBody").querySelectorAll("[data-dolde]").forEach(b => b.onclick = async () => {
    b.disabled = true;
    const fehler = await doldeSetzen({p_dolde: b.dataset.dolde});
    if(fehler){ if(b.isConnected) $("#dwErr").textContent = fehler; return; }
    gewaehlt = true; closeSheet(true); gastLaden();
  });
}
const doldeSpeichern = async profil => { const fehler = await doldeSetzen({p_profil: profil}); if(!fehler){ gastLaden(); KB.avatarNeu(); } return fehler; };
function doldeNeu(zu){
  Dolden.baukasten({titel: "Deine Hopfendolde", text: "Frisch gewürfelt. Nimm sie so oder bau sie um, ändern geht jederzeit.", profil: Dolden.wuerfeln(), knopf: "Passt!", speichern: doldeSpeichern, zu});
}
function doldeAendern(){
  const ich = meinPlatz();
  if(!ich || !ich.profil){ doldeNeu(); return; }
  Dolden.baukasten({titel: "Deine Hopfendolde", profil: ich.profil, speichern: doldeSpeichern});
}
