/* Koldingbräu – Brau-Rechenbibliothek (ohne Bezug zu einem Bereich)
   - MMuM-JSON (maischemalzundmehr.de) lesen und schreiben – ExportVersion 2.0 (Listen) und ältere flache Felder (Malz1_Name …)
   - Rezepte umrechnen: Ausschlagwürze, Anlagenprofil (Sudhausausbeute), Alpha-Ausgleich beim Hopfen
   - Kennwerte berechnen: Stammwürze (aus Schüttung + Sudhausausbeute), IBU (Tinseth), EBC (Morey), Alkohol
   Internes Rezeptformat = Spalten der Tabelle public.rezepte:
     malze  [{name, gramm, ebc}]   hopfen [{sorte, gramm, alpha, zeit, typ}]  typ: Vorderwuerze | Kochen | Whirlpool | Stopfen
     rasten [{temperatur, zeit}]   weitere [{name, menge, einheit, zeitpunkt}]
   Nutzung im Browser: window.Brau; in Node: globalThis.Brau. */
(function (global) {
"use strict";

const HOPFEN_TYPEN = { Vorderwuerze: "Vorderwürze", Kochen: "Kochen", Whirlpool: "Whirlpool", Stopfen: "Stopfen" };

/* ---------- Zahlen und Einheiten ---------- */
const zahl = v => { if (v == null || v === "") return null; const n = typeof v === "number" ? v : parseFloat(String(v).replace(",", ".")); return isFinite(n) ? n : null; };
const runde = (v, stellen = 0) => v == null ? null : Math.round(v * 10 ** stellen) / 10 ** stellen;
function inGramm(menge, einheit) {
  const m = zahl(menge); if (m == null) return null;
  const e = String(einheit || "g").trim().toLowerCase();
  if (e === "kg") return m * 1000;
  if (e === "mg") return m / 1000;
  return m;
}
/* 4230 → "4,23 kg", 810 → "810 g" */
function fmtGramm(g) {
  if (g == null) return "–";
  if (Math.abs(g) >= 1000 || Math.round(Math.abs(g)) >= 1000) return (g / 1000).toLocaleString("de-DE", { maximumFractionDigits: 2 }) + " kg";
  if (Math.abs(g) < 10 && Math.round(g) !== g) return (Math.round(g * 10) / 10).toLocaleString("de-DE") + " g";
  return Math.round(g).toLocaleString("de-DE") + " g";
}
const fmtZahl = (v, st = 1) => v == null ? "–" : (+v).toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: st });

/* ---------- Malzfarben: Vorschläge, wenn ein Rezept keine EBC angibt (typische Werte) ---------- */
const MALZ_EBC = [
  [/röst|roast|black|schwarz|carafa/i, 1100], [/schoko|chocolate/i, 900], [/caramünch|caramunich|crystal|caramel ?1[2-9]\d/i, 120],
  [/caraaroma/i, 400], [/carared|cara ?red/i, 50], [/caraamber|amber/i, 70], [/cara ?hell/i, 25], [/carapils|carafoam|dextrin/i, 4],
  [/cara/i, 60], [/melanoidin/i, 70], [/biscuit|biskuit/i, 50], [/rauch|smoke/i, 6], [/münchner|munich/i, 20],
  [/wiener|vienna/i, 8], [/weizen|wheat/i, 4], [/roggen|rye/i, 6], [/dinkel|spelt/i, 4], [/hafer|oat/i, 3],
  [/sauer|acid/i, 5], [/pale ?ale|maris/i, 6], [/pils|lager|pilsner/i, 3.5], [/reis|rice|mais|corn/i, 2],
];
function malzEbc(name) { for (const [re, ebc] of MALZ_EBC) if (re.test(name || "")) return ebc; return null; }

