/* Koldingbräu – Verkostungen: Braumeister-Ansicht (?id=<uuid>): vorbereiten, QR-Code, Biere, Status, Live-Auswertung, Korrekturen durch den Admin */
"use strict";
function vkForm(v){
  sheet(v ? "Verkostung bearbeiten" : "Neue Verkostung", `<form id="vkForm" class="stack" novalidate>
      <label class="f" for="v_titel">Titel<input id="v_titel" maxlength="100" value="${esc(v?.titel||"")}" placeholder="z. B. Herbstverkostung 2026" required></label>
      <div class="grid2"><label class="f" for="v_datum">Datum<input id="v_datum" type="date" value="${esc(v?.datum||KB.todayIso())}"></label>
      <label class="f" for="v_uhrzeit">Uhrzeit (freiwillig)<input id="v_uhrzeit" type="time" value="${esc((v?.uhrzeit||"").slice(0,5))}"></label></div>
      <label class="f" for="v_ort">Ort<input id="v_ort" maxlength="100" value="${esc(v?.ort||"")}"></label>
      <label class="f" for="v_text">Einladungstext (freiwillig)<textarea id="v_text" maxlength="1000" rows="3" placeholder="z. B. Bringt Hunger mit, es gibt Flammkuchen.">${esc(v?.einladungstext||"")}</textarea></label>
      <p class="hint">Steht in der Einladung und auf der Ankündigungsseite. Beides ist für jeden mit dem Link lesbar – also keine Privatadresse.</p>
      <label class="check"><input type="checkbox" id="v_blind"${v?.blind?" checked":""}><span><b>Blind verkosten</b><br><span class="hint">Gäste sehen nur Proben A, B, C …; die Biere werden beim Abschließen aufgedeckt.</span></span></label>
      <span class="err" id="vErr"></span>
    </form>`,
    `<span class="spacer"></span><button class="btn" id="vAbbr">Abbrechen</button><button class="btn primary" id="vSave" form="vkForm" type="submit">${v?"Speichern":"Anlegen"}</button>`);
  $("#vAbbr").onclick = closeSheet;
  $("#vkForm").onsubmit = async e => { e.preventDefault();
    const out = {titel: $("#v_titel").value.trim(), datum: $("#v_datum").value || KB.todayIso(), uhrzeit: $("#v_uhrzeit").value || null, ort: $("#v_ort").value.trim() || null, einladungstext: $("#v_text").value.trim() || null, blind: $("#v_blind").checked};
    if(!out.titel){ $("#vErr").textContent = "Bitte einen Titel eingeben."; return; }
    $("#vSave").disabled = true;
    const q = v ? sb.from("verkostungen").update(out).eq("id", v.id) : sb.from("verkostungen").insert(out);
    const {data, error} = await q.select("id").single();
    if(error){ $("#vSave").disabled = false; $("#vErr").textContent = fehlertext(error); return; }
    closeSheet();
    if(v){ toast("Gespeichert"); KB.seite.laden(); } else location.href = "verkostung.html?id="+data.id;
  };
}


let D = null; // {v, proben, teilnehmer, bewertungen, galerie, dolden}

/* Alles zu einer Verkostung nach D holen; gibt im Fehlerfall den Text dazu zurück */
async function datenLaden(id){
  const [v, pr, tn, gb, dl] = await Promise.all([
    sb.from("verkostungen").select("*").eq("id", id).maybeSingle(),
    sb.from("proben").select("id,nummer,bier_id,zusammenfassung,biere(id,name,brauerei,eigen,alkohol,stil_id,sud_id,bild_kronkorken,bild_flasche,bierstile(name))").eq("verkostung_id", id).order("nummer"),
    sb.from("teilnehmer").select("id,name,angelegt").eq("verkostung_id", id).order("angelegt"),
    sb.from("verkostung_bilder").select("id,pfad,teilnehmer_id,bildunterschrift,aufgenommen,angelegt").eq("verkostung_id", id).order("angelegt"),
    // Eigene Abfrage: fehlt schema/21 noch, bleibt nur die Dolde weg, nicht die Teilnehmerliste
    sb.from("teilnehmer").select("id,dolden(id,profil)").eq("verkostung_id", id),
  ]);
  if(v.error || !v.data) return v.error ? esc(fehlertext(v.error)) : "Diese Verkostung gibt es nicht (mehr).";
  const ids = (pr.data||[]).map(p=>p.id);
  const bw = ids.length ? await sb.from("bewertungen").select("*").in("probe_id", ids) : {data: []};
  D = {v: v.data, proben: (pr.data||[]).map(p=>({...p, bier: {...p.biere, stil: p.biere?.bierstile?.name}})), teilnehmer: tn.data||[], bewertungen: bw.data||[], galerie: gb.data||[],
    dolden: new Map((dl.data||[]).filter(t => t.dolden).map(t => [t.id, t.dolden]))};
}

async function detailLaden(){
  if(!isBM()){ stopTimer(); main().innerHTML = `<p class="empty">Diese Ansicht ist nur für angemeldete Braumeister.</p><p class="empty"><a href="verkostung.html">Zur Übersicht</a></p>`; return; }
  if(!KB.darf("verkostungen")){ stopTimer(); main().innerHTML = `<p class="empty">Verkostungen leiten ist für dich nicht freigeschaltet. Mitmachen kannst du mit dem Code vom Abend.</p><p class="empty"><a href="verkostung.html">Zur Übersicht</a></p>`; return; }
  const fehler = await datenLaden(detailId);
  if(fehler){ stopTimer(); main().innerHTML = `<p class="empty">${fehler}</p><p class="empty"><a href="verkostung.html">Zur Übersicht</a></p>`; return; }
  detailZeigen();
  if(D.v.status === "laeuft") { if(!timer) startTimer(detailLaden); } else stopTimer();
}

