/* Koldingbräu – Verkostungen: gemeinsame Bausteine (Konstanten, Zustand, Helfer)
   Die Dateien dieses Bereichs teilen sich den globalen Gültigkeitsbereich der Seite verkostung.html;
   Reihenfolge: common → form → guest → overview → results → admin → main.
   Gäste haben keinen Tabellenzugriff, sondern nutzen nur die vk_*-Funktionen der Datenbank. */
"use strict";
const {$, esc, state, isBM, isAdmin, siteUrl, fmtDateLong, fmtZahl, gradeCls, probeKz, toast, notice, sheet, closeSheet, bestaetigen, sec, fehlertext, lsGet, lsSet} = KB;
const sb = new Proxy({}, {get: (_, k) => { const v = KB.sb[k]; return typeof v === "function" ? v.bind(KB.sb) : v; }});

const STATUS = {vorbereitung:"In Vorbereitung", laeuft:"Läuft", abgeschlossen:"Abgeschlossen"};
const MERKMALE = [
  ["Aussehen", [["farbe","Farbe","hell","dunkel"],["klarheit","Trübung","klar","trüb"],["schaum","Schaum","wenig","viel"]]],
  ["Geruch", [["intensitaet","Intensität","schwach","kräftig"]]],
  ["Geschmack", [["bitter","Bittere","mild","bitter"],["suesse","Süße","trocken","süß"],["malzhopfen","Betonung","malzig","hopfig"]]],
  ["Mundgefühl", [["koerper","Körper","schlank","vollmundig"],["kohlensaeure","Kohlensäure","wenig","spritzig"],["abgang","Abgang","kurz","lang"]]],
];
/* MERKMALE: die früheren Regler – der Bogen fragt sie seit 13.11.2026 nicht mehr ab, sie bleiben nur für die Anzeige
   historischer Bewertungen (Geschmacksprofil).
   Tags für den Bogen (Seite „Riechen“ und „Schmecken“): [wort, emoji, Beispiele]. Die Beispiele stehen seit
   14.11.2026 direkt auf der Kachel und ersetzen dort das Glossar („Was heißt das?“).
   Gespeichert werden beide Seiten zusammen in bewertungen.geruch (nur das Wort, ohne Emoji) – darum darf kein Wort in
   beiden Listen vorkommen. Ältere Bewertungen enthalten dort noch die früheren Geruchs-Tags (Zitrus, Banane …), die
   zählen bei der Anzeige zum Geruch. */
const TAGS_GERUCH = [
  ["fruchtig","🍊","Apfel, Beeren, Pfirsich"],
  ["zitronig","🍋","Zitrone, Grapefruit"],
  ["blumig","🌸","Blüten, Parfüm"],
  ["kräuterig","🌾","Kräuter, Gras, Heu"],   // seit 19.11.2026 🌾 statt 🌿 – 🌿 trägt „hopfig“
  ["brotig","🍞","Brot, Teig, Getreide"],
  ["karamellig","🍯","Karamell, Toffee"],
  ["röstig","🔥","Kaffee, Schokolade"],
  ["bananig","🍌","reife Banane, Nelke"],
];
const TAGS_GESCHMACK = [
  ["hopfig","🌿","würzig, leicht bitter"],
  ["malzig","🍺","Brotkruste, Malzbier"],
  ["spritzig","🫧","viel Kohlensäure"],
  ["leicht","🪶","schlank und frisch"],
  ["kräftig","💪","voll, fast cremig"],
  ["süffig","🍻","trinkt sich leicht"],
  ["ungewöhnlich","🤔","anders als erwartet"],
  ["nicht meins","😬","schmeckt mir nicht"],
];
/* „herb“ und „süß“ waren am 13.11.2026 kurz Geschmacks-Tags – seit dem Geschmackskreis fragt der Kreis das ab.
   Sie bleiben hier nur, damit bereits gespeicherte Bewertungen weiter richtig angezeigt werden. */
