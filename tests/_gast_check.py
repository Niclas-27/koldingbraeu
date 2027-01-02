#!/usr/bin/env python3
"""Klicktest für „Deine Seite“ (core/gast.js) und „Gäste“ (core/gaeste.js), ohne echte Datenbank.

Wer was sehen darf, prüft das nicht, das regelt supabase/gaeste.sql. Aufruf:  python3 tests/_gast_check.py
"""
import asyncio, subprocess, sys, time
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
FAKE = (ROOT / "tests" / "fake-supabase.js").read_text(encoding="utf-8")
SHOTS = ROOT / "tests" / "screenshots"; SHOTS.mkdir(exist_ok=True)
PORT = 8768; BASE = f"http://localhost:{PORT}/"
CLARA = "00000000-0000-4000-8000-00000000c1a1"
fehler = []

def pruefe(name, ok):
    print(("ok   " if ok else "FEHLT"), name)
    if not ok: fehler.append(name)

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch()
        async def seite(rolle, url, tun, w=390, h=844):
            ctx = await br.new_context(viewport={"width": w, "height": h}, has_touch=w <= 980, device_scale_factor=2, reduced_motion="reduce", permissions=["clipboard-read", "clipboard-write"])
            await ctx.route("**/vendor/supabase.js*", lambda r: r.fulfill(body=FAKE, content_type="text/javascript"))
            await ctx.route("**/storage/v1/**", lambda r: r.abort())
            pg = await ctx.new_page(); pg.set_default_timeout(6000); pg.on("pageerror", lambda e: fehler.append(f"{url}: JS-Fehler {e}"))
            await pg.goto(BASE + "impressum.html"); await pg.evaluate("r => localStorage.setItem('test_rolle', r)", rolle)
            await pg.goto(BASE + url); await pg.wait_for_timeout(700); await tun(pg); await ctx.close()
        bild = lambda pg, n: pg.screenshot(path=str(SHOTS / f"gast_{n}.png"))
        breit = "document.documentElement.scrollWidth <= innerWidth && document.querySelector('#sheetBody').scrollWidth <= document.querySelector('#sheetBody').clientWidth"
        gaeste = lambda pg: pg.evaluate("JSON.parse(localStorage.getItem('kb_gaeste') || '[]')")

        szenen = []   # laufen gleichzeitig, jede in einem eigenen Browserprofil
        async def link(pg):
            pruefe("Der Schlüssel steht nicht mehr in der Adresse", "gast" not in pg.url)
            t = await pg.inner_text("#sheet")
            pruefe("Zahlen: Schnitt, Abende, Biere", [x.strip() for x in await pg.locator(".gs-zahlen dd").all_inner_texts()] == ["6,4", "3", "14"])
            pruefe("Alle Abende, der neueste offen mit Noten und Kommentaren", await pg.locator(".gs-abend").count() == 3 and await pg.locator(".gs-abend[open] li").count() == 7 and "Geheimtipp!" in t)
            pruefe("Kommentare werden nicht als HTML gelesen", await pg.locator(".gs-abend li p b").count() == 0)
            pruefe("Erstes Öffnen: Karte weist auf Würfeln und Gestalten hin", await pg.locator(".wk-neu.ueber").is_visible() and "Moin, Clara!" in await pg.inner_text(".wk-neu"))
            pruefe("Standard-Avatar: nur die Dolde", await pg.evaluate("Dolden.ausName('Clara').frisur") == "ohne")
            await bild(pg, "hinweis")
            await pg.click("#doldeWurf"); await pg.wait_for_timeout(200)
            pruefe("Würfeln gilt sofort, auch oben rechts", (await gaeste(pg))[0]["profil"] is not None)
            await pg.click("#doldePasst"); await pg.wait_for_timeout(500)
            pruefe("Passt schließt nur die Karte", await pg.locator(".wk-neu").count() == 0 and await pg.locator("#ktDolde svg").is_visible())
            pruefe("Nichts ragt seitlich heraus", await pg.evaluate(breit)); await bild(pg, "seite")
            await pg.click("#ktDolde"); await pg.click("[data-reiter=haare]"); await pg.click("[data-frisur=bob]"); await bild(pg, "gestalten")
            await pg.click("#vwZurueck"); await pg.wait_for_timeout(300)
            pruefe("Gestalten speichert ohne Knopf", (await pg.evaluate("window.__calls.filter(c => c[1] === 'gast_avatar').pop()[2].p_profil"))["frisur"] == "bob")
            pruefe("Der nächste Abend kennt den Avatar", await pg.evaluate("Dolden.gemerkt().profil.frisur") == "bob")
            await pg.click("#ktStift"); await pg.fill("#gs_name", "Clara B."); await pg.click("#gsOk"); await pg.wait_for_timeout(200)
            pruefe("Name geändert", "Clara B." in await pg.inner_text("#ktName"))
            await pg.click("[data-ziel=link]"); await bild(pg, "link"); await pg.click("#gsKopie"); await pg.wait_for_timeout(100)
            pruefe("Kopierter Link öffnet die Seite", (await pg.evaluate("navigator.clipboard.readText()")).endswith("verkostung.html#gast=" + CLARA))
            await pg.click("#vwZurueck"); await pg.locator(".gs-unten").scroll_into_view_if_needed(); await bild(pg, "unten")
            await pg.click("#vwZurueck"); await pg.wait_for_timeout(200)
            pruefe("Oben rechts stehen Avatar und Vorname", (await pg.inner_text("#accToggleLabel")).strip() == "Clara" and await pg.locator("#accToggleAvatar svg").count() == 1); await bild(pg, "oben")
            await pg.goto(BASE + "index.html"); await pg.wait_for_timeout(600); await pg.click("#accountToggle"); await pg.wait_for_selector(".gs-zahlen")
            pruefe("Auch von den Suden aus, ohne Hinweis beim zweiten Mal", await pg.locator(".wk-neu").count() == 0 and await pg.locator("#ktDolde svg").count() == 1)
            await pg.click("#gsLogin"); await pg.wait_for_timeout(200)
            pruefe("Als Braumeister anmelden öffnet das Anmelden", await pg.locator("#l_email").is_visible()); await bild(pg, "anmelden")
            await pg.keyboard.press("Escape"); await pg.click("#accountToggle"); await pg.click("#gsWeg"); await pg.click(".frage .danger, .frage .btn >> nth=-1"); await pg.wait_for_timeout(200)
            pruefe("„Nicht Clara?“ vergisst sie, oben rechts ist wieder das Anmelden", await gaeste(pg) == [] and await pg.locator("#accountToggle.ist-gast").count() == 1)
        szenen.append(seite("anon", "verkostung.html#gast=" + CLARA, link))

        async def falsch(pg):
            pruefe("Alter Link: klare Meldung, nichts gemerkt", "gilt nicht mehr" in await pg.inner_text("#sheet") and await gaeste(pg) == [])
        szenen.append(seite("anon", "verkostung.html#gast=00000000-0000-4000-8000-000000000000", falsch))

        async def abend(pg):
            await pg.fill("#j_name", "Lena"); await pg.click("#joinBtn"); await pg.wait_for_selector("#doldePasst"); g = await gaeste(pg)
            pruefe("Beitreten legt die Seite an, mit dem gewürfelten Avatar", len(g) == 1 and g[0]["name"] == "Lena" and g[0]["profil"])
            await pg.click("#doldePasst"); await pg.wait_for_timeout(400)
            pruefe("Während der Verkostung kein Zugang oben rechts", not await pg.locator("#accountToggle").is_visible())
            await pg.goto(BASE + "verkostung.html?e=v9"); await pg.wait_for_selector("#deineSeite"); await bild(pg, "ergebnis")
            await pg.click("#deineSeite"); await pg.wait_for_selector(".gs-zahlen")
            pruefe("Ergebnisseite führt zur eigenen Seite, noch ohne Abende", "sobald deine erste Verkostung" in await pg.inner_text("#sheet"))
            await pg.evaluate("localStorage.removeItem('kb_gast_abc234defg')"); await pg.goto(BASE + "verkostung.html?v=abc234defg"); await pg.wait_for_selector("#joinBtn")
            await pg.fill("#j_name", "Otto"); await pg.click("#joinBtn"); await pg.wait_for_selector("#doldePasst"); g2 = await gaeste(pg)
            pruefe("Handy weitergereicht: eigener Gast, Lena bleibt gemerkt", [x["name"] for x in g2] == ["Otto", "Lena"] and g2[1]["schluessel"] == g[0]["schluessel"] and g2[1]["profil"] == g[0]["profil"])
            await pg.goto(BASE + "verkostung.html"); await pg.wait_for_timeout(500); await pg.click("#accountToggle"); await pg.click("[data-gast]"); await pg.wait_for_timeout(400)
            pruefe("Zu Lena wechseln", "Lena" in await pg.inner_text("#ktName") and (await gaeste(pg))[0]["name"] == "Lena")
        szenen.append(seite("anon", "verkostung.html?v=abc234defg", abend))

        async def leitung(pg):
            await pg.click("#accountToggle"); await pg.click("[data-ziel=abende]"); await pg.wait_for_selector(".gs-zahlen")
            pruefe("Braumeister: „Deine Abende“ im Konto", await pg.locator(".gs-abend").count() == 2); await pg.click("#vwZurueck")
            await pg.click("[data-ziel=gaeste]"); await pg.wait_for_selector("[data-gast]"); await pg.wait_for_timeout(200); await bild(pg, "gaeste")
            pruefe("Gästeliste mit Hinweis auf doppelte Namen", await pg.locator("[data-gast]").count() == 4 and (await pg.inner_text("#sheet")).count("Name doppelt") == 2)
            await pg.click("[data-gast=ga]"); await bild(pg, "gast"); pruefe("Nichts ragt seitlich heraus (Gast)", await pg.evaluate(breit))
            await pg.click("[data-ziel=zusammen]"); pruefe("Gleicher Name steht oben", await pg.locator("[data-gast]").first.get_attribute("data-gast") == "gb")
            await pg.click("[data-gast=gb]"); await pg.click(".frage .btn >> nth=-1"); await pg.wait_for_timeout(300)
            pruefe("Zusammengeführt", await pg.locator("[data-abend]").count() == 4)
            await pg.click("[data-abend] >> nth=0"); await pg.click(".frage .btn >> nth=-1"); await pg.wait_for_timeout(300); pruefe("Abgetrennt", await pg.locator("[data-abend]").count() == 3)
            await pg.click("#vwZurueck"); await pg.wait_for_selector("[data-gast=gc]"); await pg.click("[data-gast=gc]"); await pg.click("[data-ziel=link]"); await pg.wait_for_selector("#gaTeilen"); await pg.click("#gaTeilen"); await pg.wait_for_timeout(200)
            pruefe("Link für einen Gast", "#gast=00000000" in await pg.evaluate("navigator.clipboard.readText()"))
            await pg.goto(BASE + "index.html#gast=" + CLARA[:-1] + "2"); await pg.wait_for_selector(".gs-zahlen")
            pruefe("Braumeister sieht sich einen Link an, das Handy merkt sich den Gast nicht", await gaeste(pg) == [] and await pg.locator(".wk-neu").count() == 0)
        szenen.append(seite("bm", "verkostung.html", leitung))

        async def rechner(pg): await pg.click("#doldePasst"); await pg.wait_for_timeout(400); await bild(pg, "rechner")
        szenen.append(seite("anon", "verkostung.html#gast=" + CLARA, rechner, 1200, 900))
        async def ohne(pg):
            await pg.click("#accountToggle"); await pg.wait_for_selector("#ktAbmelden"); pruefe("Ohne das Recht keine Gästeverwaltung", await pg.locator("[data-ziel=gaeste]").count() == 0)
        async def recht_weg(pg): await pg.evaluate("localStorage.setItem('test_rechte_aus', '[\"verkostungen\"]')"); await pg.reload(); await pg.wait_for_timeout(500); await ohne(pg)
        szenen.append(seite("bm", "verkostung.html", recht_weg))
        for r in await asyncio.gather(*szenen, return_exceptions=True):
            if isinstance(r, BaseException): fehler.append(f"Abgebrochen: {r}")
        await br.close()

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
try: asyncio.run(main())
finally: srv.kill()
print("\nFehler:" if fehler else "\nAlles grün", *fehler, sep="\n"); sys.exit(1 if fehler else 0)
