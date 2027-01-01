# Koldingbräu – Das Braubuch

Unsere Sude seit 2018: Schüttung, Maischplan, Hopfengaben, Hefe, Messwerte und Abfüllung. Gäste sehen die freigegebenen Sude, Braumeister melden sich an und pflegen alles im Browser.

**Online:** <https://kolding.de> (`www.kolding.de` und <https://niclas-27.github.io/koldingbraeu/> leiten dorthin weiter)

**Übergabe/Weiterarbeit:** Alles Bereichsübergreifende, das nicht in dieser README oder einer
`features/*/README.md` steht – etwa der Deploy-Ablauf und die Reihenfolge bei Datenbank-Änderungen –
steht in [`HANDOVER.md`](HANDOVER.md).

## Domain

`kolding.de` liegt bei Host Europe (KIS → Domainservices → Nameserver / DNS-Einträge). Für GitHub Pages gesetzt:

- `kolding.de` A: 185.199.108.153, .109.153, .110.153, .111.153
- `kolding.de` AAAA: 2606:50c0:8000::153, 8001::153, 8002::153, 8003::153
- `www.kolding.de` CNAME: niclas-27.github.io

Die Domain ist in den Repo-Einstellungen unter *Pages → Custom domain* eingetragen. E-Mail (MX, SPF, DKIM, `mail.`, `mailout.`) und die übrigen Subdomains bleiben unverändert bei Host Europe.

## Aufbau

Das Projekt ist in **Bereiche (Feature-Slices)** gegliedert. Jeder Bereich hat einen eigenen Ordner mit Code,
Gestaltung, Datenbank und einer `README.md` (Wozu · Wer darf was · Dateien · Datenbank · Offene Punkte).

```
index.html, verkostung.html, liga.html, rezepte.html   Seiten (Adressen bleiben stabil)
impressum.html, datenschutz.html                       Rechtstexte
core/        gemeinsamer Kern: Anmeldung, Konto, Verwaltung, Menü, Grundgestaltung
features/
  brews/     Sude (Braubuch)
  tastings/  Verkostungen: Mitmachen per QR-Code, Verwalten, Ergebnisseiten
  league/    Liga
  recipes/   Rezepte: MMuM-Import, Umrechnen, Stammbaum
lib/         eigene Hilfsbausteine ohne Bereichsbezug (qr.js, brau.js = Brau-Rechnungen und MMuM-Format,
             bilder.js = Fotos wählen, zuschneiden, verkleinern, hochladen, Großansicht, gezeichnete Platzhalter)
supabase/    bereichsübergreifende Datenbank (Profile, Rollen) und Edge Functions „einladen“, „bier-lesen“, „galerie-hochladen“,
             „galerie-loeschen“
scripts/     assets.sh = Bibliothek und Schriften holen, build-previews.mjs = Vorschauseiten für geteilte Links, muster.mjs = zeichnet assets/muster.svg
tests/       Klicktests mit Test-Attrappe statt echter Datenbank
fonts/, vendor/   Schriften und Supabase-Bibliothek – beim Veröffentlichen geholt
sude.json    Altbestand: die 22 Sude von 2018 bis 2025 als Rohdaten, aus denen die Datenbank einmalig befüllt
             wurde – die Seite liest die Datei nicht
docs/        Konzept und Pläne – nur lokal, nicht im Repo (also auch nirgends gesichert)
```

**Regeln:** Ein Bereich nutzt nur `core/` und `lib/`, nie direkt einen anderen Bereich. Rechte werden in der
Datenbank abgesichert. Neuer Bereich = neuer Ordner nach demselben Muster + Menüpunkt in allen Seiten.

## Daten und Rechte

Die Sude liegen in Supabase (Projekt `koldingbraeu`, Frankfurt). Die Rechte setzt die Datenbank durch:

- **Gäste** sehen freigegebene Sude ohne Notizen und Bewertung.
- **Braumeister** sehen alle Sude, legen an und bearbeiten. Jeder Sud hat einen Schalter „Öffentlich zeigen“.
- **Admin** darf zusätzlich löschen, Braumeister einladen, Rollen vergeben und je Braumeister einzelne Rechte abschalten (Dolde oben rechts → „Wer darf was?“).

