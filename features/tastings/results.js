/* Koldingbräu – Verkostungen: öffentliche Ergebnisseite einer abgeschlossenen Verkostung (?e=<uuid>) */
"use strict";
async function ergebnisLaden(){
  stopTimer();
  const [{data, error}] = await Promise.all([sb.rpc("vk_ergebnis", {p_id: ergebnisId}), eigeneNachholen(ergebnisId), rundeLaden(ergebnisId)]);
  if(error){ main().innerHTML = `<p><a class="back" href="verkostung.html">← Alle Verkostungen</a></p><p class="empty">${esc(fehlertext(error))}</p>`; return; }
  const v = data.verkostung, proben = rangfolge(data.proben);
  // Eigene Noten (nur auf dem Gerät des Gastes: eigeneMerken/eigeneNachholen in common.js)
  let meine = {}; try{ meine = JSON.parse(lsGet("kb_meine_"+ergebnisId)||"{}") || {}; }catch(_){}
  const meinTxt = p => meine[p.bier_id] != null ? `deine Note ${meine[p.bier_id]}` : "";
  // Eigene Lage auf der Geschmackskarte je Bier ([suesse, bitter]) – ebenfalls nur auf diesem Gerät (guest.js)
  let meineK = {}; try{ meineK = JSON.parse(lsGet("kb_meine_k_"+ergebnisId)||"{}") || {}; }catch(_){}
  // … und auf der Duftkarte ([richtung, staerke], seit 28.11.2026)
  let meineD = {}; try{ meineD = JSON.parse(lsGet("kb_meine_d_"+ergebnisId)||"{}") || {}; }catch(_){}
  document.title = v.titel + " · Koldingbräu";
  // Plätze vergeben (gleicher Schnitt = gleicher Platz)
  plaetzeVergeben(proben);
  // Titel pro Bier (seit 14.11.2026, common.js) und die Zusammenfassung in ein, zwei Sätzen (proben.zusammenfassung,
  // schema/17, sonst automatisch: kurzText in common.js) – beides steht in der Siegerehrung und oben in den aufgeklappten Bierdetails.
  const titel = vkTitel(proben), titelVon = p => titel.get(p) || [];
  const kurz = p => { const t = vkTitelHtml(titelVon(p)), z = kurzText(p);
    return t || z ? `<div class="kurz">${t?`<p class="vk-titel-zeile">${t}</p>`:""}${z?`<p class="kurz-text">${esc(z)}</p>`:""}</div>` : ""; };
  // Bei Blindverkostungen steht der Probenbuchstabe vom Abend als Etikett am Kronkorken – so finden die Gäste beim
  // Aufdecken ihren Favoriten vom Abend wieder (seit 10.11.2026).
  const bild = p => v.blind ? `<span class="bb-nr">${Bilder.bier(p)}<span class="probe-nr" title="Probe ${probeKz(p.nummer)}" aria-label="Probe ${probeKz(p.nummer)}">${probeKz(p.nummer)}</span></span>` : Bilder.bier(p);

  // Einzelnoten (seit 22.12.2026): je Gast ein Kronkorken über seiner Note, alle Noten 0–10 beschriftet, eigene markiert.
  // Kennt dieses Gerät die eigene Dolde, sitzt sie auf dem Stapel der eigenen Note (nur hier zu sehen).
  const ichDolde = Dolden.gemerkt();
  const noten = p => {
    const zahl = Array.from({length:11}, (_,i) => p.noten.filter(n => n === i).length), max = Math.max(...zahl), du = meine[p.bier_id];
    return `<div class="stapel${du!=null&&ichDolde?" mit-dolde":""}" role="img" aria-label="Einzelnoten: ${zahl.map((n,i) => n ? `${n}-mal ${i}` : "").filter(Boolean).join(", ")}">${zahl.map((n,i) =>
        `<div class="${n?"hat":""}${i===du?" du":""}">${i===du&&ichDolde?Dolden.dolde({...ichDolde.profil, krug: false}):""}${n?notenStapel(n, max):""}<span class="z"><b>${i}</b></span></div>`).join("")}</div>
      <p class="stapel-legende"><span>Ø <b class="num">${note(p.schnitt)}</b></span>${du!=null?`<span>${ichDolde?"":"<i></i>"}deine Note <b class="num">${esc(du)}</b></span>`:""}</p>`;
  };
  // Geschmackskarte (seit 13.11.2026): je Gast ein Punkt (p.kreis = [[suesse, bitter], …], schema/16), Kreuz = Schnitt.
  // Ohne p.kreis (Datenbank noch nicht erweitert) bleibt nur der Schnitt aus merkmale.
  const kSchnitt = p => {
    if(p.kreis && p.kreis.length) return [p.kreis.reduce((a,k) => a + k[0], 0) / p.kreis.length, p.kreis.reduce((a,k) => a + k[1], 0) / p.kreis.length];
    const m = p.merkmale || {}; return m.suesse && m.bitter ? [m.suesse.wert, m.bitter.wert] : null;
  };
  const kWorte = ([s,b]) => kreisText({x: (s-5)/5, y: (b-5)/5});
  const karte = p => {
    const ds = kSchnitt(p); if(!ds) return "";
    const n = (p.kreis||[]).length, du = meineK[p.bier_id];
    const punkte = (p.kreis||[]).map(([s,b]) => `<i class="k-gast" style="${kartePos(s,b)}"></i>`).join("")
      + (du ? `<i class="k-gast du" style="${kartePos(du[0],du[1])}" title="deine Wahl"></i>` : "")
      + `<i class="k-schnitt" style="${kartePos(ds[0],ds[1])}" title="Schnitt"></i>`;
    return `<div><h4>Geschmacksbild${n?` · ${n} ${n===1?"Stimme":"Stimmen"}`:""}</h4>
      ${karteHtml({klein: true, attr: ` role="img" aria-label="Geschmackskarte: im Schnitt ${esc(kWorte(ds).toLowerCase())}"`, innen: punkte})}
      <p class="k-zus">Ø ${esc(kWorte(ds).toLowerCase())}${du?` · du: ${esc(kWorte(du).toLowerCase())}`:""}</p>
      ${n?`<p class="k-legende"><span><i class="lg-g"></i>Gäste</span>${du?`<span><i class="lg-d"></i>deine Wahl</span>`:""}<span><i class="lg-s"></i>Schnitt</span></p>`:""}</div>`;
  };
  // Duftkarte (seit 28.11.2026): je Gast ein Punkt (p.duft = [[richtung, staerke], …], schema/19), Kreuz = Schnitt.
  // Nur Verkostungen vom 28.11. bis 22.12.2026 haben sie; seitdem steht die Duftstärke als Balken im Geschmacksprofil.
  const dSchnitt = p => p.duft && p.duft.length ? [p.duft.reduce((a,k) => a + k[0], 0) / p.duft.length, p.duft.reduce((a,k) => a + k[1], 0) / p.duft.length] : null;
  const dWorte = ([r,s]) => duftText({x: (r-5)/5, y: (s-5)/5});
  const duftKarte = p => {
    const ds = dSchnitt(p); if(!ds) return "";
    const n = p.duft.length, du = meineD[p.bier_id];
    const punkte = p.duft.map(([r,s]) => `<i class="k-gast" style="${kartePos(r,s)}"></i>`).join("")
      + (du ? `<i class="k-gast du" style="${kartePos(du[0],du[1])}" title="deine Wahl"></i>` : "")
      + `<i class="k-schnitt" style="${kartePos(ds[0],ds[1])}" title="Schnitt"></i>`;
    return `<div><h4>Duft · ${n} ${n===1?"Stimme":"Stimmen"}</h4>
      ${karteHtml({klein: true, pole: POLE_DUFT, attr: ` role="img" aria-label="Duftkarte: im Schnitt ${esc(dWorte(ds).toLowerCase())}"`, innen: punkte})}
      <p class="k-zus">Ø ${esc(dWorte(ds).toLowerCase())}${du?` · du: ${esc(dWorte(du).toLowerCase())}`:""}</p>
      <p class="k-legende"><span><i class="lg-g"></i>Gäste</span>${du?`<span><i class="lg-d"></i>deine Wahl</span>`:""}<span><i class="lg-s"></i>Schnitt</span></p></div>`;
  };
  const profil = p => MERKMALE.flatMap(([,l])=>l).filter(([k]) => p.merkmale[k] && !(kSchnitt(p) && (k === "bitter" || k === "suesse")) && !(dSchnitt(p) && k === "duft_staerke")).map(([k,label,l,r]) =>
      `<div class="pf"><span class="pf-l">${esc(l)}</span><span class="pf-t"><i style="left:${p.merkmale[k].wert*10}%"></i></span><span class="pf-r">${esc(r)}</span><small class="pf-n">${esc(label)}</small></div>`).join("");
  const tags = o => Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([t,n])=>`<span class="tag">${esc(eindruck(t))}${n>1?` ${n}×`:""}</span>`).join(" ");

  // Brauerei und Bierstil stehen seit 22.12.2026 nur noch hier, nicht mehr in der Zeile (Platz)
  const herkunft = p => [bierZeile(p), p.eigen&&!/kolding/i.test(p.brauerei||"")?"selbst gebraut":""].filter(Boolean).join(" · ");
  const detail = p => `${herkunft(p)?`<p class="hint herkunft">${esc(herkunft(p))}</p>`:""}${kurz(p)}${Bilder.bierFotos(p)}
        ${p.noten.length?`<div><h4>Einzelnoten</h4>${noten(p)}</div>`:""}
        ${p.kommentare.length?`<div><h4>Gesagt wurde</h4><ul class="zitate">${p.kommentare.map(k=>`<li>${esc(k)}</li>`).join("")}</ul></div>`:""}
        ${duftKarte(p)}
        ${karte(p)}
        ${profil(p)?`<div><h4>Geschmacksprofil</h4>${profil(p)}</div>`:""}
        ${(() => { const g = Object.fromEntries(Object.entries(p.geruch).filter(([t]) => !istGeschmack(t))), s = Object.fromEntries(Object.entries(p.geruch).filter(([t]) => istGeschmack(t)));
          return (Object.keys(g).length?`<div><h4>Geruch</h4><p>${tags(g)}</p></div>`:"") + (Object.keys(s).length?`<div><h4>Geschmack</h4><p>${tags(s)}</p></div>`:""); })()}
        ${Object.keys(p.fehler).length?`<div><h4>Fehlaromen</h4><p>${tags(p.fehler)}</p></div>`:""}
        <p><a href="liga.html?bier=${esc(p.bier_id)}">In der Liga ansehen →</a></p>`;
  // Alle Biere auf einer Karte: je Bier sein Kronkorken mit dem Probenbuchstaben vom Abend (wie in der Rangliste bei
  // Blindverkostungen) am Schnittpunkt; bewusst ohne Notenfarbe – Grün sah nach Rangfolge aus. Liste nach Probe (A, B, C …).
  const alleKarte = () => {
    const mit = proben.map(p => ({p, ds: kSchnitt(p)})).filter(x => x.ds).sort((a,b) => a.p.nummer - b.p.nummer);
    if(mit.length < 2) return "";
    return `<section class="sec"><h3>Alle Biere auf einer Karte</h3><p class="hint">So lagen die Biere im Schnitt – der Buchstabe am Kronkorken ist die Probe vom Abend.</p>
      ${karteHtml({klein: true, attr: ` role="img" aria-label="Alle Biere auf der Geschmackskarte, Namen in der Liste darunter"`,
        innen: mit.map(({p, ds}) => `<span class="k-bier" style="${kartePos(ds[0],ds[1])}" title="Probe ${probeKz(p.nummer)}: ${esc(p.name)}">${Bilder.bier(p)}<span class="probe-nr" aria-hidden="true">${probeKz(p.nummer)}</span></span>`).join("")})
        .replace('class="karte klein"', 'class="karte klein alle"')}
      <dl class="alle-liste">${mit.map(({p, ds}) => `<dt><span class="probe-nr">${probeKz(p.nummer)}</span></dt><dd><b>${esc(p.name)}</b> · ${esc(kWorte(ds).toLowerCase())}${p.platz?` · Platz ${p.platz}`:""}</dd>`).join("")}</dl></section>`;
  };
  // Seit 10.11.2026 kein Podest mehr: alle Biere in einer einheitlichen Rangliste von Platz 1 bis zum letzten.
  // Der Weg zu „Deine Seite“ steht hier noch einmal groß: Oben rechts sucht ihn nach dem ersten Abend niemand
  const ich = KB.gastHier();
  let h = `${KB.aktionenZeile(["verkostung.html", "Alle Verkostungen"], v.titel, KB.darf("verkostungen") ? ergebnisAktionen(ergebnisId) : [])}
    <div class="vk-head"><div><p class="kicker">Verkostung</p><h2>${esc(v.titel)}</h2>
      <p class="hint">${esc([fmtDateLong(v.datum), v.ort, proben.length+" Biere", v.blind?"blind verkostet":""].filter(Boolean).join(" · "))}</p>
      ${runde?`<button type="button" class="dolden-tisch" id="rundeBtn" aria-label="Die Runde: ${runde.length} Leute. Alle mit Namen ansehen">${gruppeHtml(runde)}</button>`:""}
      ${data.teilnehmer.length?`<p class="hint">Mit ${esc(data.teilnehmer.join(", "))}</p>`:""}</div></div>
    ${proben.filter(p => p.platz).length > 1?`<div class="top-actions"><button type="button" class="btn primary akt-haupt" id="ehrungStart">Siegerehrung ansehen</button></div>`:""}
    ${ich?`<ul class="vw-liste gs-zugang"><li><button type="button" id="deineSeite">${Dolden.dolde({...(ich.profil || Dolden.ausName(ich.name)), krug: false})}<span class="name">Deine Seite<small>Alle deine Abende, Noten und Kommentare</small></span></button></li></ul>`:""}
    ${v.bild_titel?`<img class="titelbild" id="titelbild" src="${esc(Bilder.url(v.bild_titel))}" alt="Titelbild der Verkostung">`:""}
    ${proben.length?`<section class="sec"><h3>Rangliste</h3><p class="hint">Tippe auf ein Bier: Dahinter stecken Einzelnoten, Kommentare und Geschmacksprofil.</p>${v.blind?`<p class="hint">Der Buchstabe am Kronkorken ist die Probe vom Abend.</p>`:""}<ol class="rank erg mit-auf" id="rangliste">${proben.map(p => {
      const offen = kurz(p) || p.kommentare.length || Object.keys(p.merkmale).length || Object.keys(p.geruch).length || Object.keys(p.fehler).length || p.noten.length || p.bild_kronkorken || p.bild_flasche;
      return `<li>
      <details${offen?"":" class=\"leer\""}><summary>
        <span class="pl num">${p.platz?platzHtml(p.platz):"–"}</span>
        <span class="bi">${bild(p)}</span>
        <span class="nm"><b>${esc(p.name)}</b></span>
        <span class="sc"><b class="num ${gradeCls(p.schnitt)}">${note(p.schnitt)}</b></span>
        <span class="fuss"><small class="mt">${p.anzahl} Bew.${titelVon(p).map(s => ` · ${esc(VK_TITEL[s][0])}`).join("")}${meinTxt(p)?` · <b class="meine">${meinTxt(p)}</b>`:""}</small>${offen?`<span class="auf" aria-hidden="true"><span class="auf-zu">Details</span><span class="auf-offen">Schließen</span><svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4l4 4 4-4"/></svg></span>`:""}</span>
        <span class="bar"><i class="${gradeCls(p.schnitt)}" style="width:${p.schnitt==null?0:Math.round(p.schnitt*10)}%"></i></span>
      </summary>
      <div class="erg-detail">
        ${detail(p)}
      </div></details></li>`;}).join("")}</ol></section>`:""}
    ${alleKarte()}
    <div id="gastGalerie"></div>`;
  main().innerHTML = h;
  Bilder.bierFotosVerdrahten(main());
  nurEinsOffen($("#rangliste"));
  const rb = $("#rundeBtn"); if(rb) rb.onclick = () => gruppeListe("Die Runde", runde);
  const tb = $("#titelbild"); if(tb) tb.onclick = () => Bilder.zeigen(v.bild_titel);
  // Siegerehrung: direkt nach dem Aufdecken von selbst (Gästeseite und Verwaltung hängen „&ehrung=1“ an), sonst über
  // den Knopf. Der Zusatz verschwindet gleich wieder aus der Adresse, damit ein Neuladen sie nicht wiederholt.
  if($("#deineSeite")) $("#deineSeite").onclick = () => KB.openGast(ich.schluessel);
  const ehrung = () => siegerehrung({v, proben, titelVon, meine});
  const es = $("#ehrungStart"); if(es) es.onclick = ehrung;
  if(params.get("ehrung") === "1"){
    try{ const u = new URL(location.href); u.searchParams.delete("ehrung"); history.replaceState(null, "", u); }catch(_){}
    if(es) ehrung();
  }
  ergebnisGalerie(v.id);
}

/* Ein Stapel Kronkorken für die Einzelnoten; der unterste liegt vorn. Bei vielen gleichen Noten rücken die Korken enger
   zusammen, damit der Stapel nicht zu hoch wird (max = höchster Stapel dieses Biers, damit alle Stapel vergleichbar bleiben). */
function notenStapel(n, max){
  const zacken = 21, schritt = Math.min(13, 90 / Math.max(1, max - 1)), h = 28 + schritt * (n - 1);
  const d = Array.from({length: zacken * 2}, (_,i) => { const r = i % 2 ? 11.6 : 13, w = Math.PI * i / zacken;
    return `${i ? "L" : "M"}${(r * Math.cos(w)).toFixed(1)} ${(r * Math.sin(w)).toFixed(1)}`; }).join("") + "Z";
  return `<svg viewBox="0 0 28 ${h.toFixed(1)}" aria-hidden="true">${Array.from({length: n}, (_,i) =>
    `<g transform="translate(14 ${(14 + schritt * i).toFixed(1)})"><path d="${d}"/><circle r="9"/></g>`).join("")}</svg>`;
}

/* Rangliste: immer nur ein Bier offen (seit 22.12.2026). Per Skript statt <details name>, weil das ältere iPhones nicht
   kennen und weil sonst das angetippte Bier wegspringt, wenn darüber ein langes zuklappt: Die Seite rutscht um genau
   diese Höhe mit. „click“ feuert auch bei Tastatur, und zwar bevor der Browser das angetippte Bier aufklappt. */
function nurEinsOffen(liste){
  if(!liste) return;
  liste.addEventListener("click", e => {
    const s = e.target.closest("summary"); if(!s || s.parentElement.open) return;
    const vorher = s.getBoundingClientRect().top;
    liste.querySelectorAll("details[open]").forEach(d => { d.open = false; });
    const weg = s.getBoundingClientRect().top - vorher;
    if(weg) window.scrollBy({top: weg, behavior: "instant"});
  });
}

/* Kronkorken-Kanone zur Sieger-Karte (seit 28.11.2026, ersetzt das Konfetti vom 14.11.): Aus beiden unteren Ecken
   schießen in drei Salven Kronkorken hoch, fliegen auf Wurfparabeln (Schwerkraft, etwas Luftwiderstand), taumeln dabei
   (man sieht Ober- und Unterseite), prallen am unteren Rand ab, rollen aus und bleiben kurz als kleiner Haufen liegen.
   Zum Schluss (seit 28.11.2026, statt Ausblenden) rollen alle Deckel zur näheren Seite aus dem Bild. Jeder dritte Deckel ist der Kronkorken des Siegerbiers (Foto oder gezeichneter Platzhalter von der
   Karte), die übrigen in den Farben der Seite – kein Grün/Rot, die gehören den Noten. Gezeichnet auf einem <canvas>:
   rein dekorativ (aria-hidden, fängt keine Klicks ab), endet von selbst und sobald die Karte gewechselt wird.
   Wer im System „Bewegung reduzieren“ eingestellt hat, bekommt keine Kanone. */
const KANONE_ZACKEN = 21;
function kanoneDeckelPfad(ctx, r){   // gezackter Kreis wie Bilder.platzhalter (21 Zacken, Innenradius 43/48)
  ctx.beginPath();
  for(let i = 0; i < KANONE_ZACKEN * 2; i++){
    const rr = i % 2 ? r * 43 / 48 : r, w = Math.PI * i / KANONE_ZACKEN;
    ctx[i ? "lineTo" : "moveTo"](rr * Math.cos(w), rr * Math.sin(w));
  }
  ctx.closePath();
}
// Vorgezeichnete Deckel (Ober- und Unterseite) als kleine Bilder, damit jedes Bild nur noch kopiert wird
function kanoneSprite(r, dpr, malen){
  const c = document.createElement("canvas"), s = Math.ceil(r * 2 + 4);
  c.width = c.height = Math.ceil(s * dpr);
  const g = c.getContext("2d"); g.scale(dpr, dpr); g.translate(s / 2, s / 2); malen(g);
  return c;
}
function kanoneOben(r, dpr, farbe, bild){
  return kanoneSprite(r, dpr, g => {
    kanoneDeckelPfad(g, r);
    if(bild){ g.save(); g.clip(); try{ g.drawImage(bild, -r, -r, r * 2, r * 2); }catch(_){ g.fillStyle = farbe; g.fill(); } g.restore(); }
    else{ g.fillStyle = farbe; g.fill(); }
    g.lineWidth = Math.max(1, r / 12); g.strokeStyle = "rgba(0,0,0,.28)"; kanoneDeckelPfad(g, r); g.stroke();
    if(!bild){ g.beginPath(); g.arc(0, 0, r * .72, 0, Math.PI * 2); g.strokeStyle = "rgba(255,255,255,.4)"; g.lineWidth = Math.max(1, r / 10); g.stroke(); }
    // Glanzkante oben links – der Deckel ist aus Blech
    g.beginPath(); g.arc(0, 0, r * .86, Math.PI * 1.05, Math.PI * 1.55); g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = Math.max(1, r / 9); g.stroke();
  });
}
function kanoneUnten(r, dpr){   // Unterseite: Blech mit Dichtungsscheibe
  return kanoneSprite(r, dpr, g => {
    kanoneDeckelPfad(g, r); g.fillStyle = "#cfc8b8"; g.fill();
    g.lineWidth = Math.max(1, r / 12); g.strokeStyle = "rgba(0,0,0,.3)"; g.stroke();
    g.beginPath(); g.arc(0, 0, r * .7, 0, Math.PI * 2); g.fillStyle = "#e9e3d4"; g.fill();
    g.strokeStyle = "rgba(0,0,0,.12)"; g.lineWidth = 1; g.stroke();
  });
}
// Bild des Siegers von der Karte holen: Foto (<img>, schon geladen) oder gezeichneter Platzhalter (<svg> → Bild)
function kanoneSiegerBild(el){
  return new Promise(fertig => {
    const img = el.querySelector(".eh-bild img.bb"), svg = el.querySelector(".eh-bild .bb svg");
    if(img){ if(img.complete && img.naturalWidth) return fertig(img); img.addEventListener("load", () => fertig(img), {once: true}); img.addEventListener("error", () => fertig(null), {once: true}); return; }
    if(svg){
      const b = new Image(); b.onload = () => fertig(b); b.onerror = () => fertig(null);
      const x = svg.cloneNode(true); x.setAttribute("xmlns", "http://www.w3.org/2000/svg"); x.setAttribute("width", "100"); x.setAttribute("height", "100");
      b.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(x.outerHTML); return;
    }
    fertig(null);
  });
}
function kronkorkenKanone(el, verzoegerung = 0){
  if(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("canvas"); c.className = "eh-kanone"; c.setAttribute("aria-hidden", "true");
  el.appendChild(c);
  const ctx = c.getContext("2d"); if(!ctx){ c.remove(); return; }
  const dpr = Math.min(window.devicePixelRatio || 1, 2), W = window.innerWidth, H = window.innerHeight;
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  const css = getComputedStyle(document.documentElement), v = (n, f) => (css.getPropertyValue(n) || "").trim() || f;
  const farben = [v("--amber", "#e59a3a"), "#e8a93a", "#f3cb72", v("--amber", "#e59a3a"), "#d98a2b", v("--ink", "#efe8dc")];
  const z = (a, b) => a + Math.random() * (b - a);
  const r = Math.max(9, Math.min(15, W / 34));          // Deckelgröße passt sich dem Bildschirm an
  const fuss = el.querySelector(".eh-fuss"), boden = Math.min(H, fuss ? fuss.getBoundingClientRect().top - 4 : H);   // Haufen liegt über den Knöpfen
  const g = H * 2.4;                                    // Schwerkraft in px/s² – fühlt sich auf jedem Bildschirm gleich an
  const unten = kanoneUnten(r, dpr), farbSprites = farben.map(f => kanoneOben(r, dpr, f));
  let siegerSprite = null;
  kanoneSiegerBild(el).then(b => { if(b) siegerSprite = kanoneOben(r, dpr, farben[0], b); });

  const deckel = [], wolken = [];
  // Eine Salve: aus beiden Ecken gleichzeitig, schräg nach innen oben; Scheitel zwischen ~15 % und ~55 % der Höhe
  function salve(n, staerke){
    for(const seite of [-1, 1]){
      const x0 = seite < 0 ? -r : W + r, y0 = H + r;
      wolken.push({x: seite < 0 ? 0 : W, y: H, t: 0});
      for(let i = 0; i < n; i++){
        const hoehe = H * z(.45, .85) * staerke, vy = -Math.sqrt(2 * g * hoehe);
        const winkel = z(58, 80) * Math.PI / 180, vx = -seite * Math.abs(vy) / Math.tan(winkel) * z(.75, 1.15);
        deckel.push({x: x0 + z(-6, 6), y: y0 + z(-4, 8), vx, vy,
          rot: z(0, Math.PI * 2), drall: z(-14, 14),          // Drehung um die eigene Achse
          kipp: z(0, Math.PI * 2), kippTempo: z(-18, 18),     // Taumeln: cos(kipp) < 0 = Unterseite sichtbar
          boden: boden - r * z(.35, 1.6),                         // leicht versetzt, damit ein Haufen entsteht
          sprite: i % 3 === 0 ? "sieger" : farbSprites[(i + (seite > 0 ? 1 : 0)) % farbSprites.length],
          liegt: false, start: 0});
      }
    }
  }
  const plan = [[0, 18, 1], [.32, 14, .85], [.62, 16, 1.05]].map(([t, n, s]) => ({t: verzoegerung + t, n, s, los: false}));
  const dauer = verzoegerung + 4.4, aus = 3;           // ab „dauer“ rollen die Deckel raus, „aus“ ist die Obergrenze dafür
  let t = 0, zuletzt = null;
  function bild(jetzt){
    if(!c.isConnected) return;                           // Karte gewechselt oder Siegerehrung geschlossen
    const dt = zuletzt == null ? 0 : Math.min(1 / 30, (jetzt - zuletzt) / 1000); zuletzt = jetzt; t += dt;
    for(const s of plan) if(!s.los && t >= s.t){ s.los = true; salve(s.n, s.s); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    // „Plopp“ der Kanonen: kurzer heller Ring an der Ecke
    for(const w of wolken){ w.t += dt; if(w.t > .45) continue;
      const k = w.t / .45; ctx.beginPath(); ctx.arc(w.x, w.y, 18 + k * 70, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(243,203,114,${(1 - k) * .7})`; ctx.lineWidth = 6 * (1 - k) + 1; ctx.stroke(); }
    for(const d of deckel){
      if(!d.liegt){
        d.vy += g * dt;
        const luft = Math.exp(-.35 * dt); d.vx *= luft; d.vy *= Math.exp(-.12 * dt);
        d.x += d.vx * dt; d.y += d.vy * dt;
        d.rot += d.drall * dt; d.kipp += d.kippTempo * dt;
        if(d.x < r && d.vx < 0){ d.x = r; d.vx *= -.5; } else if(d.x > W - r && d.vx > 0){ d.x = W - r; d.vx *= -.5; }
        if(d.y >= d.boden && d.vy > 0){
          d.y = d.boden;
          if(d.vy < 160){                                // zu langsam zum Abprallen: liegt, rutscht aus und kippt flach
            d.vy = 0; d.liegt = true; d.ziel = Math.cos(d.kipp) >= 0 || Math.random() < .55 ? 0 : Math.PI;   // meist Oberseite oben – der Haufen soll golden wirken
            d.kipp = ((d.kipp % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); if(d.ziel === 0 && d.kipp > Math.PI) d.ziel = Math.PI * 2;
            d.kippV = d.kippTempo * .15;
          }else{
            d.vy *= -z(.3, .5); d.vx *= .65; d.drall *= .6; d.kippTempo *= z(.4, .7) * (Math.random() < .5 ? -1 : 1);
          }
        }
      }else{                                            // am Boden: ausrollen, ausdrehen, flach legen (gedämpfte Feder = kurzes Wackeln)
        const reib = Math.exp(-5 * dt); d.vx *= reib; d.drall *= reib; d.x += d.vx * dt; d.rot += d.drall * dt;
        d.kippV += (-(d.kipp - d.ziel) * 220 - d.kippV * 9) * dt; d.kipp += d.kippV * dt;
        if(d.raus == null && t >= dauer){ d.raus = t + z(0, .45); d.richtung = d.x < W / 2 ? -1 : 1; }
        if(d.raus != null && t >= d.raus){                // rausrollen: zur näheren Seite beschleunigen, dreht sich wie ein Rad
          d.vx = Math.max(-1600, Math.min(1600, d.vx * Math.exp(5 * dt) + d.richtung * H * 1.4 * dt));
          d.rot = d.rot + d.vx / r * dt * .5;
        }else if(d.x < r){ d.x = r; d.vx = 0; } else if(d.x > W - r){ d.x = W - r; d.vx = 0; }
      }
      const cos = Math.cos(d.kipp), spr = cos < 0 ? unten : (d.sprite === "sieger" ? (siegerSprite || farbSprites[0]) : d.sprite);
      const s = spr.width / dpr;
      ctx.setTransform(dpr, 0, 0, dpr, d.x * dpr, d.y * dpr); ctx.rotate(d.rot); ctx.scale(1, Math.max(.08, Math.abs(cos)));
      ctx.drawImage(spr, -s / 2, -s / 2, s, s);
    }
    const alleDraussen = t > dauer && deckel.every(d => d.x < -r * 2 || d.x > W + r * 2);
    if(t < dauer + aus && !alleDraussen) requestAnimationFrame(bild); else c.remove();
  }
  requestAnimationFrame(bild);
  // Sicherung: ohne Bildwiederholung (Tab im Hintergrund) läuft requestAnimationFrame nicht – dann trotzdem aufräumen
  setTimeout(() => c.remove(), (dauer + aus + 3) * 1000);
}

