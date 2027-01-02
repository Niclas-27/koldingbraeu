/* Koldingbräu – Hopfendolden: die Avatare der Verkoster zeichnen, merken und im Baukasten ändern.
   Braucht lib/dolden-daten.js davor und lib/dolden.css. Beschreibung: lib/README.md, Abschnitt „dolden.js“. */
"use strict";
const Dolden = (() => {
const {FARBEN, HAARFARBEN, KOERPER, BLATT, WANGEN, GESICHTER, WIMPERN, HAARE, BAERTE, EXTRAS, BRILLE, STIEL, LAGEN_TON} = DoldenDaten;
// ===== Figur =====
// Der Rand liegt hinter allem. Seine Farben kommen aus CSS (--rand, --kontur), damit Hell und Dunkel ohne Neuzeichnen wechseln.
const TINTE = '#1f1a14';
const strich = (d, breite = 1.5) => `<path d="${d}" fill="none" stroke="${TINTE}" stroke-width="${breite}" stroke-linecap="round" stroke-linejoin="round"/>`;
// dunklerer, satter Ton derselben Farbe: mit sich selbst multipliziert
const ton = (f, k) => '#' + [1, 3, 5].map(i => { const c = parseInt(f.slice(i, i + 2), 16); return Math.round(c + (c * c / 255 - c) * k).toString(16).padStart(2, '0'); }).join('');
const wimpernStrich = d => strich(d, .8);
const nackt = s => s.replace(/ (fill|stroke|stroke-width|opacity|fill-opacity|fill-rule)="[^"]*"/g, '');
const START = { farbe: 0, gesicht: 'froh', wimpern: false, frisur: 'ohne', bart: 'ohne', haar: 0, schleife: false, korken: false, brille: false, krug: false };

// innen = Gesicht, davor = was über Haaren und Bart liegt
function figur(p, innen, { davor = '', krug = '' } = {}) {
  const [, hinten, haare] = HAARE[p.frisur], [, haut, bartVorn] = BAERTE[p.bart];
  const farbe = FARBEN[p.farbe][1], koerper = KOERPER.map(d => `<path d="${d}"/>`).join('');
  const lagen = KOERPER.map((d, i) => { const f = ton(farbe, LAGEN_TON[i]); return `<path d="${d}" fill="${f}" stroke="${f}"/>`; }).join('');
  const vorn = bartVorn + haare + (p.schleife ? EXTRAS.schleife[1] : '') + (p.korken ? EXTRAS.korken[1] : '');
  const umriss = nackt(hinten + (['stoppeln', 'kurz'].includes(p.bart) ? '' : haut) + vorn) + koerper + BLATT;
  const rand = (klasse, breite) => `<g class="${klasse}" stroke-width="${breite}" stroke-linejoin="round" stroke-linecap="round">${umriss}<g class="stiel" stroke-width="${breite + 1.5}">${STIEL}</g></g>`;
  return `${rand('kontur', 3.5)}${rand('rand', 2.6)}${hinten}<g stroke-width=".8" stroke-linejoin="round">${lagen}</g>${haut}
  <g fill="#5b8a3a">${BLATT}</g><g fill="none" stroke="#5b8a3a" stroke-width="1.5" stroke-linecap="round">${STIEL}</g>${p.bart === 'vollbart' ? '' : WANGEN}
  <g fill="${TINTE}">${innen}</g>${p.brille && p.gesicht !== 'cool' ? BRILLE : ''}${vorn}${davor}${krug}`;
}
const krugMitRand = `<g class="kontur" stroke-width="3.5" stroke-linejoin="round">${nackt(EXTRAS.krug[1])}</g><g class="rand" stroke-width="2.6" stroke-linejoin="round">${nackt(EXTRAS.krug[1])}</g>${EXTRAS.krug[1]}`;
const wimpernAn = p => p.wimpern && !p.brille;

// Die ruhige Dolde. Mit `zug` spielt sie zweimal eine Geste: solange tauscht bewegung.css das eigene Gesicht (.ruhe) gegen das der Geste (.tun).
function dolde(profil, zug) {
  const p = { ...START, ...profil }, [, flaechen, linien] = GESICHTER[p.gesicht], z = zug && ZUEGE[zug];
  const eigenes = strich(linien) + flaechen + (wimpernAn(p) ? wimpernStrich(WIMPERN[p.gesicht]) : '');
  const eigenerKrug = p.krug ? (zug === 'prosten' ? `<g class="ruhe">${krugMitRand}</g>` : krugMitRand) : '';
  const breite = p.krug ? 34.5 : 30;
  const farbe = HAARFARBEN[p.haar][1];
  if (!z) return `<svg class="dolde" viewBox="3 2.2 ${breite} 33.6" color="${farbe}" aria-hidden="true">${figur(p, eigenes, { krug: eigenerKrug })}</svg>`;
  return `<svg class="dolde spielt ${zug}" viewBox="3 2.2 ${breite} 33.6" color="${farbe}" aria-hidden="true"><g class="leib">${figur(p, `<g class="ruhe">${eigenes}</g><g class="tun">${z[0]}</g>`, { davor: z[1] })}</g>${eigenerKrug}${z[2]}</svg>`;
}

// ===== Kurze Gesten: Gesicht, was am Körper davor liegt, was frei daneben passiert =====
const glanz = x => `<ellipse cx="${x}" cy="19.4" rx="1.75" ry="2.05"/><g fill="#fff"><circle cx="${x - .55}" cy="18.6" r=".62"/><circle cx="${x + .55}" cy="20.2" r=".3" opacity=".8"/></g>`;
const AUGEN_ZU = strich('M13.6 19.9Q15 18.2 16.4 19.9M19.6 19.9Q21 18.2 22.4 19.9');
const herzauge = (x, seite) => `<path class="${seite}" d="M${x} 22.3C${x - 2.9} 20 ${x - 2.9} 17.4 ${x - 1.4} 17.2C${x - .6} 17.1 ${x} 17.9 ${x} 18.4C${x} 17.9 ${x + .6} 17.1 ${x + 1.4} 17.2C${x + 2.9} 17.4 ${x + 2.9} 20 ${x} 22.3Z" fill="#d94f63"/>`;
const MUND_AUF = '<path d="M14.2 22.8Q18 24 21.8 22.8Q21.2 27.8 18 27.8Q14.8 27.8 14.2 22.8Z"/><path d="M15.9 26.6Q18 24.9 20.1 26.6Q19.3 27.8 18 27.8Q16.7 27.8 15.9 26.6Z" fill="#e2788c"/>';
const HERZCHEN = 'M18 27.4C15 25 13.9 23.6 14.6 22.2C15.3 20.9 17.2 21.1 18 22.7C18.8 21.1 20.7 20.9 21.4 22.2C22.1 23.6 21 25 18 27.4Z';
const ZUEGE = {
  prosten: [AUGEN_ZU + MUND_AUF, '', `<g class="tun"><g class="prostkrug">${krugMitRand}</g></g><g class="klirr" stroke="#e59a3a" stroke-width="1.1" stroke-linecap="round"><path d="M34.5 10.5L35.6 7.8M37.4 13L40 11.8M30.6 10.6L29.8 8"/></g>`],
  schaum: [AUGEN_ZU + strich('M14.6 23Q18 26.4 21.4 23'), `<g class="schaumweg">${BAERTE.schaumbart[2]}</g><g class="tun"><path class="zunge" d="M16.3 24.6H19.7V26.3A1.7 1.9 0 0 1 16.3 26.3Z" fill="#e2788c"/></g>`, ''],
  kuss: [`${AUGEN_ZU}<path class="lippen" d="M18 23.7C18.9 22.7 20.9 23.1 20.7 24.8C20.5 26.3 19 27.2 18 27.4C17 27.2 15.5 26.3 15.3 24.8C15.1 23.1 17.1 22.7 18 23.7Z" fill="#d94f63"/>${strich('M16.6 25.1Q18 25.7 19.4 25.1', .6)}`, '',
    `<path class="fliegt" d="${HERZCHEN}" fill="#ee6b7e"/><path class="fliegt nach" d="${HERZCHEN}" fill="#f5a3ae"/>`],
  zwinkern: [glanz(15) + strich('M19.5 20Q21 18.3 22.5 20M14.6 23.2Q18.8 27.4 21.8 22.6'), '', '<path class="funkeln" d="M28.5 9.6Q29 13.5 32.9 14Q29 14.5 28.5 18.4Q28 14.5 24.1 14Q28 13.5 28.5 9.6Z" fill="#e59a3a"/>'],
  verliebt: [herzauge(15, 'links') + herzauge(21, 'rechts') + MUND_AUF, '', ''],
  huepfen: [AUGEN_ZU + MUND_AUF, '', '']
};

// ===== Warteszenen, in Schleife =====
const blicke = w => `<g class="augen">${[15, 21].map(x => `<circle cx="${x}" cy="19.3" r="2.45" fill="#f6f4ea"/>`).join('')}<g class="blick">${[15, 21].map(x => `<circle cx="${x}" cy="19.3" r="1.4"/><circle cx="${x - .45}" cy="18.8" r=".48" fill="#fff"/>`).join('')}</g>${w ? wimpernStrich(WIMPERN.erstaunt) : ''}</g>`;
const ZUTATEN = [ // je in einem Feld von 9 x 9: Hopfen, Malz, Wasser
  '<path d="M4.500 1.400C7.200 1.200 8 3.200 7.400 5C6.800 6.900 5.600 8.200 4.500 8.700C3.400 8.200 2.200 6.900 1.600 5C1 3.200 1.800 1.200 4.500 1.400Z" fill="#8bab4b"/><path d="M2.300 4Q3.400 5.200 4.500 4Q5.600 5.200 6.700 4M3.200 6.200Q4.500 7.200 5.800 6.200M4.500 1.600V.4" fill="none" stroke="#5b8a3a" stroke-width=".8" stroke-linecap="round"/>',
  '<ellipse cx="4.500" cy="4.500" rx="2" ry="3.900" transform="rotate(35 4.500 4.500)" fill="#d9a441"/><path d="M6.200 2.100L2.900 6.800" stroke="#a87425" stroke-width=".8" stroke-linecap="round"/>',
  '<path d="M4.500 .7C6.200 3 7.200 4.500 7.200 5.900A2.700 2.700 0 0 1 1.800 5.900C1.800 4.500 2.800 3 4.500 .7Z" fill="#7fb6d6"/><path d="M3.200 5.800Q3.300 6.900 4.300 7.200" fill="none" stroke="#fff" stroke-width=".7" stroke-linecap="round"/>'];
const dreimal = (klasse, x, y, g) => ZUTATEN.map((z, i) => `<g class="${klasse} n${i + 1}"><g transform="translate(${x} ${y}) scale(${g / 9})">${z}</g></g>`).join('');
const augenZu = w => AUGEN_ZU + (w ? wimpernStrich(WIMPERN.kuss) : '');
// Flasche mit der Öffnung bei 0/0, der Bauch zeigt nach unten
const FLASCHE = '<path d="M-1.300 0H1.300V4.500C1.300 6.500 3.300 7 3.300 9.500V19.500Q3.300 21 1.800 21H-1.800Q-3.300 21-3.300 19.500V9.500C-3.300 7-1.300 6.500-1.300 4.500Z" fill="#7a4a22"/><path d="M-3.300 11.500H3.300V17H-3.300Z" fill="#f4e3c7"/><path transform="translate(-19.046 11.862) scale(0.0475)" d="M404.488 0.785156C405.407 0.785163 406.121 1.97269 406.121 4.78516V22.7852C406.121 23.4298 406.242 24.0414 406.416 24.6016C413.313 26.8205 418.375 33.357 418.375 41.0615V97.4043C418.375 98.744 417.333 99.7861 415.993 99.7861H411.229C409.89 99.7859 408.848 98.7439 408.848 97.4043V76.9785H393.516V97.4043C393.516 98.7439 392.473 99.786 391.134 99.7861H386.37C385.179 99.7861 383.988 98.744 383.988 97.4043V41.0615C383.988 33.4345 388.949 26.9521 395.816 24.6699C395.995 24.0912 396.121 23.4563 396.121 22.7852V4.78516C396.121 1.97268 396.938 0.785156 397.754 0.785156H404.488ZM401.256 33.3203C396.939 33.3205 393.516 36.7447 393.516 41.0615V67.4521H408.848V41.0615C408.848 36.7446 405.424 33.3203 401.256 33.3203Z" fill="#a3402a"/>';
const BRAUEN = '<g class="brauen">' + strich('M13.5 15.8Q14.9 14.8 16.3 15.6', .8) + strich('M19.7 15.6Q21.1 14.8 22.5 15.8', .8) + '</g>';
const WARTEN = { // Gesicht, was davor oder daneben passiert, Dauer einer Runde in ms, was darunter steht
  umschauen: [w => blicke(w) + BRAUEN + strich('M15 23.8Q18 26.6 21 23.8'), '', 4400, 'Was gibt es denn Feines?'],
  denken: [w => blicke(w) + BRAUEN + `<g class="grummel">${strich('M16 25.2Q17.4 24.2 18.5 24.9T20.6 24.5')}</g>`,
    `<g class="wolke"><circle class="punkt p1" cx="28.4" cy="12.6" r="1"/><circle class="punkt p2" cx="30" cy="9.4" r="1.6"/><g class="punkt p3"><path d="M28.6 6.6A3.7 3.7 0 0 1 28.4-.2A4.4 4.4 0 0 1 35.6-2.8A4.2 4.2 0 0 1 40 3A3.7 3.7 0 0 1 36.6 7.4A5 5 0 0 1 28.6 6.6Z"/>${dreimal('einfall', 29.3, -2.2, 9)}</g></g>`, 4800, 'Was kommt da alles rein?'],
  ruehren: [w => blicke(w) + BRAUEN + strich('M15.2 23.6Q18 25.9 20.8 23.6'),
    `${dreimal('rein', 1.5, 19, 9)}<g class="loeffel"><path d="M30.5 16.5L22.5 31" stroke="#eef1ec" stroke-width="3.4" stroke-linecap="round"/><path d="M30.5 16.5L22.5 31" stroke="#c08a5c" stroke-width="1.8" stroke-linecap="round"/></g>
    <g stroke="#eef1ec" stroke-width="2.2" stroke-linejoin="round" fill="#eef1ec"><path d="M5 31.2H31M7.5 29H28.5V34.5Q28.5 38.5 24.5 38.5H11.5Q7.5 38.5 7.5 34.5Z"/></g><path d="M5 31.7H31" stroke="#6e3a1c" stroke-width="1.9" stroke-linecap="round"/><path d="M7.5 29.5H28.5V34.5Q28.5 38.5 24.5 38.5H11.5Q7.5 38.5 7.5 34.5Z" fill="#c97b45"/><path d="M24.5 29.5H28.5V34.5Q28.5 38.5 24.5 38.5H20Q24.5 37.5 24.5 33Z" fill="#a85f2f"/><rect x="6.6" y="28.2" width="22.8" height="2.3" rx="1.15" fill="#e3a06c"/>
    <g fill="none" class="zeichen" stroke-width="1.1" stroke-linecap="round"><path class="dunst" d="M32.5 27Q31 25 32.5 23T32.5 19"/><path class="dunst spaet" d="M35.5 28Q34 26 35.5 24T35.5 20"/></g>`, 4800, 'Alles in den Sudkessel …'],
  schreiben: [w => blicke(w) + BRAUEN + `<path class="zungenspitze" d="M18.6 24.9H21V26A1.2 1.3 0 0 1 18.6 26Z" fill="#e2788c"/>` + strich('M15.4 24.3Q18 25.7 21 24.2'),
    `<g transform="rotate(-4 18 34)"><rect x="8.5" y="28" width="19" height="11.5" rx="1.6" fill="#f6f4ea" stroke="#cdd6cf" stroke-width=".5"/><path d="M8.5 29.6A1.6 1.6 0 0 1 10.1 28H25.9A1.6 1.6 0 0 1 27.5 29.6V30H8.5Z" fill="#e59a3a"/><g fill="none" stroke="#6c675c" stroke-width=".8" stroke-linecap="round"><path class="zeile z1" pathLength="10" d="M11 32.3q1-1 2 0t2 0t2 0t2 0t2 0t2 0"/><path class="zeile z2" pathLength="10" d="M11 34.7q1-1 2 0t2 0t2 0t2 0"/><path class="zeile z3" pathLength="10" d="M11 37.1q1-1 2 0t2 0t2 0t2 0t2 0"/></g>
    <g class="stift"><path d="M11 32.3L12 29.6L18.6 23L20.5 24.9L13.8 31.4Z" fill="#f0c44c" stroke="#eef1ec" stroke-width=".7" stroke-linejoin="round"/><path d="M11 32.3L12 29.6L13.8 31.4Z" fill="#1f1a14"/><path d="M17.5 24.1L18.6 23L20.5 24.9L19.4 26Z" fill="#e58c9c"/></g></g>`, 4800, 'Moment, ich notiere …'],
  einnicken: [w => `<g class="schlaf">${strich('M13.4 19.5Q15 21 16.6 19.5M19.4 19.5Q21 21 22.6 19.5')}${w ? wimpernStrich(WIMPERN.satt) : ''}<ellipse class="atem" cx="18" cy="24.7" rx="1.2" ry="1.3"/></g><g class="wach">${blicke(w)}${BRAUEN}<ellipse cx="18" cy="25" rx="1.7" ry="2"/></g>`,
    '<g fill="none" class="zeichen" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.3"><path class="zzz" d="M27.5 11.5H31L27.5 15.5H31"/><path class="zzz s2" d="M27.5 11.5H31L27.5 15.5H31"/><path class="zzz s3" d="M27.5 11.5H31L27.5 15.5H31"/></g>', 6000, 'Dauert noch ein bisschen …'],
  einschenken: [w => blicke(w) + BRAUEN + '<ellipse cx="18.400" cy="24.700" rx="1.300" ry="1.500"/>',
    `<g class="flasche"><g transform="translate(34 12) rotate(-158)">${FLASCHE}</g></g><path class="strahl" d="M34 12V34" stroke="#eab04a" stroke-width="1.300"/>
    <path d="M29.500 22.500H38.500L38 37H30Z" class="glas"/><path class="bier" d="M30.300 24.500H37.700L37.300 36H30.700Z" fill="#eab04a"/>
    <path class="krone" d="M30 25.200C28.800 24 29.700 22 31.400 22.300C32 20.800 34.200 20.700 34.900 21.900C36.300 21 38.200 21.900 38 23.300C39.100 24 38.900 25.400 37.900 25.500C35.500 25.900 32 25.900 30 25.200Z" fill="#fff6df"/>`, 5200, 'Langsam einschenken …'],
  fertig: [w => `<g class="vorher">${blicke(w)}${strich('M16.5 24.8H19.5')}</g><g class="nachher">${augenZu(w)}${MUND_AUF}</g>`,
    `<g transform="translate(33 14.500)">${FLASCHE}</g><g class="spritz" fill="#fff6df"><circle cx="33" cy="13" r="1.900"/><circle cx="31" cy="10.800" r="1.200"/><circle cx="35.200" cy="10.400" r="1.300"/><circle cx="33.200" cy="8.600" r="1"/><circle cx="29.800" cy="8" r=".6"/><circle cx="36.600" cy="7.400" r=".6"/></g>
    <g class="korken"><path d="M30.900 12.200Q31 11 32 11H34Q35 11 35.100 12.200L35.500 14.500L34.700 14L33.900 14.700L33 14.100L32.100 14.700L31.300 14L30.500 14.500Z" fill="#b8690f"/><path d="M31.900 12.200H34.100" stroke="#e9a550" stroke-width=".6" stroke-linecap="round"/></g>`, 2400, 'Fertig!']
};
// Krug und Sonnenbrille legt die Dolde beim Warten ab
function warteDolde(profil, szene) {
  const p = { ...START, ...profil, gesicht: 'froh' }, [gesicht, drumherum] = WARTEN[szene];
  return `<svg class="dolde wartet ${szene}" viewBox="-5 -6 46 46" color="${HAARFARBEN[p.haar][1]}" aria-hidden="true"><g class="rumpf">${figur(p, gesicht(wimpernAn(p)))}</g>${drumherum}</svg>`;
}

// ===== Profil prüfen =====
// Profile kommen aus der Datenbank von anderen Leuten: nur bekannte Werte übernehmen, für alles andere gilt der Startwert.
const LISTEN = { farbe: FARBEN, haar: HAARFARBEN, gesicht: GESICHTER, frisur: HAARE, bart: BAERTE };
function sauber(roh) {
  const p = { ...START };
  for (const k in START) if (roh && typeof roh[k] === typeof START[k] && (!LISTEN[k] || Object.hasOwn(LISTEN[k], roh[k]))) p[k] = roh[k];
  return p;
}
const eins = l => l[Math.floor(Math.random() * l.length)];
function wuerfeln() {
  const p = { ...START, farbe: eins([...FARBEN.keys()]), haar: eins([...HAARFARBEN.keys()]), gesicht: eins(Object.keys(GESICHTER)), frisur: eins(Object.keys(HAARE)),
    bart: Math.random() < .5 ? 'ohne' : eins(Object.keys(BAERTE)), wimpern: Math.random() < .3 };
  const extra = eins(['', '', ...Object.keys(EXTRAS)]); if (extra) p[extra] = true;
  return p;
}

// Standard für alle, die (noch) keine gebaut haben: nur die Dolde, ohne Haare und Extras (Niels, 02.01.2027). Der Grünton ergibt
// sich aus dem Namen und ist deshalb für jeden immer derselbe.
function ausName(name) {
  let h = 2166136261;
  for (const c of String(name || '').trim().toLowerCase()) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  return { ...START, farbe: ((h ^ h >>> 15) >>> 0) % FARBEN.length };
}

// ===== Gemerkte Dolde =====
// {token, name, profil} auf diesem Gerät. Nur eine Abkürzung: Safari löscht den Speicher nach längerer Pause, dann hilft der Name.
const LAGER = 'kb_dolde';
function gemerkt() { try { const g = JSON.parse(KB.lsGet(LAGER)); return g && g.token ? { ...g, profil: sauber(g.profil) } : null; } catch (_) { return null; } }
function merken(g) { KB.lsSet(LAGER, g ? JSON.stringify({ token: g.token, name: g.name, profil: g.profil }) : null); }

// ===== Auswahl: Bild, Reiter und was es gibt =====
// Zeichnet in drei Elemente ({bild, reiter, mitte}). aendern(profil) läuft nach jeder Wahl. punkte: Farbe als Farbpunkte statt als Dolden.
const REITER = { farbe: 'Farbe', gesicht: 'Gesicht', haare: 'Haare', bart: 'Bart', extras: 'Extras' };
function auswahl(orte, profil, { aendern, punkte } = {}) {
  let p = sauber(profil), reiter = 'farbe';
  const taste = (art, wert, an, inhalt, name) => `<button type="button" data-${art}="${wert}" aria-pressed="${an}"${name ? ` aria-label="${name}"` : ''}>${inhalt}</button>`;
  const kachel = (art, wert, an, aendern, name) => taste(art, wert, an, dolde({ ...p, krug: false, ...aendern }) + `<span>${name}</span>`);
  const wahl = feld => `<div class="db-auswahl">${Object.entries(LISTEN[feld]).map(([k, [name]]) => kachel(feld, k, String(p[feld]) === k, { [feld]: feld === 'farbe' ? +k : k }, name)).join('')}</div>`;
  const punktreihe = (feld, liste, vor, klasse = '') => `<div class="db-farben${klasse}">${liste.map(([name, f], n) => taste(feld, n, p[feld] === n, `<i style="background:${f}"></i>`, vor + name)).join('')}</div>`;
  const haarfarbe = ohne => ohne ? '' : punktreihe('haar', HAARFARBEN, 'Haarfarbe ');
  const INHALT = {
    farbe: () => punkte ? punktreihe('farbe', FARBEN, '', ' gross') : wahl('farbe'),
    gesicht: () => wahl('gesicht') + `<div class="db-farben">${taste('schalter', 'wimpern', p.wimpern, 'Wimpern')}</div>`,
    haare: () => haarfarbe(['ohne', 'schaum'].includes(p.frisur)) + wahl('frisur'),
    bart: () => haarfarbe(['ohne', 'stoppeln', 'schaumbart'].includes(p.bart)) + wahl('bart'),
    extras: () => `<div class="db-auswahl">${Object.entries(EXTRAS).map(([k, [name]]) => kachel('schalter', k, p[k], { [k]: true }, name)).join('')}</div>`
  };
  const zeigen = zug => {
    orte.bild.innerHTML = dolde(p, zug);
    orte.reiter.innerHTML = Object.entries(REITER).map(([k, n]) => taste('reiter', k, reiter === k, n)).join('');
    orte.mitte.innerHTML = INHALT[reiter]();
  };
  const klick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const [[k, v]] = Object.entries(b.dataset);
    if (k === 'reiter') reiter = v; else if (k === 'schalter') p[v] = !p[v]; else p[k] = k === 'farbe' || k === 'haar' ? +v : v;
    zeigen();
    (k === 'reiter' ? orte.reiter : orte.mitte).querySelector(`[data-${k}="${v}"]`)?.focus({ preventScroll: true });
    if (k !== 'reiter' && aendern) aendern({ ...p });
  };
  orte.reiter.onclick = klick; orte.mitte.onclick = klick;
  zeigen();
  return { profil: () => ({ ...p }), wuerfeln: () => { p = wuerfeln(); zeigen('huepfen'); } };
}

// ===== Baukasten im Seitenblatt =====
// Dolde und „Neu würfeln“ stehen nebeneinander, damit auch auf kleinen Handys mehrere Reihen Auswahl zu sehen sind.
// speichern(profil) liefert eine Fehlermeldung oder nichts; danach schließt sich das Blatt.
function baukasten({ titel = 'Dein Avatar', profil, knopf = 'Speichern', speichern, zu }) {
  KB.sheet(titel, `<div class="db"><div class="db-kopf"><div class="db-bild" id="dbBild"></div><button type="button" class="btn" id="dbWuerfeln">Neu würfeln</button><div class="db-reiter" id="dbReiter"></div></div><div id="dbMitte"></div></div>`,
    `<span class="err" id="dbErr"></span><button type="button" class="btn primary" id="dbOk">${KB.esc(knopf)}</button>`, { onClose: zu });
  const $ = KB.$, w = auswahl({ bild: $('#dbBild'), reiter: $('#dbReiter'), mitte: $('#dbMitte') }, profil);
  $('#dbWuerfeln').onclick = w.wuerfeln;
  $('#dbOk').onclick = async () => {
    const ok = $('#dbOk'); ok.disabled = true;
    const fehler = await speichern(w.profil());
    if (!ok.isConnected) return;
    if (fehler) { ok.disabled = false; $('#dbErr').textContent = fehler; } else KB.closeSheet(true);
  };
}

// ===== Direkt nach dem Beitreten (Verkostung, Nasenspiel) =====
// Konto oder Handy kennen den Avatar schon: er ist ohne Nachfrage da. Sonst „Bist du das?“ oder ein gewürfelter: Niemand muss bauen.
// setzen({p_profil | p_dolde | p_schluessel}) und suchen() sind die Datenbank-Aufrufe des Bereichs (setzen liefert eine Fehlermeldung
// oder nichts), geaendert() zeichnet die Seite neu, gruss(wieder) begrüßt ohne Auswahl, zu() läuft nach der Willkommenskarte.
const gleicherName = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
async function mitbringen(o) {
  const { name, setzen, suchen, gruss } = o, p = KB.state.profile, bekannt = gemerkt();
  if (KB.isBM() && p.dolde_id && KB.rufname(p.name) === KB.rufname(name)) {
    const { data } = await KB.sb.rpc('konto_dolde');
    if (data && data.eigene && !await setzen({ p_schluessel: data.eigene.token })) { gruss(true); return; }
  }
  if (bekannt && gleicherName(bekannt.name, name)) { await setzen({ p_schluessel: bekannt.token, p_profil: bekannt.profil }); gruss(true); return; }
  const { data, error } = await suchen();
  if (error) { gruss(); return; }
  if (data && data.length) bistDuDas(data, o); else if (await setzen({ p_profil: wuerfeln() })) gruss(); else willkommenskarte(o);
}
function bistDuDas(liste, o) {
  let gewaehlt = false, neu = false; const $ = KB.$, esc = KB.esc;
  KB.sheet('Bist du das?', `<p class="hint">Tippe deinen Avatar an, dann ist er wieder dabei.</p><div class="dolden-wahl">${liste.map(d =>
    `<button type="button" data-dolde="${esc(d.id)}"${d.besetzt ? ' disabled' : ''}>${dolde(sauber(d.profil))}<b>${esc(d.name)}</b>${d.besetzt ? '<small>ist schon dabei</small>' : ''}</button>`).join('')}</div><span class="err" id="dwErr"></span>`,
    '<button type="button" class="btn" id="dwNeu">Nein, ich bin neu</button>', { onClose: () => neu ? willkommenskarte(o) : o.gruss(gewaehlt) });
  $('#dwNeu').onclick = async () => {
    $('#dwNeu').disabled = true;
    const fehler = await o.setzen({ p_profil: wuerfeln() });
    if (fehler) { if ($('#dwNeu')) { $('#dwNeu').disabled = false; $('#dwErr').textContent = fehler; } return; }
    neu = true; KB.closeSheet(true); o.geaendert();
  };
  $('#sheetBody').querySelectorAll('[data-dolde]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    const fehler = await o.setzen({ p_dolde: b.dataset.dolde });
    if (fehler) { if (b.isConnected) $('#dwErr').textContent = fehler; return; }
    gewaehlt = true; KB.closeSheet(true); o.geaendert();
  });
}
// Frisch gewürfelt (seit 02.01.2027): Die Karte von unten zeigt den neuen Avatar einmal groß und erklärt, was man damit machen kann.
// Neu würfeln geht nur hier, sonst könnte ein Tipp später einen selbst gestalteten überschreiben. Sie bleibt bis „Passt“.
const WK_ZEICHEN = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const WUERFEL = WK_ZEICHEN('<rect x="4" y="4" width="16" height="16" rx="3.500"/><g fill="currentColor" stroke="none"><circle cx="8.500" cy="8.500" r="1.400"/><circle cx="15.500" cy="8.500" r="1.400"/><circle cx="12" cy="12" r="1.400"/><circle cx="8.500" cy="15.500" r="1.400"/><circle cx="15.500" cy="15.500" r="1.400"/></g>'),
  STIFT = WK_ZEICHEN('<path d="M4 20l1-4.500L16.500 4a2 2 0 0 1 3 0l.500.500a2 2 0 0 1 0 3L8.500 19zM14.500 6l3.500 3.500"/>');
