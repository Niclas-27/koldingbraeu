/* Koldingbräu – Verkostungen: Gäste-Ansicht (?v=<code>): beitreten, bewerten, Fotos */
"use strict";
const gastKey = () => "kb_gast_"+code;
function gast(){ try{ return JSON.parse(lsGet(gastKey())||"null"); }catch(_){ return null; } }
let gData = null;
const MAX_FOTOS = 9; // muss zu MAX_BILDER in supabase/functions/galerie-hochladen passen (bis 10.11.2026: 3)
// Persönlicher Zugangslink (…?v=<code>&t=<schlüssel>, siehe zugangsLink in common.js): Schlüssel übernehmen und aus
// der Adresszeile entfernen, damit er nicht in Lesezeichen/Verlauf landet.
(function zugangUebernehmen(){
  try{
    const u = new URL(location.href), t = u.searchParams.get("t");
    if(!t || !/^[0-9a-f-]{36}$/i.test(t) || !u.searchParams.get("v")) return;
    lsSet("kb_gast_"+u.searchParams.get("v").trim().toLowerCase(), JSON.stringify({token: t}));
    u.searchParams.delete("t"); history.replaceState(null, "", u.pathname + u.search + u.hash);
  }catch(_){}
})();

/* Während der Verkostung zählt nur sie (Niels, 02.01.2027): ohne Logo, Datumszeile und Fußzeile, siehe body.verkostet in
   tastings.css. Wer schon dabei ist, sieht das Logo auch beim Laden nicht kurz aufblitzen. */
const fokus = an => document.body.classList.toggle("verkostet", !!an);
if(ansicht === "gast" && gast()) fokus(true);

async function gastLaden(still){
  const g = gast();
  const [{data, error}] = await Promise.all([sb.rpc("vk_laden", {p_code: code, p_token: g ? g.token : null}), tischLaden()]);
  if(error){ stopTimer(); fokus(false); main().innerHTML = `<div class="vk-head"><h2>Verkostung</h2></div><p class="empty">${esc(fehlertext(error))}</p><p class="empty"><a href="verkostung.html">Zur Übersicht</a></p>`; return; }
  if(g && !data.ich){ lsSet(gastKey(), null); eigeneGespeichert.clear(); }   // Schlüssel passt nicht (mehr) – neu beitreten
  gData = data;
  // Aufgedeckt: alle springen von selbst auf die volle Ergebnisseite (Rangliste, Bier antippen → Details). Die eigenen
  // Noten nehmen wir je Bier mit, damit die Ergebnisseite „deine Note“ zeigen kann (schema/15 liefert dafür id + bier_id).
  if(data.verkostung.status === "abgeschlossen" && data.verkostung.id){
    stopTimer();
    if(g) eigeneMerken(data, g.token);
    // „&ehrung=1“: die Ergebnisseite beginnt direkt nach dem Aufdecken mit der Siegerehrung (seit 14.11.2026)
    location.replace("verkostung.html?e="+encodeURIComponent(data.verkostung.id)+"&ehrung=1");
    return;
  }
  gastZeigen();
  if(data.verkostung.status !== "abgeschlossen"){
    // Wer alle Biere bewertet hat, wartet nur noch aufs Aufdecken – dann alle 5 statt 15 Sekunden nachfragen
    const meine = meineBewertungen(), alle = data.ich && data.proben.length && data.proben.every(p => meine.has(p.id));
    const abstand = alle ? WARTE_LIVE : MIN_LIVE;
    if(!timer || timerAbstand !== abstand) startTimer(() => gastLaden(true), {abstand, auchMitBlatt: true});
  } else stopTimer();
}

