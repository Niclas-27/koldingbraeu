/* Koldingbräu – gemeinsamer Kern für alle Seiten
   Anmeldung, Konto, Verwaltung, Menü, Seitenblatt und Hilfsfunktionen.
   Jede Seite meldet sich mit KB.seite = { start, chrome, laden } an; der Kern ruft sie nach der Anmeldung auf.
   Rechte werden in der Datenbank durchgesetzt; die Oberfläche blendet nur aus, was man nicht darf. */
(function () {
"use strict";

const CONFIG = {
  url: "https://ysmnvtuxckiflvvfxxiy.supabase.co",
  key: "sb_publishable_bi4uUX0fOozKCCZPzSbwAA_kPhMe6CX", // öffentlicher Schlüssel, darf im Quelltext stehen
};
const ROLLEN = {admin:"Admin", braumeister:"Braumeister"};
/* Was der Admin einem Braumeister einzeln abschalten kann (profile.rechte_aus). Ansehen dürfen Braumeister immer alles.
   Durchgesetzt wird es in der Datenbank: supabase/rechte.sql, private.darf(). Neues Recht: hier, dort und in der README. */
const RECHTE = {
  sude: {titel:"Sude anlegen und ändern", kurz:"Sude", zusatz:"Auch Braugang-Assistent, Messungen und Fotos vom Brautag"},
  rezepte: {titel:"Rezepte anlegen und ändern", kurz:"Rezepte", zusatz:"Auch importieren"},
  verkostungen: {titel:"Verkostungen leiten", kurz:"Verkostungen", zusatz:"Anlegen, QR-Code, Aufdecken und Biere im Bierkeller"},
  nasenspiel: {titel:"Nasenspiel leiten", kurz:"Nasenspiel", zusatz:""},
};

const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const state = { session: null, profile: null, people: [] };
const isBM = () => !!state.profile && (state.profile.rolle === "admin" || state.profile.rolle === "braumeister");
const isAdmin = () => !!state.profile && state.profile.rolle === "admin";
const darf = recht => isAdmin() || (isBM() && !(state.profile.rechte_aus || []).includes(recht));
const siteUrl = () => location.origin + location.pathname.replace(/[^/]*$/, "");

// Art des Links, mit dem die Seite geöffnet wurde (Einladung, Passwort vergessen) – vor dem Start des Clients merken
const linkInfo = (() => {
  const h = new URLSearchParams(location.hash.replace(/^#/, ""));
  return { type: h.get("type"), error: h.get("error_description") };
})();

// Persönlicher Link eines Gastes (…#gast=<schlüssel>): gleich aus der Adresse nehmen, damit er nicht in Verlauf und Lesezeichen bleibt
const gastAusLink = (/^#gast=([0-9a-f-]{36})$/i.exec(location.hash) || [])[1] || null;
if (gastAusLink) history.replaceState(null, "", location.pathname + location.search);

let sb = null;

/* --- Helfer --- */
function fmtDate(iso){if(!iso)return"–";const [,m,d]=iso.split("-");return `${+d}.${+m}.`;}
function fmtDateLong(iso){if(!iso)return"";const [y,m,d]=iso.split("-");return `${+d}.${+m}.${y}`;}
function fmtDateTime(ts){if(!ts)return"";const d=new Date(ts);return d.toLocaleDateString("de-DE")+", "+d.toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"})+" Uhr";}
function fmtZahl(v,stellen=1){return v==null||v===""||isNaN(+v)?"–":(+v).toLocaleString("de-DE",{minimumFractionDigits:stellen,maximumFractionDigits:stellen});}
// Einheitliche Farbcodierung für alle Noten/Bewertungen (0–10): Grün ab 7, Gelb 4–6,9, Rot darunter.
function gradeCls(v){if(v==null)return"";return v>=7?"g1":v>=4?"g2":"g3";}
// Probe einer Verkostung als Großbuchstabe (1 → A, 2 → B …, 27 → AA). In der Datenbank bleibt `nummer` eine Zahl;
// Buchstaben, weil Gäste die Zahlen für Plätze hielten (seit 08.12.2026).
function probeKz(n){n=Math.floor(+n);if(!(n>0))return"";let s="";while(n>0){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26);}return s;}
function personName(id){const p=state.people.find(x=>x.id===id);return p?p.name:"";}
function todayIso(){const t=new Date();return`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")}`;}
function toast(t){const el=$("#toast");el.textContent=t;el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>el.hidden=true,2600);}
function notice(t){const n=$("#notice");if(!n)return;n.hidden=!t;n.textContent=t||"";}
function lsGet(k){try{return localStorage.getItem(k);}catch(_){return null;}}
function lsSet(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v);}catch(_){}}


/* --- Ladeanimation (CSS in base.css, „.kb-lade“): Flasche aus dem Logo. Jede Flasche braucht eine eigene clipPath-ID. --- */
let ladeNr=0;
function ladeFlasche(){const id="kbl"+(++ladeNr);return `<svg viewBox="-10 -6 105 262" aria-hidden="true" focusable="false"><defs><clipPath id="${id}"><rect class="lr" x="-2" y="0" width="89" height="252"/></clipPath></defs><g class="lw"><g class="lb"><path class="lg" d="M50.3366 26.9275C52.5932 26.9276 54.3464 26.8436 54.3464 33.7494V58.9476C54.3464 60.5303 54.6434 62.0321 55.0707 63.4076C72.0059 68.856 84.4354 84.906 84.4354 103.824V242.171C84.4354 245.46 81.8769 248.019 78.5866 248.019H66.8888C63.601 248.019 61.0423 245.46 61.0423 242.171V192.016H23.3954V242.171C23.3954 245.46 20.8344 248.019 17.5466 248.019H5.84884C2.92441 248.019 0 245.46 0 242.171V103.824C0 85.0963 12.1815 69.1792 29.043 63.5754C29.4825 62.1544 29.7919 60.5954 29.7919 58.9476V33.7494C29.7919 26.8436 31.798 26.9275 33.8016 26.9275H50.3366ZM42.4007 84.8159C31.8005 84.8164 23.3954 93.2244 23.3954 103.824V168.625H61.0423V103.824C61.0423 93.2241 52.6349 84.8159 42.4007 84.8159Z"/><path class="ll" clip-path="url(#${id})" d="M50.3366 26.9275C52.5932 26.9276 54.3464 26.8436 54.3464 33.7494V58.9476C54.3464 60.5303 54.6434 62.0321 55.0707 63.4076C72.0059 68.856 84.4354 84.906 84.4354 103.824V242.171C84.4354 245.46 81.8769 248.019 78.5866 248.019H66.8888C63.601 248.019 61.0423 245.46 61.0423 242.171V192.016H23.3954V242.171C23.3954 245.46 20.8344 248.019 17.5466 248.019H5.84884C2.92441 248.019 0 245.46 0 242.171V103.824C0 85.0963 12.1815 69.1792 29.043 63.5754C29.4825 62.1544 29.7919 60.5954 29.7919 58.9476V33.7494C29.7919 26.8436 31.798 26.9275 33.8016 26.9275H50.3366ZM42.4007 84.8159C31.8005 84.8164 23.3954 93.2244 23.3954 103.824V168.625H61.0423V103.824C61.0423 93.2241 52.6349 84.8159 42.4007 84.8159Z"/></g><g transform="translate(0 8)"><path class="lc" d="M29.713 2.83774C29.7992 1.24626 31.1148 0 32.7086 0H51.2914C52.8852 0 54.2008 1.24627 54.287 2.83774L55 16H29L29.713 2.83774Z"/></g></g></svg>`;}
function ladeHtml(text="Wird geladen …",klein=false){return `<div class="kb-lade${klein?" klein":""}" role="status">${ladeFlasche()}<span>${esc(text)}</span></div>`;}
function ladeFuellen(wurzel=document){wurzel.querySelectorAll(".kb-lade:not(:has(svg))").forEach(el=>el.insertAdjacentHTML("afterbegin",ladeFlasche()));}
/* --- Seitenblatt (weiterhin genutzt von Rezepten, Verkostungen, Liga, Verwaltung, Neuer Sud) --- */
let onClose=null,sheetGuard=null;
function openSheet(){$("#sheet").hidden=false;$("#scrim").hidden=false;document.body.style.overflow="hidden";}
/* Wächter: Ein Blatt mit ungespeicherten Eingaben kann sheetSchutz(f) setzen; closeSheet() fragt dann f(weiter),
   statt sofort zu schließen. closeSheet(true) schließt ohne Rückfrage (nach dem Speichern, beim Abmelden).
   Wichtig: closeSheet wird auch direkt als Klick-Handler benutzt und bekommt dann ein Event – darum === true. */
function sheetSchutz(f){sheetGuard=f||null;}
function closeSheet(force){if(force!==true&&sheetGuard){sheetGuard(()=>closeSheet(true));return;}sheetGuard=null;$("#sheet").hidden=true;$("#scrim").hidden=true;document.body.style.overflow="";const f=onClose;onClose=null;if(f)f();}
/* Gemeinsame Rückfrage vor dem Löschen/Entfernen für die ganze Seite. Eigenes kleines Fenster statt des
   Seitenblatts, damit sie auch über einem offenen Editor-Blatt funktioniert, ohne dessen Inhalt zu ersetzen.
   bestaetigen(titel, text, knopf, ok, gefahr=true): text ist reiner Text; ok() läuft erst nach "Ja". */
function bestaetigen(titel,text,knopf,ok,gefahr=true){
  const d=document.createElement("div");d.className="frage";d.setAttribute("role","alertdialog");d.setAttribute("aria-modal","true");
  d.innerHTML=`<div class="frage-k"><h3>${esc(titel)}</h3>${text?`<p>${esc(text)}</p>`:""}<div class="frage-f"><button type="button" class="btn" data-f="nein">Abbrechen</button><button type="button" class="btn ${gefahr?"danger":"primary"}" data-f="ja">${esc(knopf||"Ja, löschen")}</button></div></div>`;
  const zu=()=>{d.remove();document.removeEventListener("keydown",esc_);};
  const esc_=e=>{if(e.key==="Escape")zu();};
  d.onclick=e=>{if(e.target===d)zu();};
  d.querySelector('[data-f="nein"]').onclick=zu;
  d.querySelector('[data-f="ja"]').onclick=async e=>{e.currentTarget.disabled=true;zu();await ok();};
  document.addEventListener("keydown",esc_);document.body.appendChild(d);d.querySelector('[data-f="nein"]').focus();
}
/* Kopfzeile einer Detailseite (seit 01.01.2027): links der Weg zurück, rechts höchstens ein Stift und die drei Punkte.
   aktionenZeile(zurueck, titel, punkte) gibt das HTML zurück; zurueck = [Adresse, Text],
   ein Punkt = {id, zeichen, titel, zusatz, tun, direkt, gefahr}. „direkt“ steht als eigener Knopf neben den drei Punkten.
   Ein einzelner Punkt braucht kein Menü und steht ebenfalls direkt da. Falsches in der Liste wird übergangen. */
const AKTION_ZEICHEN={
  stift:"M4 20l1-4.5L16.5 4a2 2 0 0 1 3 0l.5.5a2 2 0 0 1 0 3L8.5 19zM14.5 6l3.5 3.5",
  kopie:"M9 9h10.5v10.5H9zM15 9V4.5H4.5V15H9",
  rezept:"M5 4.5h11.5A2.5 2.5 0 0 1 19 7v13H7.5A2.5 2.5 0 0 1 5 17.5zM5 17.5A2.5 2.5 0 0 1 7.5 15H19M9 8.5h6M9 11.5h4",
  drucken:"M7 9V4h10v5M7 16.5H4.5V9h15v7.5H17M7 14h10v6H7z",
  liste:"M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01",
  text:"M4.5 5.5h15V16H11l-4 3.5V16H4.5zM8 9.2h8M8 12.3h5",
  oeffnen:"M5.5 10.5h13v9.5h-13zM8.5 10.5V7.5a3.5 3.5 0 0 1 6.8-1.2M12 14v2.5",
  auge:"M3 12c2.5-4.3 5.5-6.5 9-6.5s6.5 2.2 9 6.5c-2.5 4.3-5.5 6.5-9 6.5S5.5 16.3 3 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z",
  sichern:"M12 4v11M7.5 10.5 12 15l4.5-4.5M4.5 19.5h15",
  foto:"M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 10.2a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2z",
  loeschen:"M5 7h14M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.3 10.5v6M13.7 10.5v6",
};
const aktionZeichen=n=>`<svg class="vw-z" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${AKTION_ZEICHEN[n]}"/></svg>`;
let aktionen=null;
function aktionenZeile([href,text],titel,punkte){
  const alle=punkte.filter(Boolean),direkt=alle.length===1?alle:alle.filter(p=>p.direkt),menue=alle.filter(p=>!direkt.includes(p));
  aktionen={titel,direkt,menue};
  return `<div class="akt-zeile noprint"><a class="back" href="${esc(href)}">← ${esc(text)}</a>${alle.length?`<span class="akt-knoepfe">${
    direkt.map((p,i)=>`<button type="button" class="btn akt-knopf" id="${p.id}" data-akt="${i}" title="${esc(p.titel)}">${aktionZeichen(p.zeichen)}<span>${esc(p.titel)}</span></button>`).join("")}${
    menue.length?`<button type="button" class="btn akt-knopf akt-mehr" id="mehrBtn" data-akt="mehr" aria-haspopup="dialog" aria-label="Weitere Aktionen" title="Weitere Aktionen"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg></button>`:""}</span>`:""}</div>`;
}
/* Das Menü selbst: am Handy von unten, am Rechner unter den drei Punkten (Maße in base.css bei .akt-menue) */
function aktionenMenue(knopf){
  const {titel,menue}=aktionen,r=knopf.getBoundingClientRect(),d=document.createElement("dialog");
  const liste=(ps,cls)=>ps.length?`<ul class="vw-liste${cls}">${ps.map(p=>`<li><button type="button" id="${p.id}">${aktionZeichen(p.zeichen)}<span class="name">${esc(p.titel)}${p.zusatz?`<small>${esc(p.zusatz)}</small>`:""}</span></button></li>`).join("")}</ul>`:"";
  d.className="akt-menue";d.setAttribute("aria-label",`Aktionen: ${titel}`);
  d.style.setProperty("--oben",`${Math.round(r.bottom+8)}px`);d.style.setProperty("--rechts",`${Math.round(document.documentElement.clientWidth-r.right)}px`);
  d.innerHTML=`<div class="akt-innen"><h3 tabindex="-1">${esc(titel)}</h3>${liste(menue.filter(p=>!p.gefahr),"")}${liste(menue.filter(p=>p.gefahr)," gefahr")}<button type="button" class="btn akt-zu">Abbrechen</button></div>`;
  const vorher=document.body.style.overflow;
  d.onclose=()=>{d.remove();document.body.style.overflow=vorher;};
  d.onclick=e=>{
    const p=menue.find(x=>x.id===e.target.closest("li button")?.id);
    if(!p&&e.target!==d&&!e.target.closest(".akt-zu"))return;
    d.close();d.onclose();   // sofort aufräumen, sonst überschreibt das spätere Ereignis die Sperre eines neuen Blatts
    d.onclose=null;
    if(p)p.tun();
  };
  document.body.append(d);document.body.style.overflow="hidden";d.showModal();
  d.querySelector("h3").focus();   // sonst umrandet iOS gleich den ersten Punkt, als wäre er gewählt
}
document.addEventListener("click",e=>{
  const k=e.target.closest("[data-akt]");if(!k||!aktionen)return;
  if(k.dataset.akt==="mehr")aktionenMenue(k);else aktionen.direkt[k.dataset.akt].tun();
});
function sheet(titleText,body,foot,opts){sheetGuard=null;$(".sheet-head .vw-zurueck")?.remove();$("#sheetTitle").textContent=titleText;$("#sheetBody").innerHTML=body;$("#sheetFoot").innerHTML=foot||"";onClose=(opts&&opts.onClose)||null;openSheet();$("#sheetBody").scrollTop=0;}
function kv(pairs){const p=pairs.filter(([,v])=>v!=null&&v!=="");if(!p.length)return"";return`<dl class="kv">${p.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;}
function sec(h,inner){return inner?`<section class="sec"><h3>${esc(h)}</h3>${inner}</section>`:"";}

function fehlertext(e){
  const m=(e&&(e.message||e.error_description||""))+"";
  const code=(e&&e.code)||"";
  if(code==="P0001"||code==="P0002")return m;               // eigene, schon deutsche Meldungen der Datenbank
  if(/row-level security|permission denied|42501/i.test(m+code))return"Dafür fehlt dir die Berechtigung.";
  if(/duplicate key|23505/i.test(m+code))return"Diesen Eintrag gibt es schon.";
  if(/23503|foreign key/i.test(m+code))return"Das geht nicht, weil der Eintrag noch verwendet wird.";
  if(/Invalid login credentials/i.test(m))return"E-Mail oder Passwort stimmen nicht.";
  if(/Email not confirmed/i.test(m))return"Die E-Mail-Adresse ist noch nicht bestätigt.";
  if(/Password should be at least|weak/i.test(m))return"Das Passwort ist zu kurz oder zu einfach.";
  if(/same as the old|different from the old/i.test(m))return"Das neue Passwort muss sich vom alten unterscheiden.";
  if(/rate limit|too many/i.test(m))return"Zu viele Versuche. Bitte in ein paar Minuten noch einmal.";
  if(/fetch|network/i.test(m))return"Keine Verbindung. Bitte Internetverbindung prüfen.";
  return"Das hat nicht geklappt. Bitte gleich noch einmal versuchen.";
}

/* --- Anmelden: Container oben rechts. Angemeldet öffnet derselbe Knopf die Kontoseite (openKonto, core/konto.js). --- */
let panelCloseFn=null;
function accInitials(p){
  const name=((p&&p.name)||"").trim();
  if(name){
    const parts=name.split(/\s+/).filter(Boolean);
    if(parts.length>=2)return (parts[0][0]+parts[parts.length-1][0]).toUpperCase();
    return parts[0].slice(0,2).toUpperCase();
  }
  const email=(p&&p.email)||"";
  return email?email[0].toUpperCase():"?";
}
function openPanel(){$("#accountPanel").hidden=false;$("#accountToggle").setAttribute("aria-expanded","true");}
function closePanel(){
  const panel=$("#accountPanel");if(!panel||panel.hidden)return;
  panel.hidden=true;
  $("#accountToggle").setAttribute("aria-expanded","false");
  const extra=$("#accPanelExtra");if(extra){extra.hidden=true;extra.innerHTML="";}
  const f=panelCloseFn;panelCloseFn=null;if(f)f();
}
function showExtra(html,opts){
  const extra=$("#accPanelExtra");
  $("#loggedOutView").hidden=true;
  extra.hidden=false;extra.innerHTML=html;
  panelCloseFn=(opts&&opts.onClose)||null;
  openPanel();
}
function backToMain(){
  const extra=$("#accPanelExtra");if(extra){extra.hidden=true;extra.innerHTML="";}
  $("#loggedOutView").hidden=false;
}

/* --- Avatar im Konto: die eigene Hopfendolde aus der Verkostung --- */
/* Gehört eine Dolde fest zum Konto (profile.dolde_id, supabase/konto_dolde.sql), gilt sie. Sonst über den Rufnamen wie am
   Tisch („Niels“ passt zu „Niels F.“): zuerst die Dolde dieses Geräts, dann die zuletzt geänderte aus der Datenbank, die
   keinem anderen Konto gehört, sonst die schlichte aus dem Namen. Die Zeichnungen (rund 60 KB) lädt nur, wer angemeldet ist.
   Klappt etwas nicht, stehen die Initialen da. */
const VERSION=(document.currentScript&&new URL(document.currentScript.src).search)||""; // ?v=… vom Veröffentlichen
const rufname=n=>String(n||"").trim().split(/\s+/)[0].toLowerCase();
let doldenLib=null,kontoDolde=null; // zum angemeldeten Konto: {id, profil, svg, gross}, groß auf der Kontoseite mit Bierkrug
const doldeZuKonto=(id,profil)=>({id,profil,svg:Dolden.dolde({...profil,krug:false}),gross:Dolden.dolde(profil)});
function doldenLaden(){
  if(typeof Dolden!=="undefined")return Promise.resolve();
  return doldenLib=doldenLib||new Promise((ok,fehler)=>{
    const css=document.createElement("link");css.rel="stylesheet";css.href="lib/dolden.css"+VERSION;document.head.append(css);
    const skript=(datei,dann)=>{const s=document.createElement("script");s.src=datei+VERSION;s.onload=dann;s.onerror=()=>fehler(new Error(datei));document.head.append(s);};
    skript("lib/dolden-daten.js",()=>skript("lib/dolden.js",ok));
  });
}
function avatarZeichnen(html,dolde,gross=html){
  [[$("#accToggleAvatar"),html],[$("#ktDolde"),gross]].forEach(([e,h])=>{if(e){e.classList.toggle("mit-dolde",dolde);e.innerHTML=h;}});
}
async function avatarSetzen(p){
  if(kontoDolde&&kontoDolde.id===p.id){avatarZeichnen(kontoDolde.svg,true,kontoDolde.gross);return;}
  avatarZeichnen("",true); // kurz leer statt erst Initialen, dann Dolde
  try{
    const ruf=rufname(p.name);if(!ruf)throw new Error("ohne Name");
    await doldenLaden();
    const g=Dolden.gemerkt();let profil=!p.dolde_id&&g&&rufname(g.name)===ruf?g.profil:null;
    if(!profil&&p.rolle){
      const {data}=await sb.from("dolden").select("id, name, profil, geaendert").order("geaendert",{ascending:false});
      profil=doldeFinden(data,p);
    }
    if(!state.profile||state.profile.id!==p.id)return; // inzwischen abgemeldet
    kontoDolde=doldeZuKonto(p.id,profil||Dolden.ausName(ruf));
    avatarZeichnen(kontoDolde.svg,true,kontoDolde.gross);
  }catch(_){if(state.profile&&state.profile.id===p.id)avatarZeichnen(esc(accInitials(p)),false);}
}

/* Nach einer Änderung neu zeichnen: mit dem neuen Profil oder, ohne Angabe, frisch gesucht */
function avatarNeu(profil){
  const p=state.profile;if(!p)return;
  kontoDolde=profil?doldeZuKonto(p.id,profil):null;
  avatarSetzen(p);
}
/* Passende Dolde zu einer Person aus der Tabelle dolden (neueste zuerst): die des Kontos, sonst ganzer Name vor Rufname */
function doldeFinden(daten,p){
  if(p.dolde_id)return (daten||[]).find(d=>d.id===p.dolde_id)?.profil||null;
  const name=p.name||p.email,ruf=rufname(name),ganz=String(name||"").trim().toLowerCase();
  const meine=(daten||[]).filter(d=>rufname(d.name)===ruf&&!state.people.some(x=>x.dolde_id===d.id));
  return (meine.find(d=>d.name.trim().toLowerCase()===ganz)||meine[0])?.profil||null;
}

/* --- Gäste ohne Konto: „Deine Seite“ (core/gast.js, supabase/gaeste.sql) --- */
/* Dieses Handy merkt sich [{schluessel, name, profil}], der zuletzt benutzte Gast steht vorn und oben rechts. Mehrere, weil
   Handys am Tisch herumgereicht werden. Der Schlüssel ist geheim: Er öffnet alle Noten und Kommentare dieses Gastes. */
function gaesteGemerkt(){try{const l=JSON.parse(lsGet("kb_gaeste"));return Array.isArray(l)?l.filter(g=>g&&g.schluessel&&g.name):[];}catch(_){return [];}}
const gaesteSetzen=l=>lsSet("kb_gaeste",l.length?JSON.stringify(l.slice(0,8)):null);
function gastMerken(g){
  const alt=gaesteGemerkt().find(x=>x.schluessel===g.schluessel);
  gaesteSetzen([{schluessel:g.schluessel,name:g.name,profil:g.profil||(alt&&alt.profil)||null},...gaesteGemerkt().filter(x=>x.schluessel!==g.schluessel)]);
}
function gastVergessen(schluessel){gaesteSetzen(gaesteGemerkt().filter(g=>g.schluessel!==schluessel));}
const gastLink=schluessel=>siteUrl()+"verkostung.html#gast="+schluessel;
/* Am Abend selbst (Gästeansicht) gibt es den Zugang nicht, da zählt nur das Bewerten */
const gastHier=()=>!state.session&&!document.body.classList.contains("gast-ansicht")?gaesteGemerkt()[0]||null:null;
async function gastZeichnen(g){
  const av=$("#accToggleAvatar");if(!av)return;
  try{await doldenLaden();}catch(_){return;}
  const jetzt=gastHier();if(!jetzt||jetzt.schluessel!==g.schluessel)return;
  av.innerHTML=Dolden.dolde({...(jetzt.profil||Dolden.ausName(jetzt.name)),krug:false});
}
async function openGast(schluessel){
  try{await nachladen("core/konto.js");await nachladen("core/gast.js");await KB.gast.oeffnen(schluessel);}catch(e){toast(fehlertext(e));}
}
function openLogin(){backToMain();openPanel();setTimeout(()=>$("#l_email")?.focus(),50);}

/* --- Kopfzeile je nach Rolle --- */
function renderChrome(){
  const inn=!!state.session, bm=isBM();
  document.querySelectorAll(".menu .nur-bm").forEach(a=>a.hidden=!bm||(a.dataset.seite==="nasenspiel"&&!darf("nasenspiel"))); // z. B. Bierkeller
  const label=$("#accToggleLabel"),av=$("#accToggleAvatar"),toggle=$("#accountToggle");
  if(inn&&state.profile){
    const vorname=String(state.profile.name||"").trim().split(/\s+/)[0];
    if(label){label.hidden=!vorname;label.textContent=vorname;}
    if(toggle)toggle.setAttribute("aria-label",`Dein Konto öffnen${vorname?`, angemeldet als ${vorname}`:""}`);
    if(toggle){toggle.classList.add("is-avatar");toggle.classList.remove("ist-gast");toggle.removeAttribute("title");}
    avatarSetzen(state.profile);
  }else if(gastHier()){
    const g=gastHier(),vorname=g.name.trim().split(/\s+/)[0];
    if(label){label.hidden=false;label.textContent=vorname;}
    if(toggle){toggle.classList.add("is-avatar");toggle.classList.remove("ist-gast");toggle.removeAttribute("title");toggle.setAttribute("aria-label",`Deine Seite öffnen, ${vorname}`);}
    if(av)av.classList.add("mit-dolde");
    gastZeichnen(g);
  }else{
    // Statt „Login“ steht dort eine graue Dolde (Bild in base.css), die nach dem Anmelden zur eigenen wird
    if(label){label.hidden=true;label.textContent="";}
    if(av){av.innerHTML="";av.classList.add("mit-dolde");}
    if(toggle){toggle.classList.remove("is-avatar");toggle.classList.add("ist-gast");toggle.setAttribute("aria-label","Anmelden");toggle.title="Anmelden";}
  }
  if(inn&&state.profile&&!bm)notice("Dein Konto hat noch keine Freigabe als Braumeister. Bitte wende dich an den Admin.");
  if(KB.seite&&KB.seite.chrome)KB.seite.chrome();
}
/* Untere Leiste an Handy und iPad (Aussehen und Ausnahmen in base.css bei .leiste): dieselben vier Bereiche wie im Menü oben */
const LEISTE_ZEICHEN={
  sude:'<path d="M4.500 10h15v7.500a2.500 2.500 0 0 1-2.500 2.500H7a2.500 2.500 0 0 1-2.500-2.500zM3 10h18M7 10c0-3 2.200-4 5-4s5 1 5 4M12 6V3.500M8.500 13.500v3"/>',
  rezepte:'<path d="M5 4.500h11.500A2.500 2.500 0 0 1 19 7v13H7.500A2.500 2.500 0 0 1 5 17.500zM5 17.500A2.500 2.500 0 0 1 7.500 15H19M9 8.500h6M9 11.500h4"/>',
  verkostung:'<path d="M5 8h10v9.500a2.500 2.500 0 0 1-2.500 2.500h-5A2.500 2.500 0 0 1 5 17.500zM15 10.500h2.200A2.300 2.300 0 0 1 19.500 12.800v1.400a2.300 2.300 0 0 1-2.300 2.300H15M5 8c-1.500-3 1.500-4.500 3-3.300C9 3 12 3 12.700 4.900 15 4.500 16 6.500 15 8M8.500 11.500v5M11.500 11.500v5"/>',
  liga:'<path d="M7.500 4h9v5.500a4.500 4.500 0 0 1-9 0zM7.500 5.500h-3c0 3 1 4.500 3.200 4.800M16.500 5.500h3c0 3-1 4.500-3.200 4.800M12 14v3.500M8.500 20.500h7M9.500 20.500c0-2 1-3 2.500-3s2.500 1 2.500 3"/>',
};
const leisteZeichen=seite=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LEISTE_ZEICHEN[seite]||""}</svg>`;
function leisteBauen(){
  const links=[...document.querySelectorAll(".menu a[data-seite]")].filter(a=>LEISTE_ZEICHEN[a.dataset.seite]);
  if(!links.length)return;
  const nav=document.createElement("nav");nav.className="leiste";nav.setAttribute("aria-label","Bereiche, unten");
  nav.innerHTML=links.map(a=>`<a href="${esc(a.getAttribute("href"))}" data-seite="${esc(a.dataset.seite)}">${leisteZeichen(a.dataset.seite)}${esc(a.textContent)}</a>`).join("");
  /* Daneben gibt es kein zweites Menü: Was nicht in die Leiste passt (Bierkeller, Nasenspiel), steht auf der
     Kontoseite. Wo die Leiste fehlt (Verkosten, Nasenspiel, Bearbeiten), stehen dort alle Bereiche. Sichtbarkeit in base.css. */
  document.body.append(nav);document.body.classList.add("mit-leiste");
}
function markMenu(){
  const s=document.body.dataset.seite;
  document.querySelectorAll(".menu a[data-seite],.leiste a[data-seite]").forEach(a=>{if(a.dataset.seite===s)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
}
function wireAccountPanel(){
  const toggle=$("#accountToggle"),panel=$("#accountPanel"),wrap=$("#accountWrap");
  if(!toggle||!panel||!wrap)return;
  toggle.onclick=()=>{
    if(state.session&&panel.hidden){openKonto();return;}
    if(panel.hidden){
      const g=gastHier();if(g)openGast(g.schluessel);else openLogin();
    }else{
      closePanel();
    }
  };
  document.addEventListener("click",e=>{if(!panel.hidden&&!wrap.contains(e.target))closePanel();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!panel.hidden)closePanel();});
  // Login-Formular ist im Markup fest verdrahtet (kein eigenes Seitenblatt mehr)
  $("#loginForm").onsubmit=async e=>{e.preventDefault();
    const email=$("#l_email").value.trim(),pw=$("#l_pw").value;
    if(!email||!pw){$("#loginErr").textContent="Bitte E-Mail und Passwort eingeben.";return;}
    $("#doLogin").disabled=true;$("#loginErr").textContent="";
    const {error}=await sb.auth.signInWithPassword({email,password:pw});
    if(error){$("#doLogin").disabled=false;$("#loginErr").textContent=fehlertext(error);return;}
    $("#doLogin").disabled=false;$("#l_pw").value="";$("#loginErr").textContent="";
    closePanel();toast("Angemeldet");
  };
  $("#forgotBtn").onclick=()=>openForgot($("#l_email").value.trim());
}

/* --- Passwort vergessen, Passwort festlegen: als Unteransicht beim Anmelden --- */
function openForgot(prefill){
  showExtra(`<p class="acc-extra-title">Passwort vergessen</p>
    <form id="forgotForm" class="stack" novalidate>
      <p class="hint">Wir schicken dir einen Link per E-Mail. Damit meldest du dich an und legst ein neues Passwort fest.</p>
      <label class="f" for="fg_email">E-Mail<input id="fg_email" type="email" autocomplete="username" required value="${esc(prefill||"")}"></label>
      <span class="err" id="forgotErr"></span><span class="ok" id="forgotOk"></span>
      <div class="acc-row"><button type="button" class="btn ghost" id="backLogin">Zurück</button><button class="btn primary" id="doForgot" type="submit">Link schicken</button></div>
    </form>`);
  $("#backLogin").onclick=()=>{$("#l_email").value=$("#fg_email").value.trim();backToMain();};
  $("#forgotForm").onsubmit=async e=>{e.preventDefault();
    const email=$("#fg_email").value.trim();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){$("#forgotErr").textContent="Bitte eine gültige E-Mail-Adresse eingeben.";return;}
    $("#doForgot").disabled=true;$("#forgotErr").textContent="";
    const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:siteUrl()});
    if(error&&/rate limit|too many/i.test(error.message||"")){$("#doForgot").disabled=false;$("#forgotErr").textContent=fehlertext(error);return;}
    // Aus Sicherheitsgründen nicht verraten, ob es die Adresse gibt
    $("#forgotOk").textContent="Wenn es zu dieser Adresse ein Konto gibt, ist der Link unterwegs. Schau auch im Spam-Ordner nach.";
  };
  setTimeout(()=>$("#fg_email")?.focus(),50);
}
function openSetPassword(kind){
  const invite=kind==="invite";
  showExtra(`<p class="acc-extra-title">${invite?"Willkommen im Braubuch":"Neues Passwort festlegen"}</p>
    <form id="pwForm" class="stack" novalidate>
      <p class="hint">${invite?"Du wurdest als Braumeister eingeladen. Leg jetzt dein Passwort fest – damit meldest du dich künftig an.":"Du bist über den Link aus der E-Mail angemeldet. Leg jetzt ein neues Passwort fest."}</p>
      ${invite?`<label class="f" for="pw_name">Dein Name<input id="pw_name" autocomplete="name" value="${esc(state.profile?.name||"")}"></label>`:""}
      <label class="f" for="pw_1">Neues Passwort (mindestens 8 Zeichen)<input id="pw_1" type="password" autocomplete="new-password" minlength="8" required></label>
      <label class="f" for="pw_2">Passwort wiederholen<input id="pw_2" type="password" autocomplete="new-password" minlength="8" required></label>
      <span class="err" id="pwErr"></span>
      <button class="btn primary" id="doPw" type="submit">Passwort speichern</button>
    </form>`);
  $("#pwForm").onsubmit=async e=>{e.preventDefault();
    const a=$("#pw_1").value,b=$("#pw_2").value;
    if(a.length<8){$("#pwErr").textContent="Bitte mindestens 8 Zeichen.";return;}
    if(a!==b){$("#pwErr").textContent="Die beiden Passwörter stimmen nicht überein.";return;}
    $("#doPw").disabled=true;$("#pwErr").textContent="";
    const {error}=await sb.auth.updateUser({password:a});
    if(error){$("#doPw").disabled=false;$("#pwErr").textContent=fehlertext(error);return;}
    if(invite){const n=$("#pw_name").value.trim();if(n&&state.profile&&n!==state.profile.name){await sb.from("profile").update({name:n}).eq("id",state.profile.id);state.profile.name=n;renderChrome();}}
    closePanel();toast("Passwort gespeichert");
  };
  setTimeout(()=>$(invite?"#pw_name":"#pw_1")?.focus(),50);
}

/* --- Kontoseite: eigene Datei core/konto.js, lädt erst beim Öffnen (der Admin-Teil daraus core/verwaltung.js) --- */
const geladen={};
function nachladen(datei){
  return geladen[datei]=geladen[datei]||new Promise((ok,fehler)=>{const s=document.createElement("script");s.src=datei+VERSION;s.onload=ok;s.onerror=()=>{s.remove();delete geladen[datei];fehler(new Error("network"));};document.head.append(s);});
}
async function openKonto(){
  try{await nachladen("core/konto.js");await KB.konto.oeffnen();}catch(e){toast(fehlertext(e));}
}

/* --- Daten laden --- */
async function loadProfile(){
  state.profile=null;
  if(!state.session)return;
  const {data}=await sb.from("profile").select("*").eq("id",state.session.user.id).maybeSingle();
  state.profile=data||{id:state.session.user.id,name:"",email:state.session.user.email,rolle:null};
}
async function loadPeople(){
  state.people=[];
  if(!isBM())return;
  const {data}=await sb.from("profile").select("*"); // * statt Spalten: rechte_aus gibt es erst nach supabase/rechte.sql
  state.people=data||[];
}
let refreshing=null;
async function refresh(){
  if(refreshing)return refreshing;
  refreshing=(async()=>{
    notice("");
    await loadProfile();
    await loadPeople();
    renderChrome();
    if(KB.seite&&KB.seite.laden)await KB.seite.laden();
  })();
  try{await refreshing;}finally{refreshing=null;}
}

/* --- Start --- */
async function boot(){
  ladeFuellen();
  leisteBauen();
  markMenu();
  wireAccountPanel();
  if(!window.supabase||!window.supabase.createClient){notice("Die Seite konnte nicht geladen werden. Bitte neu laden.");return;}
  sb=window.supabase.createClient(CONFIG.url,CONFIG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"implicit"}});
  KB.sb=sb;
  $("#closeBtn").onclick=closeSheet;$("#scrim").onclick=closeSheet;
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("#sheet").hidden&&!document.querySelector(".frage"))closeSheet();});
  if(KB.seite&&KB.seite.start)KB.seite.start();

  const {data:{session}}=await sb.auth.getSession();
  state.session=session;
  await refresh();
  if(gastAusLink)openGast(gastAusLink);
  if(linkInfo.error){
    history.replaceState(null,"",location.pathname+location.search);
    notice("Der Link aus der E-Mail ist abgelaufen oder wurde schon benutzt. Fordere über „Login → Passwort vergessen?“ einen neuen an.");
  }
  if(session&&(linkInfo.type==="invite"||linkInfo.type==="recovery")){
    history.replaceState(null,"",location.pathname+location.search);
    openSetPassword(linkInfo.type);
  }

  sb.auth.onAuthStateChange((event,s)=>{
    // Keine Supabase-Aufrufe direkt im Callback (sonst Blockade) – kurz entkoppeln
    setTimeout(async()=>{
      if(event==="PASSWORD_RECOVERY"){state.session=s;await refresh();openSetPassword("recovery");return;}
      if(event==="SIGNED_IN"||event==="SIGNED_OUT"||event==="USER_UPDATED"){
        const changed=(state.session?.user?.id||null)!==(s?.user?.id||null);
        state.session=s;
        if(changed||event==="SIGNED_OUT"){closeSheet(true);closePanel();await refresh();}
      }
      if(event==="TOKEN_REFRESHED")state.session=s;
    },0);
  });
}

