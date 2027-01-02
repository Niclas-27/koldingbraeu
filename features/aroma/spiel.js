/* Koldingbräu – Nasenspiel: Ansicht der Spieler (?s=<code>): anmelden, schnuppern, tippen, Auflösung, Flunker-Finale.
   Die Seite fragt alle drei Sekunden nach und zeigt, was in der Phase dran ist. Braumeister sehen unten zusätzlich die
   Leiste der Spielleitung (leitung.js) und können dabei selbst mitspielen. */
"use strict";
let d = null;                 // letzte Antwort von nase_laden
let offeneFlasche = null;     // Fläschchen, das gerade getippt wird (id)
let entwuerfe = {};           // noch nicht abgegebene Eingaben je Fläschchen
let luege = null;             // Text im Flunker-Finale, solange er bearbeitet wird
let anmeldeName = lsGet("kb_gastname") || "";
let zuletzt = "", gezeigterStand = null, ladeNummer = 0;

const spielerKey = () => "kb_nase_" + code;
const token = () => lsGet(spielerKey());
/* Wer mitspielt, sieht nur das Spiel: kein Logo, unten nur die Pflichtlinks (wie bei Verkostungen, body.ns-spielt in aroma.css) */
const fokus = an => document.body.classList.toggle("ns-spielt", !!an);
if(ansicht === "spiel" && token()) fokus(true);
const tippZu = id => (d.ich?.tipps || []).find(t => t.flasche === id) || {};
const rundenFlaschen = () => d.flaschen.filter(f => f.runde === d.spiel.runde);
const aktuelle = () => d.flaschen.find(f => f.position === d.spiel.aktuell);

async function spielLaden(){
  const nr = ++ladeNummer;
  const {data, error} = await rpc("nase_laden", {p_code: code, p_token: token()});
  if(nr !== ladeNummer) return;            // eine neuere Anfrage ist schon unterwegs
  if(error){
    if(d && error.code !== "P0002") return;   // kurz kein Netz: Stand stehen lassen
    stopTimer(); $("#leiste").hidden = true;
    main().innerHTML = kopf("Nasenspiel", "Hier riecht’s nach nichts", fehlertext(error)); return;
  }
  if(d && d.spiel.stand !== data.spiel.stand){ offeneFlasche = null; luege = null; entwuerfe = {}; }
  d = data;
  zeichnen(); leisteZeichnen(d, spielLaden);
  if(d.spiel.phase === "ende") stopTimer(); else if(!timer) startTimer(spielLaden);
}

/* ---------- Bausteine ---------- */
const zuschauerHinweis = () => `<p class="notice">Du schaust gerade nur zu. ${d.spiel.phase === "ende" ? "" : `<button class="linkbtn" data-a="einsteigen">Doch noch mitriechen</button>`}</p>`;
const eingabe = (id, label, platzhalter, max) => `<label class="f" for="${id}">${label}<input id="${id}" maxlength="${max}" autocomplete="off" placeholder="${platzhalter}"></label>`;