/* Gegensätze: wer das eine antippt, wählt das andere ab (seit 19.11.2026 – „leicht“ und „kräftig“ zugleich ergab keinen Sinn) */
const TAGS_GEGENSAETZE = [["leicht","kräftig"]];
const TAGS_GESCHMACK_FRUEHER = [["herb","🍋"],["süß","🍯"]];
/* Geschmackskreis (Seite „Geschmacksbild“): zwei Achsen, gespeichert als die früheren Regler in merkmale –
   bitter: 0 = mild … 10 = bitter, suesse: 0 = trocken … 10 = süß. Begriffe fürs Glossar der Seite.
   (Heißt im Code weiter „Kreis“ – seit 13.11.2026 ist es eine quadratische Karte, siehe karteHtml.) */
const KREIS_BEGRIFFE = [
  ["bitter","☕","Die Bittere vom Hopfen – zieht am Gaumen, wie Grapefruit, Chicorée oder dunkle Schokolade. Typisch für Pils und IPA."],
  ["mild","🥛","Kaum Bittere, weich und rund. Typisch für Helles oder Weizen."],
  ["süß","🍯","Schmeckt nach Malz-Süße, wie Honig, Karamell oder Malzbier. Typisch für Bock und Märzen."],
  ["trocken","🌵","Das Gegenteil von süß: kaum Restsüße, endet knackig und sauber – man will gleich den nächsten Schluck. Typisch für Pils und Kölsch."],
  ["ausgewogen","⚖️","Die Mitte der Karte: nichts sticht heraus."],
];
/* Notenseite (seit 14.11.2026): fünf Stufen mit Erklärung, die Zahlen direkt in der Zeile – damit klar ist, was eine
   3 gegenüber einer 9 heißt. [emoji, titel, erklärung, noten, Frage fürs Textfeld nach der Wahl] */
const NOTE_STUFEN = [
  ["🤢","Weg damit","Ungenießbar",[0,1,2],"Was war los mit dem Bier?"],   // seit 19.11.2026 statt 🚰 (las sich als „Wasser“)
  ["😕","Geht so","Trinkbar, aber nicht meins",[3,4],"Was hat dir gefehlt?"],
  ["🙂","Okay","Solide, nichts Besonderes",[5,6],"Was fehlt zum richtig guten Bier?"],
  ["😋","Gut","Gerne wieder",[7,8],"Was gefällt dir daran?"],
  ["🤩","Großartig","Eins der besten",[9,10],"Was macht es so besonders?"],
];
const noteStufe = n => NOTE_STUFEN.find(s => s[3].includes(n));
/* Geschmackskarte (seit 13.11.2026 statt des Kreises): Quadrat mit den vier Polen am Rand (die Bierstil-Beispiele in
   den Ecken gab es nur am 13.11.). Gemeinsam für den Bogen (Eingabe) und die Ergebnisseite (Punktwolke). Lage als x/y von -1 bis 1:
   x = Süße (links trocken, rechts süß), y = Bittere (unten mild, oben bitter) – 1:1 die Werte 0–10 in merkmale. */
/* Pole je Karte: [emoji, wort] für oben/unten/links/rechts. Die Duftkarte (seit 28.11.2026, Seite „Riechen“) nutzt
   dasselbe Quadrat: y = Intensität (unten dezent, oben kräftig), x = Richtung (links malzig, rechts fruchtig). */
