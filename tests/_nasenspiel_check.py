#!/usr/bin/env python3
"""Klicktest für das Nasenspiel (features/aroma), ohne echte Datenbank.

Zur Attrappe tests/fake-supabase.js kommt hier eine kleine Nachbildung der nase_*-Funktionen: ein Spiel, zwei Runden-
Fläschchen, ein Finalfläschchen und eine feste Mitspielerin. Rechte und Punkte prüft das nicht, die liegen in der Datenbank.

Aufruf:  python3 tests/_nasenspiel_check.py
"""
import asyncio, subprocess, sys, time
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "tests" / "screenshots"; SHOTS.mkdir(exist_ok=True)
PORT = 8767; BASE = f"http://localhost:{PORT}/nasenspiel.html"
fehler = []

NASE = r"""
(() => {
  const PHASEN = ["vorbereitung","offen","blind","liste","aufloesung","rang","flunkern","waehlen","flunkerende","ende"];
  const z = JSON.parse(sessionStorage.getItem("nase") || "null") || {ph: +(localStorage.getItem("test_phase") || 0), tipps: {}, ich: null, luege: null, stimme: null, prost: false};
  const da = data => { sessionStorage.setItem("nase", JSON.stringify(z)); return {data, error: null}; };
  const nein = message => ({data: null, error: {code: "P0001", message}});
  const flaschen = () => [["f1","A",1,"Apfel"],["f2","B",1,"Vanille"],["f3","C",0,"Karamell"]].map(([id, buchstabe, runde, aroma], i) =>
    ({id, position: i + 1, buchstabe, runde, aroma: z.ph >= (runde ? 4 : 8) && (runde || !z.ohne) ? aroma : null}));
  const nase = {
    nase_anlegen: () => da({id: "n1", code: "nase-test234"}),
    nase_kleben: () => z.ph ? nein("schon beklebt") : da({nr: 7}),
    nase_weiter: a => { if(a.p_stand === z.ph) z.ph++; return da({stand: z.ph}); },
    nase_ohne_finale: a => { if(a.p_stand === z.ph && z.ph === 5){ z.ph = 9; z.ohne = true; } return da({stand: z.ph}); },
    nase_beitreten: a => { if(a.p_name === "Lena") return nein("Den Namen gibt es in dieser Runde schon."); z.ich = {name: a.p_name, nase: a.p_nase, profil: null}; return da({token: "t1", name: a.p_name}); },
    nase_dolde_suchen: () => da([]),
    nase_dolde_setzen: a => { z.ich.profil = a.p_profil; return da({token: "dt1", name: z.ich.name, profil: a.p_profil}); },
    nase_tippen: a => { if(a.p_joker) Object.values(z.tipps).forEach(t => t.joker = false);
      z.tipps[a.p_flasche] = {flasche: a.p_flasche, richtung: a.p_richtung, genau: a.p_genau, erinnert: a.p_erinnert, joker: a.p_joker, aroma: null}; return da({ok: true}); },
    nase_festlegen: a => { (z.tipps[a.p_flasche] ||= {flasche: a.p_flasche}).aroma = a.p_aroma; return da({ok: true}); },
    nase_prosten: () => { z.prost = true; return da({ok: true}); },
    nase_flunkern: a => { if(!a.p_text) return nein("Bitte einen Duft erfinden."); z.luege = a.p_text; return da({ok: true}); },
    nase_waehlen: a => { z.stimme = a.p_option; return da({ok: true}); },
    nase_laden: a => {
      if(a.p_code !== "nase-test234") return {data: null, error: {code: "P0002", message: "Dieses Nasenspiel gibt es nicht (mehr)."}};
      const phase = PHASEN[z.ph], ich = a.p_token && z.ich, t = Object.values(z.tipps);
      const fertig = {blind: t.length === 2, liste: t.filter(x => x.aroma).length === 2, flunkern: !!z.luege, waehlen: !!z.stimme}[phase] ?? null;
      const leute = [{name: "Lena", nase: "stups", nr: 1, ich: false, punkte: z.ph >= 5 ? 3 : 0, vorher: 0, fertig: true}];
      if(z.ich) leute.push({...z.ich, nr: 2, ich: !!ich, punkte: z.ph >= 5 ? 5 : 0, vorher: 0, fertig});
      const d = {spiel: {titel: "Testabend", phase, runde: z.ph > 1 ? 1 : 0, runden: 1, stand: z.ph, aktuell: z.ph >= 6 ? 3 : z.ph >= 4 ? 2 : 0},
        leitung: localStorage.getItem("test_rolle") !== "anon", flaschen: flaschen(), leute, ich: ich ? {...z.ich, tipps: t, luege: z.luege, stimme: z.stimme} : null};
      if(phase === "liste") d.aromaliste = ["Apfel", "Karamell", "Nasser Hund", "Vanille"];
      if(phase === "aufloesung"){ d.wertung = ich ? {genau: true, richtung: true, liste: true, punkte: 3} : null; d.saetze = [{id: "s1", text: "<b>Omas Keller</b>", mein: false, prosts: z.prost ? 1 : 0, prost: z.prost}]; }
      if(phase === "waehlen") d.optionen = [["o1","Karamell"],["o2",z.luege],["o3","Popcorn"],["o4","Heu"]].map(([id, text]) => ({id, text, mein: id === "o2"}));
      if(phase === "flunkerende") d.optionen = [{text: "Karamell", echt: true, von: [], stimmen: [z.ich?.name].filter(Boolean)}, {text: z.luege, echt: false, von: [z.ich?.name], stimmen: []}, {text: "Popcorn", echt: false, von: [], stimmen: ["Lena"]}];
      if(phase === "ende"){ d.bilanz = [{nr: 1, genau: 0, liste: 1, nieten: 0, reingelegt: 0, gefunden: 1}, {nr: 2, genau: 2, liste: 2, nieten: 0, reingelegt: 0, gefunden: 0}]; d.satz = null; }
      return da(d);
    }};
  const alt = window.supabase.createClient;
  window.supabase.createClient = () => { const c = alt(), rpc = c.rpc, from = c.from;
    c.rpc = (n, a) => nase[n] ? Promise.resolve(nase[n](a)) : rpc(n, a);
    c.from = t => { if(t !== "nase_spiele") return from(t); const s = {id: "n1", titel: "Testabend", code: "nase-test234", phase: PHASEN[z.ph], angelegt: "2026-12-26"}; let eins = false;
      const api = {select: () => api, order: () => api, eq: () => api, maybeSingle: () => { eins = true; return api; }, then: (a, b) => Promise.resolve({data: eins ? s : [s], error: null}).then(a, b)}; return api; };
    return c; };
})();
"""
FAKE = (ROOT / "tests" / "fake-supabase.js").read_text(encoding="utf-8") + NASE