/* ---------- MMuM-JSON lesen ---------- */
function hopfenTyp(t) {
  const s = String(t || "").toLowerCase();
  if (/vorder|vwh|first/.test(s)) return "Vorderwuerze";
  if (/whirl|nachisom|aroma ?steep/.test(s)) return "Whirlpool";
  if (/stopf|dry/.test(s)) return "Stopfen";
  return "Kochen";
}
function ausMMuM(j) {
  if (!j || typeof j !== "object" || Array.isArray(j)) throw new Error("Das ist keine Rezeptdatei von maischemalzundmehr.de (kein JSON-Objekt).");
  if (!j.Name && !j.Malze && !j.Malz1_Name) throw new Error("In der Datei fehlen Name und Schüttung – ist es wirklich ein MMuM-Rezept?");
  const hinweise = [];
  const r = {
    name: String(j.Name || "Unbenanntes Rezept").trim(),
    stil: j.Sorte || null, autor: j.Autor || null,
    quelle: (j.Rezeptquelle || "maischemalzundmehr.de") + (j.Datum ? " · " + j.Datum : ""),
    beschreibung: j.Kurzbeschreibung || null, anmerkung: j.Anmerkung_Autor || j.Anmerkung || null,
    ausschlag: zahl(j.Ausschlagwuerze) || null, sudhausausbeute: zahl(j.Sudhausausbeute),
    stammwuerze: zahl(j.Stammwuerze), bittere: zahl(j.Bittere), farbe: zahl(j.Farbe), alkohol: zahl(j.Alkohol),
    maischform: j.Maischform || null, hauptguss: runde(zahl(j.Hauptguss), 2), nachguss: runde(zahl(j.Nachguss), 2),
    einmaischtemperatur: zahl(j.Einmaischtemperatur), abmaischtemperatur: zahl(j.Abmaischtemperatur),
    kochzeit: zahl(j.Kochzeit_Wuerze), hefe: j.Hefe || null,
    gaertemperatur: j.Gaertemperatur != null ? String(j.Gaertemperatur) : null,
    endvergaerungsgrad: zahl(j.Endvergaerungsgrad), karbonisierung: zahl(j.Karbonisierung),
    malze: [], rasten: [], hopfen: [], weitere: [], original: j,
  };
  const nummern = prefix => Object.keys(j).map(k => (k.match(new RegExp("^" + prefix + "(\\d+)_")) || [])[1]).filter(Boolean).map(Number)
    .filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);

  // Schüttung
  if (Array.isArray(j.Malze)) j.Malze.forEach(m => r.malze.push({ name: m.Name, gramm: runde(inGramm(m.Menge, m.Einheit), 1) }));
  else nummern("Malz").forEach(n => j[`Malz${n}_Name`] && r.malze.push({ name: j[`Malz${n}_Name`], gramm: runde(inGramm(j[`Malz${n}_Menge`], j[`Malz${n}_Einheit`]), 1) }));
  r.malze.forEach(m => { const e = malzEbc(m.name); m.ebc = e; });
  if (r.malze.some(m => m.ebc == null)) hinweise.push("Für einige Malze ist keine Farbe (EBC) bekannt – bitte beim Bearbeiten ergänzen.");
  if (r.malze.length) hinweise.push("Malzfarben (EBC) stehen nicht in der MMuM-Datei; ich habe typische Werte eingesetzt.");

  // Rasten
  if (Array.isArray(j.Rasten)) j.Rasten.forEach(x => r.rasten.push({ temperatur: zahl(x.Temperatur), zeit: zahl(x.Zeit) }));
  else nummern("Rast").forEach(n => r.rasten.push({ temperatur: zahl(j[`Rast${n}_Temperatur`]), zeit: zahl(j[`Rast${n}_Zeit`]) }));

  // Hopfen: Kochen, Vorderwürze, Whirlpool, Stopfen
  if (Array.isArray(j.Hopfenkochen)) j.Hopfenkochen.forEach(h => r.hopfen.push({ sorte: h.Sorte, gramm: zahl(h.Menge), alpha: zahl(h.Alpha), zeit: zahl(h.Zeit), typ: hopfenTyp(h.Typ) }));
  else nummern("Hopfen").forEach(n => j[`Hopfen${n}_Sorte`] && r.hopfen.push({ sorte: j[`Hopfen${n}_Sorte`], gramm: zahl(j[`Hopfen${n}_Menge`]), alpha: zahl(j[`Hopfen${n}_Alpha`]), zeit: zahl(j[`Hopfen${n}_Zeit`]), typ: hopfenTyp(j[`Hopfen${n}_Typ`]) }));
  nummern("Hopfen_VWH_").forEach(n => j[`Hopfen_VWH_${n}_Sorte`] && r.hopfen.push({ sorte: j[`Hopfen_VWH_${n}_Sorte`], gramm: zahl(j[`Hopfen_VWH_${n}_Menge`]), alpha: zahl(j[`Hopfen_VWH_${n}_alpha`] ?? j[`Hopfen_VWH_${n}_Alpha`]), zeit: r.kochzeit, typ: "Vorderwuerze" }));
  if (Array.isArray(j.Stopfhopfen)) j.Stopfhopfen.forEach(h => r.hopfen.push({ sorte: h.Sorte, gramm: zahl(h.Menge), alpha: zahl(h.Alpha), zeit: null, typ: "Stopfen" }));
  else nummern("Stopfhopfen").forEach(n => j[`Stopfhopfen${n}_Sorte`] && r.hopfen.push({ sorte: j[`Stopfhopfen${n}_Sorte`], gramm: zahl(j[`Stopfhopfen${n}_Menge`]), alpha: null, zeit: null, typ: "Stopfen" }));
  r.hopfen.filter(h => h.typ === "Vorderwuerze" && h.zeit == null).forEach(h => { h.zeit = r.kochzeit; });

  // Weitere Zutaten (Gewürze, Zucker …) – Felder heißen je nach Version unterschiedlich
  Object.keys(j).filter(k => /^Weitere/i.test(k) && Array.isArray(j[k])).forEach(k => j[k].forEach(z =>
    r.weitere.push({ name: z.Name || z.Sorte, menge: zahl(z.Menge), einheit: z.Einheit || "g", zeitpunkt: z.Zeitpunkt || z.Zeit || k.replace(/^Weitere_?Zutat(en)?_?/i, "") || null })));
  nummern("WeitereZutat_Wuerze_").forEach(n => j[`WeitereZutat_Wuerze_${n}_Name`] && r.weitere.push({ name: j[`WeitereZutat_Wuerze_${n}_Name`], menge: zahl(j[`WeitereZutat_Wuerze_${n}_Menge`]), einheit: j[`WeitereZutat_Wuerze_${n}_Einheit`] || "g", zeitpunkt: "Würze" }));

  if (!r.ausschlag) hinweise.push("Die Datei enthält keine Ausschlagwürze (oder 0 Liter). Bitte angeben, für welche Menge das Rezept gilt.");
  if (!r.sudhausausbeute) hinweise.push("Keine Sudhausausbeute im Rezept – beim Umrechnen auf die eigene Anlage wird die Schüttung nur nach Menge angepasst.");
  return { rezept: r, hinweise };
}

