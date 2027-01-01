/* Koldingbräu – Seite „Sude“ (das Braubuch)
   Übersicht, Liste, Details, Editor und CSV-Export. Anmeldung und Menü kommen aus kern.js. */
(function () {
"use strict";
const {$, esc, state, isBM, isAdmin, fmtDate, fmtDateLong, fmtDateTime, personName, todayIso, toast, sheet, openSheet, closeSheet, sheetSchutz, bestaetigen, kv, sec, fehlertext} = KB;
const sb = new Proxy({}, {get: (_, k) => { const v = KB.sb[k]; return typeof v === "function" ? v.bind(KB.sb) : v; }});  // Client entsteht erst beim Start
// Spalten, die Gäste lesen dürfen (ohne notizen, bewertung); Messwerte seit 25.10.2026 Zahl+Einheit statt Freitext
const PUBLIC_COLS = "id,nr,datum,datum_geschaetzt,stil,etikett,hauptguss,nachguss,wasser,malz,einmaischtemperatur,abmaischtemperatur,rasten,laeutern,kochzeit,wuerze,stammwuerze,hopfensorten,hopfen,hefe,hefemenge,messungen,restextrakt,ausschlag,biermenge,zucker,speise_art,speise_menge,flaschen,alkohol,alkohol_geschaetzt,abgefuellt,oeffentlich,rezept_id,bild_foto,bild_etikett,bild_kronkorken,bild_flasche";
// Spalten, die beim Speichern geschrieben werden
const WRITE_COLS = ["nr","datum","datum_geschaetzt","stil","etikett","bewertung","hauptguss","nachguss","wasser","malz","einmaischtemperatur","abmaischtemperatur","rasten","laeutern","kochzeit","wuerze","stammwuerze","hopfensorten","hopfen","hefe","hefemenge","messungen","restextrakt","ausschlag","biermenge","zucker","flaschen","alkohol","alkohol_geschaetzt","abgefuellt","notizen","oeffentlich","rezept_id","bild_foto","bild_kronkorken","bild_flasche","wasserhaerte","milchsaeure_hauptguss","milchsaeure_nachguss","ph_vorher","ph_nachher","refraktometer_anstellen","refraktometer_restextrakt","karbonisierung","wizard_notizen","ziel_kh","speise_art","speise_menge","gaertemperatur","evg_ziel"];
const CAPS = {rot:"#c23b2b",blau:"#2f5fa8",orange:"#e5862b",silber:"#b9bec4",gruen:"#3f8a3a",gold:"#c9a227",schwarz:"#1c1c1c",weiss:"#f4f4f0",gelb:"#e8c82e"};
const CAP_LABEL = {rot:"Rot",blau:"Blau",orange:"Orange",silber:"Silber",gruen:"Grün",gold:"Gold",schwarz:"Schwarz",weiss:"Weiß",gelb:"Gelb"};
Object.assign(state, { brews: [], q: "", style: "", sort: "neu" });

/* --- Helfer --- */
/* Bewertung: Note von 0–10 (10 = beste Note), wie bei den Verkostungs-Gesamtnoten – bis 25.10.2026 noch
   eine Schulnote als Freitext (z. B. "2+"), siehe Migration 06 für die Umrechnung der Altdaten. */
const gradeCls = KB.gradeCls; // einheitliche Farbcodierung, gemeinsam mit Liga/Verkostungen (core/core.js)
function ageText(iso){if(!iso)return"";const days=Math.floor((Date.now()-new Date(iso+"T12:00:00").getTime())/864e5);
  if(days<0)return"geplant";if(days<1)return"heute";if(days<14)return`vor ${days} Tag${days===1?"":"en"}`;if(days<60)return`vor ${Math.round(days/7)} Wochen`;
  const months=Math.round(days/30.44);if(months<24)return`vor ${months} Monaten`;return`vor ${(days/365.25).toFixed(1).replace(".",",")} Jahren`;}
function title(b){return b.stil||`Sud ${b.nr}`;}
function malzSum(b){return(b.malz||[]).reduce((a,m)=>a+(+m.gramm||0),0);}
function hopfenSum(b){return(b.hopfen||[]).reduce((a,h)=>a+(+hopfenNeu(h).gramm||0),0);}
function fmtKg(g){return(g/1000).toLocaleString("de-DE",{maximumFractionDigits:2})+" kg";}
/* Messwert mit Einheit, oder null (für kv()/kw(), die null-Werte als „–“ bzw. gar nicht zeigen) */
function fmtNum(v,einheit,stellen=1){return v==null?null:`${Bz.fmtZahl(v,stellen)} ${einheit}`;}
/* Hefemenge ist eine Textspalte (alte Einträge wie „2 × 11 g“ oder „1 Tütchen“). Neue Einträge sind reine
   Grammzahlen – die bekommen ein Zahlenfeld und in der Anzeige ein „g“. */
const istGrammZahl=v=>v==null||v===""||/^\s*\d+(?:[.,]\d+)?\s*g?\s*$/i.test(String(v));
function hefemengeText(v){if(v==null||v==="")return null;return istGrammZahl(v)?fmtNum(Bz.zahl(String(v).replace(/g/i,"")),"g"):v;}
/* Speise/Zucker als Auswahl (speise_art) plus Menge (speise_menge): Zucker in g, Speise in l, jeweils für die
   ganze Biermenge. Die alte Freitextspalte zucker bleibt für frühere Sude stehen. */
const SPEISE_ART={zucker:"Haushaltszucker",traubenzucker:"Traubenzucker",speise:"Speise"};
const speiseMengeLabel=art=>art==="speise"?"Speise in Litern":art?`${SPEISE_ART[art]} in g (gesamt)`:"Menge (g Zucker bzw. l Speise)";
function speiseText(b){
  const neu=b.speise_art?`${SPEISE_ART[b.speise_art]||b.speise_art}${b.speise_menge!=null?", "+fmtNum(b.speise_menge,b.speise_art==="speise"?"l":"g",b.speise_art==="speise"?1:0):""}`:null;
  return [neu,b.zucker].filter(Boolean).join(" · ")||null;
}
/* Bild eines Suds in Liste und „Zuletzt gebraut“: immer ein Kronkorken – das hochgeladene Kronkorken-Logo, sonst
   gezeichnet in der gewählten Korkenfarbe (sonst Bierfarbe) mit dem Kürzel des Biers. Flasche und Foto stehen nur auf der Sud-Seite. */
function sudFarbe(b){const v=b.ausschlag??b.wuerze??b.biermenge??null;return Bz.ebc({ausschlag:v,malze:(b.malz||[]).map(m=>({name:m.sorte,gramm:m.gramm,ebc:m.ebc}))});}
function sudBild(b){
  if(b.bild_kronkorken)return`<img class="sud-bild kb-zack" src="${esc(Bilder.url(b.bild_kronkorken,true))}" alt="" loading="lazy">`;
  return`<span class="sud-bild ph">${Bilder.platzhalter({name:title(b),stil:b.stil,ebc:sudFarbe(b),farbe:CAPS[b.etikett]})}</span>`;}
function haystack(b){return JSON.stringify(b).toLowerCase();}
const Bz=window.Brau;
const TYP=Bz.HOPFEN_TYPEN;
/* Hopfengabe in die strukturierte Form bringen. Alte Einträge: {menge:"22 g Magnum", zeit:"60 min"} */
function hopfenNeu(h){
  if(!h)return{sorte:"",gramm:null,alpha:null,zeit:null,typ:"Kochen"};
  if(h.sorte!==undefined)return{sorte:h.sorte||"",gramm:h.gramm??null,alpha:h.alpha??null,zeit:h.zeit??null,typ:h.typ||"Kochen"};
  let txt=String(h.menge||"").trim(),gramm=null,alpha=null;
  const a=txt.match(/(\d+(?:[.,]\d+)?)\s*%\s*(?:α|alpha)?/i);if(a){alpha=Bz.zahl(a[1]);txt=txt.replace(a[0],"").replace(/\(\s*\)/,"").trim();}
  const m=txt.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g)\b\.?\s*(.*)$/i);
  if(m){gramm=Bz.inGramm(m[1],m[2]);txt=m[3].trim();}
  const z=String(h.zeit||"");const zn=z.match(/(\d+(?:[.,]\d+)?)\s*min/i)||z.match(/^\s*(\d+(?:[.,]\d+)?)\s*$/);
  let typ=Bz.hopfenTyp(z);if(/koch|ende/i.test(z)&&typ==="Kochen"&&!zn)typ="Kochen";
  return{sorte:txt,gramm,alpha,zeit:zn?Bz.zahl(zn[1]):(/ende/i.test(z)?0:null),typ,alt:(h.menge||h.zeit)?[h.menge,h.zeit].filter(Boolean).join(" · "):undefined};
}
function hopfenLinks(h){
  if(h.sorte===undefined)return esc(h.menge||"");
  return esc([h.gramm!=null?Bz.fmtGramm(h.gramm):"",h.sorte].filter(Boolean).join(" "))+(h.alpha!=null?` <small>${esc(Bz.fmtZahl(h.alpha))} % α</small>`:"");
}
function hopfenRechts(h){
  if(h.sorte===undefined)return esc(h.zeit||"");
  if(h.typ==="Kochen")return h.zeit!=null?esc(Bz.fmtZahl(h.zeit,0))+" min":"Kochen";
  return esc(TYP[h.typ]||h.typ)+(h.typ==="Vorderwuerze"&&h.zeit!=null?` · ${esc(Bz.fmtZahl(h.zeit,0))} min`:"");
}

/* --- Kopfzeile: was nur diese Seite betrifft --- */
function chrome(){
  const bm=isBM();
  const istDetail=new URLSearchParams(location.search).has("sud");
  $("#sudeActions").hidden=istDetail;
  $("#newBtn").hidden=!KB.darf("sude")||istDetail;
  $("#chartBox").hidden=!bm;
  $("#sort").querySelector('option[value="note"]').hidden=!bm;
  if(!bm&&state.sort==="note"){state.sort="neu";$("#sort").value="neu";}
  $("#q").placeholder=bm?"Suchen: Malz, Hopfen, Hefe, Notiz …":"Suchen: Malz, Hopfen, Hefe …";
}

/* Abschnitt der Sud-Seite mit Symbol vor der Überschrift */
const secZ=(zeichen,h,inner)=>sec(h,inner).replace("<h3>",`<h3 class="mit-zeichen">${Symbole.zeichen(zeichen,{klein:true})}`);
/* --- Übersicht --- */
function renderStats(){
  const b=state.brews;const years=[...new Set(b.map(x=>x.datum?.slice(0,4)).filter(Boolean))].sort();
  const malz=b.reduce((a,x)=>a+malzSum(x),0);
  const fl=b.reduce((a,x)=>a+(+x.flaschen||0),0);
  $("#subtitle").textContent=years.length?`Das Braubuch · ${years[0]}–${years[years.length-1]}`:"Das Braubuch";
  const zahl=(zeichen,wert,wort,rest="")=>`<div class="stat">${Symbole.zeichen(zeichen)}<span>${wort}<i>${rest}</i></span><b class="num">${wert}</b></div>`;
  let last;
  if(isBM()){const gv=b.map(x=>x.bewertung).filter(v=>v!=null).map(Number);const avg=gv.length?gv.reduce((a,v)=>a+v,0)/gv.length:null;
    last=zahl("kronkorken",avg==null?"–":esc(Bz.fmtZahl(avg,1)),"Ø Note");}
  else{const hopfen=b.reduce((a,x)=>a+hopfenSum(x),0);last=zahl("hopfen",Math.round(hopfen).toLocaleString("de-DE"),"g Hopfen"," verbraut");}
  $("#stats").innerHTML=zahl("kessel",b.length,"Sude")+zahl("malz",Math.round(malz/1000),"kg Malz"," verbraut")+zahl("flasche",fl.toLocaleString("de-DE"),"Flaschen"," notiert")+last;
  renderZuletzt();
  if(isBM())renderChart();
}
/* Große Karte über den Kennzahlen: was gerade gärt (nur Braumeister sehen das), sonst der jüngste fertige Sud */
function renderZuletzt(){
  const nachDatum=state.brews.filter(b=>b.datum&&b.status!=="entwurf").sort((a,c)=>c.datum.localeCompare(a.datum));
  const gaert=nachDatum.find(b=>b.status==="gaerung"),b=gaert||nachDatum[0];
  if(!b){$("#zuletzt").innerHTML="";return;}
  const flasche=b.bild_flasche||b.bild_etikett,bild=sudBild(b);
  $("#zuletzt").innerHTML=`<a class="zuletzt" href="index.html?sud=${esc(b.id)}">
    <span class="zl-kopf"><span class="zl-text"><span class="kicker">${gaert?"Gärt gerade":"Zuletzt gebraut"}</span><b>${esc(title(b))}</b><span class="hint">${esc(fmtDateLong(b.datum))}</span></span>${
      flasche?`<span class="zl-flasche"><img src="${esc(Bilder.url(flasche,true))}" alt="">${bild}</span>`:bild}</span>${steckbrief(b)}</a>`;
  kartenfarbe(b);
}
/* Werte und Zutaten der Karte. Was nicht eingetragen ist oder sich nicht sauber rechnen lässt, fehlt einfach. */
function steckbrief(b){
  const hopfen=(b.hopfen||[]).map(hopfenNeu),malz=b.malz||[],einmalig=l=>[...new Set(l.filter(Boolean))].join(", ");
  // Bittere nur, wenn jede gekochte Gabe Menge und Alpha hat, Farbe nur, wenn jedes Malz eine Farbe hat – sonst wäre die Zahl zu niedrig
  const gekocht=hopfen.filter(h=>h.typ!=="Stopfen");
  const ibu=b.stammwuerze!=null&&gekocht.length&&gekocht.every(h=>Bz.zahl(h.gramm)&&Bz.zahl(h.alpha)&&(h.typ!=="Kochen"||h.zeit!=null))?Bz.ibu({...b,hopfen},b.stammwuerze):null;
  const ebc=malz.length&&malz.every(m=>Bz.zahl(m.gramm)&&(Bz.zahl(m.ebc)??Bz.malzEbc(m.sorte))!=null)?sudFarbe(b):null;
  const werte=[[fmtNum(b.alkohol,"%"),"Alkohol",b.alkohol_geschaetzt?"Berechnet aus Stammwürze und Restextrakt":""],[fmtNum(b.stammwuerze,"°P"),"Stammwürze"],
    [ibu?Bz.fmtZahl(ibu,0):null,"Bittere (IBU)","Berechnet aus den Hopfengaben"],[ebc?Bz.fmtZahl(ebc,0):null,"Farbe (EBC)","Berechnet aus der Schüttung"]].filter(w=>w[0]!=null);
  const abgefuellt=[b.abgefuellt?fmtDateLong(b.abgefuellt):null,b.flaschen?`${b.flaschen} Flaschen`:fmtNum(b.biermenge,"Liter")].filter(Boolean).join(", ");
  const zeilen=[["malz","Malz",einmalig(malz.map(m=>m.sorte))],["hopfen","Hopfen",einmalig(hopfen.map(h=>h.sorte))||b.hopfensorten],["hefe","Hefe",b.hefe],["flasche","Abgefüllt",abgefuellt]].filter(z=>z[2]);
  return (werte.length?`<span class="zl-werte">${werte.map(([w,l,t])=>`<span${t?` title="${esc(t)}"`:""}><b>${esc(w)}</b><small>${esc(l)}</small></span>`).join("")}</span>`:"")
    +(zeilen.length?`<span class="zl-zeilen">${zeilen.map(([z,l,t])=>`<span>${Symbole.zeichen(z,{klein:true})}<small>${l}</small><span>${esc(t)}</span></span>`).join("")}</span>`:"");
}
/* Karte im dunklen Ton des Kronkorkens: aus dem hochgeladenen Bild, sonst aus der Korkenfarbe. Graue Töne
   (Silber, Weiß, Schwarz) und Sude ohne Angabe behalten die Dunkle Würze. */