const POLE_GESCHMACK = {o: ["☕","Bitter"], u: ["🥛","Mild"], l: ["🌵","Trocken"], r: ["🍯","Süß"]};
const POLE_DUFT = {o: ["💥","Kräftig"], u: ["🌬️","Dezent"], l: ["🍞","Malzig"], r: ["🍊","Fruchtig"]};
function karteHtml({klein = false, eingabe = false, attr = "", innen = "", pole = POLE_GESCHMACK} = {}){
  const pol = (k, rechts) => { const [e, w] = pole[k]; return klein ? w : rechts ? `${w} ${e}` : `${e} ${w}`; };
  return `<div class="karte${klein?" klein":""}${eingabe?" eingabe":""}"${attr}><i class="k-achse v" aria-hidden="true"></i><i class="k-achse h" aria-hidden="true"></i>
    <span class="k-pol o" aria-hidden="true">${pol("o")}</span><span class="k-pol u" aria-hidden="true">${pol("u")}</span>
    <span class="k-pol l" aria-hidden="true">${pol("l")}</span><span class="k-pol r" aria-hidden="true">${pol("r", true)}</span>
    ${innen}</div>`;
}
// Position in Prozent aus den gespeicherten Werten 0–10 (suesse, bitter)
const kartePos = (suesse, bitter) => `left:${(suesse*10).toFixed(1)}%;top:${(100 - bitter*10).toFixed(1)}%`;
// Wahl in Worten, z. B. „Leicht bitter und trocken“ (p = {x, y} von -1 bis 1)
function kreisText(p){
  if(!p) return "Noch nichts gewählt – tipp auf die Karte.";
  const teil = (v, plus, minus) => { const a = Math.abs(v); if(a < 0.2) return null;
    return {a, t: (a > 0.75 ? "sehr " : a < 0.45 ? "leicht " : "") + (v > 0 ? plus : minus)}; };
  const t = [teil(p.y, "bitter", "mild"), teil(p.x, "süß", "trocken")].filter(Boolean).sort((a,b) => b.a - a.a).map(x => x.t);
  if(!t.length) return "Ausgewogen";
  const s = t.join(" und "); return s[0].toUpperCase() + s.slice(1);
}
/* Duftkarte in Worten, z. B. „Kräftig und fruchtig“ (p = {x, y} von -1 bis 1; y = Intensität, x = Richtung) */
function duftText(p){
  if(!p) return "Noch nichts gewählt – tipp auf die Karte.";
  const staerke = p.y > 0.6 ? "sehr kräftig" : p.y > 0.2 ? "kräftig" : p.y < -0.6 ? "kaum wahrnehmbar" : p.y < -0.2 ? "dezent" : "mittelstark";
  const a = Math.abs(p.x), richtung = a < 0.2 ? "ausgewogen" : (a < 0.6 ? "eher " : "") + (p.x > 0 ? "fruchtig" : "malzig");
  const s = staerke + " und " + richtung; return s[0].toUpperCase() + s.slice(1);
}
/* Glossar der Duftkarte */
const DUFT_BEGRIFFE = [
  ["kräftig","💥","Der Geruch springt einen schon aus dem Glas an."],
  ["dezent","🌬️","Man muss erst die Nase ins Glas halten, um etwas zu riechen."],
  ["malzig","🍞","Kommt vom Malz: Brot, Teig, Honig, Karamell, Röstaromen wie Kaffee oder Schokolade."],
  ["fruchtig","🍊","Kommt vom Hopfen und von der Hefe: Zitrus, Beeren, Blüten, Kräuter, Banane."],
  ["ausgewogen","⚖️","Die Mitte zwischen links und rechts: weder Malz noch Frucht stehen vorn."],
];
/* Empfehlung (seit 28.11.2026): wird aus der Note abgeleitet statt abgefragt – ab „Gut · Gerne wieder“. Speist
   bewertungen.nochmal, davon hängen „Einstimmig empfohlen“ und der Gleichstand-Entscheider der Rangliste ab. */
const EMPFEHLUNG_AB = 7;
const eindruck = t => { const e = [...TAGS_GERUCH, ...TAGS_GESCHMACK, ...TAGS_GESCHMACK_FRUEHER].find(([x]) => x === t); return e ? e[1]+" "+t : t; };
const istGeschmack = t => [...TAGS_GESCHMACK, ...TAGS_GESCHMACK_FRUEHER].some(([x]) => x === t);
const MIN_LIVE = 15000; // Abstand der Aktualisierung während einer laufenden Verkostung
const WARTE_LIVE = 5000; // Gast hat alles bewertet und wartet aufs Aufdecken: öfter nachfragen (seit 19.11.2026)