/* ---------- MMuM-JSON schreiben (ExportVersion 2.0) ---------- */
function zuMMuM(r) {
  const kg = g => g >= 1000 ? { Menge: runde(g / 1000, 3), Einheit: "kg" } : { Menge: runde(g, 1), Einheit: "g" };
  return {
    Rezeptquelle: "kolding.de", ExportVersion: "2.0", Name: r.name, Datum: new Date().toLocaleDateString("de-DE"),
    Sorte: r.stil || "", Autor: r.autor || "Koldingbräu", Ausschlagwuerze: r.ausschlag || 0, Sudhausausbeute: r.sudhausausbeute || 0,
    Stammwuerze: r.stammwuerze || 0, Bittere: r.bittere || 0, Farbe: r.farbe || 0, Alkohol: r.alkohol || 0,
    Kurzbeschreibung: r.beschreibung || "",
    Malze: (r.malze || []).map(m => ({ Name: m.name, ...kg(+m.gramm || 0) })),
    Maischform: r.maischform || "infusion", Hauptguss: r.hauptguss || 0, Einmaischtemperatur: r.einmaischtemperatur || 0,
    Rasten: (r.rasten || []).map(x => ({ Temperatur: x.temperatur, Zeit: x.zeit })),
    Abmaischtemperatur: r.abmaischtemperatur || 0, Nachguss: r.nachguss || 0, Kochzeit_Wuerze: r.kochzeit || 0,
    Hopfenkochen: (r.hopfen || []).filter(h => h.typ !== "Stopfen").map(h => ({ Sorte: h.sorte, Menge: h.gramm, Alpha: h.alpha, Zeit: h.zeit, Typ: h.typ === "Kochen" ? "" : h.typ })),
    Stopfhopfen: (r.hopfen || []).filter(h => h.typ === "Stopfen").map(h => ({ Sorte: h.sorte, Menge: h.gramm })),
    Hefe: r.hefe || "", Gaertemperatur: r.gaertemperatur || "", Endvergaerungsgrad: r.endvergaerungsgrad || 0,
    Karbonisierung: r.karbonisierung || 0, Anmerkung_Autor: r.anmerkung || "",
  };
}