const bildfarben={};
async function kartenfarbe(b){
  const k=b.bild_kronkorken,hex=CAPS[b.etikett];
  const rgb=k?await(bildfarben[k]??=Bilder.hauptfarbe(k)):hex?[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)):null;
  const el=$("#zuletzt .zuletzt"),f=rgb&&dunklerTon(rgb);
  if(!el||!f||!el.href.endsWith(b.id))return; // inzwischen neu gezeichnet
  el.style.setProperty("--zl-flaeche",f.flaeche);el.style.setProperty("--zl-rand",f.rand);el.style.setProperty("--zl-linie",f.linie);
}
/* Farbton behalten, Helligkeit fest (OKLCH), damit die Schrift auf jeder Farbe gleich gut lesbar ist */
function dunklerTon(rgb){
  const [r,g,b]=rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  const a=1.9779984951*l-2.428592205*m+.4505937099*s,bb=.0259040371*l+.7827717662*m-.808675766*s,c=Math.hypot(a,bb);
  if(c<.025)return null;
  const ton=(L,C)=>{const k=C/c,x=a*k,y=bb*k,l3=(L+.3963377774*x+.2158037573*y)**3,m3=(L-.1055613458*x-.0638541728*y)**3,s3=(L-.0894841775*x-1.291485548*y)**3;
    return `rgb(${[4.0767416621*l3-3.3077115913*m3+.2309699292*s3,-1.2684380046*l3+2.6097574011*m3-.3413193965*s3,-.0041960863*l3-.7034186147*m3+1.7076147010*s3]
      .map(v=>Math.round(255*Math.min(1,Math.max(0,v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055)))).join(",")})`;};
  return{flaeche:ton(.29,Math.min(c*.62,.085)),linie:ton(.41,Math.min(c*.6,.08)),rand:ton(.5,Math.min(c*.75,.11))};
}
function renderChart(){
  const pts=state.brews.filter(b=>b.datum&&b.bewertung!=null).map(b=>({b,t:new Date(b.datum+"T12:00:00").getTime(),v:+b.bewertung})).sort((a,c)=>a.t-c.t);
  if(pts.length<2){$("#chart").innerHTML=`<p class="empty">Ab zwei bewerteten Suden erscheint hier der Verlauf.</p>`;return;}
  const W=320,H=180,L=24,R=8,T=10,B=24;const t0=pts[0].t,t1=pts[pts.length-1].t;
  // 0 unten, 10 (beste Note) oben – wie bei den Verkostungs-Gesamtnoten
  const x=t=>L+(t-t0)/(t1-t0||1)*(W-L-R);const y=v=>T+(10-Math.min(Math.max(v,0),10))/10*(H-T-B);
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Noten aller Sude im Zeitverlauf">`;
  [0,2,4,6,8,10].forEach(g=>{s+=`<line x1="${L}" x2="${W-R}" y1="${y(g)}" y2="${y(g)}" stroke="var(--line)" stroke-width="1"/><text x="${L-8}" y="${y(g)+4}" text-anchor="end">${g}</text>`;});
  const y0=new Date(t0).getFullYear(),y1=new Date(t1).getFullYear();
  const jeder=Math.ceil((y1-y0)/5); // nicht jedes Jahr beschriften, sonst laufen die Zahlen ineinander
  for(let yr=y1;yr>y0;yr-=jeder){const tx=x(new Date(yr,0,1).getTime());s+=`<text x="${tx}" y="${H-6}" text-anchor="middle">${yr}</text><line x1="${tx}" x2="${tx}" y1="${T}" y2="${H-B}" stroke="var(--line)" stroke-dasharray="2 4"/>`;}
  s+=`<polyline fill="none" stroke="var(--amber)" stroke-width="1.5" stroke-opacity=".5" points="${pts.map(p=>x(p.t)+","+y(p.v)).join(" ")}"/>`;
  pts.forEach((p,i)=>{const last=i===pts.length-1;s+=`<circle cx="${x(p.t)}" cy="${y(p.v)}" r="${last?5.5:4}" fill="${p.v>=7?"var(--gut)":p.v>=4?"var(--amber)":"var(--warn)"}" stroke="var(--bg)" stroke-width="1.5" style="cursor:pointer" data-id="${esc(p.b.id)}"><title>${esc(title(p.b))} · ${esc(fmtDate(p.b.datum))}${esc(p.b.datum.slice(0,4))} · Note ${esc(Bz.fmtZahl(p.b.bewertung,1))}</title></circle>`;});
  s+=`</svg>`;$("#chart").innerHTML=s;
  $("#chart").querySelectorAll("circle[data-id]").forEach(c=>c.addEventListener("click",()=>{location.href="index.html?sud="+encodeURIComponent(c.dataset.id);}));
}
function renderChips(){
  const styles=[...new Set(state.brews.map(b=>b.stil).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"de"));
  if(state.style&&!styles.includes(state.style))state.style="";
  $("#chips").innerHTML=[`<button class="chip" data-s="" aria-pressed="${state.style===""}">Alle</button>`].concat(styles.map(s=>`<button class="chip" data-s="${esc(s)}" aria-pressed="${state.style===s}">${Symbole.zeichen(Symbole.glasFuer(s),{klein:true})}${esc(s)}</button>`)).join("");
  $("#chips").querySelectorAll(".chip").forEach(c=>c.onclick=()=>{state.style=c.dataset.s;renderChips();renderList();});
}
function renderList(){
  let b=state.brews.slice();
  if(state.style)b=b.filter(x=>x.stil===state.style);
  const q=state.q.trim().toLowerCase();if(q)b=b.filter(x=>haystack(x).includes(q));
  if(state.sort==="note")b.sort((a,c)=>(c.bewertung??-1)-(a.bewertung??-1)||(c.datum||"").localeCompare(a.datum||""));
  else b.sort((a,c)=>state.sort==="alt"?(a.datum||"").localeCompare(c.datum||""):(c.datum||"").localeCompare(a.datum||""));
  if(!state.brews.length){$("#list").innerHTML=`<p class="empty">${isBM()?"Noch keine Sude eingetragen. Leg über das Plus den ersten Braugang an.":"Hier sind noch keine Sude freigegeben."}</p>`;return;}
  if(!b.length){$("#list").innerHTML=`<p class="empty">Kein Sud passt zu dieser Suche.</p>`;return;}
  const groups=[];if(state.sort==="note"){groups.push({k:"Nach Note",items:b});}
  else b.forEach(x=>{const k=x.datum?x.datum.slice(0,4):"Ohne Datum";let g=groups[groups.length-1];if(!g||g.k!==k){g={k,items:[]};groups.push(g);}g.items.push(x);});
  $("#list").innerHTML=groups.map(g=>`<section class="year"><div class="year-head"><h2>${esc(g.k)}</h2><span>${g.items.length} Sud${g.items.length===1?"":"e"}</span></div><div class="year-liste">${g.items.map(rowHTML).join("")}</div></section>`).join("");
}
function rowHTML(b){
  const bm=isBM();const malz=(b.malz||[]).map(m=>m.sorte).filter(Boolean).join(", ");
  const cap=b.etikett?`<i class="cap" style="background:${CAPS[b.etikett]||"var(--line)"}" title="Kronkorken ${esc(CAP_LABEL[b.etikett]||b.etikett)}"></i>`:"";
  const lock=bm&&!b.oeffentlich?`<span class="lock" title="Nur für angemeldete Braumeister sichtbar">intern</span>`:"";
  const statusBadge=bm&&b.status!=="dokumentiert"?`<span class="tag ${b.status}">${b.status==="entwurf"?"Entwurf":"Gärung läuft"}</span>`:"";
  const sub=[malz,b.hopfensorten,b.hefe].filter(Boolean).join(" · ");
  // Das Jahr steht als Überschrift über den Suden. Nur „Beste Note zuerst“ hat keine Jahrgänge, dort steht es in der Zeile.
  const jahr=state.sort==="note"&&b.datum?`<span>${esc(b.datum.slice(0,4))}</span>`:"";
  return `<a class="brew${bm?" mit-note":""}" href="index.html?sud=${esc(b.id)}">
    ${sudBild(b)}<div class="date"><b>${esc(fmtDate(b.datum))}</b>${jahr}</div>
    <div class="title"><h3>${esc(title(b))}</h3>${cap}<span class="nr">Nr. ${esc(b.nr)}</span>${lock}${statusBadge}</div>
    <div class="meta">${esc(sub||"Keine Angaben")}</div>
    <div class="num werte">${b.stammwuerze!=null?`<span>${esc(fmtNum(b.stammwuerze,"°P"))}</span>`:""}<span>${b.flaschen?esc(b.flaschen)+" Fl.":esc(ageText(b.datum))}</span></div>
    ${bm?`<span class="grade ${gradeCls(b.bewertung)}" title="Bewertung">${esc(Bz.fmtZahl(b.bewertung,1))}</span>`:""}
  </a>`;
}
/* Kopfzeile (Logo/Menü/Konto) nur im Braugang-Assistenten ausblenden, um auf dem Handy Höhe zu gewinnen –
   dort bleibt nur der kleine "← Zurück"-Link. Auf jeder anderen Ansicht wieder einblenden, da die Seite
   zwischen Liste/Detail/Assistent per history.replaceState ohne echtes Neuladen wechselt (sonst bliebe die
   Kopfzeile verschwunden, wenn man z. B. per Browser-Zurück von der Assistenten- auf die Listenansicht kommt). */
function kopfzeileZeigen(zeigen){
  const h=document.querySelector(".site-header"),f=document.querySelector(".foot");
  if(h)h.hidden=!zeigen;if(f)f.hidden=!zeigen;
  document.body.classList.toggle("wz-aktiv",!zeigen); // druckt statt der Seite das Brauprotokoll (brews.css)
  document.body.classList.remove("bp-druck");
}
function renderAll(){kopfzeileZeigen(true);renderStats();renderChips();renderList();}

/* --- Details (eigene Seite index.html?sud=<id>, wie bei den Rezepten) --- */
let aktuellerSud=null;
let detailDruck=null; // {rezept, messungen} der Sud-Seite fürs Brauprotokoll, lädt nach (zeigeDetail/messungenDetailLaden)
function zeigeDetail(b){
  kopfzeileZeigen(true);
  aktuellerSud=b;detailDruck={rezept:null,messungen:[]};
  $("#overview").hidden=true;$("#filter").hidden=true;$("#sudeActions").hidden=true;
  document.title=title(b)+" · Koldingbräu";
  const bm=isBM();const total=malzSum(b);
  const grist=(b.malz||[]).length?`<div class="grist">${b.malz.map(m=>`<div class="grist-row"><span>${esc(m.sorte)}${m.ebc!=null&&m.ebc!==""?` <small style="color:var(--muted)">${esc(Bz.fmtZahl(m.ebc))} EBC</small>`:""}</span><span class="num">${m.gramm?esc((+m.gramm).toLocaleString("de-DE"))+" g":"–"}</span><div class="grist-bar"><i style="width:${total?Math.round((+m.gramm||0)/total*100):0}%"></i></div></div>`).join("")}<div class="grist-row" style="color:var(--muted)"><span>Schüttung gesamt</span><span class="num">${fmtKg(total)}</span></div></div>`:"";
  const rastZeilen=[
    b.einmaischtemperatur!=null?`<li><b>Einmaischen</b><span class="num">${esc(Bz.fmtZahl(b.einmaischtemperatur))} °C</span></li>`:"",
    ...(b.rasten||[]).map((r,i)=>`<li><b>${i+1}. Rast</b><span class="num">${r.temperatur!=null?esc(Bz.fmtZahl(r.temperatur))+" °C":"–"}${r.zeit!=null?" · "+esc(Bz.fmtZahl(r.zeit,0))+" min":""}</span></li>`),
    b.abmaischtemperatur!=null?`<li><b>Abmaischen</b><span class="num">${esc(Bz.fmtZahl(b.abmaischtemperatur))} °C</span></li>`:"",
  ].filter(Boolean);
  const steps=rastZeilen.length?`<ol class="steps">${rastZeilen.join("")}</ol>`:"";
  const hops=(b.hopfen||[]).length?`<div class="hops">${b.hopfen.map(h=>`<div><b style="font-weight:500">${hopfenLinks(h)}</b><span>${hopfenRechts(h)}</span></div>`).join("")}</div>`:"";
  const kkPfad=b.bild_kronkorken,flPfad=b.bild_flasche||b.bild_etikett;
  const kronkorken=(kkPfad||flPfad)
    ?`<div class="sud-kk-fl">${kkPfad?`<button type="button" class="sud-etikett" data-zeig="${esc(kkPfad)}"><img class="sud-bild gross kb-zack" src="${esc(Bilder.url(kkPfad,true))}" alt="Kronkorken"></button>`:""}${flPfad?`<button type="button" class="sud-etikett" data-zeig="${esc(flPfad)}"><img class="sud-flasche" src="${esc(Bilder.url(flPfad,true))}" alt="Flasche"></button>`:""}</div>`
    :b.bild_foto?""
    :`<span class="sud-bild gross ph">${Bilder.platzhalter({name:title(b),stil:b.stil,ebc:sudFarbe(b),farbe:CAPS[b.etikett]})}</span>`;
  const kw=(label,wert,einheit,cls)=>`<div class="kw"><span>${esc(label)}</span><b class="num${cls?" "+cls:""}">${wert==null||wert===""?"–":esc(wert)}</b>${einheit?`<small>${esc(einheit)}</small>`:""}</div>`;
  const posten=[["Stammwürze",b.stammwuerze!=null?Bz.fmtZahl(b.stammwuerze):null,"°P"],["Alkohol",b.alkohol!=null?Bz.fmtZahl(b.alkohol):null,"% Vol."]];
  if(bm)posten.push(["Bewertung",b.bewertung!=null?Bz.fmtZahl(b.bewertung,1):null,"/ 10",gradeCls(b.bewertung)]);
  posten.push(["Ausschlagwürze",b.ausschlag!=null?Bz.fmtZahl(b.ausschlag):null,"l"]);
  const kennzahlen=`<div class="kws k${posten.length}">${posten.map(p=>kw(...p)).join("")}</div>`;
  const header=`<header class="sud-kopf">
      ${kronkorken}
      <p class="kicker">Sud Nr. ${esc(b.nr)}</p>
      <h2>${esc(title(b))}</h2>
      ${kennzahlen}
      <div class="tags">
        <span class="num">${esc(fmtDate(b.datum))}${esc(b.datum?b.datum.slice(0,4):"")}</span>
        ${b.etikett?`<span class="tag" style="display:inline-flex;gap:6px;align-items:center"><i class="cap" style="background:${CAPS[b.etikett]||"var(--line)"}"></i>${esc(CAP_LABEL[b.etikett]||b.etikett)}</span>`:""}
        <span class="tag">${esc(ageText(b.datum))}</span>
        ${b.datum_geschaetzt?`<span class="tag" title="In der Tabelle stand das Datum ohne Jahr">Jahr ergänzt</span>`:""}
        ${b.alkohol_geschaetzt?`<span class="tag" title="Berechnet aus Stammwürze und Restextrakt, keine Messung">Alkohol geschätzt</span>`:""}
        ${bm?(b.oeffentlich?`<span class="tag pub">öffentlich</span>`:`<span class="tag intern">intern</span>`):""}
        ${bm&&b.status!=="dokumentiert"?`<span class="tag ${b.status}">${b.status==="entwurf"?"Entwurf":"Gärung läuft"}</span>`:""}
      </div>
    </header>${b.rezept_id?`<p class="meta-line" id="rezeptVerweis">Nach Rezept …</p>`:""}`;
  const changed=bm&&b.geaendert?`<p class="meta-line">Zuletzt geändert ${esc(fmtDateTime(b.geaendert))}${personName(b.geaendert_von)?" von "+esc(personName(b.geaendert_von)):""}</p>`:"";
  const bilder=(b.bild_foto?`<img class="sud-foto" id="sudFoto" src="${esc(Bilder.url(b.bild_foto))}" alt="Foto: ${esc(title(b))}">`:"");
  const darfSude=bm&&KB.darf("sude"),fertig=b.status==="dokumentiert";
  const kopfzeile=KB.aktionenZeile(["index.html","Alle Sude"],title(b),bm?[
    darfSude&&fertig&&{id:"editBtn",zeichen:"stift",titel:"Bearbeiten",direkt:true,tun:()=>editInline(b)},
    darfSude&&{id:"dupBtn",zeichen:"kopie",titel:"Kopie anlegen",zusatz:"Neuer Sud mit denselben Angaben",tun:()=>openEditor(b,true)},
    KB.darf("rezepte")&&{id:"rzBtn",zeichen:"rezept",titel:"Als Rezept speichern",zusatz:"Zum Nachbrauen",tun:()=>rezeptAusSud(b)},
    {id:"druckBtn",zeichen:"drucken",titel:"Drucken",zusatz:"Brauprotokoll, auch als PDF",tun:()=>sudProtokollDrucken({sud:b,rezept:detailDruck.rezept,messungen:detailDruck.messungen,zielMenge:detailDruck.rezept?.ausschlag})},
    isAdmin()&&{id:"delBtn",zeichen:"loeschen",titel:"Sud löschen",gefahr:true,tun:()=>confirmDelete(b)},
  ]:[]);
  const body=`${kopfzeile}
    ${darfSude&&!fertig?`<p class="noprint sud-weiter"><button class="btn primary akt-haupt" id="wzFortBtn">Braugang-Assistent</button></p>`:""}
    <article class="sud-blatt">
      ${bilder}
      ${header}
      ${secZ("wasser","Brauwasser",kv([["Hauptguss",fmtNum(b.hauptguss,"l")],["Nachguss",fmtNum(b.nachguss,"l")],["Karbonathärte",fmtNum(b.wasserhaerte,"°dH")],["Ziel-KH",fmtNum(b.ziel_kh,"°dH")],
        ["pH vorher",b.ph_vorher],["pH nachher",b.ph_nachher],["Milchsäure Hauptguss",fmtNum(b.milchsaeure_hauptguss,"ml")],
        ["Milchsäure Nachguss",fmtNum(b.milchsaeure_nachguss,"ml")],["Wasserbehandlung",b.wasser]]))}
      ${secZ("malz","Schüttung",grist)}
      ${secZ("loeffel","Maischplan",steps)}
      ${secZ("kessel","Läutern & Kochen"+(b.kochzeit!=null?` · ${Bz.fmtZahl(b.kochzeit,0)} min`:""),
        kv([["Läutern",b.laeutern],["Würzemenge",fmtNum(b.wuerze,"l")],["Ausschlagwürze",fmtNum(b.ausschlag,"l")],["Stammwürze",fmtNum(b.stammwuerze,"°P")],["Stammwürze (Refraktometer)",fmtNum(b.refraktometer_anstellen,"°Brix")],["Sudhausausbeute",(v=>v==null?null:Bz.fmtZahl(v)+" % (berechnet aus Schüttung, Ausschlagwürze und Stammwürze)")(Bz.istAusbeute(b.ausschlag,b.stammwuerze,b.malz))]])
        +(b.hopfensorten?`<p style="margin:12px 0 8px;color:var(--muted);font-size:.9rem">${esc(b.hopfensorten)}</p>`:"")
        +(hops?`<div style="margin-top:${b.hopfensorten?"0":"12px"}">${hops}</div>`:""))}
      ${secZ("hefe","Gärung",kv([["Hefe",b.hefe],["Hefemenge",hefemengeText(b.hefemenge)],["Messungen",b.messungen],["Restextrakt",fmtNum(b.restextrakt,"°P")],
        ["Restextrakt (Refraktometer)",fmtNum(b.refraktometer_restextrakt,"°Brix")],["Höchste Gärtemperatur",fmtNum(b.gaertemperatur,"°C")],["Ziel-Endvergärungsgrad",fmtNum(b.evg_ziel,"%")]]))}
      <section class="sec" id="sudMessungenSec" hidden><h3 class="mit-zeichen">${Symbole.zeichen("spindel",{klein:true})}Zwischenmessungen</h3><div id="sudMessungenListe"></div></section>
      ${secZ("flasche","Abfüllung",kv([["Biermenge",fmtNum(b.biermenge,"l")],["Speise / Zucker",speiseText(b)],
        ["Flaschen",b.flaschen],["Karbonisierung",fmtNum(b.karbonisierung,"g/l")],["Alkohol",fmtNum(b.alkohol,"% vol")],
        ["Abgefüllt am",b.abgefuellt?fmtDate(b.abgefuellt)+b.abgefuellt.slice(0,4):null]]))}
      ${sec("Eigene Angaben",(b.wizard_notizen||[]).length?kv(b.wizard_notizen.map(n=>[n.label||"(ohne Bezeichnung)",n.wert])):"")}
      ${sec("Notizen",b.notizen?`<div class="note">${esc(b.notizen)}</div>`:"")}
      <section class="sec" id="sudGalerieSec" hidden><h3>Fotos vom Brautag</h3><div id="sudGalerie"></div></section>
      ${changed}
    </article>`;
  $("#list").innerHTML=body;
  if($("#wzFortBtn"))$("#wzFortBtn").onclick=async()=>{wizard={sud:b,step:wizardStartSchritt(b),messungen:[],rezept:null,anlage:null,rezeptUmgerechnet:null};await wizardMessungenLaden();wizardAnzeigen();wizardRezeptLaden();};
  const bp=[b.bild_foto,b.bild_kronkorken,b.bild_flasche||b.bild_etikett].filter(Boolean);
  if($("#sudFoto"))$("#sudFoto").onclick=()=>Bilder.zeigen(bp,0);
  $("#list").querySelectorAll(".sud-kk-fl [data-zeig]").forEach(btn=>btn.onclick=()=>Bilder.zeigen(bp,Math.max(0,bp.indexOf(btn.dataset.zeig))));
  if(b.rezept_id)sb.from("rezepte").select("id,name,ausschlag,stammwuerze,bittere,farbe,alkohol").eq("id",b.rezept_id).maybeSingle().then(({data})=>{if(data&&aktuellerSud===b)detailDruck.rezept=data;const el=$("#rezeptVerweis");if(!el)return;if(data)el.innerHTML=`Nach Rezept <a href="rezepte.html?id=${esc(data.id)}">${esc(data.name)}</a>`;else el.remove();});
  galerieLaden(b.id);
  messungenDetailLaden(b.id);
}
/* Zwischenmessungen auf der fertigen Sud-Seite anzeigen (reines Arbeitswerkzeug wie die Fotogalerie,
   sud_messungen ist per RLS ohnehin nur für Braumeister/Admin lesbar – daher kein eigener isBM()-Check nötig,
   die Abfrage liefert Gästen einfach nichts). */
function messungenDetailLaden(sudId){
  const el=$("#sudMessungenSec");if(!el)return;
  if(!isBM()){el.hidden=true;return;}
  sb.from("sud_messungen").select("*").eq("sud_id",sudId).order("gemessen_am").order("angelegt").then(({data,error})=>{
    if(error||!data||!data.length){el.hidden=true;return;}
    if(aktuellerSud?.id===sudId)detailDruck.messungen=data; // auch fürs Brauprotokoll
    el.hidden=false;
    $("#sudMessungenListe").innerHTML=`<ul class="steps">${data.map(m=>`<li><b>${esc(m.bezeichnung)}${m.gemessen_am?` <span class="num">· ${esc(messungDatumText(m))}</span>`:""}</b><span class="num">${esc([m.plato!=null?Bz.fmtZahl(m.plato)+" °P":"",m.refraktometer!=null?Bz.fmtZahl(m.refraktometer)+" °Brix":""].filter(Boolean).join(" · "))}</span></li>`).join("")}</ul>`;
  });
}
/* --- Fotos vom Brautag: eigene Galerie je Sud, mit optionaler Bildunterschrift und Aufnahmedatum.
   Ansehen, Hochladen, Zuschneiden, Bearbeiten und Löschen nur Braumeister/Admin (RLS: features/brews/schema/04_sud_fotos_nur_braumeister.sql),
   unabhängig vom „Öffentlich zeigen"-Status des Suds – Gäste sehen stattdessen einen Anmelde-Hinweis.
   Oberfläche (Raster, Ablage, Drag & Drop, Zuschnitt) kommt seit 07.11.2026 aus Bilder.galerieModul (lib/bilder.js). --- */