const params = new URLSearchParams(location.search);
const code = (params.get("v") || "").trim().toLowerCase();
const detailId = params.get("id") || "";
const ergebnisId = params.get("e") || "";
const ankuendigungId = params.get("a") || "";
const ansicht = code ? "gast" : detailId ? "detail" : ergebnisId ? "ergebnis" : ankuendigungId ? "ankuendigung" : "liste";
if(ansicht === "gast") document.body.classList.add("gast-ansicht");   // Kopf ohne „Login“-Pille, siehe tastings.css
const main = () => $("#vk");
let stile = [];            // Bierstile (für Formulare)
let timer = null;

/* ---------- Helfer ---------- */
const statusTag = s => `<span class="vk-status ${esc(s)}">${esc(STATUS[s]||s)}</span>`;
const note = v => v==null ? "–" : fmtZahl(v,1);
const bierZeile = b => b ? [b.brauerei, b.stil, b.alkohol!=null?fmtZahl(b.alkohol,1)+" % Vol.":""].filter(Boolean).join(" · ") : "";
// „Platz“ ausgeschrieben über der Zahl, damit Platz und Probe nicht verwechselt werden (seit 08.12.2026).
const platzHtml = n => `<small>Platz</small>${n}`;
// Probe als Text: „Probe C“ (blind) bzw. „C · Augustiner Hell“ (offen).
const probeTitel = (nummer, name) => name ? `${probeKz(nummer)} · ${name}` : `Probe ${probeKz(nummer)}`;
function rangfolge(liste){ // liste: {schnitt, nochmal, nummer}
  return liste.slice().sort((a,b)=>(b.schnitt??-1)-(a.schnitt??-1)||(b.nochmal||0)-(a.nochmal||0)||a.nummer-b.nummer);
}
function rangTabelle(zeilen, opts){
  // zeilen: [{nummer, titel, unter, schnitt, anzahl, nochmal, id}]
  if(!zeilen.length) return `<p class="empty">Noch keine Biere eingetragen.</p>`;
  const max = 10;
  let platz = 0, vorher = null;
  return `<ol class="rank">${rangfolge(zeilen).map((z,i)=>{
    const key = z.schnitt==null ? null : `${z.schnitt}|${z.nochmal||0}`;
    if(key!==vorher){platz=i+1;vorher=key;}
    const w = z.schnitt==null ? 0 : Math.round(z.schnitt/max*100);
    return `<li${opts&&opts.klick?` data-id="${esc(z.id)}" tabindex="0" role="button"`:""}>
      <span class="pl num">${z.schnitt==null?"–":platzHtml(platz)}</span>
      <span class="nm${z.bild?" mit-bild":""}">${z.bild||""}<span><b>${esc(z.titel)}</b>${z.unter?`<small>${esc(z.unter)}</small>`:""}</span></span>
      <span class="sc"><b class="num ${gradeCls(z.schnitt)}">${note(z.schnitt)}</b></span>
      <small class="mt">${z.anzahl||0} Bew.</small>
      <span class="bar"><i class="${gradeCls(z.schnitt)}" style="width:${w}%"></i></span>
    </li>`;}).join("")}</ol>`;
}
/* ---------- Titel pro Bier (seit 14.11.2026) ----------
   Rein aus den Zahlen berechnet, nichts davon wird gespeichert. Jeder Titel wird höchstens einmal pro Verkostung
   vergeben und nur, wenn das Ergebnis eindeutig ist; gezählt werden Biere ab drei Bewertungen.
   Neue Titel: hier einen Eintrag [name, emoji, erklärung] ergänzen und in vkTitel() die Regel dazu. */