function auswertung(probeId){
  const alle = D.bewertungen.filter(b=>b.probe_id===probeId && !b.ausgeblendet);
  const n = alle.length;
  return { anzahl: n, schnitt: n ? Math.round(alle.reduce((a,b)=>a+b.note,0)/n*100)/100 : null, alle };
}

/* Zusammenfassungen und Titel prüfen (seit 14.11.2026).
   Läuft die Verkostung, ist das der Zwischenschritt vor dem Aufdecken (aufdecken = Funktion, die danach den Status
   setzt). Die Texte sind dort zugeklappt, weil sie Platz und Note verraten (seit 01.01.2027); bei abgeschlossenen Verkostungen lassen sich die Texte hier nachträglich ändern.
   Die Texte (ein, zwei Sätze je Bier, proben.zusammenfassung) schreibt Claude im Chat direkt in die Datenbank –
   „Texte neu laden“ holt sie in die Felder, ohne selbst Geändertes zu überschreiben. Bleibt ein Feld leer, zeigt die
   Siegerehrung den automatischen Text (autoText in common.js); er steht hier zur Ansicht unter dem Feld. */
function zusammenfassungen(aufdecken){
  const {v, proben} = D;
  if(aufdecken && v.status !== "laeuft") return;
  const zeilen = plaetzeVergeben(rangfolge(proben.map(p => { const a = auswertung(p.id);
    return {p, nummer: p.nummer, schnitt: a.schnitt, anzahl: a.anzahl, noten: a.alle.map(b => b.note),
      geruch: a.alle.flatMap(b => b.geruch||[]).reduce((o,t) => { o[t] = (o[t]||0) + 1; return o; }, {}), kommentare: a.alle.map(b => b.kommentar).filter(Boolean)}; })));
  const titel = vkTitel(zeilen);
  const bitte = `Schreib die Zusammenfassungen für die Verkostung „${v.titel}“.`;
  const text = p => (p.zusammenfassung || "").trim();
  sheet(aufdecken ? "Aufdecken" : "Zusammenfassungen", `
    ${aufdecken ? `<p class="zf-stand"><b>${esc(tischStand().kurz)}</b><small>${esc(tischStand().satz)}</small></p>`
      : `<p class="hint">Diese Texte stehen in der Siegerehrung und in den Bierdetails der Ergebnisseite.</p>`}
    <div class="zf-hinweis" id="zfHinweis"></div>
    ${aufdecken ? blattZeile("zfAuf", "text", "Texte lesen und ändern", "Verrät Platz und Note jedes Biers") : ""}
    <ol class="zf-liste"${aufdecken ? " hidden" : ""}>${zeilen.map(z => `<li>
      <div class="zf-kopf"><span class="pl num">${z.platz ? z.platz+"." : "–"}</span>${Bilder.bier(z.p.bier)}
        <span class="zf-name"><b>${esc(z.p.bier.name)}</b><small>${esc(["Probe "+probeKz(z.nummer), z.schnitt==null ? "noch keine Bewertung" : "Ø "+note(z.schnitt), z.anzahl ? z.anzahl+" Bew." : ""].filter(Boolean).join(" · "))}</small></span></div>
      ${vkTitelHtml(titel.get(z)) ? `<p class="vk-titel-zeile">${vkTitelHtml(titel.get(z))}</p>` : ""}
      <label class="f" for="zf_${esc(z.p.id)}">Zusammenfassung<textarea id="zf_${esc(z.p.id)}" data-zf="${esc(z.p.id)}" maxlength="400" rows="3" placeholder="Eigener Text (freiwillig)">${esc(text(z.p))}</textarea></label>
      ${autoText(z) ? `<p class="zf-auto" data-auto="${esc(z.p.id)}"><b>Automatisch:</b> ${esc(autoText(z))}</p>` : ""}</li>`).join("")}</ol>
    ${aufdecken ? `<p class="hint">Nach dem Aufdecken kann niemand mehr bewerten, und das Ergebnis ist öffentlich.</p>` : ""}`,
    `<button class="btn" id="zfNeu"${aufdecken ? " hidden" : ""}>Texte neu laden</button><span class="spacer"></span><button class="btn" id="zfZu">Abbrechen</button><button class="btn primary" id="zfOk">${aufdecken ? "Jetzt aufdecken" : "Speichern"}</button>`);
  const felder = () => [...document.querySelectorAll("#sheetBody [data-zf]")];
  const stand = new Map(proben.map(p => [p.id, text(p)]));   // zuletzt aus der Datenbank gelesener Text je Probe
  const hinweis = () => { const fehlt = felder().filter(f => !f.value.trim()).length;
    document.querySelectorAll("#sheetBody [data-auto]").forEach(a => { a.hidden = !!$("#zf_"+CSS.escape(a.dataset.auto)).value.trim(); });
    if(aufdecken) $("#zfOk").textContent = fehlt ? "Ohne Claudes Texte aufdecken" : "Jetzt aufdecken";
    if($("#zfHinweis").dataset.fehlt === String(fehlt)) return;   // nichts Neues: der Knopf darunter bleibt stehen
    $("#zfHinweis").dataset.fehlt = fehlt;
    $("#zfHinweis").innerHTML = fehlt
      ? `<p><b>${fehlt === felder().length ? "Claudes Texte fehlen noch." : `${fehlt} ${fehlt === 1 ? "Text fehlt" : "Texte fehlen"} noch.`}</b> Schick diese Nachricht im Claude-Chat und lass dieses Fenster offen: Sobald die Texte da sind, erscheinen sie hier von selbst.${aufdecken ? " Deckst du vorher auf, zeigen die Karten nur die automatischen Texte." : ""}</p>
         <p class="zf-bitte">${esc(bitte)}</p><button type="button" class="btn" id="zfKopieren">Nachricht kopieren</button>`
      : `<p>Alle Texte sind da. Du kannst jeden noch ändern.</p>`;
    const k = $("#zfKopieren"); if(k) k.onclick = async () => { try{ await navigator.clipboard.writeText(bitte); toast("Nachricht kopiert – jetzt im Claude-Chat einfügen"); }catch(_){ toast("Kopieren ging nicht – bitte den Text markieren"); } }; };
  hinweis();
  if(aufdecken) $("#zfAuf").onclick = () => { $("#zfAuf").closest("ul").hidden = true; $("#sheetBody .zf-liste").hidden = $("#zfNeu").hidden = false; };
  felder().forEach(f => f.oninput = hinweis);
  const speichern = async () => {
    for(const f of felder()){
      const neu = f.value.trim();
      if(neu === stand.get(f.dataset.zf)) continue;
      const {error} = await sb.from("proben").update({zusammenfassung: neu || null}).eq("id", f.dataset.zf);
      if(error){ toast(fehlertext(error)); return false; }
      stand.set(f.dataset.zf, neu);
    }
    return true;
  };
  $("#zfZu").onclick = closeSheet;
  const laden = async still => {
    const {data, error} = await sb.from("proben").select("id,zusammenfassung").eq("verkostung_id", v.id);
    if(!liste.isConnected) return;
    if(error){ if(!still) toast(fehlertext(error)); return; }
    let n = 0;
    felder().forEach(f => { const neu = ((data||[]).find(x => x.id === f.dataset.zf)?.zusammenfassung || "").trim(), alt = stand.get(f.dataset.zf);
      if(neu === alt) return;
      if(f.value.trim() === alt){ f.value = neu; n++; }   // nur Felder, die du nicht selbst geändert hast
      stand.set(f.dataset.zf, neu); });
    hinweis(); if(n || !still) toast(n ? `${n} ${n === 1 ? "Text" : "Texte"} aktualisiert` : "Keine neuen Texte");
  };
  $("#zfNeu").onclick = () => laden();
  // Solange Texte fehlen, alle 5 s nachsehen (seit 22.12.2026) – am 21.12. wurde aufgedeckt, bevor sie da waren.
  const liste = $("#sheetBody .zf-liste");
  const warten = setInterval(() => { if(!liste.isConnected || $("#sheet").hidden){ clearInterval(warten); return; }
    if(document.visibilityState === "visible" && !$("#zfOk").disabled && felder().some(f => !f.value.trim())) laden(true); }, 5000);
  $("#zfOk").onclick = async () => {
    $("#zfOk").disabled = true;
    if(!await speichern()){ $("#zfOk").disabled = false; return; }
    closeSheet();
    if(aufdecken) aufdecken(); else { toast("Gespeichert"); KB.seite.laden(); }
  };
}