let galerieModul=null;
async function galerieLaden(sudId){
  const abschnitt=$("#sudGalerieSec"),el=$("#sudGalerie");
  if(!abschnitt||!el)return;
  abschnitt.hidden=false;
  if(!isBM()){galerieModul=null;el.innerHTML=`<p class="hint">Melde dich als Braumeister an, um die Fotos vom Brautag zu sehen.</p>`;return;}
  const {data,error}=await sb.from("sud_bilder").select("id,pfad,bildunterschrift,aufgenommen,angelegt").eq("sud_id",sudId).order("angelegt");
  if(!aktuellerSud||aktuellerSud.id!==sudId)return;
  if(error){el.innerHTML=`<p class="err">${esc(fehlertext(error))}</p>`;return;}
  galerieModul=Bilder.galerieModul({el,bucket:"bilder",zeilen:data||[],nurAnsehen:!KB.darf("sude"),
    basis:()=>`sude/${sudId}/galerie/foto`,
    einfuegen:async f=>{const {data:z,error:e}=await sb.from("sud_bilder").insert({sud_id:sudId,...f}).select("id,pfad,bildunterschrift,aufgenommen,angelegt").single();if(e)throw e;return z;},
    aendern:async(z,patch)=>(await sb.from("sud_bilder").update(patch).eq("id",z.id)).error,
    entfernen:async z=>(await sb.from("sud_bilder").delete().eq("id",z.id)).error,
  });
}
function confirmDelete(b){
  bestaetigen("Sud löschen?",`„${title(b)}“ vom ${fmtDate(b.datum)}${b.datum?.slice(0,4)||""} wird endgültig gelöscht.`,"Ja, löschen",async()=>{
    const {data,error}=await sb.from("sude").delete().eq("id",b.id).select("id");
    if(error||!data||!data.length){toast(error?fehlertext(error):"Löschen ist nur dem Admin erlaubt.");return;}
    for(const k of ["bild_foto","bild_kronkorken","bild_flasche","bild_etikett"])Bilder.loeschen(b[k]);
    state.brews=state.brews.filter(x=>x.id!==b.id);toast("Sud gelöscht");
    location.href="index.html";
  });
}
/* --- Editor --- */
const FIELDS=[
 ["Grunddaten",[["datum","Braudatum","date"],["stil","Name des Suds (Stil)"],["etikett","Kronkorken","cap"],["bewertung","Bewertung (0–10, 10 = beste Note)","note"]]],
 ["Brauwasser",[["wasserhaerte","Karbonathärte (KH) in °dH","number"],["ziel_kh","Ziel-KH in °dH","number"],["hauptguss","Hauptguss in Litern","number"],["milchsaeure_hauptguss","Milchsäure Hauptguss in ml","number"],["nachguss","Nachguss in Litern","number"],["milchsaeure_nachguss","Milchsäure Nachguss in ml","number"],["ph_vorher","pH-Wert vorher","number"],["ph_nachher","pH-Wert nachher","number"],["wasser","Weitere Hinweise zum Brauwasser (frei)"]]],
 ["Läutern & Kochen",[["laeutern","Läutern"],["kochzeit","Kochzeit in Minuten","integer"],["wuerze","Würzemenge in Litern","number"],["ausschlag","Ausschlagwürze in Litern","number"],["stammwuerze","Stammwürze in °P – Spindel","number"],["refraktometer_anstellen","Stammwürze Refraktometer in °Brix","number"]]],
 ["Gärung",[["hefe","Hefesorte"],["hefemenge","Hefemenge in g","gramm"],["restextrakt","Restextrakt in °P – Spindel","number"],["refraktometer_restextrakt","Restextrakt Refraktometer in °Brix","number"],["gaertemperatur","Höchste Gärtemperatur in °C","number"],["evg_ziel","Ziel-Endvergärungsgrad in %","number"]]],
 ["Abfüllung",[["abgefuellt","Abgefüllt am","date"],["biermenge","Biermenge in Litern","number"],["flaschen","Flaschen","integer"],["karbonisierung","Karbonisierung in g/l","number"],["speise_art","Nachgärung mit","speise_art"],["speise_menge","","number"],["alkohol","Alkohol in % vol","number"]]],
 ["Maischplan",[["einmaischtemperatur","Einmaischtemperatur in °C","number"],["abmaischtemperatur","Abmaischtemperatur in °C","number"]]],
];
function field([k,label,type],v){
  const id="f_"+k;
  if(type==="cap")return`<label class="f" for="${id}">${label}<select id="${id}" name="${k}"><option value="">Keiner</option>${Object.keys(CAPS).map(c=>`<option value="${c}"${v===c?" selected":""}>${CAP_LABEL[c]}</option>`).join("")}</select></label>`;
  if(type==="speise_art")return`<label class="f" for="${id}">${label}<select id="${id}" name="${k}"><option value="">–</option>${Object.entries(SPEISE_ART).map(([a,l])=>`<option value="${a}"${v===a?" selected":""}>${l}</option>`).join("")}</select></label>`;
  if(type==="gramm"){
    if(!istGrammZahl(v))return`<label class="f" for="${id}">${label.replace(/ in g$/,"")} (alter Freitext)<input id="${id}" name="${k}" value="${esc(v)}"></label>`;
    const n=v==null||v===""?"":Bz.zahl(String(v).replace(/g/i,""));
    return`<label class="f" for="${id}">${label}<input id="${id}" name="${k}" type="number" step="any" min="0" inputmode="decimal" value="${esc(n)}"></label>`;
  }
  if(type==="note")return`<label class="f" for="${id}">${label}<input id="${id}" name="${k}" type="number" min="0" max="10" step="0.1" inputmode="decimal" value="${esc(v??"")}"></label>`;
  const num=type==="number"||type==="integer";
  return`<label class="f" for="${id}">${label}<input id="${id}" name="${k}" type="${num?"number":(type||"text")}"${type==="number"?' step="any" inputmode="decimal"':""}${type==="integer"?' step="1" min="0" inputmode="numeric"':""} value="${esc(v??"")}"></label>`;
}
/* rf() bettet jedes Eingabefeld einer rowsHTML-Zeile in eine eigene kleine, dauerhaft sichtbare
   Beschriftung ein (anders als der Platzhaltertext im <input>, der nach dem Ausfüllen verschwindet
   und die Zeile dann zu nackten, nicht mehr zuordenbaren Zahlen macht – siehe Rückmeldung zum
   Hopfengabe-Screenshot). Gilt für Schüttung/Maischplan/Hopfen, sowohl im normalen Editor als auch
   im Braugang-Assistenten (beide rufen rowsHTML auf). */
// Beschriftung des Mengenfelds hängt von der Auswahl Zucker/Traubenzucker/Speise ab
function speiseFeld(f,d){return f[0]==="speise_menge"?[f[0],speiseMengeLabel(d.speise_art),f[2]]:f;}
function rf(label,inputHtml){return`<div class="rf"><span>${esc(label)}</span>${inputHtml}</div>`;}
function rowsHTML(kind,items){
  if(kind==="malz")return items.map((m,i)=>`<div class="r">${
    rf("Sorte",`<input id="malz_s_${i}" placeholder="z. B. Pilsner Malz" value="${esc(m.sorte)}" aria-label="Malzsorte">`)}${
    rf("Gramm",`<input id="malz_g_${i}" type="number" step="any" inputmode="decimal" value="${esc(m.gramm??"")}" aria-label="Menge in Gramm">`)}${
    rf("EBC",`<input id="malz_e_${i}" type="number" step="any" inputmode="decimal" value="${esc(m.ebc??"")}" aria-label="Farbe in EBC">`)
    }<button type="button" class="x" data-del="malz" data-i="${i}" aria-label="Zeile entfernen">✕</button></div>`).join("");
  if(kind==="hopfen")return items.map((h,i)=>`<div class="r">${
    rf("Sorte",`<input id="hop_s_${i}" placeholder="z. B. Saazer" value="${esc(h.sorte)}" aria-label="Hopfensorte">`)}${
    rf("Gramm",`<input id="hop_g_${i}" type="number" step="any" inputmode="decimal" value="${esc(h.gramm??"")}" aria-label="Menge in Gramm">`)}${
    rf("% Alpha",`<input id="hop_a_${i}" type="number" step="any" inputmode="decimal" value="${esc(h.alpha??"")}" aria-label="Alphasäure in Prozent">`)}${
    rf("Minuten",`<input id="hop_z_${i}" type="number" step="any" inputmode="numeric" value="${esc(h.zeit??"")}" aria-label="Kochzeit der Gabe in Minuten">`)}${
    rf("Art",`<select id="hop_t_${i}" aria-label="Art der Hopfengabe">${Object.entries(TYP).map(([k,l])=>`<option value="${k}"${h.typ===k?" selected":""}>${l}</option>`).join("")}</select>`)
    }<button type="button" class="x" data-del="hopfen" data-i="${i}" aria-label="Zeile entfernen">✕</button></div>${h.alt?`<small class="hint">vorher: ${esc(h.alt)}</small>`:""}`).join("");
  return items.map((r,i)=>`<div class="r">${
    rf("°C",`<input id="rast_t_${i}" type="number" step="any" inputmode="decimal" value="${esc(r.temperatur??"")}" aria-label="Temperatur der ${i+1}. Rast">`)}${
    rf("Minuten",`<input id="rast_z_${i}" type="number" step="1" min="0" inputmode="numeric" value="${esc(r.zeit??"")}" aria-label="Dauer der ${i+1}. Rast in Minuten">`)
    }<button type="button" class="x" data-del="rasten" data-i="${i}" aria-label="Zeile entfernen">✕</button></div>`).join("");
}
let draft=null,editingId=null,bildBasis="",bearbeitenInline=false;
function openEditor(src,asCopy){
  if(!KB.darf("sude"))return;
  bearbeitenInline=false;
  const nextNr=Math.max(0,...state.brews.map(b=>+b.nr||0))+1;
  if(src&&src.ausRezept){draft=Object.assign({nr:nextNr,datum:todayIso(),oeffentlich:false},src.draft);editingId=null;}
  else if(!src){draft={nr:nextNr,datum:todayIso(),oeffentlich:false,malz:[{sorte:"",gramm:"",ebc:null}],rasten:[{temperatur:"",zeit:""}],hopfen:[hopfenNeu(null)]};editingId=null;}
  else if(asCopy){draft=JSON.parse(JSON.stringify(src));delete draft.id;delete draft.rezept_id;Object.assign(draft,{nr:nextNr,datum:todayIso(),bewertung:"",messungen:"",restextrakt:null,ausschlag:null,biermenge:null,flaschen:null,alkohol:null,alkohol_geschaetzt:false,abgefuellt:null,notizen:"",datum_geschaetzt:false,oeffentlich:false,bild_foto:null,bild_etikett:null,bild_kronkorken:null,bild_flasche:null,ph_vorher:null,ph_nachher:null,refraktometer_anstellen:null,refraktometer_restextrakt:null,wizard_notizen:[]});editingId=null;}
  else{draft=JSON.parse(JSON.stringify(src));editingId=src.id;}
  ["malz","rasten","hopfen"].forEach(k=>{if(!Array.isArray(draft[k]))draft[k]=[];});
  draft.hopfen=draft.hopfen.map(hopfenNeu);
  bildBasis=`sude/${editingId||"neu-"+crypto.randomUUID()}`;
  $("#sheetTitle").textContent=editingId?`Sud ${draft.nr} bearbeiten`:asCopy?`Kopie von Sud ${src.nr}`:src&&src.ausRezept?`Neuer Sud nach „${src.name}“`:"Neuer Sud";
  edMessungen=null;drawForm("#sheetBody");if(editingId)edMessungenLaden(editingId);
  $("#sheetFoot").innerHTML=`<span class="err" id="formErr"></span><span class="spacer"></span><button class="btn" id="cancelEdit">Abbrechen</button><button class="btn primary" id="saveBtn">${editingId?"Änderungen speichern":"Sud anlegen"}</button>`;
  $("#cancelEdit").onclick=closeSheet;
  $("#saveBtn").onclick=save;
  openSheet();$("#sheetBody").scrollTop=0;
  // Ungespeicherte Eingaben nicht stillschweigend verwerfen (Abbrechen, Wischen, Esc, Klick daneben)
  const anfang=aenderungsstand();
  sheetSchutz(weiter=>{if(aenderungsstand()===anfang)weiter();else bestaetigen("Eingaben verwerfen?","Deine Änderungen an diesem Sud sind noch nicht gespeichert.","Ja, verwerfen",weiter);});
}
/* Bestehenden Sud direkt auf seiner Detailseite bearbeiten, ohne Seitenblatt: das Formular ersetzt
   die Ansicht an Ort und Stelle (wie openEditor, aber ohne Sheet). Neuanlegen/Kopieren/Aus-Rezept
   bleiben beim Sheet, weil es dafür noch keine eigene Detailseite gibt. */
function editInline(b){
  if(!KB.darf("sude"))return;
  bearbeitenInline=true;
  draft=JSON.parse(JSON.stringify(b));editingId=b.id;
  ["malz","rasten","hopfen"].forEach(k=>{if(!Array.isArray(draft[k]))draft[k]=[];});
  draft.hopfen=draft.hopfen.map(hopfenNeu);
  bildBasis=`sude/${editingId}`;
  $("#list").innerHTML=`<p class="noprint"><a class="back" href="index.html">← Alle Sude</a></p>
    <article class="sud-blatt mit-fuss">
      <h2>Sud ${esc(draft.nr)} bearbeiten</h2>
      <div id="sudEditBody"></div>
      <div class="sheet-foot noprint edit-fuss">
        <span class="err" id="formErr"></span><span class="spacer"></span>
        <button type="button" class="btn" id="cancelEdit">Abbrechen</button>
        <button type="button" class="btn primary" id="saveBtn">Änderungen speichern</button>
      </div>
    </article>`;
  edMessungen=null;drawForm("#sudEditBody");edMessungenLaden(b.id);
  const anfang=aenderungsstand();
  $("#cancelEdit").onclick=()=>{if(aenderungsstand()===anfang)zeigeDetail(b);else bestaetigen("Eingaben verwerfen?","Deine Änderungen an diesem Sud sind noch nicht gespeichert.","Ja, verwerfen",()=>zeigeDetail(b));};
  $("#saveBtn").onclick=save;
  window.scrollTo({top:0,behavior:"smooth"});
}
function drawForm(ziel){
  ziel=ziel||"#sheetBody";
  const d=draft;const fs=(t,inner)=>`<fieldset><legend>${t}</legend>${inner}</fieldset>`;
  $(ziel).innerHTML=`<form id="form" novalidate>
    ${fs("Grunddaten",`<div class="grid2">${FIELDS[0][1].map(f=>field(f,d[f[0]])).join("")}</div>
      <label class="check"><input type="checkbox" id="f_oeffentlich" name="oeffentlich"${d.oeffentlich?" checked":""}><span><b>Öffentlich zeigen</b><br><span class="hint">Gäste sehen dann Werte, Schüttung, Hopfen und Hefe – Notizen und Bewertung bleiben intern.</span></span></label>`)}
    ${fs("Bilder",`<div class="grid2">${Bilder.feldHtml("bf_foto",d.bild_foto,{art:"frei",beschriftung:"Foto vom Sud"})}${Bilder.feldHtml("bf_kk",d.bild_kronkorken,{art:"rund",beschriftung:"Kronkorken",bier:{name:title(d),stil:d.stil,farbe:CAPS[d.etikett]}})}${Bilder.feldHtml("bf_fl",d.bild_flasche||d.bild_etikett,{art:"hoch",beschriftung:"Flasche mit Etikett",bier:{name:title(d),stil:d.stil,farbe:CAPS[d.etikett]}})}</div><p class="hint">Alles freiwillig. Das Foto erscheint oben in der Ansicht, Kronkorken und Flasche daneben; der Kronkorken (sonst die Flasche) ist das Vorschaubild in der Liste. Ist ein Bier in der Liga mit diesem Sud verknüpft, nutzt es dieselben Bilder.</p>`)}
    ${fs("Schüttung",`<div class="rowlist m3" id="rl_malz">${rowsHTML("malz",d.malz)}</div><button type="button" class="add" data-add="malz">+ Malz</button>`)}
    ${fs("Brauwasser",`<div class="grid2">${FIELDS[1][1].map(f=>field(f,d[f[0]])).join("")}</div>`)}
    ${fs("Maischplan",`<div class="grid2">${FIELDS[5][1].map(f=>field(f,d[f[0]])).join("")}</div>${d.maischplan_alt&&d.maischplan_alt.length?`<p class="hint">Vorher (Freitext): ${esc(d.maischplan_alt.join(" · "))}</p>`:""}<div class="rowlist" id="rl_rasten">${rowsHTML("rasten",d.rasten)}</div><button type="button" class="add" data-add="rasten">+ Rast</button>`)}
    ${fs("Läutern & Kochen",`<div class="grid2">${FIELDS[2][1].map(f=>field(f,d[f[0]])).join("")}</div>`)}
    ${fs("Hopfen",`${altFeld("hopfensorten","Hopfen",d)}<div class="rowlist h5" id="rl_hopfen">${rowsHTML("hopfen",d.hopfen)}</div><button type="button" class="add" data-add="hopfen">+ Hopfengabe</button><p class="hint">Zeit = Kochzeit der Gabe in Minuten; bei Stopfhopfen leer lassen.</p>`)}
    ${fs("Gärung",`<div class="grid2">${FIELDS[3][1].map(f=>field(f,d[f[0]])).join("")}</div>${altFeld("messungen","Messungen",d)}${editingId?`<p class="f-titel">Zwischenmessungen</p><div id="edMessungen"><p class="hint">Lädt …</p></div>`:""}`)}
    ${fs("Abfüllung",`<div class="grid2">${FIELDS[4][1].map(f=>field(speiseFeld(f,d),d[f[0]])).join("")}</div>${altFeld("zucker","Speise / Zucker",d)}`)}
    ${fs("Eigene Angaben",`<div class="rowlist" id="rl_notizen">${(d.wizard_notizen||[]).map((n,i)=>`<div class="r">${rf("Bezeichnung",`<input value="${esc(n.label||"")}" aria-label="Bezeichnung" data-nz-label="${i}">`)}${rf("Wert",`<input value="${esc(n.wert||"")}" aria-label="Wert" data-nz-wert="${i}">`)}<button type="button" class="x" data-nz-del="${i}" aria-label="Angabe entfernen">✕</button></div>`).join("")}</div><button type="button" class="add" id="btnNotizNeu">+ Eigene Angabe</button>`)}
    ${fs("Notizen (intern)",`<label class="f" for="f_notizen">Was ist aufgefallen?<textarea id="f_notizen" name="notizen">${esc(d.notizen??"")}</textarea></label>`)}
  </form>`;
  $("#form").onsubmit=e=>{e.preventDefault();save();};
  const sa=$("#f_speise_art");if(sa)sa.onchange=()=>{const l=$("#f_speise_menge")?.closest("label");if(l)l.firstChild.textContent=speiseMengeLabel(sa.value);};
  Bilder.feldVerdrahten("bf_foto",{art:"frei",basis:bildBasis+"/foto",titel:"Foto vom Sud",geaendert:p=>{draft.bild_foto=p;}});
  const bierV={name:title(draft),stil:draft.stil,farbe:CAPS[draft.etikett]};
  Bilder.feldVerdrahten("bf_kk",{art:"rund",basis:bildBasis+"/kronkorken",titel:"Kronkorken",bier:bierV,geaendert:p=>{draft.bild_kronkorken=p;}});
  Bilder.feldVerdrahten("bf_fl",{art:"hoch",basis:bildBasis+"/flasche",titel:"Flasche mit Etikett",bier:bierV,geaendert:p=>{draft.bild_flasche=p;}});
  const scrollTop=()=>bearbeitenInline?window.scrollY:$("#sheetBody").scrollTop;
  const scrollWiederherstellen=top=>{if(bearbeitenInline)window.scrollTo(0,top);else $("#sheetBody").scrollTop=top;};
  $("#form").querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>{collect();const k=b.dataset.add;draft[k].push(k==="malz"?{sorte:"",gramm:"",ebc:null}:k==="hopfen"?hopfenNeu(null):k==="rasten"?{temperatur:"",zeit:""}:"");const top=scrollTop();drawForm(ziel);scrollWiederherstellen(top);});
  $("#form").querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{collect();draft[b.dataset.del].splice(+b.dataset.i,1);const top=scrollTop();drawForm(ziel);scrollWiederherstellen(top);});
  $("#btnNotizNeu").onclick=()=>{collect();draft.wizard_notizen=(draft.wizard_notizen||[]).concat([{schritt:"",label:"",wert:""}]);const top=scrollTop();drawForm(ziel);scrollWiederherstellen(top);};
  $("#form").querySelectorAll("[data-nz-del]").forEach(b=>b.onclick=()=>{collect();draft.wizard_notizen.splice(+b.dataset.nzDel,1);const top=scrollTop();drawForm(ziel);scrollWiederherstellen(top);});
  if(editingId)edMessungenZeichnen();
}
/* Alter Freitext (hopfensorten, messungen): stammt aus der Zeit vor den strukturierten Feldern. Nur zeigen,
   wenn er befüllt ist – sonst steht er verwirrend neben den Hopfengaben bzw. Zwischenmessungen. */