const VK_TITEL = {
  streitfall: ["Streitfall des Abends", "⚡", "Hier lagen die Noten am weitesten auseinander."],
  konsens: ["Konsensbier", "🤝", "Hier war sich die Runde am einigsten."],
  einstimmig: ["Einstimmig empfohlen", "👍", "Alle würden dieses Bier weiterempfehlen."],
};
// proben: [{noten: [7,6,…], nochmal: 3}] → Map(probe → ["streitfall", …])
function vkTitel(proben){
  const t = new Map(proben.map(p => [p, []]));
  const k = proben.filter(p => (p.noten||[]).length >= 3).map(p => {
    const n = p.noten, m = n.reduce((a,b) => a + b, 0) / n.length;
    return {p, spanne: Math.max(...n) - Math.min(...n), streu: Math.round(Math.sqrt(n.reduce((a,b) => a + (b-m)**2, 0) / n.length) * 1000)};
  });
  if(k.length < 2) return t;
  // genau ein Bier vorn – bei Gleichstand gibt es den Titel nicht
  const einzig = (liste, cmp) => { const s = liste.slice().sort(cmp); return s.length && (s.length === 1 || cmp(s[0], s[1]) !== 0) ? s[0] : null; };
  const weit = einzig(k.filter(x => x.spanne >= 3), (a,b) => b.spanne - a.spanne || b.streu - a.streu);
  if(weit) t.get(weit.p).push("streitfall");
  const eng = einzig(k.filter(x => x.spanne <= 1), (a,b) => a.spanne - b.spanne || a.streu - b.streu);
  if(eng) t.get(eng.p).push("konsens");
  const alle = k.filter(x => x.p.nochmal === x.p.noten.length);
  if(alle.length === 1) t.get(alle[0].p).push("einstimmig");
  return t;
}
const vkTitelHtml = schluessel => (schluessel||[]).map(s => `<span class="vk-titel" title="${esc(VK_TITEL[s][2])}">${VK_TITEL[s][1]} ${esc(VK_TITEL[s][0])}</span>`).join("");
// Plätze vergeben (gleicher Schnitt und gleiche Empfehlungs-Zahl = gleicher Platz); liste ist schon nach rangfolge() sortiert
function plaetzeVergeben(liste){
  let platz = 0, vorher = null;
  liste.forEach((p,i) => { const k = p.schnitt==null ? null : `${p.schnitt}|${p.nochmal||0}`; if(k!==vorher){ platz = i+1; vorher = k; } p.platz = p.schnitt==null ? null : platz; });
  return liste;
}
/* Automatische Zusammenfassung (seit 22.12.2026): ein, zwei Sätze aus Noten, Eindrücken und einem wörtlichen Kommentar.
   Springt überall ein, wo proben.zusammenfassung leer ist, damit beim Aufdecken nie eine Karte ohne Text dasteht. Wird
   nicht gespeichert; ein eigener Text hat immer Vorrang. Ohne Namen, wie alles auf der Ergebnisseite.
   Die Formulierung wechselt nach Probe, damit in kleinen Runden nicht jede Karte gleich beginnt.
   p: {nummer, noten: [7,6,…], geruch: {hopfig: 2, …}, kommentare: ["…"]} */