def pruefe(name, bedingung):
    print(("  ok    " if bedingung else "  FEHLT ") + name)
    if not bedingung: fehler.append(name)

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch()

        async def handy(rolle, url, name, phase=0):
            ctx = await br.new_context(viewport={"width": 390, "height": 844}, has_touch=True)
            await ctx.route("**/vendor/supabase.js", lambda r: r.fulfill(body=FAKE, content_type="text/javascript"))
            await ctx.add_init_script(f"localStorage.setItem('test_rolle','{rolle}');localStorage.setItem('test_phase','{phase}')")
            pg = await ctx.new_page(); pg.name = name
            pg.on("pageerror", lambda e: fehler.append(f"{name}: JS-Fehler {e}"))
            await pg.goto(BASE + url); await pg.wait_for_selector("#ns h2, #ns .empty")
            return pg

        async def schau(pg, was):
            await pg.wait_for_timeout(150)
            pruefe(f"{pg.name}/{was}: kein Querscrollen", await pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))
            await pg.screenshot(path=str(SHOTS / f"nasenspiel_{pg.name}_{was}.png"), full_page=True)

        # Gast ohne Spiel
        gast = await handy("anon", "", "gast")
        pruefe("Gast: Codefeld, aber kein „Neues Spiel“", await gast.locator("#c_code").count() == 1 and await gast.locator("#neuBtn").count() == 0)
        gast = await handy("anon", "?id=n1", "gast")
        pruefe("Gast darf nicht leiten", "nur Braumeister" in await gast.inner_text("#ns"))
        gast = await handy("anon", "?s=falsch", "gast")
        pruefe("Falscher Code wird erklärt", "gibt es nicht" in await gast.inner_text("#ns"))
        gast = await handy("anon", "?s=nase-test234", "gast", 1)
        pruefe("Gast sieht weder Leiste noch Login", await gast.locator("#leiste").is_hidden() and await gast.locator(".account-toggle").is_hidden())
        await gast.fill("#n_name", "Lena"); await gast.click("#anmBtn"); await gast.wait_for_timeout(150)
        pruefe("Doppelter Name wird erklärt", "schon" in await gast.inner_text("#anmErr"))

        # Braumeister leitet: kleben, Anmeldung öffnen
        bm = await handy("admin", "", "bm")
        await bm.click("#neuBtn"); await bm.click("#nsOk"); await bm.wait_for_selector("#haltBtn")
        await bm.hover("#haltBtn"); await bm.mouse.down(); await bm.wait_for_timeout(100)
        pruefe("Nummer beim Halten sichtbar", await bm.inner_text("#klebeNr") == "Nr. 7")
        await bm.mouse.up(); pruefe("Nummer nach dem Loslassen weg", await bm.inner_text("#klebeNr") == "?")
        for _ in range(3):
            pruefe("Anmeldung erst öffnen, wenn alles klebt", await bm.locator("#leiste").is_hidden())
            await bm.click("#klebWeiter"); await bm.wait_for_timeout(100)
        await schau(bm, "beklebt"); await bm.click("#weiterBtn"); await bm.wait_for_selector(".ns-qr svg"); await schau(bm, "qr")

        # … und spielt selbst mit
        async def weiter():
            await bm.click("#weiterBtn"); await bm.wait_for_timeout(200)
        await bm.click("text=Selbst mitriechen"); await bm.wait_for_selector("#anmeldung")
        await bm.fill("#n_name", "Tom"); await schau(bm, "anmelden")
        await bm.click("#anmBtn"); await bm.wait_for_selector(".wk-neu"); await schau(bm, "willkommen")
        pruefe("Neuer Mitspieler bekommt gleich einen gewürfelten Avatar", "Willkommen, Tom!" in await bm.inner_text(".wk-neu") and "dt1" in await bm.evaluate("localStorage.getItem('kb_dolde')"))
        alt = await bm.evaluate("localStorage.getItem('kb_dolde')"); await bm.click("#doldeWurf"); await bm.wait_for_timeout(200)
        pruefe("Neu würfeln ändert ihn", await bm.evaluate("localStorage.getItem('kb_dolde')") != alt)
        await bm.click("#doldePasst"); await bm.wait_for_timeout(400); pruefe("„Passt“ schließt die Karte", await bm.locator(".willkommen").count() == 0)
        await bm.wait_for_selector(".ns-leute"); await schau(bm, "wartezimmer")
        pruefe("Im Spiel kein Logo, aber Impressum und Datenschutz", await bm.locator(".site-header").is_hidden() and await bm.locator(".foot a").count() == 2 and await bm.locator(".foot a").first.is_visible())
        await bm.click("#standBtn"); pruefe("QR-Code für Nachzügler in der Leiste", await bm.locator("#sheet .ns-qr svg").is_visible()); await bm.click("#closeBtn")
        await weiter()
        await bm.click(".ns-regal button >> nth=0"); await bm.click("[data-w=obstig]"); await bm.fill("#t_genau", "Apfel"); await bm.click("[data-a=joker]")
        await bm.wait_for_timeout(3300)
        pruefe("Nachladen überschreibt keine Eingabe", await bm.input_value("#t_genau") == "Apfel" and await bm.get_attribute("[data-w=obstig]", "aria-pressed") == "true")
        await schau(bm, "schnuppern"); await bm.click("[data-a=tippen]"); await bm.wait_for_selector(".ns-regal .getippt")
        await bm.click("#weiterBtn"); await bm.wait_for_timeout(200)
        pruefe("Rückfrage, wenn noch nicht alle fertig sind", "1 von 2" in await bm.inner_text(".frage"))
        await bm.click("text=Abbrechen"); await bm.wait_for_timeout(100)
        await bm.click(".ns-regal button >> nth=1"); await bm.click("[data-w='riecht komisch']"); await bm.click("[data-a=tippen]"); await bm.wait_for_selector(".ns-warten")
        pruefe("Vor der Auflösung steht keine Lösung auf der Seite", "Vanille" not in await bm.content())
        await weiter()
        for i in (0, 1):
            await bm.click(f".ns-regal button >> nth={i}"); await bm.click(".ns-liste [data-w=Vanille]"); await bm.wait_for_selector(".ns-regal")
        await weiter(); t = await bm.inner_text("#ns")
        pruefe("Auflösung mit Duft, Urteil und Satz ohne HTML", "Vanille" in t and "Supernase" in t and "<b>Omas Keller</b>" in t)
        await bm.click("[data-a=prost]"); await bm.wait_for_timeout(150); pruefe("Prost zählt", "1 Prost" in await bm.inner_text("#ns")); await schau(bm, "aufloesung")
        await weiter(); await bm.wait_for_timeout(2100); await schau(bm, "rang")
        hoehe = await bm.evaluate("Object.fromEntries([...document.querySelectorAll('.ns-ranke li')].map(x => [x.querySelector('b').textContent, x.getBoundingClientRect().top]))")
        pruefe("Mehr Punkte, weiter oben an der Ranke", hoehe["Du"] < hoehe["Lena"])
        # Ranke mit vielen Leuten, langen Namen und Gleichstand: niemand verdeckt den anderen, nichts ragt hinaus
        for n, breite in ((5, 320), (12, 320), (20, 390), (40, 320)):
            await bm.set_viewport_size({"width": breite, "height": 700})
            m = await bm.evaluate("""n => { const l = Array.from({length: n}, (_, i) => ({name: i % 3 ? 'Gast' + i : 'Maximiliane-Friederike von und zu ' + i, nr: i + 1, punkte: (i * 7) % 23, vorher: i % 4}));
              document.querySelector('.ns-ranke').outerHTML = rankeHtml(l, true); rankeKlettern(main(), l, [], true);
              const r = document.querySelector('.ns-ranke').getBoundingClientRect(), b = [...document.querySelectorAll('.ns-ranke li')].map(x => ({p: l[x.dataset.nr - 1].punkte, r: x.getBoundingClientRect()}));
              const drin = b.every(x => x.r.top >= r.top && x.r.bottom <= r.bottom && x.r.left >= r.left && x.r.right <= r.right);
              const frei = b.every((x, i) => b.every((y, j) => i <= j || x.r.right <= y.r.left || y.r.right <= x.r.left || x.r.bottom <= y.r.top || y.r.bottom <= x.r.top));
              const folge = b.every(x => b.every(y => x.p <= y.p || x.r.top < y.r.top));
              return {drin, frei, folge, h: Math.round(r.height)}; }""", n)
            print("        ", n, "Leute:", m); pruefe(f"Ranke mit {n} Leuten auf {breite} px", m["drin"] and m["frei"] and m["folge"]); await schau(bm, f"ranke{n}")
        await bm.set_viewport_size({"width": 390, "height": 844})
        await weiter(); await bm.fill("#l_text", "Turnbeutel"); await bm.click("#luegenform button"); await bm.wait_for_selector("[data-a=umluegen]"); await schau(bm, "flunkern")
        await weiter(); pruefe("Eigene Lüge nicht wählbar", await bm.locator(".ns-deckel [data-w=o2]").is_disabled())
        await bm.click(".ns-deckel [data-w=o3]"); await bm.wait_for_timeout(150); await schau(bm, "waehlen")
        await weiter(); pruefe("Finale aufgelöst", "erkannt von Tom" in await bm.inner_text("#ns")); await schau(bm, "entlarvt")
        pruefe("Wer reinfällt, rutscht kurz ab", "Lena ist reingefallen" in await bm.inner_text("#ns"))
        await weiter(); titel = await bm.inner_text(".ns-titel")
        pruefe("Alle bekommen einen Titel", "Goldene Nase" in titel and "Tom" in titel and "Lena" in titel); await schau(bm, "ende")
        pruefe("Am Ende keine Leiste mehr", await bm.locator("#leiste").is_hidden())

        # Ohne Finale: von der letzten Rangliste direkt zur Siegerehrung
        kurz = await handy("bm", "?s=nase-test234", "kurz", 5)
        pruefe("Anmeldung zählt nur die Rundenfläschchen", "2 Düfte" in await kurz.inner_text("#ns"))
        await kurz.click("text=Nur leiten"); await kurz.wait_for_selector(".ns-ranke"); await schau(kurz, "wahl")
        pruefe("Beide Wege stehen zur Wahl", await kurz.locator("#schlussBtn").is_visible() and "Flunker-Finale" in await kurz.inner_text("#weiterBtn"))
        await kurz.click("#schlussBtn"); await kurz.click("text=Abbrechen"); await kurz.wait_for_timeout(150)
        pruefe("Abbrechen bleibt bei der Rangliste", await kurz.locator(".ns-ranke").count() == 1 and await kurz.locator(".ns-titel").count() == 0)
        await kurz.click("#schlussBtn"); await kurz.click("text=Ja, Siegerehrung"); await kurz.wait_for_selector(".ns-titel"); await schau(kurz, "ende")
        t = await kurz.inner_text("#ns")
        pruefe("Ohne Finale: Titel da, Finalfläschchen nicht verraten", "Goldene Nase" in t and "Fläschchen B" in t and "Fläschchen C" not in t)
        await br.close()

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try: asyncio.run(main())
finally: srv.terminate()
print("\n" + ("Alles grün." if not fehler else f"{len(fehler)} Fehler:\n- " + "\n- ".join(fehler)))
sys.exit(1 if fehler else 0)