function altFeld(k,label,d){
  if(!(d[k]??"").toString().trim())return"";
  return`<label class="f" for="f_${k}">${label} (alter Freitext)<input id="f_${k}" name="${k}" value="${esc(d[k])}"></label>`;
}
/* Zwischenmessungen im normalen Editor (Tabelle sud_messungen) – dieselben Werte wie im Braugang-Assistenten,
   damit sie auch nach "Sud abschließen" noch korrigierbar sind. Gespeichert wird erst mit "Speichern". */
let edMessungen=null;
async function edMessungenLaden(sudId){
  edMessungen=null;
  const {data,error}=await sb.from("sud_messungen").select("*").eq("sud_id",sudId).order("gemessen_am").order("angelegt");
  edMessungen=error?[]:(data||[]).map(m=>({...m}));
  if($("#edMessungen"))edMessungenZeichnen();
}
function edMessungenZeichnen(){
  const el=$("#edMessungen");if(!el||edMessungen===null)return;
  const sicht=edMessungen.map((m,i)=>m._weg?"":`<div class="r">${rf("Gemessen am",`<input type="date" value="${esc(m.gemessen_am||"")}" data-em-dat="${i}" aria-label="Gemessen am">`)}${rf("Bezeichnung",`<input placeholder="z. B. Tag 4" value="${esc(m.bezeichnung||"")}" data-em-bez="${i}" aria-label="Bezeichnung">`)}${rf("°P",`<input type="number" step="0.1" inputmode="decimal" value="${esc(m.plato??"")}" data-em-plato="${i}" aria-label="Grad Plato">`)}${rf("°Brix",`<input type="number" step="0.1" inputmode="decimal" value="${esc(m.refraktometer??"")}" data-em-refr="${i}" aria-label="Refraktometer in Grad Brix">`)}<button type="button" class="x" data-em-del="${i}" aria-label="Messung entfernen">✕</button></div>`).join("");
  el.innerHTML=`<div class="rowlist m4">${sicht}</div><button type="button" class="add" id="btnEmNeu">+ Zwischenmessung</button>`;
  el.querySelectorAll("input").forEach(inp=>inp.oninput=()=>{const i=+(inp.dataset.emDat??inp.dataset.emBez??inp.dataset.emPlato??inp.dataset.emRefr);const m=edMessungen[i];
    if(inp.dataset.emDat!=null)m.gemessen_am=inp.value||null;else if(inp.dataset.emBez!=null)m.bezeichnung=inp.value;else{const v=inp.value===""?null:Bz.zahl(inp.value);if(inp.dataset.emPlato!=null)m.plato=v;else m.refraktometer=v;}m._geaendert=true;});
  el.querySelectorAll("[data-em-del]").forEach(b=>b.onclick=()=>{edMessungen[+b.dataset.emDel]._weg=true;edMessungenZeichnen();});
  $("#btnEmNeu").onclick=()=>{edMessungen.push({bezeichnung:"",gemessen_am:todayIso(),plato:null,refraktometer:null,_neu:true});edMessungenZeichnen();};
}
async function edMessungenSpeichern(sudId){
  if(!edMessungen)return null;
  for(const m of edMessungen){
    const leer=!(m.bezeichnung||"").trim()&&m.plato==null&&m.refraktometer==null;
    const datum=m.gemessen_am||todayIso();
    const werte={gemessen_am:datum,bezeichnung:(m.bezeichnung||"").trim()||(leer?null:messungAutoName(datum,draft?.datum)),plato:m.plato,refraktometer:m.refraktometer};
    let r=null;
    if(m._neu){if(!m._weg&&!leer)r=await sb.from("sud_messungen").insert({...werte,sud_id:sudId});}
    else if(m._weg||leer)r=await sb.from("sud_messungen").delete().eq("id",m.id);
    else if(m._geaendert)r=await sb.from("sud_messungen").update(werte).eq("id",m.id);
    if(r&&r.error)return r.error;
  }
  return null;
}
/* Alte Hopfengaben (Freitext wie „40 Min. vor Ende · 14 g Magnum“) werden beim Öffnen umgerechnet (hopfenNeu) und
   beim Speichern ins neue Format überführt. Den Originaltext sichern wir vorher einmalig in den Notizen, damit er
   nicht verloren geht – die Umrechnung ist eine Heuristik und kann danebenliegen. */
