# lib – gemeinsame Hilfsbausteine

Eigene Bausteine ohne Bezug zu einem Bereich. Jede Datei ist ein einfaches Skript (kein Build-Schritt) und legt
ein globales Objekt an. Die Bereiche binden sie per `<script>` ein. `lib/` greift nie auf einen Bereich zu (braucht aber `core/core.js`).

| Datei | Global | Wozu |
|---|---|---|
| `brau.js` | `Brau` | Brau-Rechnungen: Stammwürze aus Schüttung/Ausbeute, IBU (Tinseth), Farbe, Alkohol (Balling, Refraktometer nach Terrill), Karbonisierung, MMuM-Import/-Export. Tests: `tests/brau_test.js` |
| `bilder.js` | `Bilder` | Alles rund um Fotos (siehe unten). Tests: `tests/exif_test.js` und die Bildabläufe in `tests/run_tests.py` |
| `symbole.js` | `Symbole` | Gezeichnete Symbole: Biergläser nach Braustil, Zutaten, Braugeräte (siehe unten) |
| `dolden.js`, `dolden-daten.js`, `dolden.css` | `Dolden` | Hopfendolden, die Avatare der Verkoster (siehe unten) |
| `qr.js` | `QR` | QR-Codes im Browser, ohne fremden Dienst |
| `bierform.js` | `BierForm` | Biere laden (inkl. wie oft/wann zuletzt verkostet), Suche + Filter-Chips, Formular zum Anlegen/Bearbeiten. Genutzt vom Bierkeller und von „Bier hinzufügen“ in der Verkostung |

## bierimport.js

Kasten „Automatisch ausfüllen“ über dem Formular „Neues Bier“ (`BierImport`): Link, Text, Foto oder Sprache gehen an die
Edge Function `bier-lesen`, das Ergebnis füllt das Formular vor. Gespeichert wird erst mit dem Formular. Ein Foto wird
zugleich Flaschenbild (`Bilder.mittig`), ein Link landet als Quelle in der internen Notiz.

## dolden.js

`dolden-daten.js` enthält die Zeichnungen, `dolden.js` setzt sie zusammen. Ein Profil ist ein kleines Objekt
(`{farbe, gesicht, wimpern, frisur, haar, bart, schleife, korken, brille, krug}`); unbekannte Werte fallen auf den Startwert zurück.

- `Dolden.dolde(profil, geste)` liefert SVG-Text; Gesten: `prosten`, `schaum`, `kuss`, `zwinkern`, `verliebt`, `huepfen`.
- `Dolden.warten(profil, szene)` liefert eine Warteszene in Schleife: `umschauen`, `denken`, `ruehren`, `einschenken`, `schreiben`, `einnicken`, `fertig`.
- `Dolden.baukasten({titel, profil, knopf, speichern, zu})` öffnet den Baukasten im Seitenblatt.
- `Dolden.mitbringen({name, setzen, suchen, geaendert, gruss, zu})` läuft direkt nach dem Beitreten (Verkostung und Nasenspiel): Avatar des Kontos oder des Handys, sonst „Bist du das?“, sonst gewürfelt mit Willkommenskarte.
- `Dolden.auswahl({bild, reiter, mitte}, profil, {aendern, punkte})` zeichnet dieselbe Auswahl in eigene Elemente, ohne Blatt und Speichern-Knopf (Kontoseite, `core/konto.js`).
- `Dolden.ausName(name)` liefert den Standard für alle ohne eigene Dolde: ohne Haare und Extras, Grünton aus dem Namen.
- `Dolden.vorstellen({titel, text, profil, wuerfeln, gestalten, zu, ueber})` zeigt die Karte mit großem Avatar, „Neu würfeln“ und „Gestalten“ (`ueber`: über dem Seitenblatt).
- `Dolden.gemerkt()` / `Dolden.merken({token, name, profil})`: die Dolde dieses Geräts (`kb_dolde`).

Schlüssel und die Reihenfolge der Farben nicht ändern, sie stehen in gespeicherten Profilen. Neues hinten anfügen.

## symbole.js

Flächige Symbole im Feld 64 × 64, Hopfen in Grün. Größe per CSS (`.zeichen`, Standard 24px), Abstand zum Text mit `.mit-zeichen`.

- `Symbole.zeichen(name, {klein})` liefert SVG-Text, unbekannte Namen ergeben einen leeren Text. `klein: true` unter 30 px.
- `Symbole.glasFuer(stil)` liefert das Glas zum Bierstil, ohne Treffer den Willibecher.
- Gläser: `pils`, `willi`, `stange`, `alt`, `weizen`, `wit`, `pint`, `ipa`, `stout`, `tulpe`, `schwenker`, `kelch`, `schale`, `teku`, `mass`, `stein`.
- Zutaten: `wasser`, `gerste`, `malz`, `roestmalz`, `weizenaehre`, `hafer`, `hopfen`, `pellets`, `hefe`, `zucker`, `orange`, `koriander`.
- Braugeräte: `kessel`, `loeffel`, `thermometer`, `spindel`, `gaerfass`, `flasche`, `kronkorken`, `fass`.

