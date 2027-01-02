# core – gemeinsamer Kern

Wird von jeder Seite geladen, vor dem Code des jeweiligen Bereichs.

| Datei | Inhalt |
|-------|--------|
| `core.js`  | Supabase-Client, Anmeldung, Passwort vergessen/festlegen, Rechte (`KB.darf`), Menü, Seitenblatt, Hilfsfunktionen. Stellt alles unter `window.KB` bereit. |
| `konto.js` | Kontoseite: Dolde, Name, Passwort, Brauerei, Abmelden. `openKonto()` lädt sie erst beim Tippen auf die Dolde oben rechts. |
| `gast.js` | „Deine Seite“ für Gäste ohne Konto und „Deine Abende“ im Konto (`supabase/gaeste.sql`, beschrieben in `features/tastings/README.md`). `KB.openGast(schlüssel)` lädt sie. |
| `gaeste.js` | „Gäste“ auf der Kontoseite: Links schicken, zusammenführen, abtrennen. Nur mit dem Recht „verkostungen“. |
| `verwaltung.js` | Abschnitt „Als Admin“ der Kontoseite mit Unterseiten (Rollen, Rechte je Person, Einladen, Bierstile). Lädt nur für Admins. |
| `base.css` | Farben (hell/dunkel), Schriften, Kopf, Menü, Knöpfe, Formulare, Seitenblatt, Ranglisten, aufklappbare Details, Fußzeile, Textseiten, Logo-Animation |

## Logo-Animation

Das Logo im Seitenkopf (`.brand-mini`) steht als SVG direkt in den vier Hauptseiten (nicht in Impressum und Datenschutz), damit seine Teile animiert werden können
(`.kb-bottle`, `.kb-cap`, `.kb-liquid-rect`). Die Flasche staucht sich, schnellt hoch, der Kronkorken schießt heraus,
und die Flasche läuft leer und füllt sich wieder. Das spielt einmal beim Laden der Seite und erneut bei jedem
Maus-Hover über das Logo. Auf Touch-Geräten, die kein echtes Hover haben, spielt es nur beim Laden.
Ablauf in `base.css` (Keyframes), Auslösen in `core.js` (`kbPlayLogoAnim`, setzt die Klasse `.kb-run`).
Wer das Logo austauscht, muss diese Klassen im SVG beibehalten.

## So hängt sich ein Bereich ein

```js
KB.seite = {
  start()  { /* einmalig: Knöpfe verdrahten */ },
  chrome() { /* Kopfzeile je nach Rolle anpassen (optional) */ },
  async laden() { /* Daten laden und anzeigen – läuft nach jeder An-/Abmeldung erneut */ },
  konto: [{zeichen, titel, zusatz, tun}], // zusätzliche Zeilen unter „Brauerei“ auf der Kontoseite (optional, nur Braumeister)
};
```

Wichtige Helfer: `KB.sb` (Supabase), `KB.state` (session, profile), `KB.isBM()`, `KB.isAdmin()`, `KB.sheet()`,
`KB.toast()`, `KB.notice()`, `KB.fehlertext()`, `KB.esc()`.

## Gemeinsame Bausteine (seit 07.11.2026)

- `KB.bestaetigen(titel, text, knopf, ok, gefahr = true)` – die eine Rückfrage vor dem Löschen/Entfernen für
  alle Seiten. Eigenes kleines Fenster (`.frage`), funktioniert also auch über einem offenen Seitenblatt.
- `.nur-maus` – blendet Hinweise aus, die nur mit Maus/Trackpad Sinn ergeben (Dateien hierher ziehen), auf
  Touch-Geräten aus.
- `.toast` rückt automatisch über feste untere Knopfleisten (Sud bearbeiten, Assistent, Seitenblatt).
- `KB.aktionZeichen(name)` – Symbol aus `AKTION_ZEICHEN` als SVG, für Zeilen mit `.vw-liste`.
- `KB.aktionenZeile([Adresse, Text], titel, punkte)` – Kopfzeile jeder Detailseite (seit 01.01.2027): links zurück,
  rechts höchstens der Stift und die drei Punkte. Punkte mit `direkt: true` stehen als eigener Knopf da, der Rest im
  Menü (am Handy von unten, am Rechner unter den drei Punkten), `gefahr: true` abgesetzt in Sudrot. Neue Aktionen
  kommen ins Menü, nicht als weiterer Knopf auf die Seite.
