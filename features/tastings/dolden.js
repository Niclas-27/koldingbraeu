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
/* Alle einzeln mit Namen, nach dem Antippen des Gruppenbilds. antippen(i) macht aus allen anderen Leuten Knöpfe. */
function gruppeListe(titel, leute, antippen){
  const person = (l, i) => `${Dolden.dolde({...gruppeProfil(l, i), krug: !!l.fertig})}<b>${esc(l.ich ? "Du" : l.name)}</b>${l.fertig ? "<small>alles bewertet</small>" : ""}`;
  sheet(`${titel} · ${leute.length}`, `<ul class="dt-liste">${leute.map((l, i) => `<li>${antippen && !l.ich ? `<button type="button" data-i="${i}">${person(l, i)}</button>` : person(l, i)}</li>`).join("")}</ul>`);
  if(antippen) $("#sheetBody").querySelectorAll(".dt-liste button").forEach(b => b.onclick = () => antippen(+b.dataset.i));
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
/* Alle mit Namen; hier ändert man auch die eigene Dolde */
function gastTischListe(){
  gruppeListe("Am Tisch", tisch, j => { closeSheet(true); zuprosten(j); });
  if(!meinPlatz()) return;
  $("#sheetFoot").innerHTML = `<button type="button" class="btn" id="doldeBtn">${meinPlatz().profil ? "Meinen Avatar ändern" : "Avatar aussuchen"}</button>`;
  $("#doldeBtn").onclick = doldeAendern;
}
function tischBewegen(){
  const p = [...main().querySelectorAll(".dt-platz")];
  if(tischGesehen) p.filter(e => +e.dataset.i >= tischGesehen).forEach(e => e.classList.add("neu"));
  tischGesehen = p.length;
  const b = $("#tischBtn");
  // Eine fremde Dolde antippen stößt mit ihr an (Easteregg), alles andere öffnet die Liste
  if(b) b.onclick = e => {
    const i = e.target.closest(".dt-platz")?.dataset.i;
    if(i != null && tisch[i] && !tisch[i].ich) zuprosten(+i); else gastTischListe();
  };
  if(b && meinPlatz()) prostVerbinden();
}

/* Zuprosten (Easteregg, seit 01.01.2027): Dolde am Tisch antippen, auf beiden Handys klirren die Krüge. Läuft als
   flüchtige Nachricht über Supabase Realtime (Broadcast), nichts davon wird gespeichert. Verschickt werden nur eine
   Zufallskennung und die zwei Plätze in der Reihenfolge von vk_tisch; die Namen setzt jedes Handy selbst ein.
   Seit 02.01.2027 mit Quittung: iPhones legen die Verbindung im Hintergrund still, und sie kam danach nicht von selbst
   wieder. Darum verbindet sich die Seite beim Zurückkehren neu, und ein Prost geht so lange raus, bis es ankommt.
   iPhones holen Tabs auch mal mit altem Code aus dem Speicher. Der kennt nur „prost“, schickt keine Kennung und quittiert
   nicht. Darum heißt nur der erste Versuch „prost“ (sonst zeigte er jede Wiederholung an), alle weiteren „nochmal“. */
const PROST_NOCHMAL = 3000, PROST_GEDULD = 120000;  // so oft und so lange wiederholen, bis das andere Handy quittiert
const PROST_RUHE = 15000;                           // ohne Kennung: höchstens so oft vom selben Gast
let prostKanal = null, prostSeit = 0, prostOffen = [];   // prostOffen: wartet, bis Blatt oder Karte zu ist
const prostUnterwegs = new Map(), prostGesehen = new Set(), prostOhneKennung = new Map();
function prostVerbinden(){
  if(prostKanal) return;
  prostNeuVerbinden();
  new MutationObserver(prostZeigen).observe($("#sheet"), {attributes: true, attributeFilter: ["hidden"]});
  const wieder = () => { if(document.visibilityState === "visible" && Date.now() - prostSeit > 1000) prostNeuVerbinden(); };
  document.addEventListener("visibilitychange", wieder);
  addEventListener("pageshow", wieder); addEventListener("online", wieder);
  setInterval(() => { if(prostKanal.state !== "joined" && Date.now() - prostSeit > 10000) wieder(); }, 5000);
}
/* Immer ganz von vorn. Eine tote Verbindung hält supabase-js sonst bis zu einer Minute für lebendig. */
function prostNeuVerbinden(){
  prostSeit = Date.now();
  try{
    const rt = sb.realtime;
    if(rt && prostKanal){ rt.disconnect(); prostKanal.unsubscribe?.(); Object.assign(rt, {channels: [], sendBuffer: [], pendingHeartbeatRef: null}); }
    if(rt) rt.heartbeatIntervalMs = 10000;
    const k = prostKanal = sb.channel("tisch-" + code);
    k.on("broadcast", {event: "prost"}, n => prostEmpfangen(n.payload))
      .on("broadcast", {event: "nochmal"}, n => prostEmpfangen(n.payload))
      .on("broadcast", {event: "quittung"}, n => prostQuittiert(n.payload))
      .subscribe(s => { if(s === "SUBSCRIBED" && k === prostKanal) prostUnterwegs.forEach(p => p.senden()); });
  }catch(_){ prostKanal = prostKanal || {send(){}}; }
}
function prostSenden(event, payload){
  try{ Promise.resolve(prostKanal.send({type: "broadcast", event, payload})).catch(() => {}); }catch(_){}
}
function zuprosten(i){
  const an = tisch && tisch[i], von = (tisch || []).findIndex(l => l.ich);
  if(!an || von < 0 || document.querySelector(`.prost[data-an="${i}"]`)) return;   // Doppeltipp; Zurückprosten geht sofort
  const id = Math.random().toString(36).slice(2), bis = Date.now() + PROST_GEDULD, senden = (event = "nochmal") => prostSenden(event, {id, von, an: i});
  prostVerbinden(); senden("prost");
  const uhr = setInterval(() => { if(Date.now() > bis) fertig(); else if(document.visibilityState === "visible") senden(); }, PROST_NOCHMAL);
  const fertig = () => { clearInterval(uhr); prostUnterwegs.delete(id); };
  const karte = prostKarte(an, i, `Prost, ${esc(an.name)}!`, "Ist unterwegs …"); karte.dataset.an = i;
  // Keine Quittung: Handy gesperrt, Seite zu oder ein alter Platz, an dem niemand mehr sitzt
  setTimeout(() => { if(prostUnterwegs.has(id)) karte.querySelector("small").textContent = `Kommt an, sobald ${an.name} die Seite offen hat.`; }, PROST_NOCHMAL);
  prostUnterwegs.set(id, {senden, angekommen(){ fertig(); karte.querySelector("small").textContent = "Ihr habt angestoßen."; }});
}
const prostQuittiert = n => prostUnterwegs.get(n?.id)?.angekommen();
async function prostEmpfangen(n){
  if(!n || !Number.isInteger(n.von) || !Number.isInteger(n.an)) return;
  if(document.visibilityState !== "visible") return;         // keine Quittung, dann kommt es gleich noch einmal
  if(!tisch?.[n.von] || !tisch[n.an]) await tischLaden();    // gerade erst dazugekommen
  if(!tisch?.[n.an]?.ich || !tisch[n.von]?.name || n.von === n.an) return;
  if(typeof n.id === "string"){
    prostSenden("quittung", {id: n.id});
    if(prostGesehen.has(n.id)) return;
    prostGesehen.add(n.id);
  }else{                                                     // von einer Seite mit altem Code
    if(Date.now() - (prostOhneKennung.get(n.von) ?? -PROST_RUHE) < PROST_RUHE) return;
    prostOhneKennung.set(n.von, Date.now());
  }
  if(!prostOffen.includes(n.von)) prostOffen.push(n.von);    // höchstens eines je Gast in der Schlange
  prostZeigen();
}
function prostZeigen(){
  if(!prostOffen.length || !$("#sheet").hidden || document.querySelector(".willkommen")) return;
  const i = prostOffen.shift(), l = tisch?.[i];
  if(l?.name) prostKarte(l, i, `Prost von ${esc(l.name)}!`, "Zurückprosten? Tipp den Avatar am Tisch an."); else prostZeigen();
}
function prostKarte(l, i, titel, text){
  const ich = meinPlatz(), krug = p => Dolden.dolde({...p, krug: true}, "prosten");
  return karteUnten(`<span class="prost-bild">${krug(gruppeProfil(ich))}${krug(gruppeProfil(l, i))}</span><span><b>${titel}</b><small>${text}</small></span>`, "prost").k;
}

/* Ergebnisseite: die Runde des Abends (vk_runde, schema/22). null = nicht verfügbar oder niemand hatte eine Dolde;
   dann bleibt es bei den Namen. */
let runde = null;
async function rundeLaden(id){
  try{ const {data, error} = await sb.rpc("vk_runde", {p_id: id});
    runde = !error && Array.isArray(data) && data.some(l => l.profil) ? data : null; }catch(_){ runde = null; }
}
/* Dolde an der Ecke der Fotos, neben „von Anna“. Nur, wenn der Name in der Runde eindeutig ist. */
function doldeAmFoto(f){
  const da = (runde || tisch || []).filter(l => l.name && (f.mein && l.ich || gleicherName(l.name, f.von)));
  return da.length === 1 ? Dolden.dolde({...gruppeProfil(da[0]), krug: false}) : "";
}
const meinPlatz = () => (tisch || []).find(l => l.ich);

/* Willkommenskarte am unteren Rand (seit 29.12.2026): die eigene Dolde macht zweimal eine Geste, dann geht die Karte von
   selbst. Sie kommt erst, wenn feststeht, welche Dolde es ist, also auch erst nach „Bist du das?“. */
const WILLKOMMEN_ZUEGE = ["prosten", "huepfen", "zwinkern", "schaum"];
function willkommen(name, wieder){
  const g = Dolden.gemerkt(), eigene = g && gleicherName(g.name, name);
  const zug = WILLKOMMEN_ZUEGE[Math.floor(Math.random() * WILLKOMMEN_ZUEGE.length)];
  karteUnten(`${Dolden.dolde(eigene ? g.profil : Dolden.ausName(name), zug)}<span><b>Willkommen, ${esc(name)}!</b><small>${
    !eigene ? "Schön, dass du dabei bist." : wieder ? "Dein Avatar hat dir den Platz freigehalten." : "Das ist dein Avatar. Er sitzt schon mit am Tisch."}</small></span>`);
}
/* Die Karte selbst, auch fürs Zuprosten: geht von allein oder beim Antippen, danach kommt das nächste wartende „Prost“. */
function karteUnten(html, klasse = "", bleibt){
  document.querySelector(".willkommen")?.remove();
  const k = document.createElement("div"); k.className = "willkommen " + klasse; k.setAttribute("role", "status");
  document.body.appendChild(k); k.innerHTML = html;
  const weg = () => { clearTimeout(uhr); k.classList.add("geht"); setTimeout(() => { k.remove(); prostZeigen(); }, 300); };
  const uhr = bleibt ? 0 : setTimeout(weg, 6600);
  if(!bleibt) k.onclick = weg;
  return {k, weg};
}
/* Frisch gewürfelt (seit 02.01.2027): Die Karte von unten zeigt den neuen Avatar einmal groß und erklärt, was man damit machen
   kann. Neu würfeln geht nur hier, sonst könnte ein Tipp später einen selbst gestalteten überschreiben. Sie bleibt bis „Passt“. */
const WK_ZEICHEN = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const WUERFEL = WK_ZEICHEN('<rect x="4" y="4" width="16" height="16" rx="3.500"/><g fill="currentColor" stroke="none"><circle cx="8.500" cy="8.500" r="1.400"/><circle cx="15.500" cy="8.500" r="1.400"/><circle cx="12" cy="12" r="1.400"/><circle cx="8.500" cy="15.500" r="1.400"/><circle cx="15.500" cy="15.500" r="1.400"/></g>'),
  STIFT = WK_ZEICHEN('<path d="M4 20l1-4.500L16.500 4a2 2 0 0 1 3 0l.500.500a2 2 0 0 1 0 3L8.500 19zM14.500 6l3.500 3.500"/>');
function willkommenNeu(name){
  const bild = zug => Dolden.dolde({...Dolden.gemerkt().profil, krug: false}, zug);
  const {k, weg} = karteUnten(`<div class="wk-blatt">${bild("huepfen")}<h3 id="wkTitel">Willkommen, ${esc(name)}!</h3><p>Das ist dein Avatar. Gefällt er dir nicht? Würfle einen neuen oder gestalte ihn selbst.</p>
    <div class="wk-knoepfe"><button type="button" class="btn" id="doldeWurf">${WUERFEL}Neu würfeln</button><button type="button" class="btn" id="doldeAnpassen">${STIFT}Gestalten</button></div><button type="button" class="btn primary" id="doldePasst">Passt, los geht’s</button></div>`, "wk-neu", true);
  k.setAttribute("role", "dialog"); k.setAttribute("aria-modal", "true"); k.setAttribute("aria-labelledby", "wkTitel");
  k.onclick = e => { if(e.target === k) weg(); };
  k.onkeydown = e => { if(e.key === "Escape") weg(); };
  k.querySelector("#doldePasst").onclick = weg; k.querySelector("#doldePasst").focus({preventScroll: true});
  k.querySelector("#doldeAnpassen").onclick = () => { k.remove(); Dolden.baukasten({profil: Dolden.gemerkt().profil, speichern: doldeSpeichern}); };
  const wurf = k.querySelector("#doldeWurf");
  wurf.onclick = async () => {
    wurf.disabled = true;
    const fehler = await doldeWuerfeln();
    wurf.disabled = false;
    if(fehler){ toast(fehler); return; }
    k.querySelector(".dolde").outerHTML = bild("huepfen");
    gastLaden();
  };
}

/* Direkt nach dem Beitreten: dasselbe Handy setzt seine Dolde ohne Nachfrage hin, sonst „Bist du das?“ oder gewürfelt.
   Gewürfelt wird ohne Zwischenschritt (seit 01.01.2027): Niemand muss bauen, neu würfeln und anpassen geht in der Willkommenskarte. */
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
  if(data && data.length) doldeAuswahl(data, name); else if(await doldeWuerfeln()) willkommen(name); else willkommenNeu(name);
}
async function doldeSetzen(werte){
  const {data, error} = await doldeRpc("vk_dolde_setzen", {p_token: gast().token, ...werte});
  if(error) return fehlertext(error);
  Dolden.merken({token: data.token, name: gast().name || data.name, profil: data.profil});
}
const doldeWuerfeln = () => doldeSetzen({p_profil: Dolden.wuerfeln()});
function doldeAuswahl(liste, name){
  let gewaehlt = false, neu = false;
  sheet("Bist du das?", `<p class="hint">Tippe deinen Avatar an, dann sitzt er wieder mit am Tisch.</p><div class="dolden-wahl">${liste.map(d =>
    `<button type="button" data-dolde="${esc(d.id)}"${d.besetzt ? " disabled" : ""}>${Dolden.dolde(d.profil)}<b>${esc(d.name)}</b>${d.besetzt ? "<small>sitzt schon am Tisch</small>" : ""}</button>`).join("")}</div><span class="err" id="dwErr"></span>`,
    `<button type="button" class="btn" id="dwNeu">Nein, ich bin neu</button>`, {onClose: () => neu ? willkommenNeu(name) : willkommen(name, gewaehlt)});
  $("#dwNeu").onclick = async () => {
    $("#dwNeu").disabled = true;
    const fehler = await doldeWuerfeln();
    if(fehler){ if($("#dwNeu")){ $("#dwNeu").disabled = false; $("#dwErr").textContent = fehler; } return; }
    neu = true; closeSheet(true); gastLaden();
  };
  $("#sheetBody").querySelectorAll("[data-dolde]").forEach(b => b.onclick = async () => {
    b.disabled = true;
    const fehler = await doldeSetzen({p_dolde: b.dataset.dolde});
    if(fehler){ if(b.isConnected) $("#dwErr").textContent = fehler; return; }
    gewaehlt = true; closeSheet(true); gastLaden();
  });
}
const doldeSpeichern = async profil => { const fehler = await doldeSetzen({p_profil: profil}); if(!fehler){ gastLaden(); KB.avatarNeu(); } return fehler; };
function doldeAendern(){
  Dolden.baukasten({profil: meinPlatz()?.profil || Dolden.wuerfeln(), speichern: doldeSpeichern});
}