const KB = window.KB = {
  CONFIG, ROLLEN, RECHTE, $, esc, state, isBM, isAdmin, darf, siteUrl, sb: null, seite: null,
  fmtDate, fmtDateLong, fmtDateTime, fmtZahl, gradeCls, probeKz, personName, todayIso, toast, notice, lsGet, lsSet,
  ladeHtml, ladeFuellen,
  sheet, openSheet, closeSheet, sheetSchutz, bestaetigen, aktionenZeile, aktionZeichen, kv, sec, fehlertext, refresh, renderChrome, loadPeople, doldenLaden, doldeFinden, rufname, avatarSetzen, avatarNeu, gaesteGemerkt, gastMerken, gastVergessen, gastHier, gastLink, openGast, openLogin, nachladen, leisteZeichen,
};
document.addEventListener("DOMContentLoaded", boot);

// Logo-Animation: einmal beim Laden der Seite abspielen, danach erneut bei jedem
// Hover mit der Maus (nicht bei Touch, da es dort kein echtes Hover gibt).
function kbPlayLogoAnim(){
  const teile = document.querySelectorAll(".kb-bottle, .kb-cap, .kb-liquid-rect");
  if(!teile.length) return;
  teile.forEach(el=>el.classList.remove("kb-run"));
  void document.body.offsetWidth; // Reflow erzwingen, damit die Animation neu startet
  teile.forEach(el=>el.classList.add("kb-run"));
}
document.addEventListener("DOMContentLoaded", ()=>{
  setTimeout(kbPlayLogoAnim, 150);
  document.querySelectorAll(".brand-mini").forEach(el=>{
    el.addEventListener("pointerenter", e=>{
      if(e.pointerType==="mouse") kbPlayLogoAnim();
    });
  });
});
})();