function gastZeigen(){
  const d = gData, v = d.verkostung, ich = d.ich, offen = !v.blind || v.status === "abgeschlossen";
  const meine = ich ? meineBewertungen() : new Map();   // inkl. eben gespeicherter, auch wenn gData noch alt ist
  const dabei = ich && v.status !== "abgeschlossen", laeuft = v.status === "laeuft";
  fokus(dabei || laeuft);
  let h = dabei ? gastKopf(v, ich) : laeuft ? `<div class="vk-head"><div><p class="kicker">Koldingbräu · Verkostung</p><h2>${esc(v.titel)}</h2></div></div>` : `<div class="vk-head">
      <div><p class="kicker">Verkostung</p><h2>${esc(v.titel)}</h2>
      <p class="hint">${esc([fmtDateLong(v.datum), v.ort].filter(Boolean).join(" · "))}${v.blind?" · blind":""} · ${d.teilnehmer} Teilnehmer</p></div>
      ${statusTag(v.status)}
    </div>${v.bild_titel?`<img class="titelbild" src="${esc(Bilder.url(v.bild_titel))}" alt="Titelbild der Verkostung">`:""}`;

  // Mitmachen erst, wenn die Verkostung läuft (seit 07.11.2026; serverseitig über vk_beitreten, schema/13 Teil B)
  // Seit 19.11.2026 als Einladung: erst was wartet, dann die eine Frage, Knopf über die volle Breite, der Hinweis zum
  // Namen kurz darunter statt fünf Zeilen vor dem Feld.
  if(!ich && v.status === "laeuft"){
    const n = d.proben.length, t = d.teilnehmer || 0;
    const titel = n > 1 ? `${n} Biere warten auf dich` : n === 1 ? "Ein Bier wartet auf dich" : "Mach mit";
    const bekannt = tisch && Dolden.gemerkt();   // dieses Handy kennt seine Dolde noch
    h += `<form id="joinForm" class="vk-card stack mitmachen" novalidate>
        ${bekannt ? `<div class="mm-dolde">${Dolden.dolde({...bekannt.profil, gesicht: "zwinkernd"})}<b>Moin ${esc(bekannt.name)}, schön, dass du wieder da bist!</b></div>` : ""}
        <div><h3>${titel}</h3>${t ? `<p class="hint">${t === 1 ? "Eine Person ist" : t + " sind"} schon dabei.</p>` : ""}</div>
        <label class="f" for="j_name">Wie heißt du?<input id="j_name" maxlength="40" autocomplete="given-name" placeholder="Vorname oder Spitzname" required></label>
        <span class="err" id="joinErr"></span>
        <button class="btn primary" type="submit" id="joinBtn">Mitmachen</button>
        <p class="hint mm-klein">Kein Konto nötig. Dein Name steht nach dem Abschluss${tisch ? " mit deiner Dolde" : ""} auf der Ergebnisseite; deine Kommentare erscheinen dort ohne Namen.${tisch ? " Über den Namen findest du beim nächsten Mal deine Dolde wieder." : ""}</p>
      </form>${tischHtml()}`;
  }

  if(v.status === "vorbereitung"){
    h += `<div class="vk-card"><h3>Bald geht’s los</h3><p class="hint">Sobald die Braumeister die Verkostung starten, kannst du hier mitmachen und die Biere bewerten. Die Seite aktualisiert sich von selbst.</p>
      ${offen && d.proben.length ? `<ul class="plain">${d.proben.map(p=>`<li><b class="kz">${probeKz(p.nummer)}</b> ${esc(p.bier.name)} <small class="hint">${esc(bierZeile(p.bier))}</small></li>`).join("")}</ul>` : d.proben.length?`<p class="hint">${d.proben.length} Biere stehen bereit – welche, wird erst am Ende verraten.</p>`:""}
    </div>`;
  }

  if(v.status === "laeuft" && ich){
    const fertig = d.proben.filter(p=>meine.has(p.id)).length;
    h += sec(`Deine Bewertungen · ${fertig} von ${d.proben.length}`, `<div class="proben">${d.proben.map(p=>{
      const m = meine.get(p.id);
      return `<button class="probe${m?" done":""}" data-p="${esc(p.id)}">
        ${offen?Bilder.bier(p.bier):`<span class="pn">${probeKz(p.nummer)}</span>`}
        <span class="pt"><b>${offen?esc(p.bier.name):"Probe "+probeKz(p.nummer)}</b>${offen?`<small>${esc(bierZeile(p.bier))}</small>`:""}</span>
        <span class="pg">${m?`<span class="vh">deine Note </span><span class="grade ${gradeCls(m.note)}">${m.note}</span><span class="aendern" aria-hidden="true">ändern</span>`
          : entwurfDa(p.id) ? "weitermachen" : "bewerten"}</span>
      </button>`;}).join("")}</div>${fertig && fertig === d.proben.length
        ? `<p class="hint alle-bewertet">Alle bewertet – wenn die Braumeister aufdecken, springt diese Seite von selbst zur Siegerehrung.</p>` : ""}`);
  }

  // Zwischenstand erst nach dem Aufdecken: ein Live-Ranking beeinflusst die eigene Bewertung. Die Noten
  // kommen seit schema/12 für Gäste auch gar nicht mehr vorher aus der Datenbank.
  if(v.status === "abgeschlossen" && d.proben.length){
    const zeilen = d.proben.map(p=>({id:p.id, nummer:p.nummer, titel: offen ? p.bier.name : "Probe "+probeKz(p.nummer),
      unter: offen ? bierZeile(p.bier) : "", schnitt:p.schnitt, anzahl:p.anzahl, bild: offen ? Bilder.bier(p.bier) : ""}));
    h += sec("Ergebnis", rangTabelle(zeilen));
  }
  if(v.status === "abgeschlossen" && !ich) h += `<p class="hint">Diese Verkostung ist abgeschlossen.</p>`;
  // Der Tisch steht unter den Bieren: erst bewerten, dann gucken, wer da ist
  if(dabei) h += `${tisch && tisch.length ? `<section class="sec"><h3>Am Tisch · ${tisch.length}</h3>${tischHtml()}</section>` : ""}
    <p class="hint gast-ende">Du bist dabei als <b>${esc(ich.name)}</b>. <button type="button" class="linkbtn" id="notMe">Nicht du?</button></p>`;
  gastFotosAuffrischen();
  // Die Seite fragt während der Verkostung alle 5–15 s nach (gastLaden). Seit 20.11.2026: Hat sich nichts geändert,
  // bleibt die Seite unangetastet – sonst flackerten die Kronkorken bei jedem Nachfragen. Ändert sich etwas (z. B. ein
  // weiterer Gast tritt bei), bleibt ein gerade getippter Name erhalten.
  const tippName = $("#j_name") ? $("#j_name").value : "", tippFokus = document.activeElement && document.activeElement.id === "j_name";
  if(gastZeigen.zuletzt === h && main().firstElementChild) return;
  main().innerHTML = h; gastZeigen.zuletzt = h; tischBewegen();

  const jf = $("#joinForm");
  if(jf){
    const g = (tisch && Dolden.gemerkt()?.name) || lsGet("kb_gastname"); if(tippName) $("#j_name").value = tippName; else if(g) $("#j_name").value = g;
    if(tippFokus) $("#j_name").focus({preventScroll: true});
    jf.onsubmit = async e => { e.preventDefault();
      const name = $("#j_name").value.trim();
      if(!name){ $("#joinErr").textContent = "Bitte deinen Namen eingeben."; return; }
      $("#joinBtn").disabled = true;
      const {data, error} = await sb.rpc("vk_beitreten", {p_code: code, p_name: name});
      if(error){ $("#joinBtn").disabled = false; $("#joinErr").textContent = fehlertext(error); return; }
      lsSet(gastKey(), JSON.stringify({token: data.token, name: data.name})); lsSet("kb_gastname", data.name);
      await doldeMitbringen(data.name); gastLaden();
    };
  }
  const db = $("#doldeBtn"); if(db) db.onclick = doldeAendern;
  const dw = $("#doldeWurf"); if(dw) dw.onclick = doldeNeuWuerfeln;
  // Seit 19.11.2026 mit Rückfrage: Austragen nimmt dem Handy den Schlüssel – die eigenen Bewertungen sind hier danach
  // nicht mehr zu sehen, und wer neu beitritt, wird ein zweiter Teilnehmer.
  const nm = $("#notMe");
  if(nm) nm.onclick = () => bestaetigen(`Du bist nicht ${ich.name}?`,
    `Dann trägst du dich auf diesem Handy aus und kannst mit deinem eigenen Namen mitmachen. Die Bewertungen von ${ich.name} bleiben gespeichert, sind hier aber nicht mehr zu sehen.`,
    "Ja, austragen", () => { entwuerfeLoeschen(); eigeneGespeichert.clear(); lsSet(gastKey(), null); Dolden.merken(null); gastLaden(); });
  main().querySelectorAll(".probe[data-p]").forEach(b => b.onclick = () => bogen(b.dataset.p));
  const tb = main().querySelector(".titelbild"); if(tb) tb.onclick = () => Bilder.zeigen(v.bild_titel);
  const fk = $("#fotosBtn"); if(fk) fk.onclick = gastFotosZeigen;
}