/* ---------- Ansichten je Phase ---------- */
let zuschauen = false;
function anmeldenHtml(){
  const duefte = d.flaschen.filter(f => f.runde).length, n = d.leute.length, kenn = Dolden.gemerkt();
  return `${kenn ? `<div class="ns-moin">${Dolden.dolde({...kenn.profil, krug: false}, "zwinkern")}</div>` : ""}` +
    kopf(d.spiel.titel, kenn ? `Moin ${kenn.name}, riechst du mit?` : "Riechst du mit?", `${duefte} Düfte warten auf deine Nase.${n ? ` ${mehrzahl(n, "Nase ist", "Nasen sind")} schon dabei.` : ""}`) + `
    <form id="anmeldung" class="ns-anmeldung" novalidate>
      <label class="f" for="n_name">Wie heißt du?<input id="n_name" maxlength="40" autocomplete="given-name" placeholder="Vorname oder Spitzname" required></label>
      <span class="err" id="anmErr" role="alert"></span>
      <button class="btn primary ns-breit" type="submit" id="anmBtn">Mitriechen</button>
      <p class="hint ns-mitte">Kein Konto nötig.</p>
      ${d.leitung ? `<button type="button" class="linkbtn ns-mitte" data-a="zuschauen">Nur leiten, nicht mitriechen</button>` : ""}
    </form>`;
}
function wartezimmerHtml(){
  return kopf(d.spiel.titel, d.ich ? "Gleich geht es los" : "Wer riecht mit?", "Noch kein Bier trinken, frische Nasen riechen besser.") + `
    <div>${leuteHtml(d.leute)}${d.ich ? `<button type="button" class="linkbtn" data-a="avatar">Meinen Avatar ändern</button>` : ""}</div>
    ${sec("So kletterst du", `<ul class="ns-punkte">${[["Blind genau getroffen", "+2"], ["Blind die richtige Richtung", "+1"], ["Danach mit Aromaliste richtig", "+1"], ["Joker, einmal pro Runde", "×2"]].map(([t, p]) => `<li><span>${t}</span><span class="num">${p}</span></li>`).join("")}</ul>`)}`;
}
function regalHtml(){
  const liste = d.spiel.phase === "liste", fl = rundenFlaschen(), t = fl.map(f => tippZu(f.id));
  const fertig = t.filter(x => liste ? x.aroma : x.richtung || x.genau).length, r = d.spiel.runden > 1 ? `Runde ${d.spiel.runde} · ` : "";
  return kopf(r + (liste ? "mit Aromaliste" : "blind"), liste ? "Noch mal riechen, jetzt mit Spickzettel" : "Welches Fläschchen hast du in der Hand?") + `
    <div class="ns-regal">${fl.map((f, i) => { const an = liste ? t[i].aroma : t[i].richtung || t[i].genau;
      return `<button type="button" class="ns-kachel${an ? " getippt" : ""}" data-a="flasche" data-w="${esc(f.id)}"${d.ich ? "" : " disabled"}>${Nasen.flasche(f.buchstabe)}<span class="vh">Fläschchen ${f.buchstabe}: </span><span>${an ? esc(liste ? t[i].aroma : t[i].genau || t[i].richtung) : "schnuppern"}</span>${t[i].joker ? `<span class="ns-joker-marke">${Nasen.korken("×2")}</span>` : ""}</button>`; }).join("")}</div>
    ${d.ich && fertig < fl.length ? `<p class="hint">${fertig ? `${fertig} von ${fl.length} getippt. Nase voll? Kurz am eigenen Ärmel riechen.` : liste ? "Dein blinder Tipp zählt trotzdem." : "Reihenfolge egal, nimm, was frei ist."}</p>` : wartenHtml(d.leute)}`;
}
function entwurf(id){
  if(!entwuerfe[id]){ const t = tippZu(id); entwuerfe[id] = {richtung: t.richtung || "", genau: t.genau || "", erinnert: t.erinnert || "", joker: !!t.joker, aroma: t.aroma || ""}; }
  return entwuerfe[id];
}
const flaschenKopf = (f, titel, text) => `<div class="ns-fkopf"><button type="button" class="btn ghost schliessen" data-a="zurueck" aria-label="Zurück zu den Fläschchen">←</button>${Nasen.flasche(f.buchstabe)}<div><h2>${titel}</h2>${text ? `<p class="hint">${text}</p>` : ""}</div></div>`;
function schnuppernHtml(f){
  const e = entwurf(f.id), anderer = rundenFlaschen().find(x => x.id !== f.id && tippZu(x.id).joker);
  const kachel = (n, em, cls = "") => `<button type="button" class="ns-kachel ${cls}" data-a="richtung" data-w="${n}" aria-pressed="${e.richtung === n}"><span class="em" aria-hidden="true">${em}</span>${n}</button>`;
  return flaschenKopf(f, "Wonach riecht es?") + `
    <div class="ns-richtungen">${RICHTUNGEN.map(([n, em]) => kachel(n, em)).join("")}${kachel("riecht komisch", "🤨", "quer")}</div>
    <div class="ns-felder">${eingabe("t_genau", "Traust du dich? Was genau?", "zum Beispiel Zimt", 40)}
    ${eingabe("t_erinnert", "Erinnert mich an …", "Omas Keller zählt auch", 80)}</div>
    <span class="err" id="tippErr" role="alert"></span>
    <div class="ns-abgeben"><button type="button" class="ns-kachel ns-joker" data-a="joker" aria-pressed="${e.joker}">${Nasen.korken("×2")}<span><b>Joker</b><small>${e.joker ? "gesetzt" : anderer ? `liegt auf ${anderer.buchstabe}` : "zählt doppelt"}</small></span></button>
    <button class="btn primary" data-a="tippen">Tipp abgeben</button></div>`;
}
/* Ein Tipp auf den Duft genügt (seit 02.01.2027), ändern geht über das Fläschchen */
function listeHtml(f){
  const e = entwurf(f.id), t = tippZu(f.id), vorher = [t.richtung, t.genau].filter(Boolean).join(", ");
  return flaschenKopf(f, "Welcher Duft ist es?", vorher ? `Blind getippt: ${esc(vorher)}` : "") + `
    <div class="ns-liste">${d.aromaliste.map(a => { const wo = rundenFlaschen().find(x => x.id !== f.id && tippZu(x.id).aroma === a);
      return `<button type="button" class="ns-kachel" data-a="aroma" data-w="${esc(a)}" aria-pressed="${e.aroma === a}">${esc(a)}${wo ? ` <small>(${wo.buchstabe})</small>` : ""}</button>`; }).join("")}</div>
    <span class="err" id="tippErr" role="alert"></span>
    <p class="hint">Vier Düfte sind Nieten und stecken in keinem Fläschchen.</p>`;
}
function urteil(w){
  if(w.punkte >= 6) return ["Volltreffer mit Joker!", "Bitte einmal verbeugen, vorsichtig mit der Nase."];
  if(w.genau && w.liste) return ["Supernase!", "Dich nehmen sie am Flughafen als Spürhund."];
  if(w.genau) return ["Blind erkannt!", "Und dann hat dich die Liste verwirrt."];
  if(w.richtung && w.liste) return ["Guter Riecher", "Erst die Richtung, dann der Treffer."];
  if(w.liste) return ["Mit Spickzettel geschafft", "Zählt trotzdem."];
  if(w.richtung) return ["Richtung stimmt", "Beim Namen ist die Nase dann abgebogen."];
  return ["Knapp daneben", "Deine Nase hatte wohl kurz Feierabend."];
}
function aufloesungHtml(){
  const f = aktuelle(), w = d.wertung, [titel, text] = w ? urteil(w) : [];
  return `<div class="ns-kopf"><p class="kicker">Auflösung · alle noch mal riechen</p></div>
    <div class="ns-loesung">${Nasen.flasche(f.buchstabe)}<div><p class="hint">Es war …</p><h2>${esc(f.aroma)}</h2></div></div>
    ${w ? `<div class="ns-urteil ${w.punkte ? "gut" : "daneben"}"><span><b>${titel}</b><br>${text}</span><b class="num">+${w.punkte}</b></div>` : ""}
    ${d.saetze.length ? sec("Daran hat es euch erinnert", `<div class="ns-saetze">${d.saetze.map(z => `<button type="button" class="ns-kachel" data-a="prost" data-w="${esc(z.id)}" aria-pressed="${z.prost}"${z.mein || !d.ich ? " disabled" : ""}><span>„${esc(z.text)}“${z.mein ? " <small>von dir</small>" : ""}</span><span class="num">${z.prosts} Prost</span></button>`).join("")}</div>
      ${d.ich ? `<p class="hint">Prost dem lustigsten Satz zu. Wer ihn geschrieben hat, kommt erst am Ende heraus.</p>` : ""}`) : ""}`;
}
const rangSeite = () => kopf("Rangliste", rangTitel(d.leute)) + rankeHtml(d.leute, true);