/* ---------- Umrechnen ----------
   opts: { ziel: Liter Ausschlagwürze, anlage: {sudhausausbeute} | null, alpha: {index: neuer Alphawert} }
   - Mengen wachsen linear mit der Ausschlagwürze.
   - Mit Anlagenprofil wird die Schüttung zusätzlich um (Ausbeute laut Quelle / eigene Ausbeute) angepasst,
     damit die Stammwürze auf der eigenen Anlage getroffen wird. Eigene Ausbeute = r.eigene_ausbeute
     (für dieses Rezept), sonst die des Anlagenprofils – siehe zielAusbeute().
   - Neuer Alphawert: Hopfenmenge × (alter Alpha / neuer Alpha), damit die Bittere gleich bleibt (nicht beim Stopfen). */
/* Ausbeute, mit der auf der eigenen Anlage gerechnet wird: eigener Wert des Rezepts, sonst Anlagenprofil */
function zielAusbeute(r, anlage) {
  return zahl(r && r.eigene_ausbeute) || zahl(anlage && anlage.sudhausausbeute) || null;
}
/* Tatsächlich erreichte Sudhausausbeute eines Suds (%) aus Ausschlagwürze (l), Stammwürze (°P) und Schüttung.
   malze: [{gramm}] (Sud: Feld malz). null, wenn ein Wert fehlt. */
function istAusbeute(ausschlag, stammwuerze, malze) {
  const v = zahl(ausschlag), p = zahl(stammwuerze);
  const kg = (malze || []).reduce((a, m) => a + (zahl(m && m.gramm) || 0), 0) / 1000;
  if (!v || !p || !kg) return null;
  const sha = v * p / 100 * sgAusPlato(p) / kg * 100;
  return sha > 15 && sha < 100 ? runde(sha, 1) : null;
}
/* Schnitt der Ausbeuten der letzten n Sude mit vollständigen Werten. sude: [{datum, ausschlag, stammwuerze, malz}] */
function ausbeuteSchnitt(sude, n = 5) {
  const w = (sude || []).slice().sort((a, b) => String(b.datum).localeCompare(String(a.datum)))
    .map(s => istAusbeute(s.ausschlag, s.stammwuerze, s.malz)).filter(x => x != null).slice(0, n);
  return w.length ? { wert: runde(w.reduce((a, x) => a + x, 0) / w.length, 1), anzahl: w.length } : null;
}
function umrechnen(r, opts = {}) {
  const basis = zahl(r.ausschlag);
  const ziel = zahl(opts.ziel) || basis;
  const f = basis && ziel ? ziel / basis : 1;
  const shaR = zahl(r.sudhausausbeute), shaA = opts.anlage ? zielAusbeute(r, opts.anlage) : null;
  const fs = shaR && shaA ? shaR / shaA : 1;
  const alpha = opts.alpha || {};
  const out = JSON.parse(JSON.stringify(r));
  out.ausschlag = ziel;
  out.malze = (r.malze || []).map(m => ({ ...m, gramm: runde((zahl(m.gramm) || 0) * f * fs, 0) }));
  out.hopfen = (r.hopfen || []).map((h, i) => {
    const neu = zahl(alpha[i]), alt = zahl(h.alpha);
    const ausgleich = h.typ !== "Stopfen" && neu && alt ? alt / neu : 1;
    return { ...h, alpha: neu || h.alpha, gramm: runde((zahl(h.gramm) || 0) * f * ausgleich, 1), alphaAlt: neu && neu !== alt ? alt : undefined };
  });
  out.weitere = (r.weitere || []).map(w => ({ ...w, menge: w.menge == null ? null : runde(w.menge * f, 2) }));
  out.hauptguss = r.hauptguss == null ? null : runde(r.hauptguss * f * fs, 1);   // Hauptguss hängt an der Schüttung
  out.nachguss = r.nachguss == null ? null : runde(r.nachguss * f, 1);
  // Mit Anlagenprofil: Nachguss so, dass die Gesamtwassermenge zur eigenen Verdampfung passt (Näherung:
  // Ausschlagwürze + Verdampfung während des Kochens + 1 l je kg Treber − Hauptguss)
  const verd = opts.anlage ? zahl(opts.anlage.verdampfung) : null, koch = zahl(r.kochzeit);
  if (verd != null && koch && out.hauptguss != null) {
    const kg = out.malze.reduce((a, m) => a + (m.gramm || 0), 0) / 1000;
    out.nachguss = Math.max(0, runde(ziel + verd * koch / 60 + kg * 1.0 - out.hauptguss, 1));
  }
  if (shaA && shaR) out.sudhausausbeute = shaA;
  out._faktor = { menge: f, schuettung: f * fs, anlage: shaR && shaA ? true : false };
  return out;
}