## bilder.js

### Speicher
- Bucket `bilder` (öffentlich lesbar): Sude, Rezepte, Biere, Titelbilder, „Fotos vom Brautag“.
- Bucket `verkostung-galerie` (privat): Galerie der Verkostungen. Anzeige nur über kurzlebige signierte Links
  (`galerieSignierteUrls`). Gäste laden über die Edge Function `galerie-hochladen` hoch und sehen die Galerie über `galerie-ansehen`.
- Zu jedem Bild `name.jpg` gibt es `name_t.jpg` (Vorschau). Wurde ein Bild zugeschnitten, liegt das unbeschnittene
  Foto als `name_b.jpg` daneben (max. 1600 px), damit man den Ausschnitt später ändern kann.
- Neue Datei = neuer Name (Zeitstempel im Pfad). So greift der lange Browser-Cache (`cacheControl` 1 Jahr) nie
  auf ein altes Bild.

### Zuschnitt (seit 07.11.2026)
- `waehlen({form, titel, vorlage, datei})` öffnet den Bild-Dialog: Datei wählen (oder `datei` übergeben), Rahmen
  über dem ganzen Bild verschieben/aufziehen, Ecken greifen.
  - `form: "rund"` (Kronkorken, 600×600), `"hoch"` (Flasche, 600×800, 3:4), `"frei"` (Fotos: Schnellknöpfe
    Frei / Ganzes Bild / 1:1 / 4:3 / 16:9, dann ein zweiter Schritt für die quadratische Vorschau).
  - Rückgabe `{gross, klein, basis, basisPfad, ausschnitt:{rahmen, quadrat}}`, Koordinaten als Anteile 0…1.
- `hochladen(basis, blobs, {bucket})` lädt Groß- und Vorschaubild hoch, bei Zuschnitt dazu das Basisbild, und legt
  einen Eintrag in der Tabelle `bild_ausschnitte` an (pfad → basis_pfad, rahmen, quadrat).
  Wurde das **ganze** Foto übernommen (nur bei „frei“), gibt es kein zusätzliches Basisbild: Das Großbild ist dann
  selbst die Grundlage. Das spart Speicher.
- `ausschnittAendern(pfad, {art, titel, basis, bucket})` öffnet den Dialog mit dem gespeicherten Ausschnitt auf dem
  Basisbild und legt ein neues Bild an. Ältere Bilder ohne Eintrag lassen sich nur enger schneiden.
- `ohneZuschnitt(datei)` liefert dasselbe Ergebnis wie „Übernehmen“ ohne Anfassen (für Mehrfach-Uploads).
- Tabelle und Rechte: `features/brews/schema/11_kronkorken_flasche_ausschnitte.sql`.

### Löschen
`loeschen(pfad, {bucket})` prüft vorher mit `nochVerwendet`, ob das Bild noch irgendwo hängt (Sud, Rezept, Bier,
Verkostung, Galerien). Sud und verknüpftes Bier teilen sich Kronkorken und Flasche (dieselbe Datei). Ist das Bild
Grundlage eines anderen Ausschnitts, bleibt das Großbild liegen und nur die Vorschau geht. Ein Basisbild wird
erst gelöscht, wenn kein Ausschnitt es mehr braucht.

### Bausteine für die Oberfläche
- `feldHtml` / `feldVerdrahten`: ein Bildfeld im Formular mit Knöpfen Neu / Ausschnitt ändern / Entfernen.
- `galerieModul(cfg)`: komplette Galerie mit Raster, Ablage für mehrere Fotos (je Foto Bildunterschrift und
  „Zuschneiden“), Drag & Drop, Bearbeiten (Bildunterschrift, Aufnahmedatum, „Ausschnitt ändern“) und Löschen mit
  Rückfrage. Der Aufrufer liefert nur die Tabellenzugriffe (`einfuegen`, `aendern`, `entfernen`). Genutzt von
  „Fotos vom Brautag“ (`features/brews/brews.js`) und der Verkostungs-Galerie (`features/tastings/admin.js`).
  `beschaeftigt()` sagt, ob gerade etwas offen ist (dann kein automatisches Neuladen).
- `zeigen`: Großansicht mit Wischgeste, von allen Galerien genutzt.
- `platzhalter`, `bier`: gezeichnete Kronkorken, wenn kein Foto da ist.
- `exifDatum` (eigener kleiner EXIF-Parser), `alsJpegDatei` (HEIC → JPEG; lädt dafür einmalig `heic2any` von
  einem CDN – die einzige externe Laufzeit-Abhängigkeit).

### Speicherplatz (Free-Plan)
1 GB Speicher, 5 GB Abruf pro Monat. Stand 07.11.2026 belegt: etwa 61 MB. Ein Foto kostet grob 0,3–0,6 MB, mit
Basisbild etwa das Doppelte. Den Verbrauch zeigt Supabase unter *Settings → Usage*.