async function statusSetzen(v, s){ const {error} = await sb.from("verkostungen").update({status: s}).eq("id", v.id); if(error){ toast(fehlertext(error)); return; } toast({laeuft:"Verkostung läuft",abgeschlossen:"Abgeschlossen – Ergebnis ist aufgedeckt",vorbereitung:"Zurück in Vorbereitung"}[s]);
  if(s === "abgeschlossen") { stopTimer(); location.href = "verkostung.html?e="+encodeURIComponent(v.id)+"&ehrung=1"; return; }  // wie bei den Gästen: direkt aufs Ergebnis, beginnend mit der Siegerehrung
  if(ansicht === "ergebnis"){ location.href = "verkostung.html?id="+encodeURIComponent(v.id); return; }   // wieder offen: das Ergebnis gibt es nicht mehr
  detailLaden();
}
const loeschenFragen = () => { const {v, bewertungen} = D; bestaetigen("Verkostung löschen?", `„${v.titel}“ mit allen ${bewertungen.length} Bewertungen wird endgültig gelöscht. Die Biere selbst bleiben erhalten.`, "Endgültig löschen", async () => {
  const {data, error} = await sb.from("verkostungen").delete().eq("id", v.id).select("id");
  if(error || !data?.length){ toast(error ? fehlertext(error) : "Löschen ist nur dem Admin erlaubt."); return; }
  await Promise.all([v.bild_titel].filter(Boolean).map(p => Bilder.loeschen(p)));
  await Promise.all(D.galerie.map(g => Bilder.galerieLoeschen(g.pfad)));
  location.href = "verkostung.html";
}, true); };
const wiederOeffnen = () => bestaetigen("Wieder öffnen?", "Die Gäste können dann wieder bewerten. Das Ergebnis verschwindet so lange aus der öffentlichen Liga.", "Wieder öffnen", () => statusSetzen(D.v, "laeuft"));
/* Abgeschlossene Verkostung: Alle Aktionen liegen im Menü der Ergebnisseite (Niels, 01.01.2027: nicht zwischen Ergebnis
   und Verwaltung hin und her schicken). Die Daten der Verwaltung lädt erst, wer etwas antippt. */
function ergebnisAktionen(id){
  const dann = f => async () => { const fehler = await datenLaden(id); if(fehler) toast(fehler); else f(); };
  return [
    {id:"vkEdit", zeichen:"stift", titel:"Bearbeiten", zusatz:"Titel, Datum, Ort", tun:dann(() => vkForm(D.v))},
    {id:"zfOpen", zeichen:"text", titel:"Zusammenfassungen", zusatz:"Texte der Siegerehrung", tun:dann(() => zusammenfassungen())},
    {id:"vkMehr", zeichen:"liste", titel:"Noten, Gäste und Fotos", zusatz:"Nachsehen und korrigieren", tun:() => { location.href = "verkostung.html?id="+encodeURIComponent(id); }},
    {id:"stWieder", zeichen:"oeffnen", titel:"Wieder öffnen", zusatz:"Gäste können dann wieder bewerten", tun:dann(wiederOeffnen)},
    isAdmin() && {id:"vkDel", zeichen:"loeschen", titel:"Verkostung löschen", gefahr:true, tun:dann(loeschenFragen)},
  ];
}