/* ---------- Kennwerte ---------- */
const sgAusPlato = p => 1 + p / (258.6 - (p / 258.2) * 227.1);
const platoAusSg = sg => -616.868 + 1111.14 * sg - 630.272 * sg * sg + 135.997 * sg * sg * sg;
/* Stammwürze in °P aus Schüttung, Ausschlagwürze und Sudhausausbeute:
   SHA = Würze(l) × °P/100 × Dichte / Schüttung(kg) × 100  →  °P × Dichte = SHA × Schüttung / Würze */
function stammwuerze(r, sha) {
  const kg = (r.malze || []).reduce((a, m) => a + (zahl(m.gramm) || 0), 0) / 1000;
  const v = zahl(r.ausschlag), s = zahl(sha ?? r.sudhausausbeute);
  if (!kg || !v || !s) return null;
  const e = s * kg / v;                     // °P × Dichte
  let p = e; for (let i = 0; i < 20; i++) p = e / sgAusPlato(p);
  return p;
}
/* IBU nach Tinseth – wie bei MMuM mit Nachisomerisierung: gekochter Hopfen bekommt 10 min zusätzlich (Ausschlagen/Abkühlen),
   Vorderwürze +10 %, Whirlpool wie 0,5 min Kochzeit (Näherung), Stopfhopfen zählt nicht. */
const NACHISO = 10;
function ibu(r, plato) {
  const v = zahl(r.ausschlag); if (!v) return null;
  const sg = sgAusPlato(plato ?? zahl(r.stammwuerze) ?? 12);
  const bigness = 1.65 * Math.pow(0.000125, sg - 1);
  let summe = 0;
  (r.hopfen || []).forEach(h => {
    const g = zahl(h.gramm), a = zahl(h.alpha); if (!g || !a || h.typ === "Stopfen") return;
    const t = h.typ === "Whirlpool" ? 0.5 : ((zahl(h.zeit) ?? (h.typ === "Vorderwuerze" ? zahl(r.kochzeit) : 0)) || 0) + NACHISO;
    const util = bigness * (1 - Math.exp(-0.04 * t)) / 4.15 * (h.typ === "Vorderwuerze" ? 1.1 : 1);
    summe += util * (a / 100) * g * 1000 / v;
  });
  return summe;
}
/* Farbe in EBC – Faustformel der deutschen Hobbybrauer-Programme: Σ(Malz kg × EBC) × 8 / Liter Würze.
   Passt gut für helle bis bernsteinfarbene Biere; bei sehr dunklen Bieren (über ~60 EBC) wird nach Morey gerechnet. */
function ebc(r) {
  const v = zahl(r.ausschlag); if (!v || !(r.malze || []).length) return null;
  let summe = 0, mcu = 0, bekannt = 0;
  (r.malze || []).forEach(m => {
    const e = zahl(m.ebc) ?? malzEbc(m.name); if (e == null) return;
    const kg = (zahl(m.gramm) || 0) / 1000; bekannt++;
    summe += kg * e;
    mcu += kg * 2.20462 * ((e / 1.97 + 0.76) / 1.3546) / (v * 0.264172);
  });
  if (!bekannt) return null;
  const linear = summe * 8 / v;
  if (linear <= 60) return linear;
  // Über 60 EBC gilt Morey, aber nie weniger als 60: Morey liegt bei dunklem Malz weit unter der Linearformel, ein reiner
  // Wechsel der Formel ließe die Farbe bei MEHR Röstmalz plötzlich sinken (z. B. 58 → 29 EBC). So bleibt sie stetig und monoton.
  return Math.max(60, 1.4922 * Math.pow(mcu, 0.6859) * 1.97);
}
function alkohol(plato, evg) {
  if (plato == null || evg == null) return null;
  const og = sgAusPlato(plato), fg = sgAusPlato(plato * (1 - evg / 100));
  return (og - fg) * 131.25;
}
/* Alkohol direkt aus zwei gemessenen Werten (Stammwürze/Restextrakt in °Plato) statt aus einem angenommenen
   Endvergärungsgrad – genauer als alkohol(plato, evg) oben, sobald ein echter Restextrakt vorliegt (z. B. im
   Braugang-Assistenten). Formel wie oben (Balling-Näherung), nur mit beiden Seiten als Messwert statt einer
   Schätzung. */
