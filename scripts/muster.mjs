// Zeichnet das Hintergrundmuster „Leise“ als nahtlose Kachel nach assets/muster.svg (eingebunden in core/base.css).
// Motive: Flaschen-Ä aus dem Logo, Hopfendolde, Gerstenähre, Malzkörner, Verkostungsglas, Braurührlöffel, Wasser, Hefe.
// Nur nötig, wenn sich am Muster etwas ändern soll:  node scripts/muster.mjs
import {writeFileSync} from 'node:fs';
// Zeichnungen im Feld -26..26, Mitte 0/0. o = geschlossene Umrisse, i = Innenlinien, s = offene Striche
const AE='<path transform="scale(.205) translate(-42.200 -124)" stroke="none" fill="currentColor" d="M50.3366 26.9275C52.5932 26.9276 54.3464 26.8436 54.3464 33.7494V58.9476C54.3464 60.5303 54.6434 62.0321 55.0707 63.4076C72.0059 68.856 84.4354 84.906 84.4354 103.824V242.171C84.4354 245.46 81.8769 248.019 78.5866 248.019H66.8888C63.601 248.019 61.0423 245.46 61.0423 242.171V192.016H23.3954V242.171C23.3954 245.46 20.8344 248.019 17.5466 248.019H5.84884C2.92441 248.019 0 245.46 0 242.171V103.824C0 85.0963 12.1815 69.1792 29.043 63.5754C29.4825 62.1544 29.7919 60.5954 29.7919 58.9476V33.7494C29.7919 26.8436 31.798 26.9275 33.8016 26.9275H50.3366ZM42.4007 84.8159C31.8005 84.8164 23.3954 93.2244 23.3954 103.824V168.625H61.0423V103.824C61.0423 93.2241 52.6349 84.8159 42.4007 84.8159ZM29.713 2.83774C29.7992 1.24626 31.1148 0 32.7086 0H51.2914C52.8852 0 54.2008 1.24627 54.287 2.83774L55 16H29L29.713 2.83774Z"/>';
// Dolde: Schuppen wie Dachziegel, jede hängt zwischen zwei Spitzen der Reihe darüber
const halb=(a,t)=>`C${a[0]+(a[0]-t[0])*.12} ${a[1]+(t[1]-a[1])*.55} ${t[0]+(a[0]-t[0])*.45} ${a[1]+(t[1]-a[1])*.86} ${t[0]} ${t[1]}`,
 zurueck=(t,b)=>`C${t[0]+(b[0]-t[0])*.45} ${b[1]+(t[1]-b[1])*.86} ${b[0]+(b[0]-t[0])*.12} ${b[1]+(t[1]-b[1])*.55} ${b[0]} ${b[1]}`;
const DOLDE=(()=>{const r=[[[-13,-11],[-4.500,-11],[4.500,-11],[13,-11]],[[-9.500,-1],[0,0],[9.500,-1]],[[-13.200,7],[-5,9],[5,9],[13.200,7]],[[-9,16],[0,17.500],[9,16]],[[-4.500,23],[4.500,23]],[[0,28]]];
 let i='';const sch=(a,t,b)=>i+=`M${a}${halb(a,t)}${zurueck(t,b)}`;
 for(let n=0;n<3;n++)sch(r[0][n],r[1][n],r[0][n+1]);
 for(let n=0;n<2;n++)sch(r[1][n],r[2][n+1],r[1][n+1]);
 for(let n=0;n<3;n++)sch(r[2][n],r[3][n],r[2][n+1]);
 for(let n=0;n<2;n++)sch(r[3][n],r[4][n],r[3][n+1]);sch(r[4][0],r[5][0],r[4][1]);
 i+=`M-9.500-1C-9.800 3-11 5-13.200 7M9.500-1C9.800 3 11 5 13.200 7`;
 const o=`M-13-11C-13-18-6-21 0-21S13-18 13-11C16-5 16 1 13.200 7${halb(r[2][3],r[3][2])}${halb(r[3][2],r[4][1])}${halb(r[4][1],r[5][0])}${zurueck(r[5][0],r[4][0])}${zurueck(r[4][0],r[3][0])}${zurueck(r[3][0],r[2][0])}C-16 1-16-5-13-11Z`;
 return{o:`<path d="${o}"/>`,i:`<path d="${i}"/>`,s:'<path d="M0-21C0-26 3-29 8-28C11-27 10-23 7.500-24"/>'}})();