/* Kopf für alle, die dabei sind: eigene Dolde, Titel, Fotos. Mehr steht nicht über den Bieren. */
function gastKopf(v, ich){
  const platz = tisch && meinPlatz(), wurf = nochGewuerfelt();
  const knoepfe = !tisch ? "" : wurf
    ? `<button type="button" class="btn" id="doldeWurf">Neu würfeln</button><button type="button" class="btn" id="doldeBtn">Anpassen</button>`
    : `<button type="button" class="linkbtn" id="doldeBtn">${platz?.profil ? "Dolde ändern" : "Dolde aussuchen"}</button>`;
  return `<div class="ich-zeile${wurf ? " wurf" : ""}">${platz ? Dolden.dolde({...gruppeProfil(platz), krug: false}) : ""}<h2>${esc(v.titel)}</h2>
    <button type="button" class="fotos-knopf" id="fotosBtn">${KAMERA_SVG}<span>Fotos</span></button>${knoepfe ? `<div class="wurf-knoepfe">${knoepfe}</div>` : ""}</div>`;
}

/* Fotos vom Abend (max. MAX_FOTOS je Gast, sehen können sie nur Teilnehmer) liegen seit 02.01.2027 in einem eigenen Blatt
   hinter der Kamera oben rechts. Solange es offen ist, zieht jedes Nachfragen der Seite es mit nach. */