Neue Zugänge gibt es nur per Einladung (Dolde oben rechts → Braumeister einladen).

## Verkostungen und Liga

- Ein Braumeister legt eine Verkostung an, fügt Biere hinzu und zeigt den QR-Code. Gäste scannen ihn, geben nur ihren Namen ein und bewerten am Handy (Gesamtnote 0–10 Pflicht, alles andere freiwillig).
- Ablauf: *In Vorbereitung* (Gäste können mitgebrachte Biere vorschlagen) → *Läuft* (bewerten, Live-Zwischenstand) → *Abgeschlossen* (Ergebnis aufgedeckt, zählt für die Liga).
- Gäste haben keinen Tabellenzugriff; sie arbeiten nur über die Datenbankfunktionen `vk_*` mit dem Code der Verkostung und einem persönlichen Schlüssel, der auf ihrem Handy liegt.
- Öffentlich sind abgeschlossene Verkostungen (Liste und Ergebnisseite `verkostung.html?e=…` mit Rangliste, Einzelnoten, Geschmacksprofil, Kommentaren ohne Namen und den Namen der Teilnehmer) sowie die Liga. Wer welche Note gab, sehen nur Braumeister; sie können einzelne Bewertungen ausblenden.
- Der Admin kann Bewertungen nachträglich ändern oder fehlende nachtragen (Verkostung → Bier antippen → „Bearbeiten“ bzw. „+ Bewertung nachtragen“). Jede Änderung wird intern vermerkt, die ursprüngliche Note bleibt erhalten.
- Bierkeller (`bierkeller.html`, nur Braumeister): alle Biere suchen, filtern, anlegen und pflegen – auch ohne Verkostung (`features/cellar/README.md`).
- Nasenspiel (`nasenspiel.html`): Duftfläschchen erraten, Anmeldung per QR-Code ohne Konto, Rangliste nach Nasenlänge, freiwilliges Flunker-Finale; Leitung durch Braumeister (`features/aroma/README.md`).
- Einladen: Für eine geplante Verkostung (Datum, Uhrzeit, Ort, Einladungstext) erzeugt die Verwaltung eine fertige Nachricht mit Link zum Teilen per WhatsApp & Co. (`verkostung.html?a=…`, Ankündigungsseite). Am Abend selbst gibt es den Mitmach-Link bzw. QR-Code.
- Fotos: Titelbild und Galerie je Verkostung (Gäste bis zu neun Fotos; die Galerie sehen Braumeister und die Teilnehmer der Verkostung), Kronkorken- und Flaschenbild je Bier, Foto, Kronkorken und Flasche je Sud und Rezept (Sud und verknüpftes Bier teilen sich Kronkorken und Flasche). Jedes Bild lässt sich beim Hochladen zuschneiden und später über „Ausschnitt ändern“ neu zuschneiden (`lib/README.md`). Ohne Foto gibt es einen gezeichneten Platzhalter. Die Galerie einer Verkostung sehen nur Braumeister (privater Speicher). Löschen dürfen Braumeister; Gäste können nur ihr zuletzt hochgeladenes Foto wieder entfernen, solange die Verkostung läuft.
- Einzelheiten: `features/tastings/README.md`.

## Arbeitsweise

Der Ordner `Documents/koldingbraeu` auf dem Mac ist die Arbeitskopie dieses Repos.

- Neue Funktionen entstehen auf einem eigenen Branch (`feature/…`, `fix/…`) und kommen per Pull Request nach `main`.
- **`main`** ist das, was auf kolding.de steht: etwa eine Minute nach dem Mergen ist die Änderung live.
  Was noch nicht live gehen soll, bleibt einfach als offener Pull Request liegen.
  (Bis 22.11.2026 gab es zusätzlich einen Branch `production`, auf den extra per zweitem PR veröffentlicht wurde.)
- Der Veröffentlichen-Workflow (`.github/workflows/pages.yml`) läuft außerdem jede Stunde von selbst (und lässt sich auf GitHub unter Actions → „Veröffentlichen“ → „Run workflow“ sofort von Hand starten), damit
  neue öffentliche Sude, Rezepte, Verkostungen und Biere ihre Vorschauseite bekommen (siehe unten).