const kopierKnopf = (wert, titel) => `<button type="button" class="vk-kopie" data-kopie="${esc(wert)}" aria-label="${titel} kopieren" title="${titel} kopieren"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 9h10.5v10.5H9zM15 9V4.5H4.5V15H9"/></svg></button>`;
/* Zeile, die ein Blatt öffnet (Optik der Kontoseite) */
const blattZeile = (id, zeichen, titel, zusatz) => `<ul class="vw-liste"><li><button type="button" id="${id}">${KB.aktionZeichen(zeichen)}<span class="name">${esc(titel)}<small>${esc(zusatz)}</small></span><svg class="vw-z" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></li></ul>`;
const nurSchliessen = `<span class="spacer"></span><button class="btn" id="blattZu">Schließen</button>`;
function blatt(titel, html){ sheet(titel, html, nurSchliessen); $("#blattZu").onclick = closeSheet; }

/* Wer ist mit allen Bieren durch? „ich“ = der Name, mit dem dieses Handy selbst mitbewertet */
function tischStand(){
  const {v, proben, teilnehmer, bewertungen} = D;
  const da = new Set(proben.map(p => p.id));
  let ich = null; try{ ich = JSON.parse(lsGet("kb_gast_"+v.code) || "null"); }catch(_){}
  const gaeste = teilnehmer.map(t => ({...t, n: bewertungen.filter(b => b.teilnehmer_id === t.id && da.has(b.probe_id)).length, ich: !!ich?.name && ich.name === t.name}));
  const fehlen = gaeste.filter(t => t.n < proben.length), namen = fehlen.filter(t => !t.ich).map(t => t.name).concat(fehlen.some(t => t.ich) ? ["du"] : []);
  const fertig = gaeste.length - fehlen.length;
  return {gaeste, dabei: !!ich, kurz: `${fertig} von ${gaeste.length} fertig`,
    satz: !gaeste.length ? "Noch hat niemand bewertet." : !fehlen.length ? "Alle sind fertig." : `${namen.length === 1 && namen[0] === "du" ? "Es fehlst nur noch du" : `Es ${namen.length === 1 ? "fehlt" : "fehlen"} noch ${namen.length > 1 ? namen.slice(0,-1).join(", ")+" und "+namen.at(-1) : namen[0]}`}.`};
}

/* Seit 01.01.2027 zeigt die Seite je Phase nur, was gerade dran ist (Niels: alles untereinander war unübersichtlich):
   vorbereiten = Biere, einladen, starten · Abend = selbst bewerten, QR-Code, Tisch, aufdecken · danach = nachsehen und
   korrigieren. Seltenes liegt hinter den drei Punkten und öffnet sich als Blatt. Am Abend stehen keine Biernamen und
   Noten auf der Seite, weil die Leitung oft auf demselben Handy mitbewertet. */
function detailZeigen(){
  const {v, proben} = D, laeuft = v.status === "laeuft", fertig = v.status === "abgeschlossen";
  const bilder = {id:"vkFotos", zeichen:"foto", titel:laeuft ? "Fotos und Titelbild" : "Titelbild", zusatz:laeuft ? "Ansehen, beschriften, löschen" : "Erscheint beim Mitmachen und im Ergebnis", tun:fotosBlatt};
  const kopf = KB.aktionenZeile(fertig ? ["verkostung.html?e="+encodeURIComponent(v.id), "Zum Ergebnis"] : ["verkostung.html", "Alle Verkostungen"], v.titel, fertig ? [] : [
    {id:"vkEdit", zeichen:"stift", titel:"Bearbeiten", direkt:true, tun:() => vkForm(v)},
    laeuft && {id:"vkStand", zeichen:"auge", titel:"Zwischenstand", zusatz:"Verrät Biere, Plätze und Noten", tun:async () => { await detailLaden(); standBlatt(); }},
    laeuft && {id:"vkBiere", zeichen:"liste", titel:"Biere ändern", zusatz:v.blind ? "Verrät, was in den Gläsern ist" : "Hinzufügen oder herausnehmen", tun:biereBlatt},
    bilder,
    laeuft && {id:"vkEinladen", zeichen:"text", titel:"Gäste einladen", zusatz:"Nachricht mit Link verschicken", tun:einladungBlatt},
    isAdmin() && {id:"vkDel", zeichen:"loeschen", titel:"Verkostung löschen", gefahr:true, tun:loeschenFragen},
  ]);
  const wann = laeuft && v.datum === KB.todayIso() ? "Heute" : fmtDateLong(v.datum)+(v.uhrzeit && !laeuft ? `, ${v.uhrzeit.slice(0,5)} Uhr` : "");
  const anzahl = `${proben.length} ${proben.length===1?"Bier":"Biere"}`;
  let h = `${kopf}
    <div class="vk-head"><div><p class="kicker">${fertig?"Noten, Gäste und Fotos":"Verkostung"}</p><h2>${esc(v.titel)}</h2>
      <p class="hint">${esc([wann, v.ort, v.blind?"blind":"offen", laeuft && anzahl].filter(Boolean).join(" · "))}</p></div>
      ${statusTag(v.status)}</div>`;
  if(v.status === "vorbereitung") h += `<div class="vk-schritte">
      <section class="vk-card"><h3>Biere (${proben.length})</h3>${biereHtml()}</section>
      ${blattZeile("vkEinladen", "text", "Gäste einladen", v.uhrzeit ? "Nachricht mit Link verschicken" : "Nachricht mit Link, noch ohne Uhrzeit")}
      <button class="btn primary akt-haupt" id="stStart"${proben.length?"":" disabled"}>Verkostung starten</button>
      ${proben.length?"":`<p class="hint">Starten geht, sobald ein Bier dabei ist.</p>`}</div>`;
  else if(laeuft){
    const tisch = tischStand();
    h += `<div class="vk-schritte">
      <a class="btn primary akt-haupt" id="vkMit" href="verkostung.html?v=${encodeURIComponent(v.code)}">${tisch.dabei ? "Weiter bewerten" : "Selbst mitbewerten"}</a>
      <button type="button" class="vk-card vk-qr" id="qrGross"><span class="qr">${QR.svg(gastLink(v.code))}</span><span><b>Code für Gäste</b><small>Antippen zeigt ihn groß, mit Code zum Durchsagen</small></span></button>
      <section class="vk-card"><div class="tisch-kopf"><h3>Am Tisch</h3>${tisch.gaeste.length?`<span class="hint">${tisch.kurz}</span>`:""}</div>${tischListe(tisch.gaeste)}</section>
      <button class="btn akt-haupt" id="stEnde">Abschließen und aufdecken</button></div>`;
  } else h += sec("Ergebnis", standHtml()) + sec("Fotos", fotosHtml()) + sec("Gäste", D.teilnehmer.length ? `<div class="vk-card">${tischListe(tischStand().gaeste)}</div>` : `<p class="hint">Niemand war dabei.</p>`);
  main().innerHTML = h;

  $("#stStart") && ($("#stStart").onclick = () => statusSetzen(v, "laeuft"));
  // Seit 14.11.2026 führt „Abschließen und aufdecken“ erst in ein Blatt, aufgedeckt wird dort. Vorher frisch laden,
  // damit Noten und Texte aktuell sind.
  $("#stEnde") && ($("#stEnde").onclick = async () => { await detailLaden(); zusammenfassungen(() => statusSetzen(v, "abgeschlossen")); });
  if($("#vkEinladen")) $("#vkEinladen").onclick = einladungBlatt;
  if($("#qrGross")) $("#qrGross").onclick = qrBlatt;
  if(v.status === "vorbereitung") biereVerdrahten(main());
  if(fertig){ standVerdrahten(main()); fotosVerdrahten(); }
  main().querySelectorAll("[data-gast]").forEach(b => b.onclick = () => gastBlatt(b.dataset.gast));
}