function gastFotosHtml(ich){
  const n = ich.bilder || 0, c = gastGalerieAusCache({code, token: gast().token});
  return (n < MAX_FOTOS
      ? `<div><button type="button" class="btn foto-knopf" id="fotoBtn">${fotoKnopfHtml(n)}</button><span class="err" id="fotoErr"></span><p class="hint foto-hinweis">Nur Fotos, mit denen alle Abgebildeten einverstanden&nbsp;sind.</p></div>`
      : `<p class="hint">Du hast alle ${MAX_FOTOS} Fotos hochgeladen – danke!</p>`)
    + (n ? `<button type="button" class="linkbtn" id="fotoLoeschBtn">Zuletzt hochgeladenes Foto entfernen</button><span class="err" id="fotoLoeschErr"></span>` : "")
    + `<div id="gastGalerie">${c ? gastGalerieHtml(c) : `<p class="hint">Fotos werden geladen …</p>`}</div>`;
}
function gastFotosZeigen(){
  sheet("Fotos vom Abend", `<div class="stack" id="gastFotos"></div>`);
  gastFotosAuffrischen();
}
function gastFotosAuffrischen(){
  const box = $("#gastFotos"), ich = gData?.ich;
  if(!box || $("#sheet").hidden || !ich) return;
  const stand = String(ich.bilder || 0);
  if(box.dataset.stand !== stand && !$("#fotoBtn")?.disabled){
    box.innerHTML = gastFotosHtml(ich); box.dataset.stand = stand;
    const fb = $("#fotoBtn"); if(fb) fb.onclick = gastFoto;
    // Rückfrage vor dem Löschen (seit 19.11.2026): der Link steht direkt unter dem Foto-Knopf, ein Fehltipp war endgültig
    const flb = $("#fotoLoeschBtn"); if(flb) flb.onclick = () => bestaetigen("Foto entfernen?",
      "Dein zuletzt hochgeladenes Foto wird aus den Fotos vom Abend gelöscht.", "Ja, entfernen", gastFotoLoeschen);
  }
  galerieAuffrischen({code, token: gast().token}, false);
}

/* Entwürfe des Bewertungsbogens (bogenZeigen, form.js) hängen am Schlüssel des Gastes – ein anderer Gast auf demselben
   Handy sieht sie also nie. Beim Austragen werden sie mit entfernt. */
const entwurfPrefix = () => { const g = gast(); return g ? "kb_entwurf_"+g.token+"_" : null; };
// Angefangener, noch nicht gespeicherter Bogen: in der Liste „weitermachen“ statt „bewerten“ (seit 19.11.2026)
const entwurfDa = probeId => { const pre = entwurfPrefix(); return !!(pre && lsGet(pre + probeId)); };
function entwuerfeLoeschen(){
  const pre = entwurfPrefix(); if(!pre) return;
  try{ Object.keys(localStorage).filter(k => k.startsWith(pre)).forEach(k => localStorage.removeItem(k)); }catch(_){}
}

