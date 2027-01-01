/* Koldingbräu – Verkostungen: Übersicht (ohne Parameter): bisherige Verkostungen als Karten, für Braumeister zusätzlich laufende/geplante */
"use strict";
/* Karten für laufende und geplante Abende, laufende zuerst; knoepfe(v) liefert die Knöpfe */
function abendKarten(liste, knoepfe){
  const t = new Date(), heute = [t.getFullYear(), t.getMonth()+1, t.getDate()].map(n => String(n).padStart(2, "0")).join("-");
  const wann = v => v.datum !== heute ? wannWo(v) : ["Heute" + (v.uhrzeit && v.status !== "laeuft" ? `, ${String(v.uhrzeit).slice(0,5)} Uhr` : ""), v.ort].filter(Boolean).join(" · ");
  const was = v => [v.anzahlProben ? `${v.anzahlProben} ${v.anzahlProben===1?"Bier":"Biere"}` : "Noch keine Biere", v.blind ? "blind" : "", v.teilnehmer ? `${v.teilnehmer} am Tisch` : ""].filter(Boolean).join(" · ");
  return [...liste].sort((a, b) => (b.status==="laeuft") - (a.status==="laeuft")).map(v => `<section class="vk-card abend">
      <div class="abend-text"><div class="abend-kopf"><h3>${esc(v.titel)}</h3>${statusTag(v.status)}</div><p>${esc(wann(v))}<br>${esc(was(v))}</p></div>
      <div class="abend-knoepfe">${knoepfe(v)}</div>
    </section>`).join("");
}
async function listeLaden(){
  stopTimer();
  const archiv = await sb.rpc("vk_archiv");
  let h = `<div class="vk-head"><h2>Verkostungen</h2>
    ${isBM()?`<div class="top-actions"><a class="btn" href="bierkeller.html">Bierkeller</a>${KB.darf("verkostungen")?`<button class="btn primary neu-knopf" id="neuBtn">+ Neue Verkostung</button>`:""}</div>`:""}</div>`;
  // Oben steht nur etwas, wenn ein Abend ansteht oder läuft (seit 01.01.2027, vorher immer das Code-Feld).
  // Den Code tippen Gäste auf der Ankündigungsseite ein (?a=), Braumeister brauchen ihn nicht.
  if(isBM()){
    const {data, error} = await sb.from("verkostungen").select("id,titel,datum,uhrzeit,ort,blind,status,code").neq("status","abgeschlossen").order("datum").order("angelegt");
    if(error) h += `<p class="empty">${esc(fehlertext(error))}</p>`;
    else if(data.length){
      const ids = data.map(v=>v.id);
      // Zählen ohne PostgREST-Aggregatfunktion (die ist standardmäßig gesperrt): einfach die Zeilen laden und zählen.
      const [pr, tn] = await Promise.all([
        sb.from("proben").select("verkostung_id").in("verkostung_id", ids),
        sb.from("teilnehmer").select("verkostung_id").in("verkostung_id", ids),
      ]);
      const zaehlen = (rows, id) => (rows||[]).filter(r=>r.verkostung_id===id).length;
      h += abendKarten(data.map(v => ({...v, anzahlProben: zaehlen(pr.data, v.id), teilnehmer: zaehlen(tn.data, v.id)})), v => {
        const leiten = KB.darf("verkostungen"), id = encodeURIComponent(v.id);
        if(v.status === "laeuft") return `<a class="btn primary" href="verkostung.html?v=${encodeURIComponent(v.code)}">Mitbewerten</a>${leiten ? `<a class="btn" href="verkostung.html?id=${id}">Leiten</a>` : ""}`;
        return leiten ? `<a class="btn" href="verkostung.html?id=${id}">Vorbereiten</a>` : `<a class="btn" href="verkostung.html?a=${id}">Einladung ansehen</a>`;
      });
    }
  } else {
    // Öffentliche Ankündigung für nicht angemeldete Gäste: zeigt an, dass etwas kommt, ohne Code oder Teilnehmernamen zu verraten.
    const {data, error} = await sb.rpc("vk_angekuendigt");
    if(!error && data) h += abendKarten(data, v => v.status === "laeuft"
      ? `<a class="btn" href="verkostung.html?a=${encodeURIComponent(v.id)}#ankCode">Mit Code mitmachen</a>`
      : `<a class="btn" href="verkostung.html?a=${encodeURIComponent(v.id)}">Einladung ansehen</a>`);
  }
  if(archiv.error) h += `<p class="empty">${esc(fehlertext(archiv.error))}</p>`;
  else if(!archiv.data.length) h += `<p class="empty">${isBM()?"Noch keine abgeschlossene Verkostung. Leg über das Plus eine an.":"Noch keine abgeschlossenen Verkostungen."}</p>`;
  else h += sec("Bisherige Verkostungen", `<div class="vk-cards">${archiv.data.map(v => {
      const sieger = v.proben.find(p => p.schnitt != null);
      const inhalt = `<span class="d">${esc([fmtDateLong(v.datum), v.ort].filter(Boolean).join(" · "))}</span>
        <b class="t">${esc(v.titel)}</b>
        <span class="m">${v.proben.length} ${v.proben.length===1?"Bier":"Biere"}${(v.namen||[]).length ? " · mit "+esc(v.namen.join(", ")) : ""}</span>
        ${sieger?`<span class="w">${Bilder.bier(sieger)}<span>${esc(sieger.name)}</span><b class="num ${gradeCls(sieger.schnitt)}">${note(sieger.schnitt)}</b></span>`:""}`;
      // Vorschau: Bierdeckel-Reihe aus den Kronkorken; das eigene Titelfoto nur, wenn „eigenes Foto“ eingeschaltet ist
      const bild = v.eigenes_foto && v.bild_titel ? `<img class="vt-bild" src="${esc(Bilder.url(v.bild_titel, true))}" alt="" loading="lazy">`
        : v.proben.length ? Bilder.deckelVorschau(v)
        : v.bild_titel ? `<img class="vt-bild" src="${esc(Bilder.url(v.bild_titel, true))}" alt="" loading="lazy">` : "";
      return bild
        ? `<a class="vk-tile mit-titel" href="verkostung.html?e=${esc(v.id)}">
        ${bild}
        <div class="vt-body">${inhalt}</div>
      </a>`
        : `<a class="vk-tile" href="verkostung.html?e=${esc(v.id)}">${inhalt}</a>`;
      }).join("")}</div>`);
  main().innerHTML = h;
  if($("#neuBtn")){ $("#neuBtn").onclick = () => vkForm(null); }
}