function altHopfenInNotizen(hopfen,notizen){
  const alt=(hopfen||[]).map(h=>h&&h.alt).filter(Boolean);
  if(!alt.length)return notizen;
  const kopf="Hopfengaben vor der Umwandlung:";
  if((notizen||"").includes(kopf))return notizen;
  return[(notizen||"").trim(),kopf+" "+alt.join("; ")].filter(Boolean).join("\n");
}
/* Stand des Formulars als Text – zum Erkennen, ob seit dem Öffnen etwas geändert wurde. */
function aenderungsstand(){collect();return JSON.stringify(draft);}
function collect(){
  const f=$("#form");if(!f)return;
  f.querySelectorAll("input[name],select[name],textarea[name]").forEach(el=>{
    if(el.type==="checkbox")draft[el.name]=el.checked;
    else if(el.type==="number")draft[el.name]=el.value===""?null:+el.value;
    else draft[el.name]=el.value.trim();
  });
  if(typeof draft.hefemenge==="number")draft.hefemenge=String(draft.hefemenge); // Textspalte, siehe istGrammZahl
  const nz=id=>{const el=$(id);return !el||el.value===""?null:Bz.zahl(el.value);};
  draft.malz=draft.malz.map((_,i)=>({sorte:($("#malz_s_"+i)?.value||"").trim(),gramm:nz("#malz_g_"+i),ebc:nz("#malz_e_"+i)}));
  draft.hopfen=draft.hopfen.map((h,i)=>({sorte:($("#hop_s_"+i)?.value||"").trim(),gramm:nz("#hop_g_"+i),alpha:nz("#hop_a_"+i),zeit:nz("#hop_z_"+i),typ:$("#hop_t_"+i)?.value||"Kochen",alt:h.alt}));
  draft.rasten=draft.rasten.map((_,i)=>({temperatur:nz("#rast_t_"+i),zeit:nz("#rast_z_"+i)}));
  if($("#rl_notizen"))draft.wizard_notizen=(draft.wizard_notizen||[]).map((n,i)=>({...n,label:($(`[data-nz-label="${i}"]`)?.value||"").trim(),wert:($(`[data-nz-wert="${i}"]`)?.value||"").trim()}));
}
async function save(){
  collect();
  const err=$("#formErr");
  if(!draft.datum){err.textContent="Bitte ein Braudatum eintragen.";$("#f_datum")?.focus();return;}
  if(draft.flaschen!=null&&!Number.isInteger(draft.flaschen)){err.textContent="Flaschen bitte als ganze Zahl eintragen.";$("#f_flaschen")?.focus();return;}
  if(draft.bewertung!=null&&(draft.bewertung<0||draft.bewertung>10)){err.textContent="Bitte eine Bewertung zwischen 0 und 10 eintragen.";$("#f_bewertung")?.focus();return;}
  const out={};WRITE_COLS.forEach(k=>{let v=draft[k];if(v==="")v=null;if(v!==undefined)out[k]=v;});
  out.malz=(draft.malz||[]).filter(m=>m.sorte||m.gramm);out.hopfen=(draft.hopfen||[]).filter(h=>h.sorte||h.gramm).map(({alt,...h})=>({...h,zeit:h.typ==="Stopfen"?null:h.zeit}));
  out.notizen=altHopfenInNotizen(draft.hopfen,out.notizen);out.rasten=(draft.rasten||[]).filter(r=>r.temperatur!=null||r.zeit!=null);
  out.wizard_notizen=(draft.wizard_notizen||[]).filter(n=>n.label||n.wert);out.oeffentlich=!!draft.oeffentlich;out.datum_geschaetzt=!!draft.datum_geschaetzt;out.alkohol_geschaetzt=!!draft.alkohol_geschaetzt;
  if(editingId&&out.datum!==state.brews.find(b=>b.id===editingId)?.datum)out.datum_geschaetzt=false;
  if(editingId&&out.alkohol!==state.brews.find(b=>b.id===editingId)?.alkohol)out.alkohol_geschaetzt=false;
  const btn=$("#saveBtn");btn.disabled=true;err.textContent="";
  const q=editingId?sb.from("sude").update(out).eq("id",editingId):sb.from("sude").insert(out);
  const {data,error}=await q.select().single();
  if(error){btn.disabled=false;err.textContent=fehlertext(error);return;}
  if(editingId){const me=await edMessungenSpeichern(editingId);if(me){btn.disabled=false;err.textContent="Sud gespeichert, aber Zwischenmessungen nicht: "+fehlertext(me);return;}}
  const alt=editingId&&state.brews.find(b=>b.id===editingId);
  // Kronkorken/Flasche teilt der Sud mit seinem verknüpften Bier in der Liga (dieselbe Datei) – dort mitziehen,
  // bevor alte Dateien gelöscht werden (Bilder.loeschen löscht ohnehin nur, was nirgends mehr verwendet wird).
  if(editingId&&alt&&(alt.bild_kronkorken!==data.bild_kronkorken||(alt.bild_flasche||alt.bild_etikett||null)!==data.bild_flasche))
    await sb.from("biere").update({bild_kronkorken:data.bild_kronkorken,bild_flasche:data.bild_flasche}).eq("sud_id",editingId);
  if(alt)["bild_foto","bild_kronkorken","bild_flasche","bild_etikett"].forEach(k=>{if(alt[k]&&alt[k]!==data[k])Bilder.loeschen(alt[k]);});
  state.brews=state.brews.filter(b=>b.id!==data.id).concat([data]);
  if(!bearbeitenInline)closeSheet(true);
  if(editingId&&aktuellerSud&&aktuellerSud.id===editingId){toast("Gespeichert");zeigeDetail(data);}
  else{toast(editingId?"Gespeichert":`Sud ${data.nr} angelegt`);location.href="index.html?sud="+data.id;}
}
/* --- Neuer Sud: leer oder aus Rezept --- */
async function neuerSud(){
  const [rz,an]=await Promise.all([sb.from("rezepte").select("id,name,stil,ausschlag,sudhausausbeute,eigene_ausbeute").order("name"),sb.from("anlagen").select("*").order("id").limit(1).maybeSingle()]);
  const liste=rz.data||[],anl=an.data;
  sheet("Neuer Sud",`<div class="wahl">
      <button class="wahl-k" id="leer"><b>Leer beginnen</b><span>Alle Felder selbst ausfüllen.</span></button>
      <div class="wahl-k ${liste.length?"":"aus"}"><b>Aus Rezept</b><span>${liste.length?"Mengen werden auf eure Ausschlagwürze umgerechnet.":"Noch keine Rezepte – unter „Rezepte“ importieren oder anlegen."}</span>
        ${liste.length?`<form id="ausRz" class="stack" novalidate>
          <label class="f" for="nr_rz">Rezept<select id="nr_rz">${liste.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}${r.stil?" · "+esc(r.stil):""}</option>`).join("")}</select></label>
          <label class="f" for="nr_menge">Ausschlagwürze (Liter)<input id="nr_menge" type="number" step="0.5" min="1" inputmode="decimal" value="${esc(anl?.standard_menge??20)}"></label>
          ${anl?`<label class="check"><input type="checkbox" id="nr_anl" checked><span>Auf Anlage ${esc(anl.name)} umrechnen (<span id="nr_sha"></span>)</span></label>`:""}
          <span class="err" id="nrErr"></span>
          <button class="btn primary" type="submit" style="align-self:flex-start">Sud anlegen</button></form>`:""}
      </div></div>`,`<span class="spacer"></span><button class="btn" id="nrZu">Abbrechen</button>`);
  $("#nrZu").onclick=closeSheet;
  $("#leer").onclick=()=>openEditor(null,false);
  const f=$("#ausRz");if(!f)return;
  // Zeigt, mit welcher Ausbeute für das gewählte Rezept gerechnet wird
  const shaZeigen=()=>{const el=$("#nr_sha");if(!el)return;const r=liste.find(x=>x.id===$("#nr_rz").value)||{};const cb=$("#nr_anl");
    if(!r.sudhausausbeute){cb.closest("label").hidden=false;el.textContent="Rezept nennt keine Ausbeute – nur die Menge wird umgerechnet";cb.checked=false;cb.disabled=true;return;}
    const za=Bz.zielAusbeute(r,anl),lbl=cb.closest("label");
    // Gleiche Ausbeute wie im Rezept: Umrechnen auf die Anlage ändert nichts – Haken ausblenden statt „65 % statt 65 %“.
    if(Math.round(za*10)===Math.round(r.sudhausausbeute*10)){lbl.hidden=true;cb.checked=false;return;}
    lbl.hidden=false;cb.disabled=false;el.textContent=`${Bz.fmtZahl(za)} % Ausbeute${r.eigene_ausbeute?" für dieses Rezept":""} statt ${Bz.fmtZahl(r.sudhausausbeute)} % laut Quelle`;};
  $("#nr_rz").onchange=shaZeigen;shaZeigen();
  f.onsubmit=async e=>{e.preventDefault();
    const id=$("#nr_rz").value,ziel=Bz.zahl($("#nr_menge").value);
    if(!ziel||ziel<=0){$("#nrErr").textContent="Bitte die Ausschlagwürze in Litern angeben.";return;}
    const {data:r,error}=await sb.from("rezepte").select("*").eq("id",id).single();
    if(error){$("#nrErr").textContent=fehlertext(error);return;}
    const mitAnl=!!($("#nr_anl")?.checked&&r.sudhausausbeute);
    const u=Bz.umrechnen(r,{ziel,anlage:mitAnl?anl:null});
    closeSheet();
    openWizard(r.name,draftAusRezept(u,r,ziel,mitAnl?Bz.zielAusbeute(r,anl):null));
  };
}
function draftAusRezept(u,r,ziel,mitAnl){ // mitAnl: verwendete Ausbeute in % (oder true/false aus älteren Aufrufen)
  const t=v=>v==null?"":Bz.fmtZahl(v);
  const sorten=[...new Map((u.hopfen||[]).filter(h=>h.sorte).map(h=>[h.sorte,h.alpha])).entries()].map(([s,a])=>a!=null?`${s} ${t(a)} %`:s).join(", ");
  const ziele=[r.stammwuerze!=null?`${t(r.stammwuerze)} °P`:"",r.bittere!=null?`${t(r.bittere)} IBU`:"",r.farbe!=null?`${t(r.farbe)} EBC`:"",r.alkohol!=null?`${t(r.alkohol)} % Alkohol`:""].filter(Boolean).join(" · ");
  const gaer=[r.gaertemperatur?`Gärtemperatur ${r.gaertemperatur}${/°/.test(r.gaertemperatur)?"":" °C"}`:"",r.endvergaerungsgrad!=null?`EVG ${t(r.endvergaerungsgrad)} %`:"",r.karbonisierung!=null?`Karbonisierung ${t(r.karbonisierung)} g/l`:""].filter(Boolean).join(" · ");
  const weitere=(u.weitere||r.weitere||[]).filter(w=>w&&w.name).map(w=>`${w.name}${w.menge!=null&&w.menge!==""?" "+t(w.menge)+(w.einheit?" "+w.einheit:""):""}${w.zeitpunkt?" ("+w.zeitpunkt+")":""}`).join(", ");
  return{stil:r.name,rezept_id:r.id,karbonisierung:r.karbonisierung??null,evg_ziel:r.endvergaerungsgrad??null,
    hauptguss:u.hauptguss??null,nachguss:u.nachguss??null,
    einmaischtemperatur:u.einmaischtemperatur??null,abmaischtemperatur:u.abmaischtemperatur??null,
    rasten:(u.rasten||[]).map(x=>({temperatur:x.temperatur,zeit:x.zeit})),
    kochzeit:u.kochzeit??null,
    malz:(u.malze||[]).map(m=>({sorte:m.name,gramm:m.gramm,ebc:m.ebc??null})),
    hopfen:(u.hopfen||[]).map(h=>({sorte:h.sorte,gramm:h.gramm,alpha:h.alpha,zeit:h.zeit,typ:h.typ})),
    hopfensorten:sorten,hefe:r.hefe||"",
    notizen:`Nach Rezept „${r.name}“, umgerechnet auf ${t(ziel)} l Ausschlagwürze${typeof mitAnl==="number"?`, Schüttung für ${t(mitAnl)} % Sudhausausbeute`:mitAnl?" (Anlagenprofil)":""}.${ziele?"\nZiel: "+ziele:""}${gaer?"\n"+gaer:""}${weitere?"\nWeitere Zutaten: "+weitere:""}`};
}
/* Rückweg: aus einem Sud ein Rezept machen */
let rezeptEntsteht=false;
async function rezeptAusSud(b){
  const n=v=>v==null||v===""?null:Bz.zahl(v);
  const r={name:title(b),autor:"Koldingbräu",quelle:`aus Sud Nr. ${b.nr} (${fmtDate(b.datum)}${b.datum?b.datum.slice(0,4):""})`,aus_sud_id:b.id,
    ausschlag:n(b.ausschlag)||n(b.wuerze)||n(b.biermenge)||null,stammwuerze:n(b.stammwuerze),alkohol:n(b.alkohol),
    hauptguss:n(b.hauptguss),nachguss:n(b.nachguss),kochzeit:n(b.kochzeit),einmaischtemperatur:n(b.einmaischtemperatur),abmaischtemperatur:n(b.abmaischtemperatur),
    rasten:(b.rasten||[]).map(x=>({temperatur:x.temperatur,zeit:x.zeit})),
    malze:(b.malz||[]).filter(m=>m.sorte||m.gramm).map(m=>({name:m.sorte,gramm:Bz.zahl(m.gramm),ebc:m.ebc!=null&&m.ebc!==""?Bz.zahl(m.ebc):Bz.malzEbc(m.sorte)})),
    hopfen:(b.hopfen||[]).map(hopfenNeu).filter(h=>h.sorte||h.gramm).map(({alt,...h})=>h),
    hefe:b.hefe||null,anmerkung:[b.hefemenge?`Hefemenge: ${b.hefemenge}`:"",b.wasser?`Wasser: ${b.wasser}`:"",b.laeutern?`Läutern: ${b.laeutern}`:"",b.notizen||""].filter(Boolean).join("\n")||null,oeffentlich:false};
  // Tatsächliche Ausbeute dieses Suds = Bezug der Mengen und eigene Ausbeute des neuen Rezepts
  const sha=Bz.istAusbeute(r.ausschlag,r.stammwuerze,r.malze);
  if(sha){r.sudhausausbeute=sha;if(sha>=30&&sha<=95)r.eigene_ausbeute=sha;}
  if(rezeptEntsteht)return;rezeptEntsteht=true;   // kein zweites Rezept bei doppeltem Tipp
  const {data,error}=await sb.from("rezepte").insert(r).select("id").single();
  rezeptEntsteht=false;
  if(error){toast(fehlertext(error));return;}
  toast("Rezept angelegt");location.href="rezepte.html?id="+data.id;
}
/* --- Braugang-Assistent ---
   Eigenständiges Werkzeug (siehe features/brews/README.md): der Assistent erfasst die tatsächlichen Werte eines aus einem Rezept gestarteten
   Braugangs, Schritt für Schritt. Es gibt kein eigenes Datenmodell dafür – jedes Feld schreibt direkt in die
   schon bestehende Spalte von public.sude (dieselben, die auch der normale Editor benutzt), nur Wasserhärte/
   Milchsäure/pH/Refraktometer und die Zwischenmessungen während der Gärung sind neu (Migration 08).
   Der Sud-Entwurf entsteht sofort bei Schritt 1 (Status "entwurf"), nicht erst am Ende – dadurch taucht er
   schon während des Brauens in der normalen Sudliste auf. Jedes Feld speichert für sich, mit kurzer
   Verzögerung (wizardQueueSave), damit ein versehentliches Neuladen nichts verliert: beim erneuten Öffnen
   wird einfach der zuletzt gespeicherte Stand aus Supabase geladen, kein eigener Zwischenspeicher im Browser
   nötig. "Gärung & Abfüllen" bleibt offen, bis bewusst auf "Sud abschließen" geklickt wird (Status "gaerung"
   → "dokumentiert") – bis dahin lässt sich jederzeit zurückkommen, um eine weitere Zwischenmessung einzutragen. */
const WIZARD_STEPS=[
  ["uebersicht","Rezept & Start"],["wasser","Wasser & Milchsäure"],["schuettung","Schüttung"],
  ["maischen","Maischen"],["laeutern","Läutern"],["kochen","Kochen"],["anstellen","Kühlen & Anstellen"],
  ["gaerung","Gärung"],["abfuellung","Abfüllung"],
];
// [Spalte, Beschriftung, Typ] je Schritt – dieselbe Form wie FIELDS oben, darum auch dieselbe field()-Funktion
const WIZARD_FIELDS={
  wasser:[["wasserhaerte","Karbonathärte (KH) in °dH","number"],["ziel_kh","Ziel-KH in °dH","number"],["hauptguss","Hauptguss in Litern","number"],
    ["milchsaeure_hauptguss","Milchsäure Hauptguss in ml","number"],["nachguss","Nachguss in Litern","number"],
    ["milchsaeure_nachguss","Milchsäure Nachguss in ml","number"],["ph_vorher","pH-Wert vorher","number"],
    ["ph_nachher","pH-Wert nachher","number"],["wasser","Weitere Hinweise zum Brauwasser (frei)"]],
  laeutern:[["laeutern","Läutern"],["wuerze","Würzemenge vor dem Ausschlagen in Litern","number"]],
  kochen:[["kochzeit","Kochzeit in Minuten","integer"],["hopfensorten","Hopfensorten mit Alphasäure"]],
  anstellen:[["stammwuerze","Stammwürze gemessen in °P – Spindel","number"],["refraktometer_anstellen","Refraktometer-Wert in °Brix","number"],
    ["hefe","Hefesorte"],["hefemenge","Hefemenge in g","gramm"],["ausschlag","Ausschlagwürze in Litern","number"]],
  gaerung:[["restextrakt","Restextrakt, endgültig in °P – Spindel","number"],["refraktometer_restextrakt","Refraktometer, endgültig in °Brix","number"]],
  // Reihenfolge wie am Abfülltag: abfüllen → karbonisieren → Ergebnis. speise_art ist eine Knopfreihe (Chips),
  // die Ausschlagwürze steht seit 22.11.2026 bei „Kühlen & Anstellen“, wo sie gemessen wird.
  abfuellung:[["abgefuellt","Abfülldatum","date"],["biermenge","Biermenge in Litern","number"],["flaschen","Flaschen","integer"],
    ["karbonisierung","Gewünschte Karbonisierung in g/l","number"],["gaertemperatur","Höchste Gärtemperatur in °C","number"],
    ["speise_menge","","number"],["alkohol","Alkohol in % vol","number"]],
};
let wizard=null; // {sud, step, rezept, anlage, messungen}
/* Letzter Schritt je Sud: bleibt im Browser dieses Geräts (localStorage, keine Datenbank-Änderung), damit man nach
   „Zurück zum Sud“ oder Neuladen dort weitermacht, wo man war. Ohne gemerkten Schritt: bei „Gärung läuft“ die
   Gärung, sonst der erste. Speicher kann fehlen oder werfen (privates Fenster) – dann gilt der Rückfall. */
const wzSchrittKey=id=>"kb_wz_schritt_"+id;
function wizardStartSchritt(b){
  try{const n=parseInt(localStorage.getItem(wzSchrittKey(b.id)),10);if(n>=0&&n<WIZARD_STEPS.length)return n;}catch(e){}
  return b.status==="gaerung"?WIZARD_STEPS.findIndex(s=>s[0]==="gaerung"):0;
}
function wizardSchrittMerken(){try{localStorage.setItem(wzSchrittKey(wizard.sud.id),String(wizard.step));}catch(e){}}
let wizardTimer=null,wizardSaving=0,wizardPending={},wizardOffline=false;
function wizardIndicator(){
  const el=$("#wzStatus");if(!el)return;
  if(wizardOffline){el.textContent="noch nicht gespeichert – neuer Versuch …";el.classList.add("speichert");}
  else if(wizardSaving>0){el.textContent="speichert …";el.classList.add("speichert");}
  else{el.textContent="gespeichert "+new Date().toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit",second:"2-digit"});el.classList.remove("speichert");}
}
/* Alle Änderungen sammeln sich in EINEM wizardPending, egal ob einzelnes Feld oder ganze Liste (malz/rasten/
   hopfen) – ein einziger gemeinsamer Timer, der gesammelt schreibt. Mit getrennten Timern pro Aufrufer würde
   eine spätere Änderung die kurz vorher angestoßene, noch nicht geschriebene überschreiben und verwerfen. */
function wizardQueueSave(patch){
  Object.assign(wizard.sud,patch);Object.assign(wizardPending,patch);
  if(!wizardTimer){wizardSaving++;wizardIndicator();} // mehrere Änderungen vor dem Schreiben zählen nur als EIN laufender Speichervorgang
  clearTimeout(wizardTimer);
  wizardTimer=setTimeout(wizardFlush,500);
}
async function wizardFlush(){
  wizardTimer=null;
  const patch=wizardPending;wizardPending={};
  const {error}=await sb.from("sude").update(patch).eq("id",wizard.sud.id);
  wizardSaving=Math.max(0,wizardSaving-1);
  if(error){
    toast(fehlertext(error));
    // Ohne Datenbank-Fehlercode war es ein Verbindungsproblem: Änderung behalten, später nochmal schicken.
    // Mit Fehlercode hat die Datenbank sie abgelehnt – ein Wiederholen würde alle folgenden Änderungen mitblockieren.
    if(!error.code){
      wizardPending=Object.assign({},patch,wizardPending);wizardOffline=true;
      if(!wizardTimer){wizardSaving++;wizardTimer=setTimeout(wizardFlush,5000);}
    }
    wizardIndicator();return;
  }
  wizardOffline=false;wizardIndicator();
  const i=state.brews.findIndex(b=>b.id===wizard.sud.id);if(i>-1)state.brews[i]=Object.assign({},state.brews[i],patch);
}
/* Listen (malz/rasten/hopfen) bleiben lokal immer vollständig, auch mit einer gerade erst angelegten,
   noch leeren Zeile – nur die Version, die tatsächlich gespeichert wird, ist um leere Zeilen bereinigt
   (wie im normalen Sud-Editor bei save()). wizard.sud[kind] wird daher hier bewusst NICHT über wizardQueueSave
   (das würde es durch die bereinigte Fassung ersetzen) sondern direkt gesetzt. */
function wizardSaveRows(kind,arr){
  wizard.sud[kind]=arr;
  const limpieza={malz:a=>a.filter(m=>m.sorte||m.gramm),
    hopfen:a=>a.filter(h=>h.sorte||h.gramm).map(h=>({...h,zeit:h.typ==="Stopfen"?null:h.zeit})),
    rasten:a=>a.filter(r=>r.temperatur!=null||r.zeit!=null)}[kind];
  wizardPending[kind]=limpieza(arr);
  if(!wizardTimer){wizardSaving++;wizardIndicator();}
  clearTimeout(wizardTimer);
  wizardTimer=setTimeout(wizardFlush,500);
}
function wizardRowValue(kind,i){
  const nz=id=>{const el=$(id);return !el||el.value===""?null:Bz.zahl(el.value);};
  if(kind==="malz")return{sorte:($("#malz_s_"+i)?.value||"").trim(),gramm:nz("#malz_g_"+i),ebc:nz("#malz_e_"+i)};
  if(kind==="hopfen")return{sorte:($("#hop_s_"+i)?.value||"").trim(),gramm:nz("#hop_g_"+i),alpha:nz("#hop_a_"+i),zeit:nz("#hop_z_"+i),typ:$("#hop_t_"+i)?.value||"Kochen"};
  return{temperatur:nz("#rast_t_"+i),zeit:nz("#rast_z_"+i)};
}
function wizardCollectRows(kind){return wizard.sud[kind].map((_,i)=>wizardRowValue(kind,i));}
function wizardWireRowlist(kind,selector){
  const wrap=$(selector);if(!wrap)return;
  wrap.addEventListener("input",()=>{wizard.sud[kind]=wizardCollectRows(kind);wizardSaveRows(kind,wizard.sud[kind]);});
  wrap.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{
    wizard.sud[kind]=wizardCollectRows(kind);wizard.sud[kind].splice(+b.dataset.i,1);wizardSaveRows(kind,wizard.sud[kind]);wizardRenderStep();});
  const add=document.querySelector(`[data-wz-add="${kind}"]`);
  if(add)add.onclick=()=>{
    wizard.sud[kind]=wizardCollectRows(kind);
    wizard.sud[kind].push(kind==="malz"?{sorte:"",gramm:"",ebc:null}:kind==="hopfen"?hopfenNeu(null):{temperatur:"",zeit:""});
    wizardSaveRows(kind,wizard.sud[kind]);wizardRenderStep();
  };
}
/* Alkohol automatisch aus Stammwürze (Anstellen-Schritt) + Restextrakt (Gärung-Schritt) berechnen, sobald
   beide vorliegen – genauer als die Rezept-Schätzung über einen angenommenen Endvergärungsgrad, weil hier
   zwei echte Messwerte verrechnet werden (Bz.alkoholAusMessung). Überschreibt NICHT, wenn schon ein von Hand
   eingetragener/gemessener Wert steht (alkohol_geschaetzt === false) – das wäre sonst ein versehentliches
   Zurücksetzen einer echten Messung. Beim Abfüllen bleibt das Feld ohnehin frei überschreibbar; eine manuelle
   Änderung dort setzt die Markierung zurück (siehe wizardWireFields unten), wie beim normalen Editor/save().*/
function wizardAlkoholAutoberechnen(stammwuerze,restextrakt){
  if(stammwuerze==null||restextrakt==null)return;
  if(wizard.sud.alkohol!=null&&wizard.sud.alkohol_geschaetzt===false)return;
  const berechnet=Bz.runde(Bz.alkoholAusMessung(stammwuerze,restextrakt),1);
  wizardQueueSave({alkohol:berechnet,alkohol_geschaetzt:berechnet!=null});
}
function wizardWireFields(felder){
  felder.forEach(([k,,type])=>{
    const el=$("#f_"+k);if(!el)return;
    el.addEventListener("input",()=>{
      let v;
      if(type==="number")v=el.value===""?null:Bz.zahl(el.value);
      else if(type==="integer")v=el.value===""||Number.isNaN(parseInt(el.value,10))?null:parseInt(el.value,10);
      else if(type==="date"||type==="speise_art")v=el.value||null;
      else if(type==="gramm")v=el.type==="number"?(el.value===""?null:String(Bz.zahl(el.value))):el.value;
      else v=el.value;
      const patch={[k]:v};
      if(k==="stil"){patch.stil=(v||"").trim()||null;const kk=document.querySelector(".wz-kopf .kicker");if(kk)kk.textContent=title({...wizard.sud,stil:patch.stil});} // Name nachträglich änderbar, Kopfzeile zieht live nach
      if(k==="alkohol")patch.alkohol_geschaetzt=false; // von Hand eingetragen/korrigiert: nicht mehr automatisch überschreiben
      wizardQueueSave(patch);
      if(k==="evg_ziel")wizardEvgZeichnen();
      if(k==="restextrakt")wizardAlkoholAutoberechnen(wizard.sud.stammwuerze,v);
      if(k==="stammwuerze")wizardAlkoholAutoberechnen(v,wizard.sud.restextrakt);
    });
    // Beim Alkohol-Feld zusätzlich beim Verlassen (nicht bei jedem Tastendruck, sonst verliert das Feld
    // mitten im Tippen den Fokus) den Schritt neu zeichnen, damit der Abweichungs-Hinweis/Zurücksetzen-Knopf
    // erscheint bzw. wieder verschwindet.
    if(k==="alkohol"||k==="speise_art")el.addEventListener("change",()=>wizardRenderStep());
  });
}
/* "Eigene Angabe" je Schritt: offenes Zusatzfeld für alles, was in keine feste Spalte passt (wizard_notizen). */
/* Dieselben Klassen (.rowlist/.r/.x/.add) wie bei Malz/Hopfen/Rasten – NICHT nur ".r" ohne ".rowlist"-Hülle
   (das war der Fehler bisher: ohne die Hülle griff weder das Spalten-Raster noch die gemeinsame Feld-Optik
   .rowlist input aus core/base.css, darum sahen diese Zeilen anders aus als alle übrigen Felder). */
function wizardExtraHtml(stepKey){
  const liste=(wizard.sud.wizard_notizen||[]).map((n,i)=>n.schritt===stepKey?{...n,_i:i}:null).filter(Boolean);
  return `<div class="wz-extra"><div class="rowlist">${liste.map(n=>`<div class="r"><input placeholder="Bezeichnung" value="${esc(n.label)}" data-wz-extra-label="${n._i}" aria-label="Bezeichnung"><input placeholder="Wert" value="${esc(n.wert)}" data-wz-extra-wert="${n._i}" aria-label="Wert"><button type="button" class="x" data-wz-extra-del="${n._i}" aria-label="Entfernen">✕</button></div>`).join("")}</div>
    <button type="button" class="add" data-wz-extra-add="${esc(stepKey)}">+ eigene Angabe</button></div>`;
}
function wizardWireExtra(stepKey){
  $(`[data-wz-extra-add="${stepKey}"]`).onclick=()=>{
    wizard.sud.wizard_notizen=(wizard.sud.wizard_notizen||[]).concat([{schritt:stepKey,label:"",wert:""}]);
    wizardQueueSave({wizard_notizen:wizard.sud.wizard_notizen});wizardRenderStep();
  };
  document.querySelectorAll("[data-wz-extra-label],[data-wz-extra-wert]").forEach(el=>el.addEventListener("input",()=>{
    const i=+(el.dataset.wzExtraLabel??el.dataset.wzExtraWert);
    wizard.sud.wizard_notizen[i][el.dataset.wzExtraLabel!=null?"label":"wert"]=el.value;
    wizardQueueSave({wizard_notizen:wizard.sud.wizard_notizen});
  }));
  document.querySelectorAll("[data-wz-extra-del]").forEach(b=>b.onclick=()=>{
    wizard.sud.wizard_notizen.splice(+b.dataset.wzExtraDel,1);
    wizardQueueSave({wizard_notizen:wizard.sud.wizard_notizen});wizardRenderStep();
  });
}
/* --- Zwischenmessungen während der Gärung (eigene Tabelle, beliebig viele, über Tage/Wochen) --- */
async function wizardMessungenLaden(){
  const {data,error}=await sb.from("sud_messungen").select("*").eq("sud_id",wizard.sud.id).order("gemessen_am").order("angelegt");
  wizard.messungen=error?[]:data;
}
/* Ohne eigene Bezeichnung heißt eine Messung „Tag N“ (Tage seit dem Brautag) – die Spalte ist in der DB Pflicht. */
function messungAutoName(datum,sudDatum){
  const n=Bz.tageZwischen(sudDatum,datum);
  return n!=null&&n>=0?"Tag "+n:datum?new Date(datum+"T12:00").toLocaleDateString("de-DE"):"";
}
function messungDatumText(m){return m.gemessen_am?new Date(m.gemessen_am+"T12:00").toLocaleDateString("de-DE",{day:"numeric",month:"numeric"}):"";}
function wizardMessungenHtml(){
  const rows=(wizard.messungen||[]).map((m,i)=>`<div class="r">${rf("Gemessen am",`<input type="date" value="${esc(m.gemessen_am||"")}" data-mz-dat="${i}" aria-label="Gemessen am">`)}${rf("Bezeichnung",`<input placeholder="${esc(messungAutoName(m.gemessen_am,wizard.sud.datum)||"z. B. Tag 4")}" value="${esc(m.bezeichnung)}" data-mz-bez="${i}" aria-label="Bezeichnung">`)}${rf("°P",`<input type="number" step="0.1" inputmode="decimal" value="${esc(m.plato??"")}" data-mz-plato="${i}" aria-label="Grad Plato">`)}${rf("°Brix",`<input type="number" step="0.1" inputmode="decimal" value="${esc(m.refraktometer??"")}" data-mz-refr="${i}" aria-label="Refraktometer">`)}<button type="button" class="x" data-mz-del="${i}" aria-label="Messung entfernen">✕</button></div>`).join("");
  return `<div class="rowlist m4" id="rl_messungen">${rows}</div><button type="button" class="add" id="btnMessungHinzufuegen">+ Zwischenmessung</button>
    <section class="evg" id="wzEvg" aria-live="polite"></section>`;
}
function wizardWireMessungen(){
  const speichern=async(i)=>{
    const m=wizard.messungen[i];
    const datum=$("[data-mz-dat='"+i+"']")?.value||todayIso();
    const bezEl=$("[data-mz-bez='"+i+"']");let bez=(bezEl?.value||"").trim();
    const plato=$("[data-mz-plato='"+i+"']")?.value;const refr=$("[data-mz-refr='"+i+"']")?.value;
    const patch={gemessen_am:datum,plato:plato===""?null:Bz.zahl(plato),refraktometer:refr===""?null:Bz.zahl(refr)};
    if(patch.plato==null&&patch.refraktometer==null)return; // erst mit einem Messwert speichern (Pflicht in der DB)
    if(bezEl)bezEl.placeholder=messungAutoName(datum,wizard.sud.datum)||"z. B. Tag 4";
    // Ohne eigene Bezeichnung: „Tag N“ – und zwar jedes Mal neu, solange sie nicht von Hand geändert wurde
    if(!bez||bez===m._autoName){bez=messungAutoName(datum,wizard.sud.datum)||"Messung";m._autoName=bez;}
    patch.bezeichnung=bez;
    if(m.id){wizardSaving++;wizardIndicator();const{error}=await sb.from("sud_messungen").update(patch).eq("id",m.id);wizardSaving--;wizardIndicator();if(error)toast(fehlertext(error));else{Object.assign(m,patch);wizardEvgZeichnen();}}
    else{wizardSaving++;wizardIndicator();const{data,error}=await sb.from("sud_messungen").insert({...patch,sud_id:wizard.sud.id}).select().single();wizardSaving--;wizardIndicator();if(error)toast(fehlertext(error));else{wizard.messungen[i]={...data,_autoName:m._autoName};wizardEvgZeichnen();}}
  };
  $("#rl_messungen")?.querySelectorAll("[data-mz-dat]").forEach(el=>{el.onchange=()=>speichern(+el.dataset.mzDat);});
  $("#rl_messungen")?.querySelectorAll("[data-mz-bez]").forEach(el=>{let t=null;el.oninput=()=>{clearTimeout(t);t=setTimeout(()=>speichern(+el.dataset.mzBez),500);};});
  $("#rl_messungen")?.querySelectorAll("[data-mz-plato]").forEach(el=>{let t=null;el.oninput=()=>{clearTimeout(t);t=setTimeout(()=>speichern(+el.dataset.mzPlato),500);};});
  $("#rl_messungen")?.querySelectorAll("[data-mz-refr]").forEach(el=>{let t=null;el.oninput=()=>{clearTimeout(t);t=setTimeout(()=>speichern(+el.dataset.mzRefr),500);};});
  $("#btnMessungHinzufuegen").onclick=()=>{wizard.messungen.push({bezeichnung:"",gemessen_am:todayIso(),plato:null,refraktometer:null});wizardRenderStep();};
  $("#rl_messungen")?.querySelectorAll("[data-mz-del]").forEach(b=>b.onclick=()=>{
    const i=+b.dataset.mzDel,m=wizard.messungen[i];
    if(!m.id){wizard.messungen.splice(i,1);wizardRenderStep();return;}
    bestaetigen("Zwischenmessung entfernen?",`„${m.bezeichnung||"Ohne Bezeichnung"}“ wird entfernt.`,"Ja, entfernen",async()=>{const{error}=await sb.from("sud_messungen").delete().eq("id",m.id);if(error){toast(fehlertext(error));return;}
      wizard.messungen.splice(i,1);wizardRenderStep();});
  });
}
/* --- EVG-Indikator im Gärung-Schritt: ist das Bier grundsätzlich bereit zum Abfüllen? Rechnung und Faustregeln
   (2 Messungen, ≥ 2 Tage, ≤ 0,2 °P; Ziel ±0,5 °P um den erwarteten Restextrakt) in Bz.gaerStand (lib/brau.js).
   Zeigt Ampel mit Begründung, EVG-Balken mit Zielbereich und – ab zwei Punkten – die Gärkurve als SVG. --- */
const EVG_TEXT={keine:"Noch keine Aussage",gaert:"Gärt noch",fast:"Fast fertig",bereit:"Bereit zum Abfüllen",steckt:"Gärung steckt?",stabil:"Stabil"};
function wizardEvgZeichnen(){
  const el=$("#wzEvg");if(!el)return;
  const d=wizard.sud,r=wizard.rezept;
  const sw=d.stammwuerze??d.refraktometer_anstellen;
  const g=Bz.gaerStand({stammwuerze:sw,ogBrix:d.refraktometer_anstellen,evgZiel:d.evg_ziel??r?.endvergaerungsgrad,
    messungen:(wizard.messungen||[]).filter(m=>m.id).map(m=>({datum:m.gemessen_am,plato:m.plato,refraktometer:m.refraktometer}))});
  const p=(v,n=1)=>Bz.fmtZahl(Bz.runde(v,n));
  const tage=n=>n===1?"1 Tag":n+" Tagen";
  let grund;
  if(g.status==="keine")grund=sw==null?"Für den EVG fehlt die Stammwürze – trag sie im Schritt „Kühlen & Anstellen“ ein."
    :"Trag eine Zwischenmessung mit Datum ein, dann siehst du hier, wie weit die Gärung ist.";
  else{
    const l=g.letzte,ueber=g.erwartet!=null?l.plato-g.erwartet:null;
    const stand=`${p(l.plato)} °P${l.ausBrix?" (aus °Brix umgerechnet)":""} = EVG ${p(g.evg,0)} %`+(g.evgZiel!=null?` · Ziel ${p(g.evgZiel,0)} % (etwa ${p(g.erwartet)} °P)`:"");
    grund={
      gaert:`${stand}. ${g.erwartet!=null?`Noch ${p(ueber-Bz.GAER_ZIEL_PLATO)} °P bis in den Zielbereich.`:"Noch nicht stabil."}`,
      fast:`${stand}. Im Zielbereich – ${g.punkte.length<2||g.stabilTage==null?`miss in ${Bz.GAER_STABIL_TAGE} Tagen noch einmal`:`aber in den letzten ${tage(g.stabilTage)} noch mehr als ${p(Bz.GAER_STABIL_PLATO)} °P gefallen, miss in ${Bz.GAER_STABIL_TAGE} Tagen noch einmal`}. Erst wenn sich nichts mehr tut, ist die Gärung durch.`,
      bereit:`${stand}. Seit ${tage(g.stabilTage)} stabil (höchstens ${p(Bz.GAER_STABIL_PLATO)} °P Unterschied) und im Zielbereich.`,
      steckt:`${stand}. Seit ${tage(g.stabilTage)} stabil, aber ${p(ueber)} °P über dem erwarteten Restextrakt. Hefe aufrühren oder 1–2 °C wärmer stellen und weiter messen – mit zu viel Restzucker droht Überdruck in der Flasche.`,
      stabil:`${stand}. Seit ${tage(g.stabilTage)} stabil.`
    }[g.status];
    if(g.evgZiel==null)grund+=" Kein Ziel-EVG hinterlegt – trag ihn oben im Feld „Ziel-Endvergärungsgrad“ ein (Richtwert steht auf dem Datenblatt deiner Hefe), dann vergleicht der Indikator mit einem Ziel.";
  }
  el.className="evg evg-"+g.status;
  const zielNeu=g.status==="steckt"?Bz.runde(g.evg,1):null;
  el.innerHTML=`<h3 class="evg-titel">Bereit zum Abfüllen?</h3>
    <div class="evg-ampel" id="wzEvgStatus" data-status="${g.status}"><span class="evg-punkt" aria-hidden="true"></span><div><b>${esc(EVG_TEXT[g.status])}</b><p>${esc(grund)}</p></div></div>
    ${g.status==="steckt"?`<button type="button" class="linkbtn" id="wzEvgZielAnpassen">Ziel auf ${p(g.evg,1)} % setzen (bewusst so entschieden)</button>`:""}
    ${g.status!=="keine"?evgBalkenHtml(g)+evgKurveHtml(g,d.datum):""}
    <p class="hint">Faustregel: bereit, wenn mindestens zwei Messungen im Abstand von ${Bz.GAER_STABIL_TAGE} Tagen höchstens ${p(Bz.GAER_STABIL_PLATO)} °P auseinanderliegen und der Wert höchstens ${p(Bz.GAER_ZIEL_PLATO)} °P über dem erwarteten Restextrakt liegt. Nur eine Orientierung – Geschmack und Geruch zählen mit.</p>`;
  const knopf=$("#wzEvgZielAnpassen");
  if(knopf)knopf.onclick=()=>{const inp=$("#f_evg_ziel");if(inp)inp.value=zielNeu;wizardQueueSave({evg_ziel:zielNeu});wizardEvgZeichnen();};
}
/* EVG-Balken 0–100 %: Füllung = aktueller EVG, helles Band = Zielbereich (±0,5 °P um den erwarteten Restextrakt), Strich = Rezept-EVG. */
function evgBalkenHtml(g){
  const pc=v=>Math.max(0,Math.min(100,v)).toFixed(1)+"%";
  let zone="",marke="";
  if(g.erwartet!=null){
    const lo=(g.stammwuerze-(g.erwartet+Bz.GAER_ZIEL_PLATO))/g.stammwuerze*100,hi=(g.stammwuerze-(g.erwartet-Bz.GAER_ZIEL_PLATO))/g.stammwuerze*100;
    zone=`<span class="evg-zone" style="left:${pc(lo)};width:${pc(hi-lo)}"></span>`;
    marke=`<span class="evg-marke" style="left:${pc(g.evgZiel)}"></span>`;
  }
  return `<div class="evg-balken" role="img" aria-label="Scheinbarer Endvergärungsgrad ${Bz.fmtZahl(Bz.runde(g.evg,0))} Prozent${g.evgZiel!=null?", Ziel "+Bz.fmtZahl(Bz.runde(g.evgZiel,0))+" Prozent":""}">
      <span class="evg-spur">${zone}<span class="evg-fuell" style="width:${pc(g.evg)}"></span>${marke}</span>
      <span class="evg-skala"><span>0 %</span><span>EVG ${Bz.fmtZahl(Bz.runde(g.evg,0))} %</span><span>100 %</span></span></div>`;
}
/* Gärkurve: °P über die Tage seit dem Brautag (Punkt „Tag 0“ = Stammwürze), Zielband und gestrichelte Ziellinie.
   Ab zwei Punkten. Refraktometer-Werte (umgerechnet) als hohle Punkte. */
function evgKurveHtml(g,brautag){
  const pkt=g.punkte.slice();
  if(brautag&&Bz.tageZwischen(brautag,pkt[0].datum)>=0)pkt.unshift({datum:brautag,plato:g.stammwuerze,start:true});
  if(pkt.length<2)return"";
  const t0=pkt[0].datum,tag=x=>Bz.tageZwischen(t0,x.datum);
  const maxTag=Math.max(4,tag(pkt[pkt.length-1]));
  const yMax=Math.max(g.stammwuerze,...pkt.map(x=>x.plato)),yMin=0;
  const W=320,H=170,L=40,R=10,T=10,B=24;
  const X=t=>L+(W-L-R)*t/maxTag,Y=v=>T+(H-T-B)*(1-(v-yMin)/(yMax-yMin||1));
  const f=v=>v.toFixed(1);
  let ziel="";
  if(g.erwartet!=null){
    const a=Y(Math.min(yMax,g.erwartet+Bz.GAER_ZIEL_PLATO)),b=Y(Math.max(0,g.erwartet-Bz.GAER_ZIEL_PLATO));
    ziel=`<rect class="evg-k-zone" x="${L}" y="${f(a)}" width="${W-L-R}" height="${f(b-a)}"/>
      <line class="evg-k-ziel" x1="${L}" x2="${W-R}" y1="${f(Y(g.erwartet))}" y2="${f(Y(g.erwartet))}"/>
      <text class="evg-k-txt" x="${L-4}" y="${f(Y(g.erwartet)+3)}" text-anchor="end">${Bz.fmtZahl(Bz.runde(g.erwartet,1))}</text>`;
  }
  const linie=pkt.map(x=>`${f(X(tag(x)))},${f(Y(x.plato))}`).join(" ");
  const punkte=pkt.map(x=>`<circle class="evg-k-pkt${x.ausBrix?" hohl":""}${x.start?" start":""}" cx="${f(X(tag(x)))}" cy="${f(Y(x.plato))}" r="3.5"><title>${x.start?"Brautag – Stammwürze":"Tag "+tag(x)}: ${Bz.fmtZahl(Bz.runde(x.plato,1))} °P${x.ausBrix?" (aus °Brix)":""}</title></circle>`).join("");
  const xT=[0,Math.round(maxTag/2),maxTag].filter((v,i,a)=>a.indexOf(v)===i);
  return `<svg class="evg-kurve" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gärkurve: ${pkt.length} Punkte, zuletzt ${Bz.fmtZahl(Bz.runde(pkt[pkt.length-1].plato,1))} Grad Plato an Tag ${tag(pkt[pkt.length-1])}">
    <line class="evg-k-achse" x1="${L}" x2="${L}" y1="${T}" y2="${H-B}"/><line class="evg-k-achse" x1="${L}" x2="${W-R}" y1="${H-B}" y2="${H-B}"/>
    <text class="evg-k-txt" x="${L-4}" y="${f(Y(yMax)+3)}" text-anchor="end">${Bz.fmtZahl(Bz.runde(yMax,1))} °P</text>
    <text class="evg-k-txt" x="${L-4}" y="${H-B+3}" text-anchor="end">0</text>
    ${ziel}<polyline class="evg-k-linie" points="${linie}"/>${punkte}
    ${xT.map((t,i)=>`<text class="evg-k-txt" x="${f(X(t))}" y="${H-6}" text-anchor="${i===0?"start":t===maxTag?"end":"middle"}">Tag ${t}</text>`).join("")}</svg>`;
}
/* --- Milchsäure-Rechner: wie viel Milchsäure 80 % je Guss, um die Karbonathärte auf die Ziel-KH zu senken
   (Brau.milchsaeure, Herleitung siehe lib/brau.js). Die Ziel-KH wird im Sud gespeichert (ziel_kh); ist noch
   keine eingetragen, steht ZIEL_KH_STANDARD im Feld und wird mit dem ersten „übernehmen“ gespeichert. Das
   Ergebnis bleibt frei überschreibbar. Früher stand hier Härte × Liter × 0,09 – ein ungeprüfter
   Faktor, der rund 2,6-mal zu viel Säure empfahl. */
const ZIEL_KH_STANDARD=2;
function wizardWasserRechner(){
  const hInp=$("#f_wasserhaerte"),hgInp=$("#f_hauptguss"),ngInp=$("#f_nachguss"),zInp=$("#f_ziel_kh");
  if(!hInp)return;
  const rechne=()=>{
    const rHg=Bz.milchsaeure(hInp.value,hgInp.value,zInp.value),rNg=Bz.milchsaeure(hInp.value,ngInp.value,zInp.value);
    $("#wzRecHg").textContent=rHg!=null?Bz.fmtZahl(rHg,1)+" ml":"–";
    $("#wzRecNg").textContent=rNg!=null?Bz.fmtZahl(rNg,1)+" ml":"–";
    return {rHg,rNg};
  };
  rechne();
  [hInp,hgInp,ngInp,zInp].forEach(el=>el.addEventListener("input",rechne));
  // Wichtig: .value bei einem <input type="number"> braucht einen Punkt als Dezimaltrennzeichen (HTML-Vorgabe,
  // unabhängig von der Spracheinstellung) – Bz.fmtZahl() liefert ein Komma (deutsches Format) und wurde hier
  // früher versehentlich direkt als .value gesetzt; der Browser verwirft das dann stillschweigend, ohne
  // Fehlermeldung, nur beim erneuten Rendern (z. B. nach Zurück/Vor) erschien der – korrekt gespeicherte –
  // Wert dann wieder, weil field() den rohen Zahlenwert nutzt statt der formatierten Anzeige.
  $("#wzUebernehmenHg").onclick=()=>{const {rHg}=rechne();if(rHg==null)return;const g=Bz.runde(rHg,1);$("#f_milchsaeure_hauptguss").value=g;wizardQueueSave({milchsaeure_hauptguss:g,ziel_kh:Bz.zahl(zInp.value)});};
  $("#wzUebernehmenNg").onclick=()=>{const {rNg}=rechne();if(rNg==null)return;const g=Bz.runde(rNg,1);$("#f_milchsaeure_nachguss").value=g;wizardQueueSave({milchsaeure_nachguss:g,ziel_kh:Bz.zahl(zInp.value)});};
}
/* Zucker-Rechner im Abfüllung-Schritt: wie viel Haushalts- oder Traubenzucker für die gewünschte Karbonisierung
   nötig ist (Brau.primingZucker, Restkohlensäure aus der höchsten Gärtemperatur über Brau.restkohlensaeure,
   siehe lib/brau.js) – je Liter gerechnet und mal Biermenge als Gesamtmenge in g
   übernommen (speise_menge), wie die bisherigen Einträge „145 g“. Hängt nicht von Stammwürze/Restextrakt
   ab (siehe Kommentar bei Brau.primingZucker) – nur von Ziel- und Restkohlensäure. Für "Speise" gibt es bewusst
   KEINEN Rechner – die dafür übliche Formel (Narziss) ergab bei einer Gegenprobe mit Beispielwerten ein
   unplausibles Ergebnis, darum lieber kein Wert als ein möglicherweise falscher. */
function wizardZuckerRechner(){
  const kInp=$("#f_karbonisierung"),bInp=$("#f_biermenge"),tInp=$("#f_gaertemperatur"),out=$("#wzRecZucker");
  if(!kInp||!out)return; // bei Speise gibt es keinen Rechner
  const art=wizard.sud.speise_art==="traubenzucker"?"traubenzucker":"zucker";
  const rechne=()=>{
    const t=Bz.zahl(tInp.value),rest=Bz.restkohlensaeure(t);
    const gl=Bz.primingZucker(Bz.zahl(kInp.value),rest,art),l=Bz.zahl(bInp.value);
    const gesamt=gl!=null&&l?gl*l:null;
    out.textContent=gl==null?"– (Karbonisierung fehlt)":gesamt!=null?`${Bz.fmtZahl(gesamt,0)} g (${Bz.fmtZahl(gl,1)} g/l × ${Bz.fmtZahl(l)} l)`:`${Bz.fmtZahl(gl,1)} g/l · Biermenge fehlt`;
    $("#wzRestCo2").textContent=`Restkohlensäure im Bier ca. ${Bz.fmtZahl(rest,1)} g/l `+(t!=null?`bei ${Bz.fmtZahl(t)} °C.`:"(Richtwert für 18–20 °C, mit Gärtemperatur genauer).")
      +(art==="traubenzucker"?" Traubenzucker braucht rund 16 % mehr als Haushaltszucker.":"");
    return gesamt;
  };
  rechne();
  [kInp,bInp,tInp].forEach(el=>el.addEventListener("input",rechne));
  $("#wzZuckerUebernehmen").onclick=()=>{
    const g=rechne();
    if(g==null){toast(Bz.zahl(kInp.value)==null?"Bitte erst die gewünschte Karbonisierung eintragen.":"Bitte erst die Biermenge eintragen.");return;}
    const menge=Math.round(g),neu=!wizard.sud.speise_art;
    wizardQueueSave({speise_menge:menge,speise_art:wizard.sud.speise_art||"zucker"});
    if(neu)wizardRenderStep(); // Auswahl „Haushaltszucker“ und Feldbeschriftung nachziehen
    else $("#f_speise_menge").value=menge;
  };
}
/* Fußleiste wie beim Verkostungs-Bewertungsbogen: ganz kleine Punkte + "n / total", Zurück/Weiter. Die Punkte
   sind zusätzlich (anders als beim Bewertungsbogen) anklickbar, um direkt zu einem Schritt zu springen – im
   Braugang-Assistenten ausdrücklich gewünscht (frei zwischen den Schritten wechseln). */
function wizardFussHtml(){
  const n=wizard.step+1,total=WIZARD_STEPS.length,letzte=wizard.step===total-1;
  return `<div class="bogen-fuss noprint">
    <div class="fortschritt">
      <span class="punkte">${WIZARD_STEPS.map(([,titel],i)=>`<button type="button" class="punkt" data-wz-goto="${i}" aria-label="Schritt ${i+1}: ${esc(titel)}"><i class="${i<=wizard.step?"ab":""}"></i></button>`).join("")}</span>
      <span class="zahl num">${n} / ${total}</span>
    </div>
    <div class="bogen-knoepfe">${wizard.step>0?`<button type="button" class="btn" id="wzBack" aria-label="Zurück">←</button>`:""}${letzte?`<button type="button" class="btn primary" id="wzAbschliessen">Sud abschließen ✓</button>`:`<button type="button" class="btn primary" id="wzNext">Weiter</button>`}</div>
  </div>`;
}
function wizardPlanHinweis(){
  if(!wizard.rezept)return"";
  const r=wizard.rezept,u=wizard.rezeptUmgerechnet;
  const ziele=[u.hauptguss!=null?`Hauptguss ${Bz.fmtZahl(u.hauptguss)} l`:"",u.nachguss!=null?`Nachguss ${Bz.fmtZahl(u.nachguss)} l`:"",
    u.kochzeit!=null?`Kochzeit ${Bz.fmtZahl(u.kochzeit,0)} min`:"",r.stammwuerze!=null?`Stammwürze ${Bz.fmtZahl(r.stammwuerze)} °P`:""].filter(Boolean).join(" · ");
  return `<p class="hint">Geplant laut Rezept <a href="rezepte.html?id=${esc(r.id)}">${esc(r.name)}</a>: ${esc(ziele)}</p>`;
}
function wizardRenderStep(){
  const[key,titel]=WIZARD_STEPS[wizard.step],d=wizard.sud;
  wizardSchrittMerken();
  const fs=inner=>`<fieldset>${inner}</fieldset>`;
  let body="";
  if(key==="uebersicht"){
    body=`${wizardPlanHinweis()}${field(["stil","Name des Suds"],d.stil)}<div class="grid2">${field(["datum","Braudatum","date"],d.datum)}<label class="f">Sud-Nr.<input value="${esc(d.nr)}" disabled></label></div><p class="hint">Status: ${esc({entwurf:"Entwurf",gaerung:"Gärung läuft",dokumentiert:"Dokumentiert"}[d.status])} – erscheint damit schon in der normalen Sudliste.</p>`;
  } else if(key==="schuettung"){
    body=`<div class="rowlist m3" id="rl_malz">${rowsHTML("malz",d.malz)}</div><button type="button" class="add" data-wz-add="malz">+ Malz</button>`;
  } else if(key==="maischen"){
    body=`<div class="grid2">${field(["einmaischtemperatur","Einmaischtemperatur in °C","number"],d.einmaischtemperatur)}${field(["abmaischtemperatur","Abmaischtemperatur in °C","number"],d.abmaischtemperatur)}</div>
      <div class="rowlist" id="rl_rasten">${rowsHTML("rasten",d.rasten)}</div><button type="button" class="add" data-wz-add="rasten">+ Rast</button>`;
  } else if(key==="wasser"){
    body=`<p class="hint">Die Empfehlung rechnet mit Milchsäure 80 % und senkt die Karbonathärte (KH) auf die Ziel-KH. Wichtig ist die Karbonathärte, nicht die Gesamthärte – sie steht in der Wasseranalyse deines Versorgers, manchmal als Säurekapazität K<sub>S 4,3</sub> in mmol/l (× 2,8 = °dH). Ziel-KH: je heller das Bier, desto niedriger; dunkle Malze säuern die Maische selbst. Richtwert für die Maische: pH 5,2–5,6.</p>
      <div class="grid2">${field(["wasserhaerte","Karbonathärte (KH) in °dH","number"],d.wasserhaerte)}${field(["ziel_kh","Ziel-KH in °dH","number"],d.ziel_kh??ZIEL_KH_STANDARD)}</div>
      <div class="grid2">${field(["hauptguss","Hauptguss in Litern","number"],d.hauptguss)}${field(["milchsaeure_hauptguss","Milchsäure Hauptguss in ml","number"],d.milchsaeure_hauptguss)}</div>
      <p class="hint" style="margin:-8px 0 14px">Empfehlung Hauptguss: <b id="wzRecHg">–</b> <button type="button" class="linkbtn" id="wzUebernehmenHg">übernehmen</button></p>
      <div class="grid2">${field(["nachguss","Nachguss in Litern","number"],d.nachguss)}${field(["milchsaeure_nachguss","Milchsäure Nachguss in ml","number"],d.milchsaeure_nachguss)}</div>
      <p class="hint" style="margin:-8px 0 14px">Empfehlung Nachguss: <b id="wzRecNg">–</b> <button type="button" class="linkbtn" id="wzUebernehmenNg">übernehmen</button></p>
      <div class="grid2">${field(["ph_vorher","pH-Wert vorher","number"],d.ph_vorher)}${field(["ph_nachher","pH-Wert nachher","number"],d.ph_nachher)}</div>
      ${field(["wasser","Weitere Hinweise zum Brauwasser (frei)"],d.wasser)}`;
  } else if(key==="kochen"){
    body=`<div class="grid2">${WIZARD_FIELDS.kochen.map(f=>field(f,d[f[0]])).join("")}</div>
      <div class="rowlist h5" id="rl_hopfen">${rowsHTML("hopfen",d.hopfen)}</div><button type="button" class="add" data-wz-add="hopfen">+ Hopfengabe</button>`;
  } else if(key==="gaerung"){
    body=`<p class="hint">Dieser Schritt lässt sich beliebig oft erneut besuchen, solange die Gärung läuft – für weitere Zwischenmessungen über Tage/Wochen.</p>
      <div class="grid2">${WIZARD_FIELDS.gaerung.map(f=>field(f,d[f[0]])).join("")}</div>
      <label class="f" for="f_evg_ziel">Ziel-Endvergärungsgrad in % (für den Indikator unten)<input id="f_evg_ziel" name="evg_ziel" type="number" step="any" min="1" max="100" inputmode="decimal" value="${esc(d.evg_ziel??"")}" placeholder="${wizard.rezept?.endvergaerungsgrad!=null?esc("Rezept: "+Bz.fmtZahl(wizard.rezept.endvergaerungsgrad)):"z. B. 80"}"></label>
      <h3 style="font-size:.8rem;text-transform:uppercase;letter-spacing:.09em;color:var(--amber-text);margin:18px 0 10px">Zwischenmessungen</h3>
      ${wizardMessungenHtml()}`;
  } else if(key==="abfuellung"){
    const refAlk=Bz.alkoholAusRefraktometer(d.refraktometer_anstellen,d.refraktometer_restextrakt);
    const alkBerechnet=Bz.alkoholAusMessung(d.stammwuerze,d.restextrakt);
    const alkAbweichend=d.alkohol_geschaetzt===false&&alkBerechnet!=null&&Math.abs((d.alkohol??0)-alkBerechnet)>0.05;
    const F=Object.fromEntries(WIZARD_FIELDS.abfuellung.map(f=>[f[0],f])),fld=k=>field(speiseFeld(F[k],d),d[k]);
    body=`<p class="f-titel">Abfüllen</p>
      <div class="grid2">${fld("abgefuellt")}${fld("biermenge")}${fld("flaschen")}</div>
      <p class="f-titel">Karbonisieren</p>
      <div class="grid2">${fld("karbonisierung")}${fld("gaertemperatur")}</div>
      <div class="f wz-speise">Nachgärung mit<div class="chips" role="group" aria-label="Nachgärung mit">${Object.entries(SPEISE_ART).map(([a,l])=>`<button type="button" class="chip" data-speise-art="${a}" aria-pressed="${d.speise_art===a}">${esc(l)}</button>`).join("")}</div></div>
      ${fld("speise_menge")}
      ${d.speise_art==="speise"?`<p class="hint wz-empf">Für Speise gibt es keinen Rechner – die übliche Formel ließ sich nicht zuverlässig gegenprüfen.</p>`
        :`<p class="hint wz-empf">Empfehlung: <b id="wzRecZucker">–</b> <button type="button" class="linkbtn" id="wzZuckerUebernehmen">übernehmen</button></p>
      <p class="hint" id="wzRestCo2"></p>`}
      ${altFeld("zucker","Speise / Zucker",d)}
      <p class="f-titel">Ergebnis</p>
      <div class="grid2">${fld("alkohol")}</div>
      ${d.alkohol_geschaetzt?`<p class="hint">Alkohol automatisch aus Stammwürze und Restextrakt (Spindel) berechnet – lässt sich hier jederzeit durch einen gemessenen Wert ersetzen.</p>`
        :alkAbweichend?`<p class="hint" style="color:var(--warn)">Von Hand geändert – weicht von der Berechnung (${esc(Bz.fmtZahl(Bz.runde(alkBerechnet,1)))} % vol) ab. <button type="button" class="linkbtn" id="wzAlkoholZuruecksetzen">↺ Auf Berechnung zurücksetzen</button></p>`:""}
      ${refAlk!=null?`<p class="hint">Zum Vergleich aus den Refraktometer-Werten geschätzt (korrigiert nach der verbreiteten „Sean-Terrill“-Näherungsformel, da Alkohol das Refraktometer sonst verfälscht): ${esc(Bz.fmtZahl(Bz.runde(refAlk,1)))} % vol. Auch das ist nur eine Orientierung, kein Laborwert.</p>`:""}
      <p class="hint">„Sud abschließen“ unten erst, wenn wirklich abgefüllt ist – bis dahin bleibt der Sud auf „Gärung läuft“.</p>`;
  } else {
    body=`<div class="grid2">${WIZARD_FIELDS[key].map(f=>field(f,d[f[0]])).join("")}</div>`;
  }
  $("#wzBody").innerHTML=fs(body)+wizardExtraHtml(key);
  if(key==="schuettung")wizardWireRowlist("malz","#rl_malz");
  else if(key==="maischen"){wizardWireFields([["einmaischtemperatur",0,"number"],["abmaischtemperatur",0,"number"]]);wizardWireRowlist("rasten","#rl_rasten");}
  else if(key==="kochen"){wizardWireFields(WIZARD_FIELDS.kochen);wizardWireRowlist("hopfen","#rl_hopfen");}
  else if(key==="gaerung"){wizardWireFields(WIZARD_FIELDS.gaerung.concat([["evg_ziel",0,"number"]]));wizardWireMessungen();wizardEvgZeichnen();}
  else if(key==="abfuellung"){
    wizardWireFields(WIZARD_FIELDS.abfuellung);wizardZuckerRechner();
    $("#wzBody").querySelectorAll("[data-speise-art]").forEach(b=>b.onclick=()=>{
      const a=b.dataset.speiseArt;wizardQueueSave({speise_art:wizard.sud.speise_art===a?null:a});wizardRenderStep(); // erneut tippen hebt die Auswahl auf
    });
    const zur=$("#wzAlkoholZuruecksetzen");
    if(zur)zur.onclick=()=>{const w=Bz.alkoholAusMessung(d.stammwuerze,d.restextrakt);wizardQueueSave({alkohol:Bz.runde(w,1),alkohol_geschaetzt:true});wizardRenderStep();};
  }
  else if(key==="wasser"){wizardWireFields(WIZARD_FIELDS.wasser);wizardWasserRechner();}
  else if(key==="uebersicht")wizardWireFields([["stil",0,"text"],["datum",0,"date"]]);
  else wizardWireFields(WIZARD_FIELDS[key]); // laeutern, anstellen: reine Feldschritte ohne Rowlist/Rechner
  wizardWireExtra(key);
  $("#wzStepTitel").textContent=titel;
  $("#wzFuss").innerHTML=wizardFussHtml();
  const abschl=$("#wzAbschliessen");if(abschl)abschl.onclick=wizardAbschliessen;
  const backBtn=$("#wzBack");if(backBtn)backBtn.onclick=()=>{if(wizard.step>0){wizard.step--;wizardRenderStep();}};
  const nextBtn=$("#wzNext");if(nextBtn)nextBtn.onclick=()=>{
    if(WIZARD_STEPS[wizard.step][0]==="anstellen"&&wizard.sud.status==="entwurf")wizardQueueSave({status:"gaerung"});
    if(wizard.step<WIZARD_STEPS.length-1){wizard.step++;wizardRenderStep();}
  };
  document.querySelectorAll("[data-wz-goto]").forEach(b=>b.onclick=()=>{wizard.step=+b.dataset.wzGoto;wizardRenderStep();});
}
/* --- Brauprotokoll zum Ausdrucken (seit 23.11.2026) ---
   Ein A4-Bogen, Vorder- und Rückseite, gegliedert wie die Schritte des Assistenten: vorne der Brautag (Rezept &
   Start bis Kochen), hinten Kühlen & Anstellen, Gärung, Abfüllung und Platz für Notizen. Gedacht als
   Arbeitsblatt am Kessel: Was im Assistenten schon steht, wird gedruckt, alles andere bleibt eine leere Linie
   zum Ausfüllen mit dem Stift. Rasten und Hopfengaben haben eine Uhrzeit-Spalte und ein Kästchen zum Abhaken,
   die Gärung leere Zeilen für Zwischenmessungen. Gedruckt wird über den Druckdialog des Browsers (dort auch
   „Als PDF sichern“), wie bei den Rezepten – keine PDF-Bibliothek. Der Bogen wird bei jedem Druck frisch aus
   wizard.sud gezeichnet (dort stehen alle Änderungen sofort, auch die noch nicht geschriebenen) und liegt
   außerhalb von .wrap; im Druck blendet brews.css während des Assistenten alles andere aus (body.wz-aktiv).
   Die Sud-Seite druckt denselben Bogen (Knopf „Drucken“ bei den Braumeister-Aktionen, body.bp-druck nur für
   diesen einen Druck) – darum bekommt brauProtokollHtml() einen Kontext {sud, rezept, messungen, zielMenge}
   statt direkt auf wizard zuzugreifen. */
const BP_KASTEN=`<span class="bp-kasten" aria-hidden="true"></span>`;
function bpWert(v,einheit,stellen=2){
  const leer=v==null||v==="";
  const txt=leer?"":typeof v==="number"?Bz.fmtZahl(v,stellen):String(v);
  return `<span class="bp-v${leer?" leer":""}">${esc(txt)}</span>${einheit?`<span class="bp-e">${esc(einheit)}</span>`:""}`;
}
function bpFeld(label,v,einheit,{stellen,breit}={}){
  return `<div class="bp-f${breit?" breit":""}"><span class="bp-l">${esc(label)}</span><span class="bp-z">${bpWert(v,einheit,stellen)}</span></div>`;
}
/* Tabelle mit festen Spalten [Beschriftung, Klasse]; füllt bis `mindestens` Zeilen mit leeren Schreibzeilen auf
   (Schüttung, Rasten, Hopfen: eine freie Zeile zum Nachtragen am Kessel; Gärung: Platz für Messungen über Wochen) */
function bpTabelle(kopf,zeilen,mindestens,fuss=""){
  const leer=Array.from({length:Math.max(0,mindestens-zeilen.length)},()=>kopf.map(([,c])=>c==="kasten"?BP_KASTEN:""));
  const zelle=(inh,i)=>`<td class="${kopf[i][1]||""}">${inh}</td>`;
  return `<table class="bp-tab"><thead><tr>${kopf.map(([l,c])=>`<th class="${c||""}">${esc(l)}</th>`).join("")}</tr></thead>
    <tbody>${zeilen.concat(leer).map(z=>`<tr>${z.map(zelle).join("")}</tr>`).join("")}</tbody>${fuss}</table>`;
}
const bpZahl=(v,st=1)=>v==null||v===""?"":esc(Bz.fmtZahl(Bz.zahl(v),st));
/* Eigene Angaben (wizard_notizen) eines Schritts als zusätzliche Felder */
function bpExtra(d,schritt){
  return (d.wizard_notizen||[]).filter(n=>n.schritt===schritt&&(n.label||n.wert)).map(n=>bpFeld(n.label||"Eigene Angabe",n.wert||null,"",{breit:true})).join("");
}
function bpAbschnitt(stepKey,inner){
  const i=WIZARD_STEPS.findIndex(([k])=>k===stepKey);
  return `<section class="bp-sec"><h2><span class="bp-nr">${i+1}</span>${esc(WIZARD_STEPS[i][1])}</h2>${inner}</section>`;
}
function brauProtokollHtml(q){
  const d=q.sud,r=q.rezept,heute=new Date().toLocaleDateString("de-DE");
  const hopfen=(d.hopfen||[]).map(hopfenNeu).filter(h=>h.sorte||h.gramm);
  const kochHopfen=hopfen.filter(h=>h.typ!=="Stopfen"),stopfHopfen=hopfen.filter(h=>h.typ==="Stopfen");
  const malz=(d.malz||[]).filter(m=>m.sorte||m.gramm),rasten=(d.rasten||[]).filter(x=>x.temperatur!=null||x.zeit!=null);
  // Kopf: Ziele laut Rezept in einer Zeile (die Felder selbst sind beim Anlegen schon aus dem Rezept vorbefüllt)
  // Zielmenge: wie beim Anlegen umgerechnet (steht in den Notizen), sonst wie der Assistent sie annimmt
  const zm=(d.notizen||"").match(/umgerechnet auf ([\d.,]+) l/),ziel=zm?Bz.zahl(zm[1]):q.zielMenge;
  const ziele=r?[ziel?`${Bz.fmtZahl(ziel)} l Ausschlagwürze`:"",r.stammwuerze!=null?`${Bz.fmtZahl(r.stammwuerze)} °P`:"",r.bittere!=null?`${Bz.fmtZahl(r.bittere,0)} IBU`:"",
    r.farbe!=null?`${Bz.fmtZahl(r.farbe,0)} EBC`:"",r.alkohol!=null?`${Bz.fmtZahl(r.alkohol)} % vol`:""].filter(Boolean).join(" · "):"";
  const fuss=seite=>`<footer class="bp-fuss"><span>Koldingbräu · Sud Nr. ${esc(d.nr)} · ${esc(title(d))}</span><span>gedruckt am ${esc(heute)} · Seite ${seite} / 2</span></footer>`;
  // Milchsäure-Empfehlung wie im Wasser-Schritt; ohne Karbonathärte die Faustregel zum Selbstrechnen
  const zielKh=d.ziel_kh??ZIEL_KH_STANDARD;
  const msHg=Bz.milchsaeure(d.wasserhaerte,d.hauptguss,zielKh),msNg=Bz.milchsaeure(d.wasserhaerte,d.nachguss,zielKh);
  const msText=msHg!=null||msNg!=null
    ?`Empfehlung Milchsäure 80 %: Hauptguss <b>${msHg!=null?esc(Bz.fmtZahl(msHg,1))+" ml":"–"}</b> · Nachguss <b>${msNg!=null?esc(Bz.fmtZahl(msNg,1))+" ml":"–"}</b> (KH ${esc(Bz.fmtZahl(d.wasserhaerte))} → ${esc(Bz.fmtZahl(zielKh))} °dH)`
    :`Faustregel Milchsäure 80 %: ${esc(Bz.fmtZahl(Bz.milchsaeure(1,1,0),3))} ml je Liter Guss und °dH über der Ziel-KH (${esc(Bz.fmtZahl(zielKh))} °dH).`;
  // Zucker-Empfehlung wie im Abfüllung-Schritt (Speise: bewusst ohne Rechner)
  const art=d.speise_art==="traubenzucker"?"traubenzucker":"zucker",rest=Bz.restkohlensaeure(d.gaertemperatur);
  const gl=d.speise_art==="speise"?null:Bz.primingZucker(d.karbonisierung,rest,art);
  const zuckerText=d.speise_art==="speise"?"":gl==null
    ?`Zucker-Empfehlung: Karbonisierung eintragen – der Assistent rechnet dann die Menge aus.`
    :`Empfehlung ${esc(art==="traubenzucker"?"Traubenzucker":"Haushaltszucker")}: <b>${esc(Bz.fmtZahl(gl,1))} g/l</b> × ${d.biermenge?esc(Bz.fmtZahl(d.biermenge))+" l = <b>"+esc(Bz.fmtZahl(gl*d.biermenge,0))+" g</b>":"____ l Biermenge"} (Restkohlensäure ca. ${esc(Bz.fmtZahl(rest,1))} g/l)`;
  const hefemenge=d.hefemenge==null||d.hefemenge===""?null:istGrammZahl(d.hefemenge)?Bz.zahl(String(d.hefemenge).replace(/g/i,"")):d.hefemenge;
  const mengeEinheit=d.speise_art==="speise"?"l":d.speise_art?"g":"g / l";
  const speiseWahl=Object.entries(SPEISE_ART).map(([a,l])=>`<span class="bp-wahl">${d.speise_art===a?`<span class="bp-kasten an" aria-hidden="true">✕</span>`:BP_KASTEN}${esc(l)}</span>`).join("");

  const seite1=`<div class="bp-seite">
    <header class="bp-kopf">
      <div><p class="bp-kicker">Koldingbräu · Brauprotokoll</p><h1>${esc(title(d))}</h1>
        ${r?`<p class="bp-rezept">Nach Rezept „${esc(r.name)}“${ziele?` · Ziel: ${esc(ziele)}`:""}</p>`:""}</div>
      <div class="bp-kopf-werte">${bpFeld("Sud-Nr.",d.nr!=null?String(d.nr):null)}${bpFeld("Braudatum",d.datum?fmtDate(d.datum)+d.datum.slice(0,4):null)}</div>
    </header>
    ${bpExtra(d,"uebersicht")?`<div class="bp-grid">${bpExtra(d,"uebersicht")}</div>`:""}
    ${bpAbschnitt("wasser",`<div class="bp-grid">
      ${bpFeld("Karbonathärte (KH)",d.wasserhaerte,"°dH")}${bpFeld("Ziel-KH",zielKh,"°dH")}${bpFeld("pH vorher",d.ph_vorher,"")}${bpFeld("pH nachher",d.ph_nachher,"")}
      ${bpFeld("Hauptguss",d.hauptguss,"l")}${bpFeld("Milchsäure Hauptguss",d.milchsaeure_hauptguss,"ml")}${bpFeld("Nachguss",d.nachguss,"l")}${bpFeld("Milchsäure Nachguss",d.milchsaeure_nachguss,"ml")}
      ${d.wasser?bpFeld("Hinweise zum Brauwasser",d.wasser,"",{breit:true}):""}${bpExtra(d,"wasser")}</div>
      <p class="bp-hinweis">${msText}</p>`)}
    ${bpAbschnitt("schuettung",`${bpTabelle([["Malz","sorte"],["Menge","zahl"],["EBC","zahl"],["✓","kasten"]],
      malz.map(m=>[esc(m.sorte||""),m.gramm!=null&&m.gramm!==""?esc(Bz.fmtGramm(Bz.zahl(m.gramm))):"",bpZahl(m.ebc,0),BP_KASTEN]),malz.length+1,
      malz.length?`<tfoot><tr><td>Gesamt</td><td class="zahl">${esc(fmtKg(malzSum(d)))}</td><td></td><td></td></tr></tfoot>`:"")}
      ${bpExtra(d,"schuettung")?`<div class="bp-grid">${bpExtra(d,"schuettung")}</div>`:""}`)}
    ${bpAbschnitt("maischen",`<div class="bp-grid">${bpFeld("Einmaischtemperatur",d.einmaischtemperatur,"°C")}${bpFeld("Abmaischtemperatur",d.abmaischtemperatur,"°C")}${bpFeld("Einmaischen um",null,"Uhr")}${bpFeld("Abmaischen um",null,"Uhr")}</div>
      ${bpTabelle([["Rast","sorte"],["Temperatur","zahl"],["Dauer","zahl"],["Beginn","uhr"],["✓","kasten"]],
        rasten.map((x,i)=>[`${i+1}. Rast`,x.temperatur!=null&&x.temperatur!==""?bpZahl(x.temperatur)+" °C":"",x.zeit!=null&&x.zeit!==""?bpZahl(x.zeit,0)+" min":"","",BP_KASTEN]),rasten.length+1)}
      ${bpExtra(d,"maischen")?`<div class="bp-grid">${bpExtra(d,"maischen")}</div>`:""}`)}
    ${bpAbschnitt("laeutern",`<div class="bp-grid">${bpFeld("Läutern",d.laeutern||null,"",{breit:true})}${bpFeld("Würze vor dem Ausschlagen",d.wuerze,"l")}${bpFeld("Läuterbeginn",null,"Uhr")}${bpExtra(d,"laeutern")}</div>`)}
    ${bpAbschnitt("kochen",`<div class="bp-grid">${bpFeld("Kochzeit",d.kochzeit,"min",{stellen:0})}${bpFeld("Kochbeginn",null,"Uhr")}${d.hopfensorten?bpFeld("Hopfensorten",d.hopfensorten,"",{breit:true}):""}${bpExtra(d,"kochen")}</div>
      ${bpTabelle([["Hopfen","sorte"],["Menge","zahl"],["Alpha","zahl"],["Zeit","zahl"],["Art",""],["Uhrzeit","uhr"],["✓","kasten"]],
        kochHopfen.map(h=>[esc(h.sorte||""),h.gramm!=null?bpZahl(h.gramm)+" g":"",h.alpha!=null?bpZahl(h.alpha)+" %":"",h.zeit!=null?bpZahl(h.zeit,0)+" min":"",esc(TYP[h.typ]||h.typ||""),"",BP_KASTEN]),kochHopfen.length+1)}`)}
    ${fuss(1)}
  </div>`;

  const seite2=`<div class="bp-seite">
    <header class="bp-kopf klein"><p class="bp-kicker">Brauprotokoll · Sud Nr. ${esc(d.nr)}</p><h1>${esc(title(d))}</h1></header>
    ${bpAbschnitt("anstellen",`<div class="bp-grid">${bpFeld("Stammwürze (Spindel)",d.stammwuerze,"°P")}${bpFeld("Refraktometer",d.refraktometer_anstellen,"°Brix")}${bpFeld("Ausschlagwürze",d.ausschlag,"l")}${bpFeld("Anstelltemperatur",null,"°C")}
      ${bpFeld("Hefe",d.hefe||null,"",{breit:true})}${bpFeld("Hefemenge",hefemenge,typeof hefemenge==="number"?"g":"")}${bpFeld("Angestellt am",null,"")}${bpExtra(d,"anstellen")}</div>`)}
    ${bpAbschnitt("gaerung",`${bpTabelle([["Datum / Tag","datum"],["Spindel","zahl"],["Refraktometer","zahl"],["Temperatur","zahl"],["Notiz",""]],
        (q.messungen||[]).filter(m=>m.bezeichnung||m.plato!=null||m.refraktometer!=null).map(m=>[esc([messungDatumText(m),m.bezeichnung].filter(Boolean).join(" · ")),m.plato!=null?bpZahl(m.plato)+" °P":"",m.refraktometer!=null?bpZahl(m.refraktometer)+" °Brix":"","",""]),5)}
      <div class="bp-grid">${bpFeld("Restextrakt endgültig (Spindel)",d.restextrakt,"°P")}${bpFeld("Refraktometer endgültig",d.refraktometer_restextrakt,"°Brix")}${bpExtra(d,"gaerung")}</div>
      ${stopfHopfen.length?`<p class="bp-titel">Hopfenstopfen</p>${bpTabelle([["Hopfen","sorte"],["Menge","zahl"],["Alpha","zahl"],["Gestopft am","uhr"],["✓","kasten"]],
        stopfHopfen.map(h=>[esc(h.sorte||""),h.gramm!=null?bpZahl(h.gramm)+" g":"",h.alpha!=null?bpZahl(h.alpha)+" %":"","",BP_KASTEN]),0)}`:""}`)}
    ${bpAbschnitt("abfuellung",`<p class="bp-titel">Abfüllen</p>
      <div class="bp-grid">${bpFeld("Abfülldatum",d.abgefuellt?fmtDate(d.abgefuellt)+d.abgefuellt.slice(0,4):null)}${bpFeld("Biermenge",d.biermenge,"l")}${bpFeld("Flaschen",d.flaschen,"",{stellen:0})}</div>
      <p class="bp-titel">Karbonisieren</p>
      <div class="bp-grid">${bpFeld("Gewünschte Karbonisierung",d.karbonisierung,"g/l")}${bpFeld("Höchste Gärtemperatur",d.gaertemperatur,"°C")}
        <div class="bp-f breit"><span class="bp-l">Nachgärung mit</span><span class="bp-z bp-wahlen">${speiseWahl}</span></div>${bpFeld("Menge",d.speise_menge,mengeEinheit,{stellen:1})}</div>
      ${zuckerText?`<p class="bp-hinweis">${zuckerText}</p>`:""}
      <p class="bp-titel">Ergebnis</p>
      <div class="bp-grid">${bpFeld("Alkohol",d.alkohol,"% vol",{stellen:1})}${bpExtra(d,"abfuellung")}</div>`)}
    <section class="bp-sec bp-notizen"><h2>Notizen</h2><div class="bp-linien">${"<i></i>".repeat(7)}</div></section>
    ${fuss(2)}
  </div>`;
  return seite1+seite2;
}
function brauProtokollZeichnen(q){
  let el=$("#brauProtokoll");
  if(!el){el=document.createElement("div");el.id="brauProtokoll";el.className="bp";el.hidden=true;document.body.appendChild(el);}
  el.innerHTML=brauProtokollHtml(q);
}
const wizardProtokoll=()=>({sud:wizard.sud,rezept:wizard.rezept,messungen:wizard.messungen,zielMenge:wizard.zielMenge});
// Auch Strg+P / „Drucken“ im Browser-Menü während des Assistenten druckt den frischen Bogen
addEventListener("beforeprint",()=>{if(wizard&&document.body.classList.contains("wz-aktiv"))brauProtokollZeichnen(wizardProtokoll());});
/* Sud-Seite: Bogen zeichnen und statt der Seite drucken (body.bp-druck, wirkt nur im Druck). Die Klasse fällt
   NICHT mit afterprint weg: auf dem iPad kehrt window.print() sofort zurück und afterprint feuert unzuverlässig,
   die Druckvorschau wird aber erst danach (und bei jeder Papieränderung neu) aus der Seite gebaut. Sie fällt beim
   nächsten Tippen/Klicken/Tastendruck weg – während der Druckdialog offen ist, geht das nicht – und beim
   Seitenwechsel (kopfzeileZeigen). */
function sudProtokollDrucken(q){
  brauProtokollZeichnen(q);
  document.body.classList.add("bp-druck");
  const ende=()=>{document.body.classList.remove("bp-druck");["pointerdown","keydown"].forEach(t=>removeEventListener(t,ende,true));};
  setTimeout(()=>["pointerdown","keydown"].forEach(t=>addEventListener(t,ende,true)),0);
  window.print();
}
const DRUCK_ICON=`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg>`;
function wizardAnzeigen(){
  kopfzeileZeigen(false);
  $("#overview").hidden=true;$("#filter").hidden=true;$("#sudeActions").hidden=true;
  $("#list").innerHTML=`<p class="noprint"><a class="back" id="wzZurueck" href="index.html?sud=${esc(wizard.sud.id)}">← Zurück zum Sud</a></p>
    <article class="sud-blatt wz">
      <div class="wz-kopf"><p class="kicker">${esc(title(wizard.sud))}</p><span class="wz-kopf-rechts"><span class="num" id="wzStatus">gespeichert</span><button type="button" class="wz-druck" id="wzDruck" title="Brauprotokoll drucken oder als PDF sichern (A4, Vorder- und Rückseite)">${DRUCK_ICON}Drucken</button></span></div>
      <h2 id="wzStepTitel" class="wz-schritt-titel"></h2>
      <div id="wzBody"></div>
      <div id="wzFuss"></div>
    </article>`;
  $("#wzZurueck").onclick=e=>{e.preventDefault();zeigeDetail(wizard.sud);};
  $("#wzDruck").onclick=()=>{brauProtokollZeichnen(wizardProtokoll());window.print();};
  wizardRenderStep();
}
function wizardAbschliessen(){
  const fehlt=[["abgefuellt","Abfülldatum"],["flaschen","Flaschen"]].filter(([k])=>wizard.sud[k]==null||wizard.sud[k]==="").map(([,n])=>n);
  if(fehlt.length)bestaetigen("Sud trotzdem abschließen?",`Es fehlen noch: ${fehlt.join(", ")}. Du kannst den Sud danach über „Bearbeiten“ weiter ergänzen.`,"Ja, abschließen",wizardAbschliessenJetzt,false);
  else wizardAbschliessenJetzt();
}
async function wizardAbschliessenJetzt(){
  $("#wzAbschliessen").disabled=true;
  const {error}=await sb.from("sude").update({status:"dokumentiert"}).eq("id",wizard.sud.id);
  if(error){toast(fehlertext(error));$("#wzAbschliessen").disabled=false;return;}
  wizard.sud.status="dokumentiert";
  try{localStorage.removeItem(wzSchrittKey(wizard.sud.id));}catch(e){}
  const i=state.brews.findIndex(b=>b.id===wizard.sud.id);if(i>-1)state.brews[i]=Object.assign({},state.brews[i],{status:"dokumentiert"});
  toast("Sud abgeschlossen");
  zeigeDetail(wizard.sud);
}
/* Rezept-Plan zum Vergleich laden (nur Anzeige, read-only) */
async function wizardRezeptLaden(){
  if(!wizard.sud.rezept_id)return;
  const [rz,an]=await Promise.all([sb.from("rezepte").select("*").eq("id",wizard.sud.rezept_id).maybeSingle(),sb.from("anlagen").select("*").order("id").limit(1).maybeSingle()]);
  if(!rz.data)return;
  wizard.rezept=rz.data;wizard.anlage=an.data;
  const ziel=wizard.sud.ausschlag||wizard.sud.wuerze||an.data?.standard_menge||rz.data.ausschlag;
  wizard.zielMenge=ziel;
  wizard.rezeptUmgerechnet=Bz.umrechnen(rz.data,{ziel,anlage:an.data&&rz.data.sudhausausbeute?an.data:null});
  wizardRenderStep();
}
/* Neuen Braugang aus einem Rezept anlegen: Sud-Entwurf sofort in Supabase, dann den Assistenten öffnen –
   anders als die übrigen "Neuer Sud"-Wege (leer/Kopie), die weiterhin den normalen Editor (Sheet) benutzen. */
async function openWizard(name,draftData){
  if(!KB.darf("sude"))return;
  const nextNr=Math.max(0,...state.brews.map(b=>+b.nr||0))+1;
  const out=Object.assign({nr:nextNr,datum:todayIso(),oeffentlich:false,status:"entwurf"},draftData);
  out.malz=(out.malz||[]).filter(m=>m.sorte||m.gramm);out.hopfen=(out.hopfen||[]).map(hopfenNeu);out.rasten=(out.rasten||[]).filter(r=>r.temperatur!=null||r.zeit!=null);
  const {data,error}=await sb.from("sude").insert(out).select().single();
  if(error){toast(fehlertext(error));return;}
  state.brews=state.brews.concat([data]);
  wizard={sud:data,step:0,messungen:[],rezept:null,anlage:null,rezeptUmgerechnet:null};
  history.replaceState(null,"","index.html?sud="+data.id);
  await wizardMessungenLaden();
  wizardAnzeigen();
  wizardRezeptLaden();
}
let einstieg=true;
function einstiegVerarbeiten(){
  if(!einstieg)return;einstieg=false;
  const p=new URLSearchParams(location.search);
  if(p.get("ausRezept")&&KB.darf("sude")){
    history.replaceState(null,"",location.pathname);
    let x=null;try{x=JSON.parse(sessionStorage.getItem("kb_sud_aus_rezept")||"null");sessionStorage.removeItem("kb_sud_aus_rezept");}catch(_){}
    if(x&&x.rezept){openWizard(x.name,draftAusRezept(x.rezept,{...x.rezept,id:x.rezept_id,name:x.name},x.ziel,x.anlage));}
  }
}
/* --- CSV-Export --- */
function toCSV(){
  const cols=["nr","datum","stil","etikett","bewertung","hauptguss","nachguss","wasser","malz","einmaischtemperatur","rasten","abmaischtemperatur","laeutern","kochzeit","wuerze","stammwuerze","hopfensorten","hopfen","hefe","hefemenge","messungen","restextrakt","gaertemperatur","ausschlag","biermenge","zucker","speise_art","speise_menge","flaschen","alkohol","alkohol_geschaetzt","abgefuellt","notizen","oeffentlich"];
  const v=(b,c)=>c==="malz"?(b.malz||[]).map(m=>`${m.sorte} ${m.gramm??""}g`).join(" | "):c==="hopfen"?(b.hopfen||[]).map(h=>h.sorte===undefined?`${h.menge} (${h.zeit})`:`${h.gramm??""}g ${h.sorte}${h.alpha!=null?" "+h.alpha+"%":""} (${TYP[h.typ]||h.typ}${h.zeit!=null?" "+h.zeit+" min":""})`).join(" | "):c==="rasten"?(b.rasten||[]).map(r=>`${r.temperatur??""}°C ${r.zeit??""}min`).join(" | "):c==="oeffentlich"||c==="alkohol_geschaetzt"?(b[c]?"ja":"nein"):(b[c]??"");
  const q=x=>`"${String(x).replace(/"/g,'""')}"`;
  return [cols.join(";")].concat(state.brews.slice().sort((a,c)=>(a.datum||"").localeCompare(c.datum||"")).map(b=>cols.map(c=>q(v(b,c))).join(";"))).join("\n");
}
function downloadCSV(){
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["﻿"+toCSV()],{type:"text/csv;charset=utf-8"}));
  a.download="koldingbraeu-sude.csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