/* ---------- Gäste ---------- */
function tischListe(gaeste){
  if(!gaeste.length) return `<p class="hint">Noch niemand. Zeig den QR-Code, dann geht es los.</p>`;
  const soll = D.proben.length;
  return `<ul class="tisch-liste">${gaeste.map(t => { const profil = D.dolden.get(t.id)?.profil, tippbar = isAdmin() || profil;
    const inhalt = `${Dolden.dolde(profil || Dolden.ausName(t.name))}<b>${esc(t.name)}</b><small${t.n >= soll ? ` class="fertig"` : ""}>${t.n >= soll ? "fertig" : t.n ? `${t.n} von ${soll}` : "noch nichts"}</small>`;
    return `<li>${tippbar ? `<button type="button" data-gast="${esc(t.id)}">${inhalt}</button>` : `<span>${inhalt}</span>`}</li>`; }).join("")}</ul>`;
}
function gastBlatt(id){
  const t = D.teilnehmer.find(x=>x.id===id), dolde = D.dolden.get(id), n = D.bewertungen.filter(x=>x.teilnehmer_id===id).length;
  blatt(t.name, `<div class="stack"><p class="hint">${n} von ${D.proben.length} Bieren bewertet.</p>
    ${dolde ? `<button type="button" class="btn" id="gDolde">Avatar löschen</button>` : ""}
    ${isAdmin() ? `<button type="button" class="btn danger" id="gWeg">Aus der Verkostung entfernen</button>` : ""}</div>`);
  if(dolde) $("#gDolde").onclick = () => bestaetigen(`Avatar von ${t.name} löschen?`, `Er verschwindet auch bei allen anderen Verkostungen. Die Bewertungen bleiben, und ${t.name} kann sich einen neuen gestalten.`, "Avatar löschen", async () => {
    const {error} = await sb.from("dolden").delete().eq("id", dolde.id);
    if(error){ toast(fehlertext(error)); return; }
    toast("Avatar gelöscht"); closeSheet(); detailLaden();
  }, true);
  if($("#gWeg")) $("#gWeg").onclick = () => bestaetigen(`„${t.name}“ entfernen?`, n ? `Dabei gehen ${n} Bewertungen von ${t.name} verloren.` : `${t.name} hat noch nicht bewertet.`, "Entfernen", async () => {
    const {error} = await sb.rpc("vk_admin_teilnehmer_loeschen", {p_teilnehmer: t.id});
    if(error){ toast(fehlertext(error)); return; }
    toast("Teilnehmer entfernt"); closeSheet(); detailLaden();
  }, true);
}
function kopierenVerdrahten(){
  $("#sheetBody").querySelectorAll("[data-kopie]").forEach(b => b.onclick = async () => {
    try{ await navigator.clipboard.writeText(b.dataset.kopie); toast("Kopiert"); }catch(_){ toast("Kopieren ging nicht – bitte den Text markieren"); } });
}
function qrBlatt(){
  const {v} = D, link = gastLink(v.code);
  blatt(v.titel, `<div class="qr gross">${QR.svg(link)}</div><p class="hint qr-hinweis">Mit der Handykamera scannen und mitmachen.</p>
    <div class="vk-codezeile"><span class="hint">Code zum Durchsagen oder Eintippen</span><div class="vk-kopier"><b class="vk-code num" id="vkCode">${esc(v.code)}</b>${kopierKnopf(v.code, "Code")}</div></div>
    <div class="vk-kopier"><span class="num linktext">${esc(link)}</span>${kopierKnopf(link, "Link")}</div>`);
  kopierenVerdrahten();
}
function einladungBlatt(){
  const {v} = D, fehlt = [!v.uhrzeit && "eine Uhrzeit", !v.einladungstext && "ein Einladungstext"].filter(Boolean);
  sheet("Gäste einladen", `<div class="stack"><p class="hint">Der Link führt auf eine Ankündigung ohne Code. Mitmachen geht erst am Abend.</p>
      <pre class="einladung-vorschau">${esc(einladungsNachricht(v))}</pre>
      ${fehlt.length ? `<p class="hint">Es ${fehlt.length > 1 ? "fehlen" : "fehlt"} noch ${fehlt.join(" und ")}. <button type="button" class="linkbtn" id="einlEdit">Ergänzen</button></p>` : ""}
      <p class="hint"><a href="verkostung.html?a=${esc(v.id)}" target="_blank" rel="noopener">Ankündigung ansehen</a></p></div>`,
    `<button class="btn" id="blattZu">Schließen</button><span class="spacer"></span><button class="btn primary" id="einladungTeilen">Einladung teilen</button>`);
  $("#blattZu").onclick = closeSheet;
  $("#einladungTeilen").onclick = () => einladungTeilen(v);
  if($("#einlEdit")) $("#einlEdit").onclick = () => vkForm(v);
}