function alkoholAusMessung(stammwuerzePlato, restextraktPlato) {
  if (stammwuerzePlato == null || restextraktPlato == null) return null;
  const og = sgAusPlato(stammwuerzePlato), fg = sgAusPlato(restextraktPlato);
  const a = (og - fg) * 131.25;
  return a < 0 ? null : a; // Restextrakt über Stammwürze (Tippfehler, halbe Eingabe): kein Alkoholwert statt eines negativen
}
/* Alkohol aus zwei Refraktometer-Werten (°Brix), statt aus Spindel-Werten (°Plato) wie alkoholAusMessung oben.
   Braucht eine eigene Formel, weil Alkohol selbst den Lichtbrechungsindex verfälscht: ein Refraktometer liest
   nach der Gärung zu niedrig, wenn man den Endwert naiv wie einen Plato-Wert behandelt. Die Vorgärwürze (ogBrix,
   vor jeder Gärung) braucht dafür keine Korrektur – erst der Endwert (fgBrixUnkorrigiert) wird mit der
   verbreiteten "Sean-Terrill"-Korrekturformel (Linearversion) auf die tatsächliche Dichte umgerechnet. Wie beim
   Wasserhärte-Rechner: eine anerkannte Näherungsformel, keine Laborgenauigkeit, Ergebnis nur zur Orientierung. */
function alkoholAusRefraktometer(ogBrix, fgBrixUnkorrigiert) {
  if (ogBrix == null || fgBrixUnkorrigiert == null) return null;
  const ogSg = sgAusPlato(ogBrix);
  const fgSgKorrigiert = 1.0 - 0.00085683 * ogBrix + 0.0034941 * fgBrixUnkorrigiert;
  const a = (ogSg - fgSgKorrigiert) * 131.25;
  return a < 0 ? null : a;
}
/* Gärstand für den EVG-Indikator im Assistenten (Schritt „Gärung“): ist das Bier grundsätzlich bereit zum Abfüllen?
   Faustregeln (mit dem Braumeister abgestimmt, 07.12.2026):
   - stabil: mindestens 2 Messungen, die letzte und eine mindestens GAER_STABIL_TAGE Tage ältere liegen samt allen
     Messungen dazwischen höchstens GAER_STABIL_PLATO °P auseinander;
   - im Ziel: der letzte Wert liegt höchstens GAER_ZIEL_PLATO °P über dem erwarteten Restextrakt
     (Stammwürze × (1 − Rezept-EVG)); darunter ist auch gut (Hefe hat mehr geschafft als im Rezept).
   Gerechnet wird mit dem scheinbaren EVG ((Stammwürze − Messwert) ÷ Stammwürze), so wie Spindel und Rezept-EVG ihn meinen.
   Refraktometer-Werte nach Gärbeginn werden über die Sean-Terrill-Korrektur (wie alkoholAusRefraktometer) in °P
   umgerechnet – ungenauer als die Spindel, daher markiert (ausBrix). Ohne Stammwürze gibt es keinen EVG.
   messungen: [{datum:"JJJJ-MM-TT", plato, refraktometer}] – Reihenfolge egal. Ergebnis status:
   "keine" | "gaert" | "fast" | "bereit" | "steckt" | "stabil" (stabil, aber ohne Rezept-EVG kein Ziel). */
