/* Koldingbräu – „Gäste“ auf der Kontoseite (Recht „verkostungen“): wer war wann dabei, persönlichen Link schicken, doppelte
   Gäste zusammenführen, falsch zugeordnete Abende abtrennen. Datenbank: supabase/gaeste.sql. */
(function () {
"use strict";
const {$, esc, toast, fehlertext, bestaetigen, fmtDateLong, rufname} = KB;
const {seite, abschnitt, zeile, klicks, zeichen, PFEIL} = KB.konto;
const BRIEF = zeichen("M3.500 6h17v12.500h-17zM4 6.500l8 6.500 8-6.500"), ZUSAMMEN = zeichen("M5 4v3.500c0 3 7 3 7 6.500V20M19 4v3.500c0 3-7 3-7 6.500M8.500 16.500 12 20l3.500-3.500");

let liste = [];
const gast = id => liste.find(g => g.id === id);
const avatar = (g, klasse = "") => `<span class="avatar mit-dolde ${klasse}" aria-hidden="true">${Dolden.dolde({...(g.profil || Dolden.ausName(g.name)), krug: false})}</span>`;
const abende = g => new Set(g.abende.map(a => a.verkostung_id)).size;
const wieViele = g => `${abende(g)} ${abende(g) === 1 ? "Abend" : "Abende"}`;
const doppelt = g => liste.some(x => x !== g && rufname(x.name) === rufname(g.name));
async function laden() {
  const [{data, error}] = await Promise.all([KB.sb.rpc("gaeste_liste"), KB.doldenLaden()]);
  if (!error) liste = data || [];
  return error;
}
async function rpc(name, werte) {
  const {data, error} = await KB.sb.rpc(name, werte);
  if (error) { toast(fehlertext(error)); return {fehler: true}; }
  const e = await laden(); if (e) toast(fehlertext(e));
  return {data};
}
const knopf = (g, zusatz) => `<li><button type="button" data-gast="${esc(g.id)}">${avatar(g)}<span class="name">${esc(g.name)}<small>${esc(zusatz)}</small></span>${PFEIL}</button></li>`;

async function zeigen() {
  seite("Gäste", `<div id="gaListe">${KB.ladeHtml()}</div>`, ["Konto", KB.konto.start]);
  const error = await laden(), ort = $("#gaListe"); if (!ort) return;
  if (error) { ort.innerHTML = `<p class="empty">${esc(fehlertext(error))}</p>`; return; }
  ort.innerHTML = liste.length ? `<ul class="vw-liste leute">${liste.map(g => knopf(g, [wieViele(g), g.konto ? "mit Konto" : g.link ? "hat eine Seite" : "noch ohne Link", doppelt(g) ? "Name doppelt" : ""].filter(Boolean).join(" · "))).join("")}</ul>`
    : `<p class="empty">Noch keine Gäste. Sie erscheinen hier nach der ersten Verkostung.</p>`;
  klicks("gast", person);
}
function person(id) {
  const g = gast(id); if (!g) { zeigen(); return; }
  seite(g.name, `<div class="vw-kopf">${avatar(g, "avatar-lg")}<div><b>${esc(g.name)}</b><span>${wieViele(g)}</span></div></div>
    ${g.konto ? `<p class="hint">Gehört zu einem Konto. Die Abende stehen dort unter „Deine Abende“, ein Link ist nicht nötig.</p>` : ""}
    <ul class="vw-liste">${g.konto ? "" : zeile("link", BRIEF, g.link ? "Neuen Link schicken" : "Link schicken", g.link ? "Bei neuem Handy oder verlorenem Link. Der alte gilt dann nicht mehr" : "Öffnet die eigene Seite mit allen Abenden unten")}
      ${liste.length > 1 ? zeile("zusammen", ZUSAMMEN, "Ist dieselbe Person wie …", "Zwei Gäste zusammenführen") : ""}</ul>
    ${abschnitt("Abende", `<ul class="vw-liste">${g.abende.map(a => { const innen = `<span class="name">${esc(a.titel)}<small>${esc(fmtDateLong(a.datum))} · als ${esc(a.name)} · ${a.anzahl} ${a.anzahl === 1 ? "Note" : "Noten"}</small></span>`;
      return `<li>${g.abende.length > 1 ? `<button type="button" data-abend="${esc(a.teilnehmer_id)}">${innen}<span class="vw-tun">Abtrennen</span></button>` : `<span class="ga-abend">${innen}</span>`}</li>`; }).join("")}</ul>`)}`, ["Gäste", zeigen]);
  klicks("ziel", z => z === "link" ? link(g) : zusammen(g));
  klicks("abend", t => bestaetigen("Abend abtrennen?", `„${g.abende.find(a => a.teilnehmer_id === t).titel}“ gehört dann nicht mehr zu ${g.name}, sondern zu einem eigenen Gast. Noten und Kommentare bleiben.`, "Abtrennen", async () => {
    const r = await rpc("gast_abtrennen", {p_teilnehmer: t}); if (!r.fehler) { toast("Abgetrennt"); person(id); }
  }, false));
}
function link(g) {
  const los = async () => {
    const r = await rpc("gast_link", {p_gast: g.id}); if (r.fehler) return;
    await KB.nachladen("core/gast.js");
    const url = KB.gastLink(r.data);
    // Teilen braucht einen frischen Tipp, nach dem Warten auf die Datenbank lässt das iPhone es sonst nicht zu
    seite(`Link für ${g.name}`, `<p class="gs-text">Der Link ist fertig. Schick ihn nur ${esc(g.name)} persönlich: Wer ihn hat, sieht alle Noten und Kommentare von ${esc(g.name)}.</p>
      <div class="gs-knoepfe"><button type="button" class="btn primary" id="gaTeilen">Link teilen</button></div>`, [g.name, () => person(g.id)]);
    $("#gaTeilen").onclick = () => KB.gast.teilen(url, `Deine Seite bei Koldingbräu, ${g.name}`);
  };
  if (g.link) bestaetigen("Neuen Link machen?", `Der alte Link von ${g.name} gilt dann nicht mehr. Auch auf dem bisherigen Handy muss ${g.name} den neuen einmal öffnen.`, "Neuer Link", los, false); else los();
}
function zusammen(g) {
  const ruf = rufname(g.name), rang = x => rufname(x.name) === ruf ? 0 : 1;
  const andere = liste.filter(x => x !== g && !(x.konto && g.konto)).sort((a, b) => rang(a) - rang(b) || a.name.localeCompare(b.name, "de"));
  seite("Wer ist dieselbe Person?", `<p class="hint">Alle Abende von ${esc(g.name)} wandern zu dem Gast, den du antippst.</p><ul class="vw-liste leute">${andere.map(x => knopf(x, wieViele(x))).join("")}</ul>`, [g.name, () => person(g.id)]);
  klicks("gast", id => {
    const x = gast(id), beide = g.abende.find(a => x.abende.some(b => b.verkostung_id === a.verkostung_id));
    bestaetigen("Zusammenführen?", `${g.name} (${wieViele(g)}) und ${x.name} (${wieViele(x)}) werden ein Gast und sehen danach dieselbe Seite.${beide ? ` Achtung: Bei „${beide.titel}“ waren beide dabei.` : ""}`, "Zusammenführen", async () => {
      const r = await rpc("gast_zusammenfuehren", {p_von: g.id, p_nach: x.id}); if (!r.fehler) { toast("Zusammengeführt"); person(x.id); }
    }, false);
  });
}

KB.gaeste = {zeigen};
})();