/* ---------- Biere ---------- */
function biereHtml(){
  const {v, proben, bewertungen} = D;
  return `${proben.length?`<ol class="plist">${proben.map((p,i)=>{const n=bewertungen.filter(b=>b.probe_id===p.id).length;return `<li>
      <span class="pn">${probeKz(p.nummer)}</span>${Bilder.bier(p.bier)}
      <span class="pt"><b>${esc(p.bier.name)}</b><small>${esc(bierZeile(p.bier))}${p.bier.eigen&&!/kolding/i.test(p.bier.brauerei||"")?" · selbst gebraut":""}</small></span>
      <span class="pa">${n?`<small class="hint">${n} Bew.</small>`:""}
        ${v.status==="vorbereitung"?`<button class="x" data-up="${i}" aria-label="Nach oben"${i===0?" disabled":""}>↑</button><button class="x" data-down="${i}" aria-label="Nach unten"${i===proben.length-1?" disabled":""}>↓</button>`:""}<button class="x" data-raus="${esc(p.id)}" aria-label="Aus der Verkostung nehmen">✕</button></span>
    </li>`;}).join("")}</ol>`:`<p class="hint">Noch keine Biere. Etwa sechs sind ideal.</p>`}
    <button type="button" class="add" id="addBier">+ Bier hinzufügen</button>`;
}
function biereBlatt(){ blatt(`Biere (${D.proben.length})`, `<div class="stack">${biereHtml()}</div>`); biereVerdrahten($("#sheetBody"), biereBlatt); }
function biereVerdrahten(wurzel, danach = () => {}){
  wurzel.querySelector("#addBier").onclick = () => bierWaehlen();
  wurzel.querySelectorAll("[data-up],[data-down]").forEach(b => b.onclick = () => { const i = +(b.dataset.up ?? b.dataset.down); tauschen(i, b.dataset.up != null ? i-1 : i+1); });
  wurzel.querySelectorAll("[data-raus]").forEach(b => b.onclick = () => {
    const p = D.proben.find(x=>x.id===b.dataset.raus), n = D.bewertungen.filter(x=>x.probe_id===p.id).length;
    bestaetigen(`„${p.bier.name}“ herausnehmen?`, n ? `Dabei gehen ${n} Bewertungen für dieses Bier verloren.` : "Das Bier bleibt in der Bierliste und kann später wieder hinzugefügt werden.", "Herausnehmen", async () => {
      const {error} = await sb.from("proben").delete().eq("id", p.id);
      if(error){ toast(fehlertext(error)); return; }
      await neuNummerieren(D.proben.filter(x=>x.id!==p.id)); toast("Herausgenommen"); await detailLaden(); danach();
    }, true);
  });
}

/* ---------- Zwischenstand und Noten ---------- */
function standHtml(){
  const {proben, bewertungen} = D;
  if(!bewertungen.length) return `<p class="hint">Noch keine Bewertungen.</p>`;
  return rangTabelle(proben.map(p=>{const a=auswertung(p.id);return {id:p.id, nummer:p.nummer, titel:p.bier.name, unter:["Probe "+probeKz(p.nummer), bierZeile(p.bier)].filter(Boolean).join(" · "), bild:Bilder.bier(p.bier), schnitt:a.schnitt, anzahl:a.anzahl};}), {klick:true})
    + `<p class="hint">Ein Bier auswählen zeigt alle Bewertungen und das Geschmacksprofil.</p>`;
}
function standVerdrahten(wurzel){
  wurzel.querySelectorAll(".rank li[data-id]").forEach(li => { const f = () => probeDetail(li.dataset.id); li.onclick = f; li.onkeydown = e => { if(e.key==="Enter"||e.key===" "){ e.preventDefault(); f(); } }; });
}
function standBlatt(){ blatt("Zwischenstand", standHtml()); standVerdrahten($("#sheetBody")); }

/* ---------- Fotos ----------
   Titelbild und Galerie (privater Bucket „verkostung-galerie“): ansehen, beschriften, zuschneiden, löschen – auch Fotos
   der Gäste. Hochladen geht seit 01.01.2027 nur noch beim Mitbewerten; auf dieser Seite hat es nie jemand benutzt. */
function fotosHtml(){
  const {v, galerie} = D;
  return `<div class="fotos-admin">${Bilder.feldHtml("titelFeld", v.bild_titel, {art:"frei", beschriftung:"Titelbild"})}</div>
    ${v.status === "vorbereitung" ? "" : `<h4 class="sub" id="galerieTitel">Galerie (${galerie.length})</h4><div id="galerieBox"></div>`}`;
}
function fotosBlatt(){ blatt(D.v.status === "vorbereitung" ? "Titelbild" : "Fotos und Titelbild", fotosHtml()); fotosVerdrahten(); }
function fotosVerdrahten(){
  const {v} = D;
  Bilder.feldVerdrahten("titelFeld", {art:"frei", basis:`verkostungen/${v.id}/titel`, titel:"Titelbild", geaendert: async p => {
    const {error} = await sb.from("verkostungen").update({bild_titel: p}).eq("id", v.id);
    if(error){ toast(fehlertext(error)); return; }
    if(v.bild_titel && v.bild_titel !== p) Bilder.loeschen(v.bild_titel);
    v.bild_titel = p; toast(p ? "Titelbild gespeichert" : "Titelbild entfernt");
  }});
  const box = $("#galerieBox"); if(!box) return;
  const name = id => (D.teilnehmer.find(t=>t.id===id)||{}).name;
  Bilder.galerieModul({el: box, bucket: "verkostung-galerie", zeilen: D.galerie, ohneHochladen: true,
    leer: "Noch keine Fotos. Hochladen könnt ihr sie am Abend beim Mitbewerten, bis zu neun pro Person.",
    info: z => z.teilnehmer_id ? `von ${name(z.teilnehmer_id) || "einem Gast"}` : "",
    basis: () => `verkostungen/${v.id}/galerie/${crypto.randomUUID()}`,
    aendern: async (z, patch) => (await sb.from("verkostung_bilder").update(patch).eq("id", z.id)).error,
    entfernen: async z => { const {error} = await sb.from("verkostung_bilder").delete().eq("id", z.id); if(!error){ D.galerie = D.galerie.filter(x=>x.id!==z.id); $("#galerieTitel").textContent = `Galerie (${D.galerie.length})`; } return error; },
  });
}