/* Note der Siegerehrungs-Karte zählt von 0 auf den Schnitt hoch (seit 19.11.2026), nachdem der Kronkorken gelandet ist –
   beim Sieger etwas langsamer. Tabellenziffern (.num), damit nichts springt. Bei „Bewegung reduzieren“ steht sie sofort
   da; ein schneller Kartenwechsel bricht das Zählen ab (das Element ist dann nicht mehr im Dokument). */
function noteHochzaehlen(b, ziel, sieger){
  if(!b || ziel == null || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
  const verz = sieger ? 650 : 380, dauer = sieger ? 1100 : 650, start = performance.now() + verz;
  let fertig = false;
  b.textContent = note(0);
  const schritt = () => {
    if(fertig || !b.isConnected) return;
    const t = Math.min(1, Math.max(0, (performance.now() - start) / dauer)), e = 1 - Math.pow(1 - t, 4);   // ease-out: bremst zum Ziel
    b.textContent = note(t >= 1 ? ziel : Math.round(ziel * e * 10) / 10);
    if(t < 1) requestAnimationFrame(schritt); else fertig = true;
  };
  requestAnimationFrame(schritt);
  // Sicherung: Ohne Bildwiederholung (Bildschirm aus, Tab im Hintergrund) läuft requestAnimationFrame nicht – dann darf
  // die Note nicht auf 0 stehen bleiben. Spätestens nach der Animationszeit steht der echte Wert da.
  setTimeout(() => { if(!fertig && b.isConnected){ fertig = true; b.textContent = note(ziel); } }, verz + dauer + 80);
}

/* Siegerehrung (seit 14.11.2026): eine Karte pro Bier, vom letzten Platz bis zum Sieger – bildschirmfüllend über der
   Ergebnisseite, damit darunter nichts vorab zu sehen ist. Jeder blättert am eigenen Gerät; „Überspringen“ geht immer.
   Die Rangliste selbst bleibt ohne Podest (Wunsch der Tester vom 10.11.2026). */
function siegerehrung({v, proben, titelVon, meine}){
  const reihe = proben.filter(p => p.platz).slice().reverse();
  if(reihe.length < 2 || $(".ehrung")) return;
  let i = 0, startX = null;
  const el = document.createElement("div");
  el.className = "ehrung"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Siegerehrung");
  const rest = [...document.body.children]; rest.forEach(x => { x.inert = true; });
  document.body.appendChild(el); document.body.style.overflow = "hidden";
  const zu = () => { document.removeEventListener("keydown", taste); el.remove(); rest.forEach(x => { x.inert = false; }); document.body.style.overflow = "";
    window.scrollTo(0, 0); const es = $("#ehrungStart"); if(es) es.focus({preventScroll: true}); };
  const weiter = () => { if(i < reihe.length - 1){ i++; zeigen("vor"); } else zu(); };
  const zurueck = () => { if(i > 0){ i--; zeigen("zurueck"); } };
  function taste(e){ if(e.key === "Escape") zu(); else if(e.key === "ArrowRight") weiter(); else if(e.key === "ArrowLeft") zurueck(); }
  function zeigen(richtung = "start"){
    const p = reihe[i], letzte = i === reihe.length - 1, geteilt = reihe.filter(x => x.platz === p.platz).length > 1;
    const z = kurzText(p), t = vkTitelHtml(titelVon(p)), du = meine[p.bier_id];
    el.innerHTML = `<div class="eh-kopf"><p class="kicker">Siegerehrung · ${esc(v.titel)}</p><button type="button" class="btn ghost" data-eh="zu">Überspringen</button></div>
      <div class="eh-karte${p.platz === 1 ? " sieger" : ""}" aria-live="polite">
        ${p.platz === 1 ? `<p class="kicker eh-sieger">Sieger des Abends</p>` : ""}
        <p class="eh-platz">Platz ${p.platz}<small>${geteilt ? "geteilt · " : ""}von ${reihe.length}</small></p>
        <div class="eh-bild"><span class="bb-nr">${Bilder.bier(p, "gross")}${v.blind ? `<span class="probe-nr" title="Probe ${probeKz(p.nummer)}" aria-hidden="true">${probeKz(p.nummer)}</span>` : ""}</span></div>
        <h3>${esc(p.name)}</h3>
        <p class="hint">${esc([v.blind ? "Probe "+probeKz(p.nummer) : "", bierZeile(p)].filter(Boolean).join(" · "))}</p>
        <p class="eh-note"><b class="num ${gradeCls(p.schnitt)}" aria-hidden="true">${note(p.schnitt)}</b><span class="vh">Schnitt ${note(p.schnitt)}</span><span class="hint">${p.anzahl} ${p.anzahl === 1 ? "Bewertung" : "Bewertungen"}</span></p>
        ${du != null ? `<p class="eh-deine">Deine Note <span class="grade ${gradeCls(du)}">${esc(du)}</span></p>` : ""}
        ${t ? `<p class="vk-titel-zeile">${t}</p>` : ""}
        ${z ? `<p class="eh-text">${esc(z)}</p>` : ""}
      </div>
      <div class="eh-fuss"><span class="eh-stand num" aria-label="Karte ${i+1} von ${reihe.length}">${i+1} / ${reihe.length}</span><span class="spacer"></span>
        ${i > 0 ? `<button type="button" class="btn" data-eh="zurueck">Zurück</button>` : ""}<button type="button" class="btn primary" data-eh="weiter">${letzte ? "Zur Rangliste" : "Weiter"}</button></div>`;
    el.querySelector("[data-eh=zu]").onclick = zu;
    el.querySelector("[data-eh=weiter]").onclick = weiter;
    const zb = el.querySelector("[data-eh=zurueck]"); if(zb) zb.onclick = zurueck;
    el.scrollTop = 0; el.querySelector("[data-eh=weiter]").focus({preventScroll: true});
    // Bewegung (seit 19.11.2026): Richtung fürs Hereinschieben der Karte (CSS), dann landet der Kronkorken und die Note
    // zählt hoch; beim Sieger feuert die Kronkorken-Kanone, sobald der Kronkorken gelandet ist.
    el.dataset.richtung = richtung;
    noteHochzaehlen(el.querySelector(".eh-note b"), p.schnitt, p.platz === 1);
    if(p.platz === 1) kronkorkenKanone(el, 0.75);
  }
  // Wischen blättert ebenfalls (wie in der Foto-Großansicht): nach links = weiter, nach rechts = zurück
  el.addEventListener("touchstart", e => { startX = e.touches.length === 1 ? e.touches[0].clientX : null; }, {passive: true});
  el.addEventListener("touchend", e => { if(startX == null) return; const dx = e.changedTouches[0].clientX - startX; startX = null;
    if(Math.abs(dx) > 60){ if(dx < 0) weiter(); else zurueck(); } }, {passive: true});
  document.addEventListener("keydown", taste);
  zeigen();
}

/* Die Galerie direkt aus Datenbank und privatem Bucket, erlaubt per RLS nur für Braumeister (seit 01.01.2027: Seit die
   Ergebnisseite die einzige Anlaufstelle ist, fehlten ihnen dort sonst die Fotos). Gleiche Form wie „galerie-ansehen“,
   nur ohne Schlüssel. */
async function galerieFuerBraumeister(vid){
  const [b, t] = await Promise.all([
    sb.from("verkostung_bilder").select("pfad,teilnehmer_id,angelegt").eq("verkostung_id", vid).order("angelegt"),
    sb.from("teilnehmer").select("id,name").eq("verkostung_id", vid)]);
  if(b.error || !b.data?.length) return null;
  const urls = await Bilder.galerieSignierteUrls(b.data.map(z => z.pfad), 3600), name = new Map((t.data||[]).map(x => [x.id, x.name]));
  const fotos = b.data.filter(z => urls[z.pfad]).map(z => ({...urls[z.pfad], von: z.teilnehmer_id ? name.get(z.teilnehmer_id) || null : "Braumeister", mein: false}));
  return fotos.length ? {fotos} : null;
}

/* Fotos vom Abend – nur für Braumeister und Teilnehmer dieser Verkostung (seit 10.11.2026). Der Browser schickt alle bei sich
   gespeicherten Gast-Schlüssel; „galerie-ansehen“ prüft, ob einer zu dieser Verkostung gehört. Ohne Treffer bleibt
   der Abschnitt für alle außer Braumeistern weg – Besucher ohne Teilnahme sehen keinen Hinweis auf die Galerie. */
function gastSchluessel(vid){
  const t = new Set(); const e = lsGet("kb_gast_e_"+vid); if(e) t.add(e);
  gastZugaenge().forEach(z => t.add(z.token));
  return [...t].slice(0, 20);
}
async function ergebnisGalerie(vid){
  const tokens = gastSchluessel(vid);
  // Angemeldete Braumeister dürfen die Galerie ohnehin sehen, auch auf einem Gerät ohne passenden Gast-Schlüssel
  const d = (tokens.length && await gastGalerieLaden({verkostung_id: vid, tokens})) || (isBM() && await galerieFuerBraumeister(vid));
  const box = $("#gastGalerie");
  if(!d || !box || ergebnisId !== vid) return;
  if(d.token) lsSet("kb_gast_e_"+vid, d.token);
  box.innerHTML = `<section class="sec"><h3>Fotos vom Abend</h3><p class="hint">Nur für die Teilnehmer dieser Verkostung und die Braumeister sichtbar.</p>${gastGalerieHtml(d)}</section>`;
  gastGalerieVerdrahten(box, d);
}