const GAER_STABIL_TAGE = 2, GAER_STABIL_PLATO = 0.2, GAER_ZIEL_PLATO = 0.5;
function tageZwischen(a, b) {
  const t = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) : null; };
  const x = t(a), y = t(b);
  return x == null || y == null ? null : Math.round((y - x) / 864e5);
}
function gaerStand({ stammwuerze, ogBrix, evgZiel, messungen }) {
  const sw = zahl(stammwuerze), og = zahl(ogBrix) ?? sw, ziel = zahl(evgZiel);
  const punkte = (messungen || []).map(m => {
    let plato = zahl(m.plato), ausBrix = false;
    if (plato == null && zahl(m.refraktometer) != null && og != null) {
      plato = platoAusSg(1.0 - 0.00085683 * og + 0.0034941 * zahl(m.refraktometer)); ausBrix = true;
    }
    return plato == null || !m.datum ? null : { datum: m.datum, plato, ausBrix, evg: sw ? (sw - plato) / sw * 100 : null };
  }).filter(Boolean).sort((a, b) => a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0);
  const erwartet = sw != null && ziel != null ? sw * (1 - ziel / 100) : null;
  const letzte = punkte[punkte.length - 1] || null;
  const res = { punkte, stammwuerze: sw, evgZiel: ziel, erwartet, letzte, evg: letzte?.evg ?? null, stabil: false, stabilTage: null, imZiel: null };
  if (!letzte || sw == null) return { ...res, status: "keine" };
  // jüngste Messung, die mindestens GAER_STABIL_TAGE vor der letzten liegt; alles ab dort muss eng beisammen liegen
  let ab = -1;
  for (let i = punkte.length - 2; i >= 0; i--) if (tageZwischen(punkte[i].datum, letzte.datum) >= GAER_STABIL_TAGE) { ab = i; break; }
  if (ab >= 0) {
    const werte = punkte.slice(ab).map(p => p.plato);
    res.stabil = Math.max(...werte) - Math.min(...werte) <= GAER_STABIL_PLATO + 1e-9;
    res.stabilTage = tageZwischen(punkte[ab].datum, letzte.datum);
  }
  if (erwartet == null) return { ...res, status: res.stabil ? "stabil" : "gaert" };
  res.imZiel = letzte.plato <= erwartet + GAER_ZIEL_PLATO + 1e-9;
  return { ...res, status: res.stabil ? (res.imZiel ? "bereit" : "steckt") : (res.imZiel ? "fast" : "gaert") };
}
/* Speise-Zucker für die Flaschen-/Fassgärung: wie viel Haushaltszucker (Saccharose) je LITER Bier nötig ist, um
   von der schon im Bier gelösten Restkohlensäure (Rest, g/l – abhängig von der Gärtemperatur, ohne eigenen
   Messwert als Richtwert für ca. 18–20 °C Gärtemperatur angenommen) auf die gewünschte Karbonisierung (Ziel,
   g/l) zu kommen. Bewusst eine Dosierung pro Liter statt einer Gesamtmenge für die ganze Biermenge – braucht
   dafür auch keine Biermenge als Eingabe, nur Ziel und (angenommene/gemessene) Restkohlensäure.
   Faktor 1,9 g Zucker je zusätzlich benötigtem Gramm CO2: aus dem in der Homebrewing-Szene verbreiteten Wert
   "~3,7 g Haushaltszucker je Liter und Volumen CO2" (mehrere unabhängige Rechner bestätigen 3,6–3,8), umgerechnet
   über 1 Volumen CO2 ≈ 1,96 g/l. Ergebnis passt zur bekannten Faustregel "rund 7 g Zucker je Liter Bier für eine
   normale Karbonisierung" – trotzdem nur eine Näherung, keine Laborgenauigkeit, abhängig von der tatsächlichen
   Gärtemperatur.
   Hängt NICHT von Stammwürze/Restextrakt ab (geprüft, siehe PR-Beschreibung bzw. Projektnotizen): die
   Restkohlensäure ist rein temperaturabhängig (gelöstes CO2 aus der Gärung), nicht gravitationsabhängig – die
   Grundannahme der Formel ist, dass die Gärung beim Abfüllen bereits abgeschlossen/stabil ist, unabhängig
   davon, bei welcher Stammwürze/welchem Restextrakt das geschah. Stammwürze/Restextrakt spielen dagegen bei
   der Speise-Berechnung eine Rolle (dort unvergorene Würze statt reinen Zuckers) – die gibt es hier aber
   bewusst nicht (siehe Hinweis bei primingZucker-Aufrufern). */
const REST_CO2_STANDARD_GL = 1.7;
/* Restkohlensäure aus der höchsten Temperatur, die das Bier nach/bei der Gärung erreicht hat (gelöstes CO2 entweicht
   beim Erwärmen und kommt beim Abkühlen nicht zurück). Verbreitete Näherung aus den gängigen Speise-Rechnern
   (Volumen CO2 = 3,0378 − 0,050062·°F + 0,00026555·°F²), umgerechnet mit 1 Volumen ≈ 1,96 g/l. Bei 20 °C ergibt
   das 1,69 g/l – passt zu REST_CO2_STANDARD_GL; bei 10 °C (Lager) rund 2,35 g/l. Gilt sinnvoll für 0–30 °C,
   außerhalb wird auf diese Grenzen gekappt. Ohne Temperatur: REST_CO2_STANDARD_GL. */