/* Eben gespeicherte Bewertungen dieses Gastes, gemerkt bis zum Verlassen der Seite (seit 19.11.2026).
   Nach dem Speichern lädt gastLaden() den Stand neu – „Weiter zu …“ öffnet das nächste Bier aber sofort. Bei langsamem
   Netz war gData dann noch alt: Ein gerade bewertetes Bier galt als offen, und nach dem letzten Bier sprang der Bogen
   zurück zu einem schon bewerteten statt zum Abschluss. Darum zählen hier immer auch die lokal gespeicherten mit. */
const eigeneGespeichert = new Map();
function meineBewertungen(){
  const m = new Map((gData?.ich?.bewertungen||[]).map(b => [b.probe_id, b]));
  eigeneGespeichert.forEach((b, id) => m.set(id, b));
  return m;
}

// Abschlussansicht (seit 19.11.2026): jede Note dort antippen öffnet das Bier direkt auf „Dein Urteil“ – der Text sagt
// ja „Bis dahin kannst du jede Note noch ändern“. Ein Fänger für die ganze Seite, weil die Ansicht im Blatt entsteht.
document.addEventListener("click", e => { const z = e.target.closest(".ende-noten .en-zeile[data-p]"); if(z) bogen(z.dataset.p); });

function bogen(probeId){
  const d = gData, p = d.proben.find(x=>x.id===probeId); if(!p) return;
  const offen = !d.verkostung.blind || d.verkostung.status === "abgeschlossen";
  const pre = entwurfPrefix();
  // Nur eine schon gegebene Note geändert (seit 20.11.2026): knapp „Note geändert · 6 → 7“ statt Zwischenstand bzw.
  // der ganzen „prost!“-Szene, die sich sonst bei jeder Korrektur wiederholt.
  const geaendertHtml = (vorher, note) => `<div class="bogen-ende geaendert">
      <div class="ende-reihe" aria-hidden="true"><span class="ende-deckel">${offen ? Bilder.bier(p.bier) : `<span class="pn">${probeKz(p.nummer)}</span>`}</span></div>
      <h3>${vorher === note ? "Gespeichert" : "Note geändert"}</h3>
      <p class="aenderung"><span class="aenderung-sicht" aria-hidden="true">${vorher === note ? "" : `<span class="grade ${gradeCls(vorher)}">${vorher}</span><span class="pfeil">→</span>`}<span class="grade ${gradeCls(note)}">${note}</span></span>
        <span class="vh">${vorher === note ? `Note ${note}` : `von ${vorher} auf ${note}`}</span></p>
      <p class="hint">${offen ? esc(p.bier.name) : "Probe "+probeKz(p.nummer)}</p>
    </div>`;
  bogenZeigen({
    entwurf: pre ? pre + probeId : null,
    titel: probeTitel(p.nummer, offen ? p.bier.name : ""),
    hint: offen ? bierZeile(p.bier) : "",
    alt: meineBewertungen().get(probeId) || {},
    startAmUrteil: meineBewertungen().has(probeId),   // schon bewertet: zum Ändern gleich die Note zeigen
    speichern: async f => {
      const r = await sb.rpc("vk_bewerten", {p_code: code, p_token: gast().token, p_probe: probeId, ...f});
      if(!r.error) eigeneGespeichert.set(probeId, {probe_id: probeId, note: f.p_note, merkmale: f.p_merkmale, geruch: f.p_geruch,
        fehler: f.p_fehler, nochmal: f.p_nochmal, kommentar: f.p_kommentar});
      return r;
    },
    fertig: () => gastLaden(),
    geschlossen: () => { if(gData && $(".proben")) gastZeigen(); },   // Liste zeigt angefangene Entwürfe sofort als „weitermachen“
    // Nach dem Speichern „Weiter zu Probe X“: das nächste noch nicht bewertete Bier (in Reihenfolge, danach von vorn)
    naechste: () => {
      const bewertet = new Set(meineBewertungen().keys()); bewertet.add(probeId);
      const sortiert = d.proben.slice().sort((a,b)=>a.nummer-b.nummer), i = sortiert.findIndex(x=>x.id===probeId);
      const n = [...sortiert.slice(i+1), ...sortiert.slice(0,i)].find(x=>!bewertet.has(x.id));
      return n ? {label: "Weiter zu " + probeTitel(n.nummer, offen ? n.bier.name : ""), oeffnen: () => bogen(n.id)} : null;
    },
    // Alle Biere bewertet (seit 19.11.2026): Kronkorken-Reihe, die eigenen Noten und was als Nächstes passiert –
    // vorher schloss sich das Blatt nur mit einem Toast, und Gäste wussten nicht, ob sie fertig sind.
    // Nach dem Speichern, wenn noch Biere offen sind (seit 19.11.2026): „1 von 3 bewertet“ als Kronkorken-Reihe – bewertete
    // Kronkorken voll, offene blass, der eben bewertete landet. Darunter die eigene Note in der Notenampel-Farbe.
    zwischenstand: (note, vorher) => {
      if(vorher != null) return geaendertHtml(vorher, note);
      const bewertet = new Set(meineBewertungen().keys()); bewertet.add(probeId);
      const sortiert = d.proben.slice().sort((a,b)=>a.nummer-b.nummer);
      return `<div class="bogen-zwischen">
        <div class="zw-reihe${sortiert.length > 6 ? " viele" : ""}" aria-hidden="true">${sortiert.map(x => `<span class="zw-deckel${bewertet.has(x.id) ? " an" : ""}${x.id === probeId ? " neu" : ""}">${offen ? Bilder.bier(x.bier) : `<span class="pn">${probeKz(x.nummer)}</span>`}</span>`).join("")}</div>
        <h3>${bewertet.size} von ${sortiert.length} bewertet</h3>
        <p class="hint">Deine Note für ${offen ? esc(p.bier.name) : "Probe "+probeKz(p.nummer)}: <span class="grade ${gradeCls(note)}">${note}</span></p>
      </div>`;
    },
    abschlussTitel: d.verkostung.titel,
    abschluss: (note, vorher) => {
      if(vorher != null) return geaendertHtml(vorher, note);   // nur eine Note geändert: keine zweite „prost!“-Szene
      const noten = new Map([...meineBewertungen()].map(([id, b]) => [id, b.note])); noten.set(probeId, note);
      const sortiert = d.proben.slice().sort((a,b)=>a.nummer-b.nummer);
      const name = x => esc(probeTitel(x.nummer, offen ? x.bier.name : ""));
      return `<div class="bogen-ende">
        <div class="ende-reihe${sortiert.length > 6 ? " viele" : ""}" aria-hidden="true">${sortiert.map((x,i)=>`<span class="ende-deckel" style="--i:${i}">${offen ? Bilder.bier(x.bier) : `<span class="pn">${probeKz(x.nummer)}</span>`}</span>`).join("")}</div>
        <h3>${sortiert.length === 1 ? "Bewertet" : `Alle ${sortiert.length} bewertet`} – prost!</h3>
        <ul class="ende-noten">${sortiert.map(x=>{ const n = noten.get(x.id);
          return `<li><button type="button" class="en-zeile" data-p="${esc(x.id)}" aria-label="${name(x)}, deine Note ${n ?? '–'}, ändern"><span class="en-name">${name(x)}</span>${n == null ? "" : `<span class="en-rechts"><span class="grade ${gradeCls(n)}">${n}</span><span class="aendern" aria-hidden="true">ändern</span></span>`}</button></li>`; }).join("")}</ul>
        <p class="hint">Wenn die Braumeister aufdecken, springt diese Seite von selbst zur Siegerehrung. Lass sie einfach offen. Bis dahin kannst du jede Note noch ändern.</p>
      </div>`;
    },
  });
}