- **Erst lokal testen, dann veröffentlichen:** Neue Funktionen werden auf ihrem Branch im Mac-Ordner ausgecheckt und
  dort gegen die echte Datenbank ausprobiert (siehe „Lokal ansehen“). Erst nach dem OK geht es nach `main` (= live).
- **Datenbank-Änderungen:** Was nur etwas hinzufügt (neue Spalte, neue Funktion), darf vor dem Veröffentlichen
  laufen. Was bestehendes Verhalten ändert oder Daten umschreibt, läuft erst **nach** dem Veröffentlichen der
  passenden Oberfläche – sonst bricht die Live-Seite. Die SQL-Dateien liegen im jeweiligen `schema/`-Ordner und
  sagen im Kopf, welcher Teil wann läuft. Edge Functions werden in Supabase bereitgestellt, nicht über GitHub.

Vor dem Arbeiten den lokalen Stand holen: `git pull` auf `main`.

## Suchmaschinen (seit 08.11.2026)

- `robots.txt` (im Repo) erlaubt alles und verweist auf die Sitemap.
- `sitemap.xml` entsteht beim Veröffentlichen in `scripts/build-previews.mjs`: feste Seiten plus alle öffentlichen
  Sude, Rezepte, abgeschlossenen Verkostungen und Liga-Biere – jeweils mit der eigentlichen App-Adresse.
- Titel und Beschreibungen der Hauptseiten sind auf Suchbegriffe zugeschnitten; `index.html` trägt strukturierte
  Daten (schema.org `Brewery` + `WebSite`). `index.html` trägt ein `canonical` auf `https://kolding.de/`; bei Query-Adressen (`?sud=…`) setzt ein kleines
  Skript es auf die jeweilige Adresse, damit sie nicht zur Kopie der Startseite werden (Search Console meldete die
  Startseite am 15.11.2026 als „Duplikat – vom Nutzer nicht als kanonisch festgelegt“). Die übrigen Hauptseiten haben keins.
- Bierkeller und die Vorschauseiten unter `/sud/`, `/rezept/` … sind `noindex`.
- Google Search Console richtet der Betreiber ein (Bestätigung per HTML-Tag in `index.html` oder DNS-Eintrag),
  dort die Sitemap `https://kolding.de/sitemap.xml` einreichen.

## Vorschaubilder für geteilte Links

WhatsApp & Co. lesen beim Teilen nur rohes HTML und führen kein JavaScript aus. Deshalb erzeugt
`scripts/build-previews.mjs` beim Veröffentlichen kleine statische Seiten unter `/sud/<id>/`, `/rezept/<id>/`,
`/verkostung/<id>/` und `/bier/<id>/` mit passendem Titel und Bild, die sofort zur eigentlichen Seite weiterleiten.
Angefragt wird wie von einem Gast: nur öffentliche Sude und Rezepte, abgeschlossene Verkostungen und Biere mit
Kronkorken-Bild bekommen eine Seite. Geplante Verkostungen bekommen ebenfalls eine Seite; sie leitet zur
Ankündigung (`verkostung.html?a=…`). `404.html` fängt Adressen wie `/sud/<id>/` ab, für die (noch) keine
Vorschauseite gebaut wurde, und leitet trotzdem richtig weiter. Alles andere zeigt beim Teilen das allgemeine Logo (`assets/og-default.png`).

## Lokal ansehen

Im Ordner einen kleinen Server starten und <http://localhost:8000> öffnen:

```bash
python3 -m http.server
```

Die Seite spricht dabei mit der echten Datenbank.

## Bibliothek und Schriften

`vendor/` und die Schriftdateien in `fonts/` stehen nicht im Repo. Beim Veröffentlichen holt sie GitHub Actions
(`.github/workflows/pages.yml` → `scripts/assets.sh`) in fest eingestellten Versionen. Zum lokalen Testen einmal
`./scripts/assets.sh` ausführen (braucht Node.js und Internet).

## Tests

```bash
python3 tests/run_tests.py   # Klicktests
node tests/brau_test.js      # Rechentests (Umrechnen, IBU, EBC, MMuM-Import)
```

Klickt alle Bereiche am Computer und in Handygröße durch – gegen eine Attrappe, die echte Datenbank bleibt unberührt.