async function neuNummerieren(liste){
  const rows = liste.map((p,i)=>({id:p.id, verkostung_id:D.v.id, bier_id:p.bier_id, nummer:i+1})).filter((r,i)=>liste[i].nummer!==r.nummer);
  if(!rows.length) return;
  const {error} = await sb.from("proben").upsert(rows);
  if(error) toast(fehlertext(error));
}
async function tauschen(i, j){
  const l = D.proben.slice(); [l[i], l[j]] = [l[j], l[i]];
  await neuNummerieren(l); detailLaden();
}

/* Detail einer Probe: alle Bewertungen, Profil, Ausblenden */
function probeDetail(probeId){
  const p = D.proben.find(x=>x.id===probeId); if(!p) return;
  const alle = D.bewertungen.filter(b=>b.probe_id===probeId).sort((a,b)=>b.note-a.note);
  const sichtbar = alle.filter(b=>!b.ausgeblendet);
  const tn = id => D.teilnehmer.find(t=>t.id===id)?.name || "Gast";
  const profil = MERKMALE.flatMap(([,l])=>l).map(([k,label,l,r])=>{
    const w = sichtbar.map(b=>b.merkmale?.[k]).filter(x=>x!=null);
    if(!w.length) return "";
    const m = w.reduce((a,x)=>a+x,0)/w.length;
    return `<div class="pf"><span class="pf-l">${esc(l)}</span><span class="pf-t"><i style="left:${m*10}%"></i></span><span class="pf-r">${esc(r)}</span><small class="pf-n">${esc(label)} · ${w.length}×</small></div>`;
  }).join("");
  const zaehle = (feld, nur = () => true) => { const c = new Map(); sichtbar.forEach(b=>(b[feld]||[]).filter(nur).forEach(t=>c.set(t,(c.get(t)||0)+1))); return [...c].sort((a,b)=>b[1]-a[1]).map(([t,n])=>`<span class="tag">${esc(eindruck(t))} ${n}×</span>`).join(" "); };
  const a = auswertung(probeId);
  const body = `<p class="hint">${esc(bierZeile(p.bier))}</p>
    ${Bilder.bierFotos(p.bier)}
    <div class="stats mini"><div class="stat"><b class="num ${gradeCls(a.schnitt)}">${note(a.schnitt)}</b><span>Ø Gesamtnote</span></div><div class="stat"><b class="num">${a.anzahl}</b><span>Bewertungen</span></div></div>
    ${sec("Geschmacksprofil", profil)}
    ${sec("Geruch", zaehle("geruch", t => !istGeschmack(t)))}
    ${sec("Geschmack", zaehle("geruch", istGeschmack))}
    ${sec("Fehlaromen", zaehle("fehler"))}
    ${sec("Einzelne Bewertungen", alle.length ? `<div class="bw">${alle.map(b=>`<div class="bw-row${b.ausgeblendet?" aus":""}">
      <span class="grade ${gradeCls(b.note)}">${b.note}</span>
      <span class="bw-t"><b>${esc(tn(b.teilnehmer_id))}</b>${vermerk(b)}${b.kommentar?`<span class="note">${esc(b.kommentar)}</span>`:""}</span>
      <span class="bw-a">${isAdmin()?`<button class="btn ghost" data-ed="${esc(b.teilnehmer_id)}">Bearbeiten</button>`:""}<button class="btn ghost" data-aus="${esc(b.id)}">${b.ausgeblendet?"Einblenden":"Ausblenden"}</button></span></div>`).join("")}</div>
      <p class="hint">Ausgeblendete Bewertungen zählen nicht fürs Ranking und die Liga.</p>` : "")}
    ${isAdmin()?`<button type="button" class="add" id="nachtragen">+ Bewertung nachtragen</button>`:""}`;
  sheet(probeTitel(p.nummer, p.bier.name), body, `<span class="spacer"></span><button class="btn" id="pdZu">${D.v.status === "laeuft" ? "Zum Zwischenstand" : "Schließen"}</button>`);
  $("#pdZu").onclick = D.v.status === "laeuft" ? standBlatt : closeSheet;
  Bilder.bierFotosVerdrahten($("#sheetBody"));
  $("#sheetBody").querySelectorAll("[data-ed]").forEach(btn => btn.onclick = () => adminBogen(probeId, btn.dataset.ed));
  const nt = $("#nachtragen"); if(nt) nt.onclick = () => adminBogen(probeId, null);
  $("#sheetBody").querySelectorAll("[data-aus]").forEach(btn => btn.onclick = async () => {
    const b = D.bewertungen.find(x=>x.id===btn.dataset.aus);
    btn.disabled = true;
    const {error} = await sb.from("bewertungen").update({ausgeblendet: !b.ausgeblendet}).eq("id", b.id);
    if(error){ btn.disabled = false; toast(fehlertext(error)); return; }
    b.ausgeblendet = !b.ausgeblendet; probeDetail(probeId); detailZeigen();
  });
}