function autoText(p){
  const n = p.noten || [];
  if(!n.length) return "";
  const min = Math.min(...n), max = Math.max(...n), saetze = [], je = v => v[(p.nummer || 0) % v.length];
  if(n.length === 1) saetze.push(`Nur eine Stimme, und die gibt eine ${min}.`);
  else if(min === max) saetze.push(`Selten so einig: ${n.length === 2 ? "beide geben" : "alle geben"} eine ${min}.`);
  else if(max - min === 1) saetze.push(je([`Fast einer Meinung: Noten zwischen ${min} und ${max}.`, `Eng beieinander: ${min} bis ${max}.`, `Zwischen ${min} und ${max}, da lag niemand weit daneben.`]));
  else if(max - min >= 4) saetze.push(`Da gingen die Meinungen auseinander: von ${min} bis ${max} war alles drin.`);
  else saetze.push(`Noten von ${min} bis ${max}.`);
  // Eindrücke, die mindestens zwei genannt haben (höchstens drei). „nicht meins“ ist ein Urteil und keine Beschreibung.
  const worte = Object.entries(p.geruch || {}).filter(([t, k]) => k >= 2 && t !== "nicht meins")
    .sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0], "de")).slice(0, 3).map(([t]) => t);
  if(worte.length) saetze.push(`${je(["Eindruck der Runde", "Aufgefallen ist vor allem", "Mehrfach genannt"])}: ${worte.length > 1 ? worte.slice(0, -1).join(", ") + " und " + worte[worte.length-1] : worte[0]}.`);
  // Der ausführlichste Kommentar, der noch auf die Karte passt – immer ungekürzt
  const zitat = (p.kommentare || []).map(k => k.trim()).filter(k => k && k.length <= 140).sort((a,b) => b.length - a.length || a.localeCompare(b, "de"))[0];
  if(zitat) saetze.push(`„${zitat.replace(/„/g, "‚").replace(/“/g, "‘")}“`);
  return saetze.join(" ");
}
const kurzText = p => (p.zusammenfassung || "").trim() || autoText(p);

/* ---------- Eigene Bewertung auf der Ergebnisseite ----------
   „Deine Note“ liegt nur im Browser: kb_meine_<id> (Note je Bier), kb_meine_k_/kb_meine_d_ (Lage auf Geschmacks- und
   Duftkarte), kb_gast_e_<id> (Schlüssel für die Fotos). data = Antwort von vk_laden nach dem Abschluss
   (schema/15 liefert dafür id + bier_id). */
function eigeneMerken(data, token){
  const id = data.verkostung.id, meine = {}, meineK = {}, meineD = {};
  const bierVon = new Map(data.proben.map(p => [p.id, p.bier_id]));
  (data.ich?.bewertungen || []).forEach(b => {
    const bier = bierVon.get(b.probe_id), m = b.merkmale || {}; if(!bier) return;
    meine[bier] = b.note;
    if(typeof m.suesse === "number" && typeof m.bitter === "number") meineK[bier] = [m.suesse, m.bitter];
    if(typeof m.duft_richtung === "number" && typeof m.duft_staerke === "number") meineD[bier] = [m.duft_richtung, m.duft_staerke];
  });
  [["kb_meine_", meine], ["kb_meine_k_", meineK], ["kb_meine_d_", meineD]].forEach(([k, o]) => { if(Object.keys(o).length) lsSet(k+id, JSON.stringify(o)); });
  if(data.ich) lsSet("kb_gast_e_"+id, token);
}
// Alle Zugänge als Gast, die dieser Browser kennt: [{code, token}]
function gastZugaenge(){
  const z = [];
  try{
    for(let i = 0; i < localStorage.length; i++){
      const k = localStorage.key(i);
      if(!k || !k.startsWith("kb_gast_") || k.startsWith("kb_gast_e_")) continue;
      try{ const g = JSON.parse(localStorage.getItem(k)); if(g && g.token) z.push({code: k.slice(8), token: g.token}); }catch(_){}
    }
  }catch(_){}
  return z;
}
/* Wer nicht über die Gästeseite aufs Ergebnis kommt, hat dort noch keine eigenen Noten – vor allem der Braumeister, der
   mitbewertet und dann selbst aufdeckt (Fehler vom 21.12.2026). Darum hier nachholen: die Ergebnisseite kennt den Code
   nicht, also alle Zugänge dieses Browsers fragen, die noch zu keiner anderen Verkostung gehören. */