function restkohlensaeure(gaertemperaturC) {
  const t = zahl(gaertemperaturC);
  if (t == null) return REST_CO2_STANDARD_GL;
  const f = Math.min(30, Math.max(0, t)) * 9 / 5 + 32;
  return (3.0378 - 0.050062 * f + 0.00026555 * f * f) * 1.96;
}
const ZUCKERFAKTOR_SACCHAROSE = 1.9;
/* Traubenzucker (Dextrose) wird als Monohydrat verkauft: 198 g/mol mit Kristallwasser, während Haushaltszucker
   je Glucose-Einheit nur 171 g/mol (342 / 2) mitbringt. Für dieselbe CO2-Menge braucht es darum
   198 / 171 ≈ 1,16-mal so viel – passt zur verbreiteten Angabe „rund 15 % mehr Traubenzucker als Zucker“. */
const TRAUBENZUCKER_JE_ZUCKER = 198 / 171;
function primingZucker(zielKarbonisierungGl, restkohlensaeureGl, art) {
  if (zielKarbonisierungGl == null) return null;
  const rest = restkohlensaeureGl ?? REST_CO2_STANDARD_GL;
  const co2Noetig = zielKarbonisierungGl - rest;
  if (co2Noetig <= 0) return 0;
  const g = co2Noetig * ZUCKERFAKTOR_SACCHAROSE; // g Haushaltszucker pro Liter
  return art === "traubenzucker" ? g * TRAUBENZUCKER_JE_ZUCKER : g;
}
/* Milchsäure (80 %) zum Absenken der Karbonathärte im Brauwasser.
   Säure reagiert nur mit dem Hydrogencarbonat (= Karbonathärte, KH), nicht mit der Gesamthärte – darum zählt
   hier ausschließlich die KH (bzw. die Säurekapazität KS 4,3 aus der Wasseranalyse: 1 mmol/l ≙ 2,8 °dH).
   Herleitung:
   - 1 °dH KH ≙ 1/2,8 = 0,357 mmol/l Hydrogencarbonat, je Hydrogencarbonat wird 1 H⁺ gebraucht.
   - Milchsäure 80 %: Dichte ca. 1,19 g/ml → 0,95 g Milchsäure je ml → 0,95 / 90,08 g/mol ≈ 10,5 mmol je ml,
     davon bei pH 5,5–6 rund 98 % dissoziiert → ≈ 10,3 mmol wirksame Säure je ml.
   - → 0,357 / 10,3 ≈ 0,035 ml je Liter und °dH, d. h. 1 ml senkt 10 l Wasser um knapp 3 °dH
     (deckt sich mit der verbreiteten Faustregel „1 ml Milchsäure 80 % je 10 l und 3 °dH KH“).
   zielKh ist die Karbonathärte, die übrig bleiben soll. Ergebnis in ml, null ohne KH oder Wassermenge. */
const MILCHSAEURE_ML_JE_L_DH = 0.357 / 10.3;
function milchsaeure(kh, liter, zielKh) {
  const k = zahl(kh), l = zahl(liter);
  if (!k || !l) return null;
  const senken = k - (zahl(zielKh) ?? 0);
  return senken > 0 ? senken * l * MILCHSAEURE_ML_JE_L_DH : 0;
}
function kennwerte(r, sha) {
  const p = stammwuerze(r, sha);
  return { stammwuerze: p, bittere: ibu(r, p ?? undefined), farbe: ebc(r), alkohol: alkohol(p ?? zahl(r.stammwuerze), zahl(r.endvergaerungsgrad)) };
}

global.Brau = { HOPFEN_TYPEN, zahl, runde, inGramm, fmtGramm, fmtZahl, malzEbc, hopfenTyp, ausMMuM, zuMMuM, umrechnen, zielAusbeute, istAusbeute, ausbeuteSchnitt,
  stammwuerze, ibu, ebc, alkohol, alkoholAusMessung, alkoholAusRefraktometer, primingZucker, REST_CO2_STANDARD_GL, restkohlensaeure, milchsaeure,
  kennwerte, sgAusPlato, platoAusSg, gaerStand, tageZwischen, GAER_STABIL_TAGE, GAER_STABIL_PLATO, GAER_ZIEL_PLATO };
})(typeof window !== "undefined" ? window : globalThis);