const korn=(x,y,r,k=1)=>({o:`<path transform="translate(${x} ${y}) rotate(${r}) scale(${k})" d="M0-10C5-7 6.500-2 5.500 3C4.700 7 2.500 9.500 0 10.500C-2.500 9.500-4.700 7-5.500 3C-6.500-2-5-7 0-10Z"/>`,i:`<path transform="translate(${x} ${y}) rotate(${r}) scale(${k})" d="M0-4C1 0 1 4 0 7"/>`});
const eK=(x,y,r)=>`<path transform="translate(${x} ${y}) rotate(${r})" d="M0 0C-4.200-3-4.200-8 0-11.500C4.200-8 4.200-3 0 0Z"/>`;
const K3=[korn(-9,-5,-24),korn(9,-3,20),korn(-1,13,72,.95)];
const Z={
 ae:{ae:1},
 dolde:DOLDE,
 aehre:{o:[[0,-9,0],[-1,-3,-38],[1,-3,38],[-1,4,-38],[1,4,38],[-1,11,-38],[1,11,38]].map(a=>eK(...a)).join(''),i:'',s:'<path d="M0 11V27M0-20.500V-29M-7.500-13L-11-26M7.500-13L11-26M-9.500-7L-16-19M9.500-7L16-19"/>'},
 malz:{o:K3.map(k=>k.o).join(''),i:K3.map(k=>k.i).join('')},
 glas:{o:'<path d="M-9-24H9C8.500-19 12-14 12-7C12 1 6 5 2 7V18C5 19 9 19.500 10 23H-10C-9 19.500-5 19-2 18V7C-6 5-12 1-12-7C-12-14-8.500-19-9-24Z"/>',i:'<path d="M-11.500-10C-8-12.500-5-8-1.500-10C2-12.500 5-8 11.500-10.500M-7-5C-6.500-2-5 0-3 1.500"/><circle cx="3" cy="-3" r=".8"/><circle cx="5.500" cy="-6" r=".6"/>'},
 loeffel:{o:'<path d="M-2-27A2 2 0 0 1 2-27V3C7 4 9 7 9 11V20C9 25 5 28 0 28C-5 28-9 25-9 20V11C-9 7-7 4-2 3Z"/>',i:'<circle cx="0" cy="10" r="2"/><circle cx="-3.700" cy="16" r="2"/><circle cx="3.700" cy="16" r="2"/><circle cx="0" cy="22" r="2"/>'},
 wasser:{o:'<path d="M-4-17C2-9 7-3 7 4A11 11 0 0 1-15 4C-15-3-10-9-4-17Z"/><path d="M11-2C14 2 16.500 5.500 16.500 9A5.500 5.500 0 0 1 5.500 9C5.500 5.500 8 2 11-2Z" transform="translate(1.500 5)"/>',i:'<path d="M-11 4C-11 7.500-8.500 10-5.500 10.500"/>'},
 hefe:{o:'<ellipse cx="-5" cy="-2" rx="9.500" ry="11"/><circle cx="8.500" cy="8" r="6"/><circle cx="10" cy="-9" r="4.500"/>',i:'<circle cx="-3.500" cy="0" r="3.300"/><circle cx="-8" cy="-7" r="1"/><circle cx="8.500" cy="8" r="1.400"/>'}};
const ORT=['ae','dolde','loeffel','malz', 'glas','aehre','wasser','dolde', 'malz','ae','glas','aehre', 'dolde','hefe','aehre','ae'],
 DREH=[-8,14,26,-6, 10,-16,6,-20, 12,10,-12,20, -10,0,-24,-14];
ORT[11]='loeffel';DREH[11]=-32;
const KL=['<circle r="2.200"/>','<path d="M0-4.500C2.300-3 2.600 1.500 0 4.500C-2.600 1.500-2.300-3 0-4.500Z"/>','<path d="M0-4.500C2-1.800 3.200 0 3.200 1.600A3.200 3.200 0 0 1-3.200 1.600C-3.200 0-2-1.800 0-4.500Z"/>','<circle r="1.100"/>'];
function kachel({farbe,k,strich,deck}){
 const G=320,f=80;let o='';
 const rund=(x,y,g)=>{for(const a of[-G,0,G])for(const b of[-G,0,G]){const X=x+a,Y=y+b;if(X>-36&&X<G+36&&Y>-36&&Y<G+36)g(X,Y)}};
 ORT.forEach((n,i)=>{const r=i>>2,s=i%4,z=Z[n];
  rund(s*f+(r%2?f:f/2)+[2,-3,3,-2][i*3%4],r*f+f/2+[-4,3,4,-3][i%4],(X,Y)=>{const t=`transform="translate(${X} ${Y}) rotate(${DREH[i]}) scale(${k})"`;
   o+=z.ae?`<g ${t}>${AE}</g>`:`<g ${t}>${z.o}${z.i||''}${z.s||''}</g>`});
  rund(s*f+(r%2?f/2:f),r*f+f/2+[-22,24,-24,22][i%4],(X,Y)=>o+=`<g transform="translate(${X} ${Y}) rotate(${i*40})">${KL[(i+r)%4]}</g>`)});
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${G}" height="${G}" viewBox="0 0 ${G} ${G}"><g fill="none" stroke="${farbe}" color="${farbe}" stroke-width="${strich}" stroke-linecap="round" stroke-linejoin="round" opacity="${deck}">${o}</g></svg>`}

writeFileSync(new URL('../assets/muster.svg',import.meta.url),kachel({farbe:'#efe0c4',k:1.12,strich:1.7,deck:.085})+'\n');