async function eigeneNachholen(id){
  if(lsGet("kb_meine_"+id)) return;
  const offen = gastZugaenge().filter(z => !fremderSchluessel(z.token, id)).slice(0, 20);
  if(!offen.length) return;
  const holen = Promise.all(offen.map(async z => {
    try{ const {data} = await sb.rpc("vk_laden", {p_code: z.code, p_token: z.token});
      if(data && data.ich && data.verkostung.id && data.verkostung.status === "abgeschlossen") eigeneMerken(data, z.token); }catch(_){}
  }));
  await Promise.race([holen, new Promise(r => setTimeout(r, 3000))]);   // schlechtes Netz soll das Aufdecken nicht aufhalten
}
function fremderSchluessel(token, id){
  try{ for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i);
    if(k && k.startsWith("kb_gast_e_") && k !== "kb_gast_e_"+id && localStorage.getItem(k) === token) return true; } }catch(_){}
  return false;
}

/* Regelmäßig neu laden, solange die Verkostung läuft. Standard: nur bei geschlossenem Blatt (Verwaltung: beim Bearbeiten
   soll nichts dazwischenfunken). auchMitBlatt (Gästeansicht, seit 19.11.2026): auch bei offenem Blatt – der Abschluss sagt
   „Lass sie einfach offen“, und bis dahin wurde dann gar nicht mehr nachgefragt, die Seite sprang nie zur Siegerehrung. */
let timerAbstand = 0;
function stopTimer(){ if(timer){clearInterval(timer);timer=null;timerAbstand=0;} }
function startTimer(fn, {abstand = MIN_LIVE, auchMitBlatt = false} = {}){
  stopTimer(); timerAbstand = abstand;
  timer=setInterval(()=>{ if(document.visibilityState==="visible" && (auchMitBlatt || $("#sheet").hidden)) fn(); }, abstand);
}
async function ladeStile(){
  if(stile.length) return stile;
  const {data} = await sb.from("bierstile").select("id,name,reihenfolge").order("reihenfolge").order("name");
  stile = data || []; return stile;
}
function gastLink(c){ return siteUrl()+"verkostung.html?v="+encodeURIComponent(c); }
/* Link für die Einladung: führt auf die Ankündigung, NICHT zum Mitmachen (der Code kommt erst am Abend).
   Auf kolding.de die schöne Adresse /verkostung/<id>/ – dort liegt eine Vorschauseite fürs WhatsApp-Bild
   (scripts/build-previews.mjs) bzw. leitet 404.html weiter, solange sie noch nicht gebaut ist. Lokal
   (localhost) gibt es beides nicht, dort direkt die Ankündigungsseite. */
function ankuendigungLink(id){
  return /(^|\.)kolding\.de$/.test(location.hostname) ? "https://kolding.de/verkostung/"+encodeURIComponent(id)+"/" : siteUrl()+"verkostung.html?a="+encodeURIComponent(id);
}
function wochentagDatum(iso){
  if(!iso) return "";
  const [y,m,d] = iso.split("-").map(Number);
  return new Date(y, m-1, d).toLocaleDateString("de-DE", {weekday:"long", day:"numeric", month:"long"});
}
function wannWo(v){ // „Samstag, 21. November, 19:30 Uhr · Werkstatt“
  const uhr = v.uhrzeit ? String(v.uhrzeit).slice(0,5) : "";
  return [wochentagDatum(v.datum) + (uhr ? `, ${uhr} Uhr` : ""), v.ort].filter(Boolean).join(" · ");
}
function einladungsNachricht(v){
  const zeilen = [`${v.titel} – Koldingbräu lädt ein`, wannWo(v)];
  if((v.einladungstext||"").trim()) zeilen.push("", v.einladungstext.trim());
  zeilen.push("", ankuendigungLink(v.id));
  return zeilen.join("\n");
}
async function einladungTeilen(v){
  const text = einladungsNachricht(v);
  if(navigator.share){
    try{ await navigator.share({title: v.titel, text}); return; }
    catch(e){ if(e && e.name === "AbortError") return; }
  }
  try{ await navigator.clipboard.writeText(text); toast("Einladung kopiert – jetzt im Messenger einfügen"); }
  catch(_){ toast("Kopieren ging nicht – bitte den Text markieren und kopieren"); }
}