function willkommenskarte({ name, setzen, geaendert, zu }) {
  vorstellen({ titel: `Willkommen, ${name}!`, text: 'Das ist dein Avatar. Gefällt er dir nicht? Würfle einen neuen oder gestalte ihn selbst.', passt: 'Passt, los geht’s', zu, profil: () => gemerkt().profil,
    wuerfeln: async () => { const fehler = await setzen({ p_profil: wuerfeln() }); if (!fehler) geaendert(); return fehler; },
    gestalten: () => baukasten({ profil: gemerkt().profil, zu, speichern: async p => { const fehler = await setzen({ p_profil: p }); if (!fehler) { geaendert(); KB.avatarNeu(); } return fehler; } }) });
}
// Die Karte selbst, auch beim ersten Öffnen von „Deine Seite“ (core/gast.js): dort liegt sie über dem Seitenblatt (ueber).
function vorstellen({ titel, text, passt = 'Passt', profil, wuerfeln: neu, gestalten, zu, ueber }) {
  document.querySelector('.willkommen')?.remove();
  const bild = zug => dolde({ ...sauber(profil()), krug: false }, zug), k = document.createElement('div');
  k.className = 'willkommen wk-neu' + (ueber ? ' ueber' : ''); k.setAttribute('role', 'dialog'); k.setAttribute('aria-modal', 'true'); k.setAttribute('aria-labelledby', 'wkTitel');
  document.body.appendChild(k);
  k.innerHTML = `<div class="wk-blatt">${bild('huepfen')}<h3 id="wkTitel">${KB.esc(titel)}</h3><p>${KB.esc(text)}</p>
    <div class="wk-knoepfe"><button type="button" class="btn" id="doldeWurf">${WUERFEL}Neu würfeln</button><button type="button" class="btn" id="doldeAnpassen">${STIFT}Gestalten</button></div><button type="button" class="btn primary" id="doldePasst">${KB.esc(passt)}</button></div>`;
  const weg = () => { k.classList.add('geht'); setTimeout(() => { k.remove(); if (zu) zu(); }, 300); };
  k.onclick = e => { if (e.target === k) weg(); };
  k.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); weg(); } };
  k.querySelector('#doldePasst').onclick = weg; k.querySelector('#doldePasst').focus({ preventScroll: true });
  k.querySelector('#doldeAnpassen').onclick = () => { k.remove(); gestalten(); };
  const wurf = k.querySelector('#doldeWurf');
  wurf.onclick = async () => {
    wurf.disabled = true;
    const fehler = await neu();
    wurf.disabled = false;
    if (fehler) { KB.toast(fehler); return; }
    k.querySelector('.dolde').outerHTML = bild('huepfen');
  };
}
return { dolde: (p, zug) => dolde(sauber(p), zug), warten: (p, szene) => warteDolde(sauber(p), szene), wuerfeln, ausName, gemerkt, merken, auswahl, baukasten, mitbringen, vorstellen };
})();