async function bmHinweis(){
  const {data} = await sb.from("verkostungen").select("id").eq("code", code).maybeSingle();
  if(data){ const n = $("#notice"); n.hidden = false; n.innerHTML = `Du bist als Braumeister angemeldet. <a href="verkostung.html?id=${esc(data.id)}">Zur Verwaltung dieser Verkostung</a>`; }
}

/* Galerie in der Gästeansicht nachladen (höchstens einmal pro Minute, nach eigenem Hochladen/Löschen sofort) */
async function galerieAuffrischen(anfrage, erzwingen){
  const d = await gastGalerieLaden(anfrage, erzwingen), box = $("#gastGalerie");
  if(!box) return;
  if(!d){ box.innerHTML = `<p class="hint">Die Fotos konnten gerade nicht geladen werden.</p>`; return; }
  // unveränderte Galerie nicht neu zeichnen (sonst flackern die Fotos bei jedem Nachfragen, 20.11.2026)
  const html = gastGalerieHtml(d); if(box.dataset.zuletzt === html) return;
  box.innerHTML = html; box.dataset.zuletzt = html; gastGalerieVerdrahten(box, d);
}

/* Gast lädt ein Foto für die Galerie hoch – über die Edge Function „galerie-hochladen“ (prüft Code, Schlüssel, max. 9).
   Seit 10.11.2026 ohne den zweiten Zuschnitt-Schritt (Vorschau-Quadrat wird mittig gesetzt). */