/* ---------- Fotos vom Abend für Teilnehmer (seit 10.11.2026) ----------
   Wer an einer Verkostung teilgenommen hat, sieht deren Galerie: während des Abends in der Gästeansicht, danach
   unbegrenzt auf der Ergebnisseite. Die Fotos liegen im privaten Bucket; die Edge Function „galerie-ansehen“ prüft den
   persönlichen Schlüssel und liefert signierte Links (1 Stunde). Öffentlich bleibt die Galerie unsichtbar.
   anfrage: {code, token} (Gästeansicht) oder {verkostung_id, tokens} (Ergebnisseite). */
const ggCache = {daten: null, zeit: 0, schluessel: ""};
async function gastGalerieLaden(anfrage, erzwingen){
  const k = JSON.stringify(anfrage);
  if(!erzwingen && ggCache.daten && ggCache.schluessel === k && Date.now() - ggCache.zeit < 60000) return ggCache.daten;
  const {data, error} = await sb.functions.invoke("galerie-ansehen", {body: anfrage});
  if(error || !data || !data.fotos) return ggCache.schluessel === k ? ggCache.daten : null;
  Object.assign(ggCache, {daten: data, zeit: Date.now(), schluessel: k});
  return data;
}
const gastGalerieAusCache = anfrage => ggCache.schluessel === JSON.stringify(anfrage) ? ggCache.daten : null;
// Persönlicher Zugangslink: öffnet die Gästeansicht mit dem Schlüssel und merkt ihn sich auf dem neuen Gerät.
const zugangsLink = (c, token) => gastLink(c) + "&t=" + encodeURIComponent(token);
function gastGalerieHtml(d){
  const fotos = d.fotos || [];
  return `${fotos.length
      ? `<div class="gg-raster">${fotos.map((f,i) => `<button type="button" data-gg="${i}" aria-label="${f.mein ? "Dein Foto" : f.von ? "Foto von "+esc(f.von) : "Foto "+(i+1)} groß zeigen"><img src="${esc(f.klein)}" alt="" loading="lazy">${f.von?`<small>von ${esc(f.mein?"dir":f.von)}</small>`:""}</button>`).join("")}</div>`
      : `<p class="hint">Noch keine Fotos.</p>`}
    <details class="zugang"><summary class="hint">Fotos auf einem anderen Gerät ansehen</summary>
      <p class="hint">Mit deinem persönlichen Link siehst du die Fotos auch auf einem neuen Handy oder in einem anderen Browser – auch noch Wochen später. Bitte nicht weitergeben: Wer den Link hat, ist als du dabei.</p>
      <div class="zugang-link"><button type="button" class="btn" data-zugang>Meinen Link teilen</button></div></details>`;
}
function gastGalerieVerdrahten(wurzel, d){
  wurzel.querySelectorAll("[data-gg]").forEach(b => b.onclick = () =>
    Bilder.zeigenRoh(d.fotos.map(f => ({src: f.gross, bildunterschrift: f.von ? "von "+(f.mein?"dir":f.von) : ""})), +b.dataset.gg));
  const z = wurzel.querySelector("[data-zugang]");
  if(z) z.onclick = async () => {
    const url = zugangsLink(d.code, d.token);
    if(navigator.share){ try{ await navigator.share({title: "Mein Zugang zur Verkostung", url}); return; }catch(e){ if(e && e.name === "AbortError") return; } }
    try{ await navigator.clipboard.writeText(url); toast("Link kopiert"); }catch(_){ window.prompt("Dein persönlicher Link:", url); }
  };
}