function vermerk(b){
  if(!b.admin_geaendert) return "";
  const wann = new Date(b.admin_geaendert).toLocaleDateString("de-DE");
  if(b.nachgetragen) return `<small class="vermerk">vom Admin nachgetragen am ${esc(wann)}</small>`;
  return `<small class="vermerk">vom Admin geändert am ${esc(wann)}${b.original_note!=null&&b.original_note!==b.note?` · ursprünglich ${b.original_note}`:""}</small>`;
}

/* Admin: Bewertung ändern (teilnehmerId gesetzt) oder nachtragen (null) */
function adminBogen(probeId, teilnehmerId){
  if(!isAdmin()) return;
  const p = D.proben.find(x=>x.id===probeId); if(!p) return;
  const zurueck = () => { detailLaden().then(() => probeDetail(probeId)); };
  if(teilnehmerId){
    const t = D.teilnehmer.find(x=>x.id===teilnehmerId);
    bogenZeigen({
      titel: probeTitel(p.nummer, p.bier.name),
      hint: `Bewertung von ${t?.name||"Gast"} ändern. Die ursprüngliche Note bleibt intern vermerkt.`,
      alt: D.bewertungen.find(b=>b.probe_id===probeId && b.teilnehmer_id===teilnehmerId) || {},
      speichern: f => sb.rpc("vk_admin_bewerten", {p_probe: probeId, p_teilnehmer: teilnehmerId, ...f}),
      fertig: zurueck,
    });
    return;
  }
  const ohne = D.teilnehmer.filter(t => !D.bewertungen.some(b=>b.probe_id===probeId && b.teilnehmer_id===t.id));
  bogenZeigen({
    titel: probeTitel(p.nummer, p.bier.name),
    hint: "Bewertung nachtragen. Sie wird intern als nachgetragen vermerkt.",
    oben: `<div class="grid2"><label class="f" for="nt_wer">Für wen?<select id="nt_wer">${ohne.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join("")}<option value="neu">+ Neuer Teilnehmer …</option></select></label>
      <label class="f" for="nt_name" id="nt_nameWrap"${ohne.length?" hidden":""}>Name<input id="nt_name" maxlength="40"></label></div>`,
    alt: {},
    speichern: async f => {
      let wer = $("#nt_wer").value;
      if(wer === "neu"){
        const n = $("#nt_name").value.trim();
        if(!n) return {error: {code: "P0001", message: "Bitte den Namen des neuen Teilnehmers eingeben."}};
        const r = await sb.rpc("vk_admin_teilnehmer", {p_verkostung: D.v.id, p_name: n});
        if(r.error) return r;
        wer = r.data; $("#nt_wer").insertAdjacentHTML("afterbegin", `<option value="${esc(wer)}" selected>${esc(n)}</option>`); $("#nt_nameWrap").hidden = true;
      }
      return sb.rpc("vk_admin_bewerten", {p_probe: probeId, p_teilnehmer: wer, ...f});
    },
    fertig: zurueck,
  });
  $("#nt_wer").onchange = () => { $("#nt_nameWrap").hidden = $("#nt_wer").value !== "neu"; };
}

/* Bier zur Verkostung hinzufügen: Suche + Filter (lib/bierform.js), sortiert nach „zuletzt verkostet“, oder neu anlegen */
async function bierWaehlen(){
  let biere;
  try{ biere = await BierForm.laden(); }catch(e){ toast(fehlertext(e)); return; }
  const schon = new Set(D.proben.map(p=>p.bier_id));
  const liste = biere.filter(b=>!schon.has(b.id));
  const zeile = b => `<button class="pick" data-b="${esc(b.id)}">${Bilder.bier(b)}<span><b>${esc(b.name)}</b><small>${esc([BierForm.zeile(b), b.letzte ? "zuletzt "+fmtDateLong(b.letzte) : "noch nie verkostet"].filter(Boolean).join(" · "))}</small></span></button>`;
  sheet("Bier hinzufügen", `${liste.length ? `<div id="bFilter" class="bf-leiste"></div><div class="picklist" id="pickList"></div>` : `<p class="hint">Die Bierliste ist leer – oder alle Biere sind schon dabei.</p>`}`,
    `<button class="btn" id="neuesBier">+ Neues Bier</button><span class="spacer"></span><button class="btn" id="bwZu">Abbrechen</button>`);
  $("#bwZu").onclick = closeSheet;
  $("#neuesBier").onclick = () => bierForm(null, {});
  if(liste.length) BierForm.filter($("#bFilter"), liste, gef => {
    $("#pickList").innerHTML = gef.length ? gef.map(zeile).join("") : `<p class="hint">Kein Bier passt. Mit „+ Neues Bier“ unten anlegen.</p>`;
    $("#pickList").querySelectorAll(".pick").forEach(p => p.onclick = async () => { p.disabled = true; await probeAnlegen(p.dataset.b); closeSheet(); detailLaden(); });
  }, {merken: "verkostung", fokus: true});
}
async function probeAnlegen(bierId){
  const nr = Math.max(0, ...D.proben.map(p=>p.nummer)) + 1;
  const {error} = await sb.from("proben").insert({verkostung_id: D.v.id, bier_id: bierId, nummer: nr});
  if(error) toast(error.code==="23505" ? "Dieses Bier ist schon dabei." : fehlertext(error)); else toast("Bier hinzugefügt");
}

/* Bier anlegen oder bearbeiten – Formular aus lib/bierform.js. vorgabe: {name, brauerei, stilName} */
async function bierForm(bier, vorgabe, nachher){
  const hinzufuegen = !bier && D && !nachher;
  await BierForm.oeffnen(bier, {vorgabe, stile: await ladeStile(), knopf: hinzufuegen ? "Anlegen und hinzufügen" : "Anlegen",
    gespeichert: async (id, neu) => {
      if(hinzufuegen){
        await probeAnlegen(id);
        closeSheet(); detailLaden(); return;
      }
      toast(neu ? "Bier angelegt" : "Gespeichert");
      if(nachher) nachher(); else closeSheet();
    }});
}

