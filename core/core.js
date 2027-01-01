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

const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const state = { session: null, profile: null, people: [] };
const isBM = () => !!state.profile && (state.profile.rolle === "admin" || state.profile.rolle === "braumeister");
const isAdmin = () => !!state.profile && state.profile.rolle === "admin";
const siteUrl = () => location.origin + location.pathname.replace(/[^/]*$/, "");

// Art des Links, mit dem die Seite geöffnet wurde (Einladung, Passwort vergessen) – vor dem Start des Clients merken
const linkInfo = (() => {
  const h = new URLSearchParams(location.hash.replace(/^#/, ""));
  return { type: h.get("type"), error: h.get("error_description") };
})();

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
function sheet(titleText,body,foot,opts){sheetGuard=null;$("#sheetTitle").textContent=titleText;$("#sheetBody").innerHTML=body;$("#sheetFoot").innerHTML=foot||"";onClose=(opts&&opts.onClose)||null;openSheet();$("#sheetBody").scrollTop=0;}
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

/* --- Konto-Menü: ein einziger Container oben rechts statt eigenem Seitenblatt für Anmeldung/Konto --- */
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
  if(state.session){const li=$("#loggedInView");if(li)li.hidden=false;const lo=$("#loggedOutView");if(lo)lo.hidden=true;}
  const f=panelCloseFn;panelCloseFn=null;if(f)f();
}
function showExtra(html,opts){
  const lo=$("#loggedOutView"),li=$("#loggedInView"),extra=$("#accPanelExtra");
  if(lo)lo.hidden=true;if(li)li.hidden=true;
  extra.hidden=false;extra.innerHTML=html;
  panelCloseFn=(opts&&opts.onClose)||null;
  openPanel();
}
function backToMain(){
  const extra=$("#accPanelExtra");if(extra){extra.hidden=true;extra.innerHTML="";}
  if(state.session){$("#loggedInView").hidden=false;}else{$("#loggedOutView").hidden=false;}
}

/* --- Avatar im Konto: die eigene Hopfendolde aus der Verkostung --- */
/* Zugeordnet wie am Tisch über den Rufnamen („Niels“ passt zu „Niels F.“): zuerst die Dolde dieses Geräts, dann die zuletzt
   geänderte aus der Datenbank, sonst die schlichte aus dem Namen. Die Zeichnungen (rund 60 KB) lädt nur, wer angemeldet ist.
   Klappt etwas nicht, stehen die Initialen da. */
const VERSION=(document.currentScript&&new URL(document.currentScript.src).search)||""; // ?v=… vom Veröffentlichen
const rufname=n=>String(n||"").trim().split(/\s+/)[0].toLowerCase();
let doldenLib=null,kontoDolde=null; // kontoDolde: {id, svg} zum angemeldeten Konto
function doldenLaden(){
  if(typeof Dolden!=="undefined")return Promise.resolve();
  return doldenLib=doldenLib||new Promise((ok,fehler)=>{
    const css=document.createElement("link");css.rel="stylesheet";css.href="lib/dolden.css"+VERSION;document.head.append(css);
    const skript=(datei,dann)=>{const s=document.createElement("script");s.src=datei+VERSION;s.onload=dann;s.onerror=()=>fehler(new Error(datei));document.head.append(s);};
    skript("lib/dolden-daten.js",()=>skript("lib/dolden.js",ok));
  });
}
function avatarZeichnen(html,dolde){
  [$("#accToggleAvatar"),$("#accAvatarBig")].forEach(e=>{if(e){e.classList.toggle("mit-dolde",dolde);e.innerHTML=html;}});
}
async function avatarSetzen(p){
  if(kontoDolde&&kontoDolde.id===p.id){avatarZeichnen(kontoDolde.svg,true);return;}
  avatarZeichnen("",true); // kurz leer statt erst Initialen, dann Dolde
  try{
    const ruf=rufname(p.name);if(!ruf)throw new Error("ohne Name");
    await doldenLaden();
    const g=Dolden.gemerkt();let profil=g&&rufname(g.name)===ruf?g.profil:null;
    if(!profil&&p.rolle){
      const {data}=await sb.from("dolden").select("name, profil, geaendert").order("geaendert",{ascending:false});
      const meine=(data||[]).filter(d=>rufname(d.name)===ruf),ganz=p.name.trim().toLowerCase();
      const treffer=meine.find(d=>d.name.trim().toLowerCase()===ganz)||meine[0];
      if(treffer)profil=treffer.profil;
    }
    if(!state.profile||state.profile.id!==p.id)return; // inzwischen abgemeldet
    kontoDolde={id:p.id,svg:Dolden.dolde({...(profil||Dolden.ausName(ruf)),krug:false})};
    avatarZeichnen(kontoDolde.svg,true);
  }catch(_){if(state.profile&&state.profile.id===p.id)avatarZeichnen(esc(accInitials(p)),false);}
}

/* --- Kopfzeile je nach Rolle --- */
function renderChrome(){
  const inn=!!state.session, bm=isBM(), adm=isAdmin();
  $("#adminBtn").hidden=!adm;
  document.querySelectorAll(".menu .nur-bm,.acc-bereiche .nur-bm").forEach(a=>a.hidden=!bm); // z. B. Bierkeller
  const label=$("#accToggleLabel"),av=$("#accToggleAvatar"),toggle=$("#accountToggle");
  if(inn&&state.profile){
    const vorname=String(state.profile.name||"").trim().split(/\s+/)[0];
    if(label){label.hidden=!vorname;label.textContent=vorname;}
    if(toggle)toggle.setAttribute("aria-label",`Konto-Menü öffnen${vorname?`, angemeldet als ${vorname}`:""}`);
    if(toggle){toggle.classList.add("is-avatar");toggle.classList.remove("ist-gast");toggle.removeAttribute("title");}
    avatarSetzen(state.profile);
    const nm=$("#accNameTxt");if(nm)nm.textContent=state.profile.name||state.profile.email||"Mein Konto";
    const role=$("#accRoleTxt");
    if(role){
      if(state.profile.rolle){role.hidden=false;role.textContent=ROLLEN[state.profile.rolle];role.className="role "+state.profile.rolle;}
      else role.hidden=true;
    }
  }else{
    // Statt „Login“ steht dort eine graue Dolde (Bild in base.css), die nach dem Anmelden zur eigenen wird
    if(label){label.hidden=true;label.textContent="";}
    if(av){av.innerHTML="";av.classList.add("mit-dolde");}
    if(toggle){toggle.classList.remove("is-avatar");toggle.classList.add("ist-gast");toggle.setAttribute("aria-label","Anmelden");toggle.title="Anmelden";}
  }
  // Solange das Konto-Menü offen ist (und kein Unterformular wie "Passwort vergessen" zeigt), passend umschalten
  const panel=$("#accountPanel"),extra=$("#accPanelExtra");
  if(panel&&!panel.hidden&&extra&&extra.hidden){
    $("#loggedOutView").hidden=inn;
    $("#loggedInView").hidden=!inn;
  }
  if(inn&&state.profile&&!bm)notice("Dein Konto hat noch keine Freigabe als Braumeister. Bitte wende dich an den Admin.");
  if(KB.seite&&KB.seite.chrome)KB.seite.chrome();
}
/* Untere Leiste am Handy (Aussehen und Ausnahmen in base.css bei .leiste): dieselben vier Bereiche wie im Menü oben */
const LEISTE_ZEICHEN={
  sude:'<path d="M4.500 10h15v7.500a2.500 2.500 0 0 1-2.500 2.500H7a2.500 2.500 0 0 1-2.500-2.500zM3 10h18M7 10c0-3 2.200-4 5-4s5 1 5 4M12 6V3.500M8.500 13.500v3"/>',
  rezepte:'<path d="M5 4.500h11.500A2.500 2.500 0 0 1 19 7v13H7.500A2.500 2.500 0 0 1 5 17.500zM5 17.500A2.500 2.500 0 0 1 7.500 15H19M9 8.500h6M9 11.500h4"/>',
  verkostung:'<path d="M5 8h10v9.500a2.500 2.500 0 0 1-2.500 2.500h-5A2.500 2.500 0 0 1 5 17.500zM15 10.500h2.200A2.300 2.300 0 0 1 19.500 12.800v1.400a2.300 2.300 0 0 1-2.300 2.300H15M5 8c-1.500-3 1.500-4.500 3-3.300C9 3 12 3 12.700 4.900 15 4.500 16 6.500 15 8M8.500 11.500v5M11.500 11.500v5"/>',
  liga:'<path d="M7.500 4h9v5.500a4.500 4.500 0 0 1-9 0zM7.500 5.500h-3c0 3 1 4.500 3.200 4.800M16.500 5.500h3c0 3-1 4.500-3.200 4.800M12 14v3.500M8.500 20.500h7M9.500 20.500c0-2 1-3 2.500-3s2.500 1 2.500 3"/>',
};
function leisteBauen(){
  const links=[...document.querySelectorAll(".menu a[data-seite]")].filter(a=>LEISTE_ZEICHEN[a.dataset.seite]);
  if(!links.length)return;
  const nav=document.createElement("nav");nav.className="leiste";nav.setAttribute("aria-label","Bereiche, unten");
  nav.innerHTML=links.map(a=>`<a href="${esc(a.getAttribute("href"))}" data-seite="${esc(a.dataset.seite)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LEISTE_ZEICHEN[a.dataset.seite]}</svg>${esc(a.textContent)}</a>`).join("");
  document.body.append(nav);document.body.classList.add("mit-leiste");
  /* Am Handy gibt es kein zweites Menü daneben: Was nicht in die Leiste passt (Bierkeller, Nasenspiel), steht im Konto-Menü.
     Wo die Leiste fehlt (Verkosten, Nasenspiel, Bearbeiten), stehen dort alle Bereiche. Sichtbarkeit in base.css. */
  const wer=document.querySelector("#loggedInView .acc-who");
  if(!wer)return;
  const mehr=document.createElement("nav");mehr.className="acc-bereiche";mehr.setAttribute("aria-label","Bereiche im Konto-Menü");
  mehr.innerHTML=[...document.querySelectorAll(".menu a[data-seite]")].map(a=>`<a class="btn${a.classList.contains("nur-bm")?" nur-bm":" in-leiste"}" href="${esc(a.getAttribute("href"))}" data-seite="${esc(a.dataset.seite)}"${a.hidden?" hidden":""}>${esc(a.textContent)}</a>`).join("");
  wer.after(mehr);
}
function markMenu(){
  const s=document.body.dataset.seite;
  document.querySelectorAll(".menu a[data-seite],.leiste a[data-seite],.acc-bereiche a").forEach(a=>{if(a.dataset.seite===s)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
}
function wireMenu(){
  const btn=$("#menuToggle");
  if(!btn)return;
  const header=btn.closest(".site-header");
  btn.onclick=()=>{
    const open=header.classList.toggle("open");
    btn.setAttribute("aria-expanded",open?"true":"false");
    btn.setAttribute("aria-label",open?"Menü schließen":"Menü öffnen");
    if(!open)closePanel();
  };
  document.querySelectorAll(".menu a[data-seite]").forEach(a=>{
    a.addEventListener("click",()=>{
      header.classList.remove("open");
      btn.setAttribute("aria-expanded","false");
      btn.setAttribute("aria-label","Menü öffnen");
    });
  });
}
function wireAccountPanel(){
  const toggle=$("#accountToggle"),panel=$("#accountPanel"),wrap=$("#accountWrap");
  if(!toggle||!panel||!wrap)return;
  toggle.onclick=()=>{
    if(panel.hidden){
      const extra=$("#accPanelExtra");if(extra){extra.hidden=true;extra.innerHTML="";}
      $("#loggedOutView").hidden=!!state.session;
      $("#loggedInView").hidden=!state.session;
      openPanel();
      setTimeout(()=>{if(!state.session)$("#l_email")?.focus();},50);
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
  $("#accountBtn").onclick=openAccount;
  $("#adminBtn").onclick=()=>{closePanel();openAdmin();};
  $("#logoutQuickBtn").onclick=async()=>{$("#logoutQuickBtn").disabled=true;await sb.auth.signOut();$("#logoutQuickBtn").disabled=false;closePanel();toast("Abgemeldet");};
  // Aktionsknöpfe, die ihr eigenes Seitenblatt öffnen (Neuer Sud, Als CSV sichern), schließen danach das Konto-Menü
  $("#loggedInView").addEventListener("click",e=>{
    if(e.target.closest("#accountBtn")||e.target.closest("#logoutQuickBtn"))return;
    if(e.target.closest(".btn"))closePanel();
  });
}

/* --- Passwort vergessen, Passwort festlegen: als Unteransicht im Konto-Menü --- */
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

/* --- Mein Konto: ebenfalls Unteransicht im Konto-Menü --- */
function openAccount(){
  const p=state.profile||{};
  showExtra(`<p class="acc-extra-title">Mein Konto</p>
    <form id="accForm" class="stack" novalidate>
      <label class="f" for="acc_name">Name<input id="acc_name" autocomplete="name" value="${esc(p.name||"")}"></label>
      <p class="hint">Angemeldet als ${esc(state.session?.user?.email||p.email||"")}${p.rolle?` · ${esc(ROLLEN[p.rolle])}`:""}</p>
      <label class="f" for="acc_pw">Neues Passwort (leer lassen, um es zu behalten)<input id="acc_pw" type="password" autocomplete="new-password" minlength="8"></label>
      <span class="err" id="accErr"></span>
      <div class="acc-row"><button type="button" class="btn ghost" id="backAcc">Zurück</button><button class="btn primary" id="doAcc" type="submit">Speichern</button></div>
    </form>`);
  $("#backAcc").onclick=backToMain;
  $("#accForm").onsubmit=async e=>{e.preventDefault();
    const n=$("#acc_name").value.trim(),pw=$("#acc_pw").value;
    if(!n){$("#accErr").textContent="Bitte einen Namen eintragen.";return;}
    if(pw&&pw.length<8){$("#accErr").textContent="Das Passwort braucht mindestens 8 Zeichen.";return;}
    $("#doAcc").disabled=true;$("#accErr").textContent="";
    if(n!==p.name){const {error}=await sb.from("profile").update({name:n}).eq("id",p.id);if(error){$("#doAcc").disabled=false;$("#accErr").textContent=fehlertext(error);return;}state.profile.name=n;}
    if(pw){const {error}=await sb.auth.updateUser({password:pw});if(error){$("#doAcc").disabled=false;$("#accErr").textContent=fehlertext(error);return;}}
    renderChrome();closePanel();toast("Gespeichert");
  };
}

/* --- Verwaltung (nur Admin) – bleibt ein eigenes, größeres Seitenblatt --- */
async function openAdmin(){
  if(!isAdmin())return;
  await loadPeople();
  const me=state.profile.id;
  const opts=r=>`<option value="admin"${r==="admin"?" selected":""}>Admin</option><option value="braumeister"${r==="braumeister"?" selected":""}>Braumeister</option><option value=""${!r?" selected":""}>Kein Zugriff</option>`;
  const people=state.people.slice().sort((a,b)=>(a.name||"").localeCompare(b.name||"","de")).map(p=>`<div class="person">
      <div class="pn"><b>${esc(p.name||"–")}${p.id===me?" (du)":""}</b><span>${esc(p.email||"")}</span></div>
      <select data-id="${esc(p.id)}" aria-label="Rolle von ${esc(p.name||p.email||"")}"${p.id===me?" disabled title=\"Deine eigene Rolle kannst du nicht ändern\"":""}>${opts(p.rolle)}</select>
    </div>`).join("");
  sheet("Verwaltung",`
    <section class="sec"><h3>Braumeister einladen</h3>
      <form id="invForm" class="stack" novalidate>
        <label class="f" for="inv_name">Name<input id="inv_name" autocomplete="off"></label>
        <label class="f" for="inv_email">E-Mail<input id="inv_email" type="email" autocomplete="off"></label>
        <p class="hint">Die Person bekommt eine E-Mail mit einem Link, legt ihr Passwort fest und ist dann Braumeister.</p>
        <span class="err" id="invErr"></span><span class="ok" id="invOk"></span>
        <button class="btn primary" id="doInv" type="submit" style="align-self:flex-start">Einladung schicken</button>
      </form>
    </section>
    <section class="sec"><h3>Zugänge und Rollen</h3><div class="people" id="people">${people}</div>
      <p class="hint" style="margin-top:10px">„Kein Zugriff“ sperrt einen Zugang, ohne ihn zu löschen. Löschen von Einträgen kann nur der Admin.</p>
    </section>`,
    `<span class="spacer"></span><button class="btn" id="closeAdmin">Schließen</button>`);
  $("#closeAdmin").onclick=closeSheet;
  $("#people").querySelectorAll("select[data-id]").forEach(sel=>sel.onchange=async()=>{
    const id=sel.dataset.id,rolle=sel.value||null;sel.disabled=true;
    const {error}=await sb.from("profile").update({rolle}).eq("id",id);
    sel.disabled=false;
    if(error){toast(fehlertext(error));await loadPeople();openAdmin();return;}
    const p=state.people.find(x=>x.id===id);if(p)p.rolle=rolle;toast("Rolle gespeichert");
  });
  $("#invForm").onsubmit=async e=>{e.preventDefault();
    const name=$("#inv_name").value.trim(),email=$("#inv_email").value.trim();
    $("#invErr").textContent="";$("#invOk").textContent="";
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){$("#invErr").textContent="Bitte eine gültige E-Mail-Adresse eingeben.";return;}
    $("#doInv").disabled=true;
    const {data,error}=await sb.functions.invoke("einladen",{body:{email,name,redirectTo:siteUrl()}});
    $("#doInv").disabled=false;
    if(error){let msg="Die Einladung hat nicht geklappt.";try{const j=await error.context.json();if(j&&j.fehler)msg=j.fehler;}catch(_){}$("#invErr").textContent=msg;return;}
    if(data&&data.ok){$("#invOk").textContent=`Einladung an ${email} ist unterwegs.`;$("#inv_name").value="";$("#inv_email").value="";await loadPeople();}
  };
}

/* --- Daten laden --- */
async function loadProfile(){
  state.profile=null;
  if(!state.session)return;
  const {data}=await sb.from("profile").select("id,name,email,rolle").eq("id",state.session.user.id).maybeSingle();
  state.profile=data||{id:state.session.user.id,name:"",email:state.session.user.email,rolle:null};
}
async function loadPeople(){
  state.people=[];
  if(!isBM())return;
  const {data}=await sb.from("profile").select("id,name,email,rolle");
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
  wireMenu();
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
  CONFIG, ROLLEN, $, esc, state, isBM, isAdmin, siteUrl, sb: null, seite: null,
  fmtDate, fmtDateLong, fmtDateTime, fmtZahl, gradeCls, probeKz, personName, todayIso, toast, notice, lsGet, lsSet,
  ladeHtml, ladeFuellen,
  sheet, openSheet, closeSheet, sheetSchutz, bestaetigen, kv, sec, fehlertext, refresh, renderChrome, loadPeople,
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