/* --- Daten laden --- */
async function loadBrews(){
  const q=isBM()?sb.from("sude").select("*"):sb.from("sude").select(PUBLIC_COLS).eq("oeffentlich",true);
  const {data,error}=await q.order("datum",{ascending:true});
  if(error){$("#list").innerHTML=`<p class="empty">Die Sude konnten nicht geladen werden. Bitte die Seite neu laden.</p>`;return false;}
  state.brews=data||[];return true;
}

KB.seite = {
  chrome,
  konto:[{zeichen:"sichern",titel:"Sude als CSV sichern",zusatz:"Alle Sude als Tabelle herunterladen",tun:downloadCSV}], // Zeile auf der Kontoseite
  start(){
    const s=KB.lsGet("kb_sort");if(s){state.sort=s;$("#sort").value=s;}
    $("#newBtn").onclick=neuerSud;
    $("#q").addEventListener("input",e=>{state.q=e.target.value;renderList();});
    $("#sort").addEventListener("change",e=>{state.sort=e.target.value;KB.lsSet("kb_sort",state.sort);renderList();});
  },
  async laden(){
    if(!await loadBrews())return;
    const sudId=new URLSearchParams(location.search).get("sud");
    if(sudId){
      const b=state.brews.find(x=>x.id===sudId);
      if(b&&KB.darf("sude")&&b.status!=="dokumentiert"){
        wizard={sud:b,step:wizardStartSchritt(b),messungen:[],rezept:null,anlage:null,rezeptUmgerechnet:null};
        await wizardMessungenLaden();wizardAnzeigen();wizardRezeptLaden();
      }
      else if(b)zeigeDetail(b);
      else{$("#overview").hidden=true;$("#filter").hidden=true;$("#sudeActions").hidden=true;$("#list").innerHTML=`<p class="noprint"><a class="back" href="index.html">← Alle Sude</a></p><p class="empty">Diesen Sud gibt es nicht oder er ist nicht öffentlich.</p>`;}
      return;
    }
    renderAll();einstiegVerarbeiten();
  },
};
})();