/* Foto-Knopf (seit 19.11.2026 ein richtiger Knopf mit Kamera statt „+ Foto hinzufügen“ gestrichelt): Fotos gehören zum
   Ritual und sollen nicht wie Kleingedrucktes aussehen. Der Hinweis, wer die Fotos sieht, steht jetzt im Auswahl-Dialog. */
const KAMERA_SVG = `<svg class="kamera" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3.5 8.5a2 2 0 0 1 2-2h2.2l1.5-2h5.6l1.5 2h2.2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.8" r="3.6"/></svg>`;
const fotoKnopfHtml = n => `${KAMERA_SVG}<span>Foto hinzufügen</span><small class="foto-zahl">${n} von ${MAX_FOTOS}</small>`;

async function gastFoto(){
  const erg = await Bilder.waehlen({form: "frei", titel: "Foto vom Abend", ohneVorschau: true, ohneZuschnitt: true,
    hinweis: "Sehen können das Foto nur die Teilnehmer dieser Verkostung und die Braumeister."});
  if(!erg) return;
  const btn = $("#fotoBtn"), err = $("#fotoErr");
  btn.disabled = true; btn.innerHTML = `${KAMERA_SVG}<span>Wird hochgeladen …</span>`; err.textContent = "";
  const fd = new FormData();
  fd.append("code", code); fd.append("token", gast().token);
  fd.append("gross", erg.gross, "foto.jpg"); fd.append("klein", erg.klein, "foto_t.jpg");
  // Für „Ausschnitt ändern“ durch die Braumeister: Zuschnitt + (nur wenn wirklich beschnitten) das ganze Foto.
  fd.append("ausschnitt", JSON.stringify(erg.ausschnitt));
  const r = erg.ausschnitt.rahmen, ganz = r.x < 0.002 && r.y < 0.002 && r.w > 0.998 && r.h > 0.998;
  if(erg.basis && !ganz) fd.append("basis", erg.basis, "foto_b.jpg");
  const {error} = await sb.functions.invoke("galerie-hochladen", {body: fd});
  if(error){
    let msg = "Hochladen fehlgeschlagen."; try{ const j = await error.context.json(); if(j && j.fehler) msg = j.fehler; }catch(_){}
    btn.disabled = false; btn.innerHTML = fotoKnopfHtml(gData?.ich?.bilder || 0); err.textContent = msg; return;
  }
  btn.disabled = false;   // erst dann zeichnet gastFotosAuffrischen den neuen Stand
  toast("Foto hochgeladen"); await gastGalerieLaden({code, token: gast().token}, true); gastLaden();
}

/* Gast entfernt sein zuletzt hochgeladenes Foto wieder – über die Edge Function „galerie-loeschen“ */
async function gastFotoLoeschen(){
  const btn = $("#fotoLoeschBtn"), err = $("#fotoLoeschErr");
  btn.disabled = true; err.textContent = "";
  const {error} = await sb.functions.invoke("galerie-loeschen", {body: {code, token: gast().token}});
  if(error){
    let msg = "Löschen fehlgeschlagen."; try{ const j = await error.context.json(); if(j && j.fehler) msg = j.fehler; }catch(_){}
    btn.disabled = false; err.textContent = msg; return;
  }
  toast("Foto entfernt"); await gastGalerieLaden({code, token: gast().token}, true); gastLaden();
}