function flunkernHtml(){
  const f = aktuelle(), meine = d.ich?.luege;
  return `<div class="ns-buehne">${Nasen.flasche(f.buchstabe)}${kopf("Flunker-Finale · Fläschchen " + f.buchstabe, "Erfinde einen Duft, der echt klingt")}</div>
    ${!d.ich ? wartenHtml(d.leute) : meine && luege === null ? `<div class="vk-card"><p>Deine Lüge: <b>${esc(meine)}</b></p><button class="linkbtn" data-a="umluegen">Mir fällt was Besseres ein</button></div>` + wartenHtml(d.leute)
      : `<form id="luegenform" class="vk-card" novalidate>${eingabe("l_text", "Deine Flunkerei", "zum Beispiel Bohnerwachs", 40)}<span class="err" id="luegErr" role="alert"></span><button class="btn primary ns-breit" type="submit">Lüge abgeben</button></form>
    <p>Gleich mischt die App den echten Duft unter eure Lügen. Wer auf deine reinfällt, bringt dir einen Punkt. Den echten zu finden bringt zwei.</p>`}`;
}
function waehlenHtml(){
  const f = aktuelle(), stimme = d.ich?.stimme, n = d.optionen.length;
  return kopf("Flunker-Finale · Fläschchen " + f.buchstabe, "Einer davon ist echt", `Riech noch mal und tipp auf den echten Duft. Die anderen ${n - 1} sind gelogen.`) + `
    <div class="ns-deckel">${d.optionen.map(o => `<button type="button" data-a="waehlen" data-w="${esc(o.id)}" aria-pressed="${stimme === o.id}"${o.mein || !d.ich ? " disabled" : ""}>${esc(o.text)}${o.mein ? "<small>deine Lüge</small>" : ""}</button>`).join("")}</div>
    ${stimme || !d.ich ? wartenHtml(d.leute) : ""}`;
}
const reingefallen = () => (d.optionen || []).filter(o => o.echt === false).flatMap(o => o.stimmen);
function flunkerendeHtml(){
  const f = aktuelle();
  return `<div class="ns-kopf"><p class="kicker">Auflösung · in Fläschchen ${f.buchstabe} steckt</p><h2 class="riesig">${esc(f.aroma)}</h2></div>
    <ul class="vk-card ns-entlarvt">${d.optionen.map(o => { const st = o.stimmen, von = o.von;
      const zeile = o.echt ? [st.length ? "erkannt von " + aufzaehlen(st) : "hat niemand erkannt", von.length ? aufzaehlen(von) + (von.length === 1 ? " wollte" : " wollten") + " flunkern und sagte aus Versehen die Wahrheit" : ""]
        : [von.length ? "von " + aufzaehlen(von) : "hat die App erfunden", st.length ? (st.length === 1 ? "darauf fällt rein: " : "darauf fallen rein: ") + aufzaehlen(st) : "glaubt keiner"];
      return `<li><span><b>${esc(o.text)}</b><small>${esc(zeile.filter(Boolean).join(", "))}</small></span><span class="num">${o.echt ? (st.length || von.length ? "+2" : "") : von.length ? "+" + st.length : ""}</span></li>`; }).join("")}</ul>
    ${sec(rangTitel(d.leute), (reingefallen().length ? `<p class="hint ns-rutsch">${esc(aufzaehlen(reingefallen()))} ${reingefallen().length === 1 ? "ist" : "sind"} reingefallen und ${reingefallen().length === 1 ? "rutscht" : "rutschen"} kurz ab.</p>` : "") + rankeHtml(d.leute, true))}`;
}
function endeHtml(){
  const t = titelVergeben(d);
  return `<div class="ns-konfetti" aria-hidden="true">${Array.from({length: 18}, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i % 6) * .25}s;width:${18 + (i % 3) * 8}px">${Nasen.korken("", Nasen.FARBEN[i % 8])}</i>`).join("")}</div>
    ${kopf("Siegerehrung · " + d.spiel.titel, "Jede Nase kriegt einen Titel")}
    <ul class="ns-titel">${t.map(x => `<li><span class="ns-kopf2">${x.wer.slice(0, 2).map(l => avatar(l)).join("")}</span><span><h3>${esc(x.titel)}</h3><b>${esc(aufzaehlen(x.wer.map(l => l.name)))}</b><small>${esc(x.text)}</small></span></li>`).join("")}</ul>
    ${sec("Endstand", rankeHtml(d.leute, false))}
    ${sec("Das war drin", `<ul class="ns-punkte">${d.flaschen.filter(f => f.aroma).map(f => `<li><span>Fläschchen ${f.buchstabe}</span><b>${esc(f.aroma)}</b></li>`).join("")}</ul>`)}
    <p>Und jetzt: endlich Bier.</p>`;
}

function zeichnen(){
  const ph = d.spiel.phase, f = offeneFlasche && d.flaschen.find(x => x.id === offeneFlasche);
  let h;
  if(ph === "vorbereitung") h = kopf(d.spiel.titel, "Gleich darfst du schnuppern", "Die Fläschchen werden noch beklebt. Die Seite geht von selbst weiter.");
  else if(ph === "ende") h = endeHtml();
  else if(!d.ich && !zuschauen) h = anmeldenHtml();
  else {
    h = ph === "offen" ? wartezimmerHtml() : ph === "blind" ? (f ? schnuppernHtml(f) : regalHtml()) : ph === "liste" ? (f ? listeHtml(f) : regalHtml())
      : ph === "aufloesung" ? aufloesungHtml() : ph === "rang" ? rangSeite() : ph === "flunkern" ? flunkernHtml() : ph === "waehlen" ? waehlenHtml() : flunkerendeHtml();
    if(!d.ich) h = zuschauerHinweis() + h;
  }
  fokus(d.ich && ph !== "ende");
  document.body.classList.toggle("ns-flunkern", ["flunkern", "waehlen", "flunkerende"].includes(ph) && (!!d.ich || zuschauen));
  if(h === zuletzt) return;      // nichts Neues: Seite in Ruhe lassen (Tastatur, laufende Animation)
  const a = document.activeElement, merken = a && main().contains(a) ? (a.id ? "#" + a.id : a.dataset.a ? `[data-a="${a.dataset.a}"][data-w="${CSS.escape(a.dataset.w || "")}"]` : "") : "";
  main().innerHTML = zuletzt = h;
  // Eingaben kommen aus dem Speicher, nicht aus dem HTML: So löst Tippen kein Neuzeichnen aus
  const e = f && entwuerfe[f.id];
  const feld = (id, wert, merke) => { const el = $("#" + id); if(el){ el.value = wert || ""; el.oninput = () => merke(el.value); } };
  feld("n_name", anmeldeName, v => anmeldeName = v);
  if(e){ feld("t_genau", e.genau, v => e.genau = v); feld("t_erinnert", e.erinnert, v => e.erinnert = v); }
  feld("l_text", luege ?? d.ich?.luege, v => luege = v);
  if($("#anmeldung")) $("#anmeldung").onsubmit = anmelden;
  if($("#luegenform")) $("#luegenform").onsubmit = luegen;
  if(merken) main().querySelector(merken)?.focus({preventScroll: true});
  const seite = d.spiel.stand + "|" + (offeneFlasche || "") + "|" + !!d.ich;
  const neu = seite !== gezeigterStand;
  if(neu){ gezeigterStand = seite; scrollTo(0, 0); }
  rankeKlettern(main(), d.leute, reingefallen(), !neu);
}

/* ---------- Aktionen ---------- */
async function anmelden(ev){
  ev.preventDefault();
  const name = anmeldeName.trim(), err = $("#anmErr");
  if(!name){ err.textContent = "Bitte deinen Namen eingeben."; $("#n_name").focus(); return; }
  $("#anmBtn").disabled = true;
  const {data, error} = await rpc("nase_beitreten", {p_code: code, p_name: name, p_nase: "knolle"});
  if(error){ if($("#anmBtn")){ $("#anmBtn").disabled = false; $("#anmErr").textContent = fehlertext(error); } return; }
  lsSet(spielerKey(), data.token); lsSet("kb_gastname", data.name);
  zuschauen = false;
  await Dolden.mitbringen({name: data.name, setzen: avatarSpeichern, suchen: () => rpc("nase_dolde_suchen", {p_code: code, p_token: token()}), geaendert: spielLaden,
    gruss: wieder => toast(wieder ? `Schön, dass du wieder dabei bist, ${data.name}` : `Willkommen, ${data.name}`)});
  await spielLaden();
}
/* Der Avatar ist derselbe wie bei Verkostungen (Tabelle dolden, schema/03_avatare.sql). Liefert eine Fehlermeldung oder nichts. */
async function avatarSpeichern(werte){
  const {data, error} = await rpc("nase_dolde_setzen", {p_code: code, p_token: token(), ...werte});
  if(error) return fehlertext(error);
  Dolden.merken({token: data.token, name: lsGet("kb_gastname") || data.name, profil: data.profil});
}
async function luegen(ev){
  ev.preventDefault();
  const {error} = await rpc("nase_flunkern", {p_code: code, p_token: token(), p_text: luege ?? d.ich.luege ?? ""});
  if(error){ if($("#luegErr")) $("#luegErr").textContent = fehlertext(error); return; }
  luege = null; await spielLaden();
}
async function senden(knopf, name, args){
  knopf.disabled = true;
  const {error} = await rpc(name, {p_code: code, p_token: token(), ...args});
  if(knopf.isConnected) knopf.disabled = false;
  if(error){ const e = $("#tippErr"); if(e) e.textContent = fehlertext(error); else toast(fehlertext(error)); return false; }
  return true;
}
const AKTIONEN = {
  avatar: () => { const ich = d.leute.find(l => l.ich);
    Dolden.baukasten({profil: ich.profil || Dolden.ausName(ich.name), speichern: async p => { const fehler = await avatarSpeichern({p_profil: p}); if(!fehler){ spielLaden(); KB.avatarNeu(); } return fehler; }}); },
  zuschauen: () => { zuschauen = true; zeichnen(); },
  einsteigen: () => { zuschauen = false; zeichnen(); },
  flasche: w => { offeneFlasche = w; entwurf(w); zeichnen(); },
  zurueck: () => { offeneFlasche = null; zeichnen(); },
  richtung: w => { const e = entwurf(offeneFlasche); e.richtung = e.richtung === w ? "" : w; zeichnen(); },
  joker: () => { const e = entwurf(offeneFlasche); e.joker = !e.joker; zeichnen(); },
  aroma: async (w, k) => { const f = d.flaschen.find(x => x.id === offeneFlasche);
    if(!await senden(k, "nase_festlegen", {p_flasche: f.id, p_aroma: w})) return;
    entwuerfe = {}; offeneFlasche = null; toast(`${f.buchstabe}: ${w}`); await spielLaden(); },
  umluegen: () => { luege = d.ich.luege; zeichnen(); $("#l_text").focus(); },
  tippen: async (w, k) => { const id = offeneFlasche, e = entwurf(id);
    if(!await senden(k, "nase_tippen", {p_flasche: id, p_richtung: e.richtung || null, p_genau: e.genau, p_erinnert: e.erinnert, p_joker: e.joker})) return;
    entwuerfe = {}; offeneFlasche = null; await spielLaden(); },
  prost: async (w, k) => { if(await senden(k, "nase_prosten", {p_tipp: w})) await spielLaden(); },
  waehlen: async (w, k) => { if(await senden(k, "nase_waehlen", {p_option: w})) await spielLaden(); },
};
function spielStart(){
  main().addEventListener("click", e => { const k = e.target.closest("[data-a]"); if(k && !k.disabled && AKTIONEN[k.dataset.a]) AKTIONEN[k.dataset.a](k.dataset.w, k); });
}
