// Logik des Bier-Imports ohne Netz: node tests/bier_lesen_test.mjs
import assert from "node:assert/strict";
import { adresseOk, aufbereiten, bildOk, gesperrt, kontingentLeer, linkAus, openFoodCode, textAusHtml, textAusOpenFood, tonOk } from "../supabase/functions/bier-lesen/lesen.mjs";

assert.equal(linkAus("Schau: https://www.jever.de/biere/pilsener).").href, "https://www.jever.de/biere/pilsener");
for (const x of ["http://127.0.0.1/x", "http://localhost/x", "http://[::1]/", "http://2130706433/", "http://0x7f.1/", "https://a.de:8080/", "https://u:p@a.de/", "http://db.internal/", "kein Link"]) assert.equal(linkAus(x), null, x);
assert.equal(adresseOk(new URL("ftp://a.de/")), false);
assert.ok(gesperrt(new URL("https://untappd.com/b/x/1")) && gesperrt(new URL("https://www.untappd.com/")) && !gesperrt(new URL("https://nichtuntappd.com/")));
assert.equal(openFoodCode(new URL("https://de.openfoodfacts.org/produkt/4100130012952/beck-s")), "4100130012952");
assert.equal(openFoodCode(new URL("https://world.openfoodfacts.org/product/4100130012952")), "4100130012952");
assert.equal(openFoodCode(new URL("https://example.org/product/4100130012952")), null);

const html = `<html><head><title>Jever &amp; Meer</title><meta name="description" content="Friesisch herb"><script type="application/ld+json">{"@graph":[{"@type":"Product","name":"Jever Pilsener","brand":{"name":"Jever"}}]}</script><script>var x="geheim"</script></head><body><nav>Menü</nav><p>${"Text ".repeat(900)}</p><p>Alkoholgehalt: 4,9&nbsp;% vol</p></body></html>`;
const t = textAusHtml(html);
for (const x of ["Titel: Jever & Meer", "Friesisch herb", "Produkt: Jever Pilsener", "Marke: Jever", "4,9 % vol"]) assert.ok(t.includes(x), x);
assert.ok(!t.includes("geheim") && !t.includes("Menü") && t.length <= 7000);
assert.ok(textAusOpenFood({ product_name: "Beck's", brands: "Beck's", nutriments: { alcohol: 4.9 } }).includes("Alkohol: 4.9 % vol"));
assert.equal(textAusOpenFood(undefined), "");

const stile = ["Pils", "Helles"];
assert.deepEqual(aufbereiten('Gern: {"name":" Jever  Pilsener ","brauerei":"Jever","stil":"pils","alkohol":"4,9"} ', stile), { name: "Jever Pilsener", brauerei: "Jever", stil: "Pils", alkohol: 4.9 });
assert.deepEqual(aufbereiten({ name: "X", stil: "Erfunden", alkohol: 99 }, stile), { name: "X", brauerei: "", stil: "", alkohol: null });
assert.throws(() => aufbereiten("kein JSON", stile));
assert.ok(bildOk("data:image/jpeg;base64," + "A".repeat(200)) && !bildOk("data:image/png;base64," + "A".repeat(200)) && !bildOk("https://a.de/x.jpg"));
assert.ok(tonOk("A".repeat(300)) && !tonOk("!".repeat(300)) && !tonOk(null));
assert.ok(kontingentLeer('[{"code":4006,"message":"you have used up your daily free allocation"}]') && !kontingentLeer("KI 500"));
console.log("Bier-Import: alle Prüfungen bestanden");
