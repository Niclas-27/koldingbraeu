/* Koldingbräu – Symbole: Biergläser passend zum Braustil, Zutaten und Braugeräte (Stil „Fläche“, gewählt am 01.01.2027).
   Jedes Motiv ist in einem Feld von 64 × 64 gezeichnet.
   Symbole.zeichen(name, {klein}) liefert SVG-Text; klein = vereinfachte Fassung für Symbole unter 30 px. Die Größe setzt das CSS (.zeichen).
   Symbole.glasFuer(stil) nennt das passende Glas zu einem Bierstil. Übersicht aller Namen: lib/README.md */
(function(global){
"use strict";
let uid=0;
const mal=(h,k)=>'#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(h.slice(i,i+2),16)*k)).toString(16).padStart(2,'0')).join('');
const SCHAUM='#fff4d9',SCHAUM2='#e6cf9f',GLAS='#b4bfba',STAHL='#a9aca8';
/* ---------- Gläser: halbes Profil von der Kante nach unten, [x,y] = Gerade, [6 Werte] = Kurve ---------- */
const GLAESER={
 pils:{n:'Pilstulpe',b:'Pils',f:'#f6c443',p:[[11,14],[12.5,28,9,40,2.4,46]],fuss:[46,60,10]},
 willi:{n:'Willibecher',b:'Helles, Lager, Export',f:'#f0b12f',p:[[10.5,13],[12.5,20,13.2,25,12.6,30],[11.5,42,8.8,50,8.6,60]]},
 stange:{n:'Stange',b:'Kölsch',f:'#f3c650',p:[[7.5,12],[7.5,60]]},
 alt:{n:'Altbierbecher',b:'Altbier',f:'#a5501c',p:[[11,22],[11,60]]},
 weizen:{n:'Weizenglas',b:'Hefeweizen, Weizenbock',f:'#eda33a',hoch:3,p:[[11.5,14],[13.5,20,13.3,27,10.8,33],[8.2,40,7,45,7.3,51],[7.6,55,9,57,9.6,60]]},
 wit:{n:'Witbierbecher',b:'Witbier',f:'#f4dd8b',p:[[16.5,20],[12.5,60]],lin:y=>`M25 ${y+10}L26.500 54M39 ${y+10}L37.500 54`},
 pint:{n:'Nonic Pint',b:'Pale Ale, Bitter',f:'#de8c2b',p:[[13,13],[13.2,15.5],[16,18,16,21.5,12.9,25],[9.8,60]]},
 ipa:{n:'IPA-Glas',b:'IPA, Hazy IPA',f:'#f0a53c',p:[[10.5,12],[14.5,19,15,28,12,35],[10,39,7.5,40,7.5,43],[9.4,45],[7.2,48],[9.4,51],[7.4,54],[9,57,10,58,10,60]]},
 stout:{n:'Stout-Pint',b:'Stout, Porter',f:'#56301c',p:[[13.5,13],[14.6,22,14.2,28,12,35],[9.8,43,9.2,52,9.2,60]]},
 tulpe:{n:'Tulpe',b:'Saison, Tripel, Bock',f:'#e99c35',p:[[12.5,14],[10.5,18,10,21,11.5,25],[15.5,30,15.5,37,11.5,42],[9,45,5,46.5,2.4,47]],fuss:[47,60,10]},
 schwenker:{n:'Schwenker',b:'Imperial Stout, Barley Wine',f:'#7c3615',tief:5,p:[[9.5,17],[14,22,18.5,29,17.5,37],[16.5,45,8,49,2.4,50]],fuss:[50,60,11]},
 kelch:{n:'Kelch',b:'Dubbel, Klosterbier',f:'#98461c',p:[[16,16],[17.2,30,13,41,2.6,43]],fuss:[43,60,12]},
 schale:{n:'Weiße-Schale',b:'Berliner Weisse, Sauerbier',f:'#e2695c',p:[[18,20],[18.5,33,12,42,2.6,44]],fuss:[44,60,12]},
 teku:{n:'Verkostungsglas',b:'Verkostung, alle Stile',f:'#e59a3a',tief:7,p:[[8,11],[8.5,17,10.5,20,14,27],[14,35,7,42,2,46]],fuss:[46,60,10.5]},
 mass:{n:'Maßkrug',b:'Märzen, Festbier',f:'#dd8424',cx:26,p:[[14.5,16],[14.5,60]],henkel:'M40 24H47Q56 24 56 33V43Q56 52 47 52H40V46H46Q50 46 50 42V34Q50 30 46 30H40Z',lin:y=>`M20 ${y+11}V52M26 ${y+11}V52M32 ${y+11}V52`},
 stein:{n:'Steinkrug',b:'Kellerbier, Rauchbier',f:'#9aa3a6',stein:1,cx:26,p:[[13,16],[14.5,60]],henkel:'M39 24H46Q55 24 55 33V43Q55 52 46 52H39V46H45Q49 46 49 42V34Q49 30 45 30H39Z'},
};
const r=x=>+x.toFixed(2);
function profil(g){const c=g.cx||32,P=g.p,[w,t]=P[0];let d=`M${r(c+w)} ${t}`;
 for(const s of P.slice(1))d+=s.length===2?`L${r(c+s[0])} ${s[1]}`:`C${r(c+s[0])} ${s[1]} ${r(c+s[2])} ${s[3]} ${r(c+s[4])} ${s[5]}`;
 const e=i=>P[i].slice(-2);d+=`L${r(c-e(P.length-1)[0])} ${e(P.length-1)[1]}`;
 for(let i=P.length-1;i>0;i--){const s=P[i],[x,y]=e(i-1);d+=s.length===2?`L${r(c-x)} ${y}`:`C${r(c-s[2])} ${s[3]} ${r(c-s[0])} ${s[1]} ${r(c-x)} ${y}`}
 return d}
const krone=(c,w,t,h=0)=>{const l=c-w,R=c+w;return `M${l} ${t+1}C${l-3} ${t-6-h} ${l+w*.35} ${t-8-h} ${l+w*.62} ${t-5-h}C${c-w*.2} ${t-10-h} ${c+w*.4} ${t-9.500-h} ${c+w*.5} ${t-5-h}C${R-w*.1} ${t-8-h} ${R+3} ${t-5-h} ${R} ${t+1}`};
const fuss=(a,b,w,k)=>`M${32-2.400} ${a}${k?`V${k-2}Q26.500 ${k} ${32-2.400} ${k+2}`:''}V${b-6}C${32-3} ${b-4} ${32-w} ${b-4} ${32-w} ${b}H${32+w}C${32+w} ${b-4} ${32+3} ${b-4} ${32+2.400} ${b-6}${k?`V${k+2}Q37.500 ${k} ${32+2.400} ${k-2}`:''}V${a}Z`;
function glasTeile(g){const c=g.cx||32,[w,t]=g.p[0],y=t+(g.tief||0)+(g.stein?0:8),d=profil(g);
 const weit=Math.max(...g.p.map(s=>s.length===2?s[0]:Math.max(s[0],s[2],s[4])))+2;
 // Breite an der Schaumkante: grob aus dem Profil abgetastet
 let bw=w;{let v=g.p[0];for(const s of g.p.slice(1)){const e=s.slice(-2);for(let i=0;i<=40;i++){const u=i/40,q=1-u,X=s.length===2?v[0]*q+s[0]*u:q*q*q*v[0]+3*q*q*u*s[0]+3*q*u*u*s[2]+u*u*u*s[4],Y=s.length===2?v[1]*q+s[1]*u:q*q*q*v[1]+3*q*q*u*s[1]+3*q*u*u*s[3]+u*u*u*s[5];if(Y<=y+.3)bw=X}v=e}}
 return{c,w,t,y,d,weit,bw,kr:krone(c,w,t,g.hoch||0),fu:g.fuss&&fuss(...g.fuss,g.knauf)}}
/* ---------- Übrige Motive: geordnete Teile {d,f} gefüllt, {d,f,w} Strich; lin = Innenlinien, hi = Lichtkante ---------- */
const blatt=(x,y,a,l,b,f)=>{const q=a*Math.PI/180,T=(u,v)=>`${r(x+u*Math.cos(q)-v*Math.sin(q))} ${r(y+u*Math.sin(q)+v*Math.cos(q))}`;return{f,d:`M${T(0,0)}C${T(-b,-l*.28)} ${T(-b,-l*.72)} ${T(0,-l)}C${T(b,-l*.72)} ${T(b,-l*.28)} ${T(0,0)}Z`}};
const linie=(x,y,a,u1,v1,u2,v2,bg=0)=>{const q=a*Math.PI/180,T=(u,v)=>`${r(x+u*Math.cos(q)-v*Math.sin(q))} ${r(y+u*Math.sin(q)+v*Math.cos(q))}`;return `M${T(u1,v1)}Q${T((u1+u2)/2+bg,(v1+v2)/2)} ${T(u2,v2)}`};
const kreis=(x,y,a,b=a,f)=>({f,d:`M${x-a} ${y}A${a} ${b} 0 1 1 ${x+a} ${y}A${a} ${b} 0 1 1 ${x-a} ${y}Z`});
const schuppe=(x,y,w,l,f)=>({f,d:`M${x-w} ${y}C${x-w} ${y+l*.6} ${x-w*.4} ${y+l*.85} ${x} ${y+l}C${x+w*.4} ${y+l*.85} ${x+w} ${y+l*.6} ${x+w} ${y}Q${x} ${y-4} ${x-w} ${y}Z`});
const zack=(a,b,n=21,c=32)=>{let d='';for(let i=0;i<n*2;i++){const R=i%2?b:a,w=Math.PI*i/n;d+=(i?'L':'M')+r(c+R*Math.cos(w))+' '+r(c+R*Math.sin(w))}return d+'Z'};
const KOERNER=[[20,35,-22],[45,36,24],[37,59,-62]];
const dolde=(A,B,C,S)=>({t:[{d:'M32 13C32 7 35 4 41 5',f:S,w:3.400},schuppe(32,43,8,18,A),schuppe(22.500,34,8.500,18,B),schuppe(41.500,34,8.500,18,B),schuppe(32,31,9,19,C),schuppe(17.500,22,8,19,A),schuppe(46.500,22,8,19,A),schuppe(32,19,9.500,20,B),schuppe(23,13,9,18,C),schuppe(41,13,9,18,C)],
 k:[{d:'M32 13C32 7 35 4 42 5',f:S,w:5},schuppe(32,38,11,22,A),schuppe(20.500,26,10.500,22,B),schuppe(43.500,26,10.500,22,B),schuppe(32,13,14,25,C)]});
const aehre=(f,f2,dick,granne)=>{const k=[],ys=granne?[46,36,26]:[49,40,31,22];for(const y of ys)k.push(blatt(31,y,-36,granne?15:13,dick,f),blatt(33,y,36,granne?15:13,dick,f2));k.push(blatt(32,granne?21:17,0,granne?14:13,dick,f));
 return[{d:`M32 61V${granne?20:18}`,f:'#b8862f',w:3},...(granne?[{d:'M20 24L15 9M44 24L49 9M25 14L23 4M39 14L41 4',f:'#b8862f',w:2.200}]:[]),...k]};
const pellet=(x,y,a,l,f)=>{const q=a*Math.PI/180,T=(u,v)=>`${r(x+u*Math.cos(q)-v*Math.sin(q))} ${r(y+u*Math.sin(q)+v*Math.cos(q))}`,R=7.500;
 return[{f,d:`M${T(-l,-R)}L${T(l,-R)}A4 ${R} ${a} 0 1 ${T(l,R)}L${T(-l,R)}A4 ${R} ${a} 0 1 ${T(-l,-R)}Z`},{f:mal(f,1.25),flach:1,d:`M${T(-l,-R)}A4 ${R} ${a} 0 1 ${T(-l,R)}A4 ${R} ${a} 0 1 ${T(-l,-R)}Z`}]};
const wuerfel=(x,y,s)=>{const h=s*.55;return[{f:'#fffaf0',flach:1,d:`M${x} ${y-h}L${x+s} ${y}L${x} ${y+h}L${x-s} ${y}Z`},{f:'#e9dcc2',flach:1,d:`M${x-s} ${y}L${x} ${y+h}V${y+h+s*1.050}L${x-s} ${y+s*1.050}Z`},{f:'#c3b08d',flach:1,d:`M${x+s} ${y}L${x} ${y+h}V${y+h+s*1.050}L${x+s} ${y+s*1.050}Z`}]};
const speichen=(c,R0,R1,n,v=0)=>Array.from({length:n},(_,i)=>{const w=2*Math.PI*i/n+v;return`M${r(c+R0*Math.cos(w))} ${r(c+R0*Math.sin(w))}L${r(c+R1*Math.cos(w))} ${r(c+R1*Math.sin(w))}`}).join('');
const MOTIVE={
 wasser:{n:'Brauwasser',f:'#6fa6cb',t:[{f:'#6fa6cb',d:'M32 4C40 18 51 28 51 41A19 19 0 0 1 13 41C13 28 24 18 32 4Z'}],hi:'M20.500 40C20.500 46 24 50.500 29 52'},
 gerste:{n:'Gerste',f:'#e9b04c',t:aehre('#f0be5a','#d79a33',6,1)},
 malz:{n:'Gerstenmalz',f:'#dca044',t:KOERNER.map(([x,y,a],i)=>blatt(x,y,a,29,11,['#eab653','#d99c3b','#e4aa47'][i])),lin:KOERNER.map(([x,y,a])=>linie(x,y,a,0,-7,0,-21,2)).join('')},
 roestmalz:{n:'Röstmalz',f:'#74401f',t:[blatt(21,58,-20,30,11.500,'#7c4522'),blatt(43,58,20,30,11.500,'#673818')],lin:linie(21,58,-20,0,-7,0,-22,2)+linie(43,58,20,0,-7,0,-22,-2),st:[{f:'#e59a3a',w:3.400,d:'M22 22C17 17 27 13 22 6M33 20C28 15 38 11 33 4M44 22C39 17 49 13 44 6'}]},
 weizenaehre:{n:'Weizen',f:'#e8c878',t:aehre('#f3d78a','#dbb357',6.500,0)},
 hafer:{n:'Hafer',f:'#dcc59a',t:[{f:'#b8862f',w:2.800,d:'M29 61C31 44 31 28 33 6M32.500 14C39 12 44 14 46 20M32 19C25 16 20 18 18 24M31 32C40 27 48 30 51 37M31 37C23 33 15 36 13 43'},...[[33,3,0],[46,18,-6],[18,22,6],[51,35,-6],[13,41,6]].map(([x,y,a],i)=>blatt(x,y+(i?17:16),a,17,6.500,['#f0dcae','#dfc58d','#ead29c','#d8bb80','#e6cc94'][i]))],lin:[[46,18,-6],[18,22,6],[51,35,-6],[13,41,6]].map(([x,y,a])=>linie(x,y+17,a,0,-4,0,-10)).join(''),klin:''},
 hopfen:{n:'Hopfendolde',f:'#8dbd66',...dolde('#5f8c40','#7fae59','#a3cb7c','#4e7a34')},
 pellets:{n:'Hopfenpellets',f:'#8dbd66',t:[...pellet(38,15,-18,13,'#5f8541'),...pellet(26,34,14,14,'#6f964c'),...pellet(38,52,-10,13,'#5f8541')]},
 hefe:{n:'Hefe',f:'#e6cfa0',t:[kreis(46,20,10,10,'#d9bd86'),kreis(49,46,9,9,'#d2b47a'),kreis(24,34,18,21,'#ecd8ae')],lin:'M17.500 38A6.500 6.500 0 1 1 30.500 38A6.500 6.500 0 1 1 17.500 38',klin:'',pkt:[[21,22,2.200],[46,20,2.600],[49,46,2.600]]},
 zucker:{n:'Zucker',f:'#e9dcc2',t:[...wuerfel(43,14,13),...wuerfel(23,29,17)]},
 orange:{n:'Orangenschale',f:'#ec8a2c',t:[kreis(32,32,27,27,'#e8832a'),{...kreis(32,32,21.500,21.500,'#ffd9a0'),flach:1,nurFarbe:1},{...kreis(32,32,19,19,'#f5a54a'),flach:1}],lin:speichen(32,4,18,8,.39)},
 koriander:{n:'Koriander',f:'#c39a5c',t:[kreis(22,24,14,14,'#cfa667'),kreis(46,33,11.500,11.500,'#b98e4f'),kreis(26,50,10.500,10.500,'#c59c5e')],lin:'M22 11C15 18 15 30 22 37M22 11C29 18 29 30 22 37M46 22.500C40.500 28 40.500 38 46 43.500M46 22.500C51.500 28 51.500 38 46 43.500M26 40.500C21.500 45 21.500 55 26 59.500M26 40.500C30.500 45 30.500 55 26 59.500',klin:'M22 11V37M46 22.500V43.500'},
 kessel:{n:'Braukessel',f:'#c4742a',t:[{f:'#7d786d',d:'M29 4H35V11H29Z'},{f:'#7d786d',d:'M3 33H12V39H3ZM52 33H61V39H52Z'},{f:'#d98a3c',d:'M15 21C15 11 25 9 32 9S49 11 49 21Z'},{f:'#c4742a',d:'M10 26H54V51Q54 60 45 60H19Q10 60 10 51Z'},{f:'#e59a3a',d:'M7 20H57V27H7Z'}],hi:'M17 33V47'},
 loeffel:{n:'Maischpaddel',f:'#c98b4a',t:[{f:'#c98b4a',d:'M29 5A3 3 0 0 1 35 5V31C42 32 46 35 46 41V53Q46 61 38 61H26Q18 61 18 53V41C18 35 22 32 29 31Z'}],loch:[[32,39,3],[25.500,47,3],[38.500,47,3],[32,54,3]]},
 thermometer:{n:'Thermometer',f:'#d9533b',t:[{f:'#dfe3df',d:'M25 11A7 7 0 0 1 39 11V37.500A13 13 0 1 1 25 37.500Z'},{...kreis(32,48,8,8,'#d9533b'),flach:1},{f:'#d9533b',flach:1,nurFarbe:1,d:'M29.500 22H34.500V44H29.500Z'}],st:[{f:'#a9aca8',w:2.600,d:'M45 14H51M45 22H49M45 30H51'}]},
 spindel:{n:'Bierspindel',f:'#8fb0bd',t:[{f:'#e8ecea',d:'M29 4H35V28C40 30 41 33 41 38V50C41 57 37 61 32 61S23 57 23 50V38C23 33 24 30 29 28Z'},{f:'#8a5a2c',d:'M23.500 47H40.500V50C40.500 57 37 60.500 32 60.500S23.500 57 23.500 50Z',flach:1}],st:[{f:'#e59a3a',w:3,d:'M8 24Q13 20 18 24T25 24M39 24Q44 20 49 24T57 24'}],lin:'M32 10V11M32 16V17M32 22V23'},
 gaerfass:{n:'Gäreimer',f:'#e7dfcf',t:[{f:'#9fc0cf',w:4,d:'M28 20V10C28 3 37 3 37 10V12C37 17 46 17 46 12V5'},{f:'#efe7d8',d:'M13 26H51L48 56Q47.500 61 43 61H21Q16.500 61 16 56Z'},{f:'#d8cbb3',d:'M10 20H54V27H10Z'}],lin:'M40 36H45M41 43H45M39.500 50H44'},
 flasche:{n:'Flasche',f:'#96521d',t:[{f:'#96521d',d:'M26.500 12H37.500V22C37.500 28 46 30 46 39V56Q46 61 41 61H23Q18 61 18 56V39C18 30 26.500 28 26.500 22Z'},{f:'#fff4d9',d:'M18 40H46V53H18Z'},{f:'#e59a3a',d:'M25 4Q25 3 26.500 3H37.500Q39 3 39 4L40.500 12H23.500Z'}]},
 kronkorken:{n:'Kronkorken',f:'#e59a3a',t:[{f:'#c4742a',d:zack(30,26)},{...kreis(32,32,20.500,20.500,'#e59a3a'),flach:1},{f:'#7a430f',flach:1,d:'M32 20L35.500 28L44 28.600L37.500 34.200L39.500 42.500L32 38L24.500 42.500L26.500 34.200L20 28.600L28.500 28Z'}]},
 fass:{n:'Fass',f:STAHL,t:[{f:'#8b8f8c',d:'M26 4H38V11H26Z'},{f:'#b6bab6',d:'M17 9H47V20H17ZM17 50H47V61H17Z'},{f:'#a9aca8',d:'M14 20Q14 16 18 16H46Q50 16 50 20V50Q50 54 46 54H18Q14 54 14 50Z'}],lin:'M14 28H50M14 42H50',hi:''},
};
/* ---------- Zeichnen: flächig, Licht von links, rechts eine Schattenkante ---------- */
const S=(d,f,w,x='')=>d?`<path d="${d}" fill="none" stroke="${f}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${x}/>`:'';
function flaeche(g,z,k){
 if(g){const T=glasTeile(g),id='sym'+(++uid),{c,w,t,y,d,weit}=T,gl=mal(GLAS,.72);let o='';
  if(T.fu)o+=`<path d="${T.fu}" fill="${GLAS}"/><path d="M33 ${g.fuss[0]}H34.400V${g.fuss[1]-6}C35 ${g.fuss[1]-4} ${32+g.fuss[2]} ${g.fuss[1]-4} ${32+g.fuss[2]} ${g.fuss[1]}H35Z" fill="${gl}"/>`;
  if(g.henkel)o+=`<path d="${g.henkel}" fill="${g.stein?mal(g.f,.72):gl}"/>`;
  o+=`<clipPath id="${id}"><path d="${d}Z"/></clipPath><g clip-path="url(#${id})"><path d="${d}Z" fill="${mal(g.f,.74)}"/><path d="${d}Z" fill="${g.f}" transform="translate(-4.500 0)"/>`;
  if(g.stein)o+=`<path d="M8 26H44M8 52H44" stroke="#45688a" stroke-width="3"/>`+(k?'':`<path d="M26 30C31 35 31 42 26 48C21 42 21 35 26 30Z" fill="#45688a"/><path d="M18 33V45M34 33V45" stroke="#45688a" stroke-width="2.600" stroke-linecap="round"/>`);
  else o+=`<path d="M${c-weit} 0H${c+weit}V${y}Q${c+weit*.5} ${y+3.500} ${c} ${y}T${c-weit} ${y}Z" fill="${SCHAUM}"/><path d="M${c+T.bw-4.500} 0H${c+weit}V${y+2}H${c+T.bw-4.500}Z" fill="${SCHAUM2}"/>${g.fuss?'':`<path d="M0 56.500H64V64H0Z" fill="${GLAS}"/><path d="M${c+g.p.at(-1).at(-2)-4.500} 56.500H64V64H${c+g.p.at(-1).at(-2)-4.500}Z" fill="${gl}"/>`}`;
  o+='</g>';
  o+=`<path d="${T.kr}Z" fill="${SCHAUM}"/><path d="M${c+w*.5} ${t-5-(g.hoch||0)}C${c+w*.9} ${t-8-(g.hoch||0)} ${c+w+3} ${t-5-(g.hoch||0)} ${c+w} ${t+1}H${c+w-4.500}C${c+w-4} ${t-3} ${c+w*.6} ${t-3} ${c+w*.5} ${t-5-(g.hoch||0)}Z" fill="${SCHAUM2}"/>`;
  if(g.lin)o+=S(g.lin(y),mal(g.f,.74),2.400);
  else if(!g.stein)o+=S(`M${c-T.bw+(g.fuss?6.500:4.500)} ${y+6}V${y+(g.fuss?10:15)}`,'#fff',2.600,' stroke-opacity=".55"');
  return o}
 let o='';for(const p of (k&&z.k)||z.t){if(p.w){o+=S(p.d,p.f,p.w);continue}
  if(p.flach){o+=`<path d="${p.d}" fill="${p.f}"/>`;continue}
  const id='sym'+(++uid);o+=`<clipPath id="${id}"><path d="${p.d}"/></clipPath><g clip-path="url(#${id})"><path d="${p.d}" fill="${mal(p.f,.74)}"/><path d="${p.d}" fill="${p.f}" transform="translate(-4 -.5)"/></g>`}
 for(const s of z.st||[])o+=S(s.d,s.f,s.w);
 const li=k&&z.klin!==undefined?z.klin:z.lin;
 if(li)o+=S(li,mal(z.f,.52),2.400);o+=S(z.hi,'#fff',3,' stroke-opacity=".55"');
 for(const[x,y,R]of z.pkt||[])o+=`<circle cx="${x}" cy="${y}" r="${R}" fill="${mal(z.f,.55)}"/>`;
 for(const[x,y,R]of z.loch||[])o+=`<circle cx="${x}" cy="${y}" r="${R}" fill="${mal(z.f,.42)}"/>`;
 return o}
function zeichen(name,{klein=false}={}){
 const g=GLAESER[name],z=MOTIVE[name];
 return g||z?`<svg class="zeichen" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${flaeche(g,z,klein)}</svg>`:"";
}
/* Bierstil → Glas. Die erste passende Zeile gewinnt, darum stehen die genaueren Stile oben. */
const STIL_GLAS=[
 [/berliner|sauer|sour|gose/i,"schale"],[/witbier|\bwit\b|blanche/i,"wit"],[/weizen|weiss|weiß|weisse/i,"weizen"],
 [/imperial|barley|russian/i,"schwenker"],[/stout|porter/i,"stout"],[/\bipa\b|india pale/i,"ipa"],[/pale ale|bitter|amber ale|red ale|brown ale/i,"pint"],
 [/kölsch|koelsch/i,"stange"],[/altbier|\balt\b/i,"alt"],[/dubbel|kloster|abtei|trappist|quadrupel/i,"kelch"],[/saison|tripel|belgi|bock/i,"tulpe"],
 [/keller|zwickel|zwickl|rauch/i,"stein"],[/märzen|maerzen|fest|oktober/i,"mass"],[/pils/i,"pils"],[/helles|lager|export|dunkel|schwarz/i,"willi"]];
const glasFuer=stil=>(STIL_GLAS.find(([re])=>re.test(stil||""))||[0,"willi"])[1];
global.Symbole={zeichen,glasFuer,GLAESER,MOTIVE};
})(typeof window!=="undefined"?window:globalThis);