- Fußzeile auf allen Seiten: „Koldingbräu · JFNLNF · Eimsbüttel · Sereetz“. Abschnittsüberschriften überall
  in `--amber`.

## Verwaltung und Rechte (seit 01.01.2027)

- Ein Tipp auf die eigene Dolde oben rechts öffnet die Kontoseite im Seitenblatt: Dolde und Name, dann Brauerei, Für dich,
  Als Admin, Abmelden. „Brauerei“ steht oben, weil Bierkeller und Nasenspiel an Handy und iPad nur dort zu finden sind.
- Gestalten (`Dolden.auswahl`): Dolde und Name bleiben an derselben Stelle stehen, darunter Reiter und Auswahl. Jede Wahl
  gilt sofort, gespeichert wird gesammelt im Hintergrund. Auch ein Tipp auf die Dolde selbst führt dorthin.
- Oben links steht statt des Kreuzes der Weg zurück, auf der Kontoseite zum Bereich, aus dem man kam.
- Jede Zeile öffnet eine Unterseite mit Zurück-Knopf. Neue Einstellungen gehören auf eine Unterseite.
- Die Dolde gehört fest zum Konto (`profile.dolde_id`, `supabase/konto_dolde.sql`) und gilt auch am Verkostungstisch. Beim
  ersten Gestalten fragt die Seite „Ist das deine?“, wenn es Dolden mit demselben Vornamen gibt.
- Rollen: Admin, Braumeister, Gesperrt. Je Braumeister lassen sich einzelne Rechte abschalten (`RECHTE` in `core.js`,
  gespeichert in `profile.rechte_aus`). Ansehen dürfen Braumeister immer alles.
- In der Oberfläche: `KB.isBM()` fürs Ansehen, `KB.darf("sude")` für Knöpfe, die etwas ändern.
- Ein neues Recht braucht drei Stellen: `RECHTE` in `core.js`, die erlaubten Werte und Policies in `supabase/rechte.sql`
  (als neue Migration) und `KB.darf(…)` im Bereich.

## Bilder zuschneiden (seit 07.11.2026, `lib/bilder.js`)

- **Ein Dialog für alle Bildfelder** (`Bilder.waehlen`): ganzes Foto mit Rahmen darüber – innen ziehen =
  verschieben, Ecken ziehen = Größe (Griffe ≥ 44 px). Kronkorken bleibt rund (1:1), Flasche 3:4; alle anderen
  Bilder frei, mit Schnellknöpfen (Frei, Ganzes Bild, 1:1, 4:3, 16:9) und zweitem Schritt für das quadratische
  Vorschaubild. Gross/klein werden aus dem Foto in voller Auflösung geschnitten.
- **„Ausschnitt ändern“** an jedem Bildfeld: Beim Hochladen werden zusätzlich das unbeschnittene Foto (max. 1600 px,
  `…_b.jpg`, „Variante B“ – rund 450 statt 250 KB pro Bild) und der Ausschnitt (Tabelle `bild_ausschnitte`,
  Anteile 0…1) gespeichert. Neu zuschneiden erzeugt immer einen **neuen Dateinamen** (Bilder werden ein Jahr lang
  im Browser zwischengespeichert). Altbilder ohne Basisbild lassen sich nur enger schneiden; ihr altes Großbild
  wird dabei zum Basisbild.
- **Sicheres Löschen** (`Bilder.loeschen`): löscht nur, was keine Zeile in sude/rezepte/biere/verkostungen mehr
  verwendet (Sud und Bier teilen Bilder), räumt den Ausschnitt-Eintrag und ein nicht mehr gebrauchtes Basisbild mit auf.
- Speicher-Stand 07.11.2026: Free-Tarif, 61 MB von 1 GB belegt.

## Regeln

- Bereiche greifen nur auf `core/` und `lib/` zu, nie direkt auf einen anderen Bereich. Verbindungen laufen über Links
  und die Datenbank.
- Rechte immer in der Datenbank absichern; die Oberfläche blendet nur aus.
