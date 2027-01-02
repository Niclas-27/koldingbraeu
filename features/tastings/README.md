# Bereich: Verkostungen

**Wozu:** Verkostungsabende mit Freunden – etwa sechs Biere nebeneinander probieren, am Handy bewerten,
am Ende das Ranking aufdecken. Die Ergebnisse fließen in die Liga.

**Seite:** `verkostung.html` mit vier Ansichten

| Adresse | Ansicht | Für |
|---------|---------|-----|
| `verkostung.html` | Übersicht: bisherige Verkostungen als Karten | alle; oben eine Karte, wenn ein Abend ansteht oder läuft |
| `?v=<code>` | Mitmachen: Name eingeben, Bewertungsbogen, Fotos | Gäste (Link im QR-Code) |
| `?id=<uuid>` | Leiten: je Phase nur, was gerade dran ist (siehe „Leitungsseite“) | Braumeister / Admin |
| `?e=<uuid>` | Ergebnisseite: Rangliste (blind: mit Probenbuchstabe), Einzelnoten, Profil, Kommentare; für Teilnehmer die Fotos vom Abend | alle (nur abgeschlossene) |

Ablauf: *In Vorbereitung* → *Läuft* → *Abgeschlossen*. Beim Abschließen sieht der Braumeister erst, wer noch fehlt und ob die Texte da sind, danach sehen
alle die Siegerehrung und dann die Rangliste (siehe „Abschluss“ unten).

## Wer darf was

| Rolle | Darf |
|-------|------|
| Gast | per Code beitreten (nur Name), bewerten solange „Läuft“, eigene Bewertung ändern; Ergebnisse lesen |
| Braumeister | Verkostungen und Biere anlegen/bearbeiten, Status setzen, Bewertungen ausblenden; alle Namen und Kommentare sehen |
| Admin | zusätzlich löschen (auch einzelne Teilnehmer samt ihrer Bewertungen), Bewertungen ändern und nachtragen (mit Vermerk und ursprünglicher Note), Bierstile ergänzen |

Öffentlich (Ergebnisseite): Teilnehmernamen, Noten, Kommentare **ohne** Zuordnung. Wer welche Note gab, sehen nur Braumeister. Die Galerie-Fotos sind nicht öffentlich – sehen dürfen sie nur Braumeister und die Teilnehmer dieser Verkostung (siehe „Bilder“ unten).

## Dateien

Die Skripte teilen sich den globalen Gültigkeitsbereich der Seite und werden in dieser Reihenfolge geladen:

| Datei | Inhalt |
|-------|--------|
| `common.js` | Konstanten (Merkmale, Schlagworte), Adress-Parameter, Helfer, Rangliste |
| `form.js` | Bewertungsbogen (`bogenZeigen`) – von Gästen und vom Admin genutzt |
| `dolden.js` | Hopfendolden der Gäste: wiederfinden, auswählen, Tisch |
| `guest.js` | Gäste-Ansicht `?v=` |
| `overview.js` | Übersicht ohne Parameter |
| `results.js` | Ergebnisseite `?e=` |
| `admin.js` | Braumeister-Ansicht `?id=`, Bierliste, Bier-Formular, Korrekturen |
| `main.js` | wählt die Ansicht |
| `tastings.css` | Gestaltung nur dieses Bereichs |
| `schema/` | Datenbank in der Reihenfolge der Migrationen (Tabellen und Gast-Funktionen → Ergebnisseiten → Admin-Korrekturen) |

QR-Codes erzeugt `lib/qr.js` im Browser – ohne fremden Dienst.

## Bilder

- **Titelbild** (optional) lädt ein Braumeister auf der Leitungsseite hoch (drei Punkte, nach dem Abschluss Abschnitt „Fotos“). Es erscheint vor dem Start und auf der Ergebnisseite. Öffentlich sichtbar.
- **Vorschau in „Bisherige Verkostungen“**: standardmäßig eine Reihe eckiger Bierdeckel aus den Kronkorken der Biere (`Bilder.deckelVorschau` in `lib/bilder.js`, als SVG im Browser gezeichnet, Verdrehung fest je Verkostung). Ohne Biere zeigt die Karte das Titelbild. Den Schalter „Eigenes Foto als Vorschau“ gibt es seit 01.01.2027 nicht mehr; die Spalte `verkostungen.eigenes_foto` bleibt ungenutzt.
- **Vorschau auf der Einladungsseite `?a=`** (`announce.js`, Klasse `.ank-seite`, Daten aus `vk_ankuendigung`): dieselbe Bierdeckel-Reihe, wenn die Verkostung nicht blind ist, Biere hat und kein Titelbild gesetzt ist.
- **Fotos vom Abend für Teilnehmer** (seit 10.11.2026): Wer eingecheckt ist (Code + Name, persönlicher Schlüssel im Browser), sieht die ganze Galerie – während des Abends in der Gästeansicht, nach dem Abschluss unbegrenzt auf der Ergebnisseite; als Raster mit „von <Name>“ und Vollbild zum Durchwischen (`Bilder.zeigenRoh`). Neue Fotos sind sofort sichtbar; unpassende löscht ein Braumeister. Die Edge Function `galerie-ansehen` prüft den Schlüssel und liefert signierte Links (1 Stunde); Besucher ohne Teilnahme sehen auf der Ergebnisseite keinen Hinweis auf die Galerie. Angemeldete Braumeister sehen sie dort seit 01.01.2027 immer, auch ohne passenden Schlüssel auf dem Gerät (`galerieFuerBraumeister` in `results.js`, direkt über RLS). Die Ergebnisseite kennt den Code nicht: sie schickt alle im Browser gespeicherten Gast-Schlüssel (`kb_gast_<code>`, `kb_gast_e_<id>`, max. 20) mit der Verkostungs-ID. Für ein neues Gerät gibt es den persönlichen Link `?v=<code>&t=<schlüssel>` („Meinen Link teilen“); die Gästeseite übernimmt den Schlüssel und entfernt ihn aus der Adresszeile. Gemeinsamer Code: `gastGalerie*` in `common.js`. Kein Schutz gegen Screenshots oder Weitergabe des persönlichen Links.
- **Galerie** (27.10.–10.11.2026 nur für Braumeister/Admin sichtbar): Teilnehmer laden während der Verkostung bis zu neun Fotos hoch (bis 10.11.2026: drei; Knopf „+ Foto hinzufügen“). Ihr Zuschnitt hat seit 10.11.2026 nur einen Schritt (`Bilder.waehlen({ohneVorschau: true})`, Vorschau-Quadrat mittig). Das läuft über die Edge Function `galerie-hochladen`, die Code, persönlichen Schlüssel, Status und das Limit prüft – Teilnehmer haben keinen direkten Speicherzugriff. Die öffentliche Ergebnisseite zeigt die Galerie nicht mehr. Braumeister sehen die Galerie in der Verwaltung über kurzlebige Signed URLs (`Bilder.galerieSignierteUrls`) und können ebenfalls Fotos ergänzen/löschen. Seit 07.11.2026 nutzt die Verwaltung dasselbe Galerie-Modul wie „Fotos vom Brautag“ (`Bilder.galerieModul`): mehrere Fotos auf einmal (Auswahl oder Drag & Drop), je Foto Bildunterschrift und Zuschnitt vor dem Hochladen, nachträglich Bildunterschrift, Aufnahmedatum und „Ausschnitt ändern“ (auch für Gäste-Fotos; unter Gäste-Fotos steht „von <Name>“). Spalten `bildunterschrift`/`aufgenommen` und die Update-Policy: `schema/14_galerie_beschriftung.sql`. Während Ablage oder Bearbeiten offen sind, setzt das Live-Neuladen der Verwaltung aus. Gäste schneiden ihr Foto ebenfalls zu; `galerie-hochladen` nimmt dafür optional `ausschnitt` (JSON) und `basis` (unbeschnittenes Foto, nur wenn wirklich beschnitten) an und legt einen Eintrag in `bild_ausschnitte` an; `galerie-loeschen` räumt Basisbild und Eintrag mit weg.
- **Bierbilder**: je Bier optional *Kronkorken* (rund zugeschnitten) und *Flasche* (hochkant). Seit 07.11.2026 teilt ein eigenes Bier mit seinem verknüpften Sud dieselben Kronkorken-/Flaschen-Dateien (Auswahl des Suds übernimmt fehlende Bilder; Speichern zieht den Sud mit). In Listen, Liga und Podest wird nur die Kronkorken-Form gezeigt: ein vorhandenes Kronkorken-Bild, sonst ersatzweise das Flaschenbild, in Kronkorken-Form zugeschnitten (gezackter Kreis); gibt es keins, zeichnet `lib/bilder.js` einen Platzhalter-Kronkorken in der typischen Farbe des Bierstils. In den aufgeklappten Bierdetails (Ergebnisseite, Liga, Admin-Probendetail) zeigt `Bilder.bierFotos` zusätzlich beide hochgeladenen Fotos größer nebeneinander, wenn vorhanden. Öffentlich sichtbar.
- **Löschen**: Braumeister können jedes Galerie-Foto löschen (✕ in der Galerie). Teilnehmer können, solange die Verkostung nicht abgeschlossen ist, ihr zuletzt hochgeladenes Foto selbst wieder entfernen (Link „Zuletzt hochgeladenes Foto entfernen“) – über die Edge Function `galerie-loeschen` (gleiche Code/Schlüssel-Prüfung wie beim Hochladen, kein Foto-Picker, immer nur das jüngste eigene Foto). Beim Löschen einer Verkostung gehen Titelbild und Galerie mit.
- Speicher: Titelbild/Bierbilder im öffentlich lesbaren Bucket `bilder` (Pfade `verkostungen/<id>/titel-…jpg`, `biere/<id>/kronkorken-…jpg`); Teilnehmer-Galerie im **privaten** Bucket `verkostung-galerie` (Pfade `verkostungen/<id>/galerie/<uuid>-…jpg`), lesbar nur für Braumeister/Admin per RLS-Policy. Zu jedem Bild gibt es `…_t.jpg` als Vorschau. Schema: `schema/04_images.sql` (öffentlicher Bucket), `schema/09_galerie_privater_bucket.sql` (privater Bucket + `vk_laden`/`vk_ergebnis` ohne Galerie-Pfade).

## Gästeseite während der Verkostung (seit 02.01.2027)

Solange die Verkostung läuft, zählt nur sie (`body.verkostet`, gesetzt in `gastZeigen`): kein Logo, keine Zeile mit Datum, Ort
und Teilnehmern, kein Titelbild, kein „läuft“. Oben stehen der Titel und der Tisch als Gruppenbild, dann die Biere. Das nächste
offene Bier hat einen gefüllten Knopf „bewerten“. „Fotos“ ist ein fester Knopf unten rechts und öffnet ein Blatt zum Ansehen und
Hochladen (`gastFotosZeigen`); das ist am Abend der einzige Ort zum Hochladen, auch für Braumeister. Die eigene Dolde steht nicht
noch einmal extra da, sie sitzt am Tisch. Von der Fußzeile bleiben nur Impressum und Datenschutz.

## Hopfendolden (seit 27.12.2026)

Jeder Gast hat eine Hopfendolde als Avatar. In allen sichtbaren Texten heißt sie „Avatar“ (Niels, 02.01.2027), im Code weiter Dolde. Zeichnung und Baukasten liegen in `lib/dolden.js`, der Ablauf in `dolden.js`.

- **Wiederfinden ohne Konto:** Dasselbe Handy kennt seine Dolde noch (`kb_dolde` im Browser) und setzt sie beim Beitreten von
  selbst an den Tisch. Weil Safari den Browser-Speicher nach längerer Pause löschen kann, sucht die Seite sonst nach dem
  Rufnamen (erstes Wort, „Niels“ findet „Niels F.“) und fragt „Bist du das?“. Der Name genügt bewusst als Ausweis: Es geht
  nur um die Dolde, Bewertungen bleiben am persönlichen Schlüssel. Wer heute schon am Tisch sitzt, ist nicht wählbar.
- **Neu dabei (seit 01.01.2027 ohne Zwischenschritt):** Beitreten würfelt eine Dolde und setzt sie gleich an den Tisch, denn viele
  Gäste wollen nur mitspielen. Die Willkommenskarte zeigt sie einmal groß über die halbe Höhe, mit
  kurzer Erklärung, „Neu würfeln“, „Gestalten“ (Baukasten) und „Passt, los geht’s“ (`Dolden.mitbringen` in `lib/dolden.js`, gemeinsam mit dem Nasenspiel). Später: eigenen Avatar am
  Tisch antippen → „Meinen Avatar ändern“.
- **Willkommen:** Nach dem Beitreten kommt unten kurz eine Karte ins Bild, die eigene Dolde macht darin eine zufällige Geste
  (`willkommen`), und zwar erst, wenn feststeht, welche Dolde es ist. Antippen schließt sie.
- **Tisch:** `vk_tisch` liefert die Dolden an alle mit Code, die Namen nur an Teilnehmer und Braumeister. Seit 29.12.2026 als
  Gruppenbild (`gruppeHtml`): ein Brett, bei 7, 16 und 34 Leuten kommt je eine Reihe dazu, die eigene Dolde steht vorn in der
  Mitte. Bis sechs Leute stehen die Namen darunter und wer alle Biere bewertet hat, hält einen Bierkrug; darüber ein Satz.
  Antippen neben den Dolden oder auf die eigene zeigt alle mit Namen.
- **Zuprosten (Easteregg, seit 01.01.2027):** Wer am Tisch oder in der Liste eine fremde Dolde antippt, stößt mit ihr an: Auf
  beiden Handys kommt unten kurz eine Karte, auf der die zwei Krüge klirren. Nirgends angekündigt, erst die Karte beim
  Angestoßenen verrät es. Während eines offenen Blatts (Bewertungsbogen) wartet sie, je Gast
  höchstens eine. Technik: Supabase Realtime, Broadcast im Kanal `tisch-<code>`, ohne Tabelle und ohne Speichern.
  Verschickt werden nur eine Zufallskennung und zwei Platznummern. Wer den Code hat, könnte ein Prost fälschen, mehr nicht.
  **Zustellung (seit 02.01.2027):** iPhones legen die Verbindung bei gesperrtem Bildschirm oder App-Wechsel still. Die Seite
  verbindet sich beim Zurückkehren neu; ein Prost wird alle 3 Sekunden wiederholt, bis das andere Handy es quittiert, höchstens
  2 Minuten. So kommt es auch an, wenn der andere erst dann entsperrt. Bis dahin steht auf der Karte „Ist unterwegs …“,
  nach 3 Sekunden „Kommt an, sobald … die Seite offen hat.“. Das gilt auch für Plätze, an denen niemand mehr sitzt (ausgetragen).
  iPhones holen Tabs auch mit altem Code aus dem Speicher: Ein Prost ohne Kennung wird deshalb angezeigt (ohne Quittung, je Gast
  höchstens alle 15 Sekunden), und Wiederholungen heißen `nochmal`, damit eine alte Seite sie nicht jedes Mal neu anzeigt.
- **Ohne eigene Dolde:** der Standard (`Dolden.ausName`), seit 02.01.2027 nur die Dolde ohne Haare und Extras, der Grünton
  ergibt sich aus dem Namen. Gilt auch rückwirkend für alle Abende vor den Dolden. Nichts wird gespeichert.
- **Ergebnisseite:** oben dasselbe Gruppenbild (`vk_runde`, `schema/22_runde.sql`), seit 02.01.2027 an jedem Abend. Die eigene Dolde steht in den Einzelnoten auf der eigenen Note, nur auf dem eigenen Gerät (`kb_dolde`).
- **Fotos vom Abend:** Wer geknipst hat, lehnt als Dolde unten links an der Ecke des Fotos (seit 01.01.2027), wenn der Name in der Runde eindeutig ist.
- **Konto oben rechts (seit 31.12.2026):** Angemeldete sehen auf allen Seiten ihre Dolde statt der Initialen (`avatarSetzen` in
  `core/core.js`). Seit 01.01.2027 lässt sie sich auf der Kontoseite gestalten und gehört dann fest zum Konto
  (`supabase/konto_dolde.sql`): Angemeldet sitzt sie beim Beitreten ohne Nachfrage am Tisch, Änderungen gelten an beiden
  Stellen, und „Bist du das?“ bietet sie niemand anderem mehr an. Bis dahin wird sie über den Rufnamen gefunden.
- **Zurückhaltung (Wunsch Niels):** Dolden nur dort, wo ohnehin ein Name steht; klein, still, höchstens einmal groß pro Seite.
- **Grenze:** Fremde Dolden stehen nie an einer Note oder einem Kommentar, denn wer was vergeben hat, sehen nur Braumeister.
- **Braumeister** sehen die Dolden auf der Leitungsseite unter „Am Tisch“; löschen geht, indem man den Gast antippt.
- **Datenbank:** Tabelle `dolden`, Spalte `teilnehmer.dolde_id`, Funktionen `vk_tisch`, `vk_dolde_suchen`, `vk_dolde_setzen`
  (`schema/21_dolden.sql`), `vk_runde` (`schema/22_runde.sql`). Fehlen sie, läuft die Verkostung ohne Dolden weiter.

## Deine Seite: Historie ohne Konto (seit 02.01.2027)

Gäste haben eine eigene Seite mit Durchschnittsnote, Abenden, allen Noten und Kommentaren, Avatar und persönlichem Link.
Ansicht: `core/gast.js`, Datenbank und Begründungen: `supabase/gaeste.sql`.

- **Zugang:** oben rechts Avatar und Vorname, sobald das Handy den Gast kennt (`kb_gaeste`), dazu eine Zeile auf der
  Ergebnisseite. Während der Verkostung nicht, da zählt nur das Bewerten.
- **Zuordnung:** Nach dem Beitreten verbindet `vk_gast_merken` (`gastSeiteMerken` in `dolden.js`) den Abend mit dem Gast, den
  das Handy zu diesem Namen kennt, sonst beginnt ein neuer. **Der Name allein öffnet nie eine Seite.** Auch der Schlüssel
  der Dolde nicht, den bekommt über „Bist du das?“ jeder mit demselben Vornamen.
- **Neues Handy:** persönlicher Link (`verkostung.html#gast=…`; hinter dem #, damit er nicht in Server-Protokollen landet).
  Ist er weg, schickt ein Braumeister einen neuen, der alte gilt dann nicht mehr. Wer ohne Link neu beitritt, steht doppelt
  in der Gästeliste; nach dem Zusammenführen sieht auch das neue Handy alles.
- **Gäste verwalten:** Kontoseite → Gäste (`core/gaeste.js`, Recht „verkostungen“): Link schicken, zusammenführen, abtrennen.
  Die Abende vor dem 02.01.2027 sind nach Namen zusammengelegt. **Vor dem ersten Link kurz prüfen**, ob alle stimmen.
- **Mitspielende Braumeister** finden ihre Abende über das Konto („Deine Abende“), ohne Link.

## Datenbank in Kürze

Tabellen `verkostungen`, `proben`, `biere`, `bierstile`, `teilnehmer`, `bewertungen`, `vorschlaege`.
Gäste haben **keinen** Tabellenzugriff, sondern nur die Funktionen `vk_beitreten`, `vk_laden`, `vk_bewerten`,
`vk_vorschlagen` (mit Code + persönlichem Schlüssel). Öffentlich: `vk_archiv`, `vk_ergebnis`, `vk_runde`, `vk_angekuendigt`, `liga_daten`.
Nur Admin: `vk_admin_bewerten`, `vk_admin_teilnehmer`, `vk_admin_teilnehmer_loeschen`.

`vk_angekuendigt()` zeigt nicht angemeldeten Besuchern auf der Übersichtsseite anstehende Verkostungen
(„In Vorbereitung“ und „Läuft“) als Ankündigung – Titel, Datum, Ort und, wenn nicht blind, die Biere. Keinen
Code und keine Teilnehmernamen; bei blinden Verkostungen bleiben auch die Biernamen verborgen (nur die Anzahl).

## Farbcodierung der Noten (seit 31.10.2026)

Jede angezeigte Note/Schnitt (0–10) – in der Übersicht, der Gäste-Ansicht, der Verwaltung, der Ergebnisseite und
in der Liga – ist farbcodiert: Grün ab 7,0, Bernstein 4,0–6,9, Rot darunter. Gemeinsame Funktion `gradeCls()` in
`core/core.js`, Farben in `core/base.css` (`.grade`, `.kw b`, generische `.g1`/`.g2`/`.g3`); dieselben Grenzen
wie bei den Suden.

## Wirkung auf die Sud-Bewertung (seit 31.10.2026)

Ist ein Bier über `biere.sud_id` mit einem Sud verknüpft, übernimmt dessen Sud-Bewertung automatisch den Schnitt
aus den Bewertungen dieses Biers in abgeschlossenen Verkostungen (ersetzt die bisherige Bewertung, sobald
mindestens eine vorliegt; keine Markierung auf der Sud-Seite). Das übernehmen Datenbank-Trigger –
`schema/10_sud_bewertung_aus_verkostung.sql` – bei jeder Änderung an Bewertungen (neu, geändert, ausgeblendet,
gelöscht), beim Abschließen/Wiedereröffnen einer Verkostung und beim (Neu-)Verknüpfen eines Biers mit einem Sud.
Siehe auch `features/brews/README.md`.

Der Beitritts-Code (Spalte `code`) wird beim Anlegen per Trigger `vk_code_setzen` aus einem Titel-Kürzel und
einem kurzen Zufallsteil gebildet (z. B. `craftbier-q7x2pmz4`), damit der Mitmach-Link lesbarer ist, ohne
erratbar zu werden. Ein späteres Umbenennen ändert den Code nicht mehr.

## Zwischenstand, Reihenfolge, Ergebnisseite (seit 07.11.2026)

- **Kein Live-Zwischenstand für Gäste:** Gäste sehen Noten und Rangliste erst nach dem Aufdecken
  (`guest.js` zeigt den Abschnitt nur bei `status = abgeschlossen`). Zusätzlich liefert `vk_laden()` ab
  `schema/12_zwischenstand_nur_braumeister.sql` die Durchschnittsnoten vorher gar nicht mehr aus – diese
  Migration erst nach dem Veröffentlichen des Frontends ausführen (SECURITY DEFINER, ggf. SQL Editor).
  Braumeister/Admin sehen den Zwischenstand weiter auf der Verwaltungsseite.
- **Reihenfolge nur in der Vorbereitung änderbar:** die ↑↓-Knöpfe verschwinden, sobald die Verkostung läuft,
  damit sich die Buchstaben vor den Gästen nicht ändern. Im Zwischenstand steht die Probe als „Probe B · …“
  in der Unterzeile statt vor dem Namen.
- **Proben heißen A, B, C …** (seit 08.12.2026): Gäste hielten die Probennummern für Plätze. In der Datenbank bleibt
  `proben.nummer` eine Zahl (Reihenfolge, Sortierung); angezeigt wird sie überall als Großbuchstabe über
  `probeKz()` aus `core/core.js` (1 → A, 27 → AA) – Gästeansicht, Verwaltung, Ergebnisseite, Übersicht, Einladung
  und die Bierdeckel-Vorschau (`lib/bilder.js`). Texte bauen `probeTitel()` in `common.js` („Probe C“ bzw.
  „C · Augustiner Hell“). Keine Migration nötig, gilt auch rückwirkend für ältere Verkostungen.
- **Platz ausgeschrieben** (seit 08.12.2026): In den Ranglisten der Verkostungen steht „Platz“ klein über der Zahl
  (`platzHtml()` in `common.js`, `.rank .pl small` in `tastings.css`); die Liga bleibt unverändert.
- **Ergebnisseite ohne Podest** (seit 10.11.2026, Wunsch der Tester): alle Biere in einer einheitlichen Rangliste
  von Platz 1 bis zum letzten, ohne Medaillen oder Hervorhebung; Gleichstand (gleicher Schnitt)
  teilt sich den Platz. Bei Blindverkostungen steht der Probenbuchstabe vom Abend am
  Kronkorken (`.probe-nr`), damit man beim Aufdecken seinen Favoriten wiedererkennt. Seit 08.12.2026 als Etikett
  mit orangem Rahmen statt gefülltem orangem Kreis – der sah nach Platzierung aus.
- **Bierdetails auffindbar** (seit 22.12.2026): Gäste kamen nicht darauf, die Biere anzutippen. Jede Zeile trägt
  deshalb einen „Details“-Knopf mit Pfeil (offen: „Schließen“), der Hinweis steht über der Liste statt darunter.
  Antippbar bleibt die ganze Zeile. Es ist immer nur ein Bier offen (`nurEinsOffen()` in `results.js`); das
  angetippte bleibt dabei an seiner Stelle auf dem Bildschirm stehen. Brauerei und Bierstil stehen aus Platzgründen
  nicht mehr in der Zeile, sondern oben in den Details.
- **Einzelnoten als Kronkorken-Stapel** (seit 22.12.2026, Niels hat aus vier Entwürfen gewählt): je Gast ein Kronkorken
  über seiner Note, alle Noten 0–10 beschriftet, darunter Schnitt und (nur auf dem eigenen Gerät) die eigene Note.
  Viele gleiche Noten rücken enger zusammen (`notenStapel()` in `results.js`).
- **Bogen-Texte** (seit 10.11.2026): „Klarheit“ heißt „Trübung“ (Schlüssel bleibt `klarheit`, Skala klar–trüb), die
  Ja/Nein-Frage heißt „Würdest du dieses Bier weiterempfehlen?“ statt „nochmal trinken?“. Gespeichert wird weiter in
  `bewertungen.nochmal`. Die Frage gibt es seit 13.11.2026 nicht mehr, die Empfehlung seit 22.12.2026 auch nicht.
- Rückfragen vor dem Löschen laufen über das gemeinsame `bestaetigen()` aus `core/core.js`.

## Einladung (seit 07.11.2026)

- **Felder:** `verkostungen.uhrzeit` und `verkostungen.einladungstext` (max. 1000 Zeichen), beide freiwillig, im
  Formular „Bearbeiten“. Beides ist öffentlich lesbar (Ankündigungsseite).
- **Leitungsseite:** Blatt „Gäste einladen“ mit Vorschau der Nachricht und „Einladung teilen“ (`einladungTeilen()` in
  `common.js`: `navigator.share`, sonst Zwischenablage).
- **Link in der Einladung** = Ankündigung, nicht Mitmachen: auf kolding.de `/verkostung/<id>/` (Vorschauseite
  mit WhatsApp-Bild aus `scripts/build-previews.mjs`, Ziel `verkostung.html?a=<id>`), lokal direkt `?a=<id>`
  (`ankuendigungLink()`). Neue Verkostungen haben bis zum nächsten Build (spätestens 4 h) noch keine
  Vorschauseite – `404.html` leitet `/verkostung/<id>/` (auch `/sud/`, `/rezept/`, `/bier/`) dann trotzdem
  zum richtigen Ziel weiter.
- **Ankündigungsseite** (`announce.js`, RPC `vk_ankuendigung(id)`): Titel, Wochentag/Datum/Uhrzeit, Ort, Text,
  Titelbild, Biere (bei blind nur die Anzahl), Code-Feld für den Abend. Abgeschlossen → Weiterleitung aufs
  Ergebnis. Der Einladungstext steht bewusst nur hier, nicht auf der Übersicht.
- **Mitmachen erst ab „Läuft“:** Gästeseite zeigt das Beitrittsformular nur noch bei laufender Verkostung;
  serverseitig über `vk_beitreten` in `schema/13_einladung.sql` Teil B (erst nach dem Veröffentlichen ausführen).
- Nebenbei behoben: Das Code-Feld der Übersicht entfernte Bindestriche – lesbare Codes wie
  `helles-im-dunkeln-…` funktionierten dort nicht.

## Übersicht: Karte für den Abend (seit 01.01.2027)

Das Code-Feld stand immer oben und war fast nie nötig. Jetzt steht dort nur etwas, wenn ein Abend ansteht oder läuft
(`abendKarten` in `overview.js`), laufende zuerst:

- **Braumeister:** läuft → „Mitbewerten“ (direkt mit dem Code aus der Datenbank) und „Leiten“; geplant → „Vorbereiten“.
  Ohne das Recht „Verkostungen leiten“ bleiben „Mitbewerten“ bzw. „Einladung ansehen“.
- **Ohne Anmeldung:** läuft → „Mit Code mitmachen“ (führt zum Code-Feld der Ankündigungsseite), geplant → „Einladung
  ansehen“. Den Code selbst verrät die Übersicht nicht. Bilder und Bierliste stehen auf der Ankündigungsseite.

## Offene Punkte

- Verkostung 2 und 3: Datum und Ort nachtragen

## Nach dem Aufdecken: automatisch aufs Ergebnis (seit 07.11.2026)
Sobald eine Verkostung abgeschlossen ist, springt die Gästeseite (`?v=<code>`, fragt alle 15 s nach) von selbst auf die
Ergebnisseite (`?e=<id>`) mit Rangliste und antippbaren Bieren. Dabei merkt sie sich den Gast-Schlüssel für diese Verkostung (`kb_gast_e_<id>`, für die Fotos vom Abend). Vorher legt sie die eigenen Noten je Bier im Browser ab
(`localStorage` `kb_meine_<id>`); die Ergebnisseite zeigt sie als „deine Note“ – nur auf diesem Gerät. Braumeister
landen nach „Abschließen“ ebenfalls direkt dort. Weil sie dabei nie über die Gästeseite kommen, fehlte mitbewertenden
Braumeistern bis 22.12.2026 ihre eigene Note; seitdem holt die Ergebnisseite sie mit den Gast-Zugängen dieses Browsers
selbst nach (`eigeneNachholen()` in `common.js`, über `vk_laden`). Wer auf einem anderen Gerät bewertet hat, sieht sie dort nicht. Dafür liefert `vk_laden` nach dem Abschluss zusätzlich `id` und je
Probe `bier_id` (`schema/15_ergebnis_wechsel.sql`, angewendet).

## Einfacher Bewertungsbogen (seit 13.11.2026)

Die Gäste sind keine Profis – der Bogen hat darum kurze Seiten statt 7 Schritte (`form.js`). Seit 22.12.2026 sind es drei:
1. **Riechen** – Duftstärke (dezent / mittel / kräftig) und neun Aromen plus „riecht komisch“ (`TAGS_GERUCH`: zitronig,
   obstig, tropisch, blumig, kräuterig, würzig, brotig, karamellig, röstig),
2. **Schmecken** – die Geschmackskarte (bitter/mild, süß/trocken) und je drei Stufen für Säure, Körper und Nachgeschmack,
3. **Dein Urteil** – Note 0–10 (einziges Pflichtfeld), „Und sonst?“ (`TAGS_URTEIL`: süffig, ungewöhnlich) und „Dein Satz
   zum Bier“ (optional, eine Zeile, max. 140 Zeichen; Spalte `kommentar`).

**Warum so (22.12.2026):** Die alte Seite „Schmecken“ mischte Geschmack (hopfig), Mundgefühl (spritzig) und Urteil (nicht
meins). Die Aromen sind nach dem sortiert, was man riecht, nicht nach Herkunft (Malz, Hopfen, Gärung) – die kennen Gäste
nicht. Die Beispiele auf den Kacheln decken die zwölf Fläschchen des Aromasets für das geplante Sensorikspiel ab.

**Stufen:** `BOGEN_STUFEN` in `common.js`, gespeichert als 0 / 5 / 10 in `merkmale` (`duft_staerke`, `saeure`, `koerper`,
`abgang`). Die Datenbank ließ diese Schlüssel schon zu, eine Migration war nicht nötig. Nochmal antippen wählt ab. Ergebnisseite,
Verwaltung und Liga zeigen sie als Balken im Geschmacksprofil. Alte, feinere Reglerwerte ändern sich nur, wenn man die
Stufe antippt.

Gespeichert werden alle Tags zusammen in `bewertungen.geruch` (nur das Wort, das Emoji kommt beim Anzeigen dazu,
`eindruck()`) – deshalb darf kein Wort in zwei Listen vorkommen. Ergebnisseite und Verwaltung trennen per `istGeschmack()`
wieder in „Geruch“ und „Geschmack“. Ältere Bewertungen behalten ihre früheren Tags (`TAGS_GERUCH_FRUEHER`,
`TAGS_GESCHMACK_FRUEHER`; noch ältere wie Zitrus oder Banane ohne Emoji). Die Liga zeigt alles gemeinsam als „Eindrücke“
(`liga.html` lädt `common.js` nicht).

**Blättern:** „Weiter“/„Zurück“ und zusätzlich Wischen. Gewischt wird nur bei einer überwiegend waagerechten Geste über
einem Viertel der Breite, nie im Textfeld und nie auf der Geschmackskarte, und Wischen speichert nie – gespeichert wird nur mit dem Knopf. Die Seiten
liegen nebeneinander auf einer Spur (`.bogen-spur`), damit alle Eingaben beim Hin- und Herblättern erhalten bleiben.

**Entwurf (seit 19.11.2026, nur Gäste):** Jede Eingabe im Bogen wird sofort im localStorage gemerkt
(`kb_entwurf_<schlüssel>_<probe>`, `opts.entwurf` in `bogenZeigen`). Schließt der Gast den Bogen versehentlich (✕, Tipp
neben das Blatt, Escape) oder lädt die Seite neu, ist beim nächsten Öffnen alles wieder da, samt der Seite, auf der er
war, mit dem Hinweis „Dein Entwurf ist wieder da“. Erst erfolgreiches Speichern löscht den Entwurf. Bewusst ohne
Rückfrage beim Schließen. Der Entwurf hängt am Schlüssel des Gastes, ein anderer Gast auf demselben Handy sieht ihn nie.

**Einstieg (seit 19.11.2026, nur Gäste):** Das Mitmachen ist eine Einladung statt eines Formulars: „3 Biere warten auf
dich“, wie viele schon dabei sind, die Frage „Wie heißt du?“, ein Knopf über die volle Breite und der Hinweis zum Namen
kurz darunter („Kein Konto nötig …“). In der Gästeansicht (`body.gast-ansicht`, gesetzt in `common.js`) fehlt die
Anmeldung im Kopf (seit 01.01.2027 eine graue Dolde), weil sie Erstgäste glauben ließ, sie bräuchten ein Konto. Angemeldete Braumeister sehen ihren
Avatar wie überall; abgemeldet melden sie sich auf jeder anderen Seite an.

**Geschlossener Raum (seit 19.11.2026):** Gäste ohne Anmeldung sehen in der Gästeansicht auch kein Menü, und das Logo führt nicht von der Verkostung weg, damit ein versehentlicher Tipp am Abend nicht auf den
Sud-Seiten landet. Es bleiben Logo und Impressum/Datenschutz im Fuß. Angemeldete Braumeister
behalten Menü und Logo-Link. Nach dem Aufdecken landen alle auf der Ergebnisseite mit normaler Navigation.

**Abschluss nach dem letzten Bier (seit 19.11.2026, nur Gäste):** Statt eines Toasts zeigt das Blatt eine eigene
Ansicht (`opts.abschluss` in `bogenZeigen`, gebaut in `guest.js`): Kronkorken-Reihe, die nacheinander „landet“
(ohne Bewegung bei reduced motion), „Alle 3 bewertet – prost!“, die eigenen Noten als Notenplaketten und der Hinweis,
dass die Seite beim Aufdecken von selbst zur Siegerehrung springt. Unter der Liste steht derselbe Hinweis, sobald alle
Biere bewertet sind.

**Bewertete Biere in der Liste (seit 19.11.2026):** Die Karte bleibt neutral, die eigene Note steht als Notenplakette
(`.grade`) in der Notenampel-Farbe. Vorher war die ganze Karte grün, auch bei Note 2.

**„Nicht du?“ (seit 19.11.2026):** fragt vor dem Austragen nach („Du bist nicht Lena?“), weil der Gast danach seine
Bewertungen auf diesem Handy nicht mehr sieht und beim neuen Beitreten ein zweiter Teilnehmer entsteht. Austragen
entfernt auch seine Entwürfe. Die Tippfläche ist auf gut 44 px vergrößert.

**Note schneller erreichen und ändern (19.11.2026, Reihenfolge bleibt):**
- Ein schon bewertetes Bier öffnet direkt auf „Dein Urteil“ (`opts.startAmUrteil` in `bogenZeigen`); ein Entwurf
  hat Vorrang und öffnet auf seiner Seite.
- Riechen und Schmecken zeigen unter der Überschrift „Freiwillig · direkt zur Note →“.
- In der Abschlussansicht ist jede Zeile ein Knopf: antippen öffnet das Bier auf „Dein Urteil“.
- Knopfleiste nach dem Speichern: Beschriftungen mittig, ein langer Biername in „Weiter zu …“ bricht um, „Fertig“
  bleibt daneben eine feste Pille und damit erreichbar.

**Ruhige Seite beim Nachfragen (20.11.2026):** Die Gästeseite fragt alle 5–15 s nach (`gastLaden`). Hat sich nichts
geändert, wird weder die Seite noch die Galerie neu gezeichnet (vorher flackerten Kronkorken und Fotos). Ändert sich
etwas, bleibt ein gerade getippter Name samt Cursor erhalten. Galerie-Fotos heißen für Screenreader „Foto von Anna“
bzw. „Dein Foto“; die Rahmen der Notenknöpfe sind kräftiger.

**Zwischenstand und Abschluss mit Gewicht (20.11.2026):** Beide Ansichten stehen senkrecht mittig im Blatt, mit
Kronkorken in 64 px (ab 7 Bieren 48 px, auf niedrigen Bildschirmen 48 px) und dem Namen der Runde als Titel. Wer nur
eine schon gegebene Note ändert, sieht statt Zwischenstand bzw. „prost!“ knapp „Note geändert · 6 → 7“
(`geaendertHtml` in `guest.js`; `bogenZeigen` übergibt dafür die vorherige Note).

**Dritte UX-Runde (19.11.2026):**
- „Dein Urteil“ sagt vorab „Pflicht · nur die Note“; die gewählte Note leuchtet sofort in ihrer Ampelfarbe
  (`data-g` am Knopf), die gewählte Stufe ist neutral in Röstmalz umrandet.
- Unter der Fortschrittslinie stehen die Seitennamen (Riechen · Schmecken · Urteil), die aktuelle
  in Röstmalz. Riechen und Schmecken zeigen ihre Frage („Woran erinnert dich der Geruch?“) als Untertitel; auf
  niedrigen Bildschirmen (≤ 620 px) fällt die Frage weg, damit nichts scrollt.
- Steht schon ein Kommentar da, wechselt die Frage über dem Feld bei einer anderen Note auf „Dein Satz zum Bier“.
- Fotos vom Abend: kein Zuschnitt-Schritt mehr für Gäste (`Bilder.waehlen({ohneZuschnitt})`, das ganze Bild wird
  übernommen, Braumeister können den Ausschnitt später ändern); „Zuletzt hochgeladenes Foto entfernen“ fragt nach.
- Geschmackskarte: Die Blase über dem Daumen verschwindet beim Loslassen sofort (vorher 1,6 s) – solange sie
  zeitverzögert verschwinden sollte, reagierte „Weiter“ auf dem iPhone erst beim zweiten Tippen.

**Umspringen beim Aufdecken (19.11.2026):** Die Gästeseite fragt während der Verkostung regelmäßig nach (`startTimer`) –
seit 19.11.2026 auch bei offenem Blatt (vorher wurde bei offenem Abschluss „Lass sie einfach offen“ gar nicht mehr
nachgefragt, die Seite sprang erst nach „Fertig“ um). Wer alle Biere bewertet hat, fragt alle 5 statt 15 Sekunden nach
(`WARTE_LIVE`); beim Entsperren des Handys wird sofort neu geladen. Die Verwaltung lädt weiterhin nur bei geschlossenem Blatt.

**Schlussdurchgang (19.11.2026):**
- Die Höhe des Bogens folgt der sichtbaren Seite (vorher so hoch wie die höchste Seite). Auf niedrigen Bildschirmen
  (≤ 620 px, z. B. iPhone SE in Safari) fällt die Zeile „Brauerei · Stil · Vol.“ weg, Kacheln und Karte werden kompakter:
  Seit 22.12.2026 passen Riechen und Schmecken ab etwa 660 px sichtbarer Höhe ohne Scrollen (Stufe bei ≤ 740 px in
  `tastings.css`); auf dem iPhone SE scrollt man beim Schmecken zu den unteren Stufen.
- Seit 23.12.2026 füllen Riechen und Schmecken den Platz bis zur Fußleiste: `platzMessen()` in `form.js` misst die echte
  Höhe (`--bogen-platz`, Klassen `.eng`/`.sehr-eng`), Kacheln und Karte wachsen mit. Nicht wieder über `svh` oder
  `@media (max-height)` rechnen: Safari auf dem iPhone meldet dort die Höhe mit eingeblendeten Leisten.
- Notenknöpfe: ein Tab-Stopp, Pfeiltasten und Pos1/Ende wählen die Note (Optionsgruppe wie gewohnt).
- Angefangener Bogen: in der Liste „weitermachen“ statt „bewerten“, sofort nach dem Schließen.

**Zwischenstand nach dem Speichern (19.11.2026, nur Gäste):** Sind noch Biere offen, zeigt das Blatt statt eines Hakens
die Kronkorken-Reihe des Abends (bewertet voll, offen blass, der eben bewertete landet), „2 von 3 bewertet“ und die eigene
Note in der Notenampel-Farbe (`opts.zwischenstand` in `bogenZeigen`, gebaut in `guest.js`). Die Verwaltung behält den Haken.

**Fotos vom Abend (19.11.2026):** Der Foto-Knopf ist ein richtiger Knopf mit Kamera-Symbol („Foto hinzufügen · 0 von 9“)
statt der gestrichelten Mini-Schaltfläche. Darunter steht nur noch „Nur Fotos, mit denen alle Abgebildeten einverstanden
sind.“ Wer die Fotos sieht, steht jetzt im Auswahl-Dialog (`Bilder.waehlen({hinweis})`). Im Dialog gibt es auf der
Startseite nur ✕ zum Schließen; „Abbrechen“ erscheint erst beim Zuschneiden neben „Übernehmen“ (gilt überall, wo der
Dialog genutzt wird).

**Feinschliff (19.11.2026):**
- Speichern zeigt „Wird gespeichert …“; auch ein Abbruch (Netz weg) landet als Meldung („Keine Verbindung … Deine
  Eingaben bleiben erhalten.“), der Knopf wird wieder frei.
- „Bitte eine Note wählen“ steht direkt unter den Notenknöpfen (`#bNoteErr`), ohne Fokus auf „0“.
- Emoji: kräuterig 🌾 (🌿 bleibt bei hopfig), „Weg damit“ 🤢 statt 🚰.
- Kommentarfeld mit durchgezogenem Rahmen, Eingabefeld wie die übrigen Felder.
- Screenreader hören beim Blättern „Seite 2 von 3: Schmecken“ (`aria-live`).
- Tippflächen mindestens 44 px: ↺/?-Knöpfe, „+ Foto hinzufügen“, „Fotos auf einem anderen Gerät ansehen“.
- Bewertete Proben zeigen unter der Note ein kleines „ändern“.
- Lädt ein Bierfoto nicht, zeigt `lib/bilder.js` den gezeichneten Kronkorken statt des Symbols für kaputte Bilder
  (gilt auf allen Seiten).

**Glossar:** Seit 14.11.2026 nur noch bei der Geschmackskarte („?“ in der Überschrift, Begriffe aus `KREIS_BEGRIFFE`);
bei Riechen/Schmecken stehen die Beispiele auf den Kacheln. Escape schließt nur das Glossar, nicht den Bogen.

**Geschmackskreis:** ein Kreis mit vier Polen – 12 Uhr Bitter, 3 Uhr Süß, 6 Uhr Mild, 9 Uhr Trocken. Der Gast tippt
einen Punkt in den Kreis und kann ihn ziehen; Mitte = ausgewogen, Rand = sehr ausgeprägt. Während des Tippens steht
die Wahl in Worten in einer Blase über dem Daumen („Bitter und leicht süß“), zusätzlich als Text unter dem Kreis.
Pfeiltasten verschieben den Punkt, „Zurücksetzen“ nimmt ihn wieder weg. Gespeichert wird der Punkt in den beiden
früheren Reglern in `merkmale`: `bitter` (0 = mild … 10 = bitter) und `suesse` (0 = trocken … 10 = süß) – dadurch
passen neue und alte Bewertungen zusammen, und das Geschmacksprofil der Ergebnisseite zeigt sie ohne Änderung an. Eine
Variante mit 17 festen Feldern wurde ausprobiert, die stufenlose gefiel besser. Seit dem Kreis sind die Tags „herb“ und
„süß“ aus „Schmecken“ entfernt (`TAGS_GESCHMACK_FRUEHER` hält sie nur für schon gespeicherte Bewertungen).

**Geschmackskarte statt Kreis (seit 13.11.2026, PR „Geschmackskarte“):** Der Kreis saß nicht mittig (ungleich breite
Beschriftung links/rechts), ließ die Ecken ungenutzt und kappte sie sogar – „sehr bitter und sehr süß“ war nicht
wählbar. Jetzt ist es ein Quadrat über die volle Breite (`karteHtml` in `common.js`), Pole als Etiketten in der Karte
(dadurch exakt mittig), flach in den Seitenfarben (Fläche `--surface`, Linie `--line`, Punkt in `--amber`), in den Ecken Bierstil-Beispiele zur Orientierung
(`KARTE_ECKEN`: herb & trocken – Pils, IPA; bitter & süß – Imperial Stout; mild & trocken – Weizen, Kölsch; mild & süß –
Bock, Märzen). Jede Achse wird einzeln auf -1…1 begrenzt, damit bilden die Werte 0–10 genau das Quadrat ab. Die Größe
ist an die Bildschirmhöhe gekoppelt (mind. 220 px), damit die Seite auch auf einem iPhone SE ohne Scrollen passt. Die
Blase springt im oberen Bereich unter den Punkt. Im Code heißt es weiter „kreis“ (`f.kreis`, `kreisText`, `#kreisText`).

**Kompakter (14.11.2026):** Ohne Bierstil-Ecken und ohne Hinweistext; „Was heißt das?“ und „Zurücksetzen“ sind kleine
Symbol-Knöpfe (? und ↺) rechts in der Überschrift. Die Blase steht immer über dem Finger und ragt ganz oben über die
Überschrift (`#bogenInhalt` hat dafür oben 20 px Innenabstand bei −20 px Außenabstand). Der Fortschritt ist eine
3-px-Linie an der Oberkante der Fußleiste, „3 / 4“ nur noch für Screenreader. Karte seit 23.12.2026 über die volle
Breite und so hoch wie der freie Platz (mindestens 180 px, höchstens quadratisch; darunter die drei Stufen-Zeilen), auf niedrigen Bildschirmen ist der Kopf des Bogens flacher.

**Riechen als Kacheln (seit 14.11.2026):** Statt der Chips Kacheln (`.kachel`), seit 23.12.2026 drei mal drei mit großem
Emoji und „riecht komisch“ als eigener Zeile darunter: Emoji, Wort, darunter kurze Beispiele,
Haken oben rechts zeigt die Auswahl. Die Beispiele sind das dritte Feld in `TAGS_GERUCH` und ersetzen dort Hinweistext und
Glossar; rechts in der Überschrift steht klein „mehrere möglich“. Das Glossar („?“) gibt es nur beim Schmecken.

**Notenseite mit Stufen (14.11.2026):** Fünf Stufen (`NOTE_STUFEN` in common.js: Weg damit 0–2, Geht so 3–4, Okay 5–6,
Gut 7–8, Großartig 9–10) mit Emoji und Erklärung, die Zahlen als runde Knöpfe direkt in der Zeile. Das Textfeld ist eine
eigene Karte und fragt passend zur Stufe nach („Was hat dir gefehlt?“, „Was macht es so besonders?“); beim ersten Wählen
rollt es ins Bild, ohne die Tastatur zu öffnen. (Kurz probiert: Logo-Flasche als Skala – verworfen.)

**Punktwolke auf der Ergebnisseite (seit 13.11.2026):** Im aufgeklappten Bier zeigt „Geschmacksbild · n Stimmen“ die
Karte mit einem Punkt je Bewertung, einem Kreuz für den Schnitt und – nur auf dem Gerät des Gastes – seinem eigenen
Punkt in Schriftfarbe (`--ink`; nicht Grün, das steht auf der Seite für gute Noten) (`localStorage` `kb_meine_k_<id>`, `[suesse, bitter]` je Bier, legt `guest.js` beim Aufdecken mit ab).
Bittere/Süße erscheinen dann nicht noch einmal als Balken im Geschmacksprofil. Unter der Rangliste zeigt „Alle Biere
auf einer Karte“ jedes Bier als Kronkorken mit Probenbuchstabe (wie in der Rangliste) an seinem Schnittpunkt – bewusst ohne Notenfarbe, Grün sah nach Rangfolge aus; die Liste darunter ist nach Probe (A, B, C …) sortiert und nennt den Platz mit Namensliste darunter. Dafür
liefert `vk_ergebnis` je Probe zusätzlich `kreis` = Liste `[suesse, bitter]` der sichtbaren Bewertungen, ohne Namen,
zufällig sortiert (`schema/16_ergebnis_geschmackskarte.sql`, additiv). Ohne dieses Feld (Datenbank noch nicht
erweitert) zeigt die Seite nur den Schnitt aus `merkmale`.

Weggefallen sind die übrigen Regler (Aussehen, Geruch, Mundgefühl usw.) und die Frage „Würdest du dieses Bier
weiterempfehlen?“. Die Spalten `merkmale`, `nochmal` und `fehler` bleiben für die historischen Daten; neue Bewertungen
senden in `merkmale` nur noch den Kreis, sonst `null` / `[]`, beim erneuten Speichern einer alten Bewertung gehen deren Werte unverändert mit. Das
Geschmacksprofil wird weiter gezeigt, wo alte Werte vorliegen; „% empfehlen“ wird nicht mehr angezeigt. Keine Datenbank-Änderung nötig.

Nach dem Speichern bietet der Bogen „Weiter zu Probe X“ an (nächstes noch nicht bewertetes Bier). Wischen zwischen den
Bieren gibt es bewusst nicht: versehentliches Wischen beim Antippen der Tags, die Biere kommen ohnehin nacheinander.

## Duftkarte und Empfehlung aus der Note (28.11.–22.12.2026)

Die Verkoster wollten die **Intensität des Geruchs** bewerten. Dafür gab es eine **Duftkarte** nach dem Muster der
Geschmackskarte (oben kräftig, unten dezent, links malzig, rechts fruchtig) auf einer eigenen Seite. Seit 22.12.2026 fragt der
Bogen nur noch die Duftstärke in drei Stufen; `duft_richtung` wird nicht mehr abgefragt. Die Ergebnisseiten aus dieser Zeit
zeigen die Karte weiter.

Gespeichert wird in `bewertungen.merkmale` unter den **neuen** Schlüsseln `duft_staerke` (0 = dezent … 10 = kräftig) und
`duft_richtung` (0 = malzig … 10 = fruchtig) – bewusst nicht in den alten Reglern `intensitaet`/`malzhopfen`: Rund 70
ältere Bewertungen tragen diese Werte, und `malzhopfen` war damals eine Geschmacksfrage. `vk_bewerten` und
`vk_admin_bewerten` lassen die zwei Schlüssel zu (vorher wurden unbekannte Schlüssel stillschweigend verworfen),
`vk_ergebnis` liefert je Probe `duft` = `[[richtung, staerke], …]` (`schema/19_duftkarte.sql`, additiv, **vor** dem Release
ausführen). Die Ergebnisseite zeigt je Bier die Punktwolke „Duft“ mit Schnitt und der eigenen Wahl
(`kb_meine_d_<verkostung>` auf dem Gerät des Gastes, guest.js); ältere Verkostungen haben keine Duftwerte und keine Karte.

**Empfehlung (seit 22.12.2026 ganz weg):** Seit dem 13.11. fragt der Bogen „Weiterempfehlen?“ nicht mehr ab. Vom 28.11. an
wurde sie aus der Note abgeleitet (ab 7, `schema/20_empfehlung_aus_note.sql`) und entschied weiter über Gleichstände und den
Titel „Einstimmig empfohlen“, ohne dass jemand sie abgab. Anzeige, Titel und Gleichstand-Regel sind deshalb entfernt.
`bewertungen.nochmal` bleibt mit den alten Werten bestehen, die Datenbank-Funktionen liefern es weiter mit, die Seiten
werten es nicht aus. Neue Bewertungen speichern `null`, beim erneuten Speichern einer alten geht ihr Wert unverändert mit.

## Abschluss: Zusammenfassung, Titel, Siegerehrung (seit 14.11.2026)

Ziel: ein lustigerer Abschluss. Drei Bausteine, bewusst klein gehalten – der Nutzer will das später ausbauen
(Titel pro Gast, wählbarer Tonfall, Tippspiel, Urkunde zum Teilen).

- **Zusammenfassung je Bier** – ein, zwei Sätze aus Noten und Kommentaren, in `proben.zusammenfassung`
  (max. 400 Zeichen im Formular). Öffentlich erst nach dem Aufdecken über `vk_ergebnis`
  (`schema/17_zusammenfassung.sql`, additiv); schreiben dürfen nur Braumeister (Policy „Braumeister ändern Proben“).
  Angezeigt in der Siegerehrung und oben in den aufgeklappten Bierdetails der Ergebnisseite (`.kurz`).
  **Ohne geschriebenen Text** steht dort seit 22.12.2026 ein automatischer (`autoText()` in `common.js`: Notenspanne,
  mehrfach genannte Eindrücke, ein wörtlicher Kommentar; nichts wird gespeichert). Anlass: Am 21.12. wurde aufgedeckt,
  acht Minuten bevor die Texte in der Datenbank standen, und alle Karten blieben leer.
- **Titel pro Bier** – rein aus den Noten berechnet, nichts gespeichert (`VK_TITEL`, `vkTitel()` in `common.js`):
  „Streitfall des Abends“ (größte Spanne zwischen bester und schlechtester Note, mindestens 3 Punkte),
  „Konsensbier“ (kleinste Spanne, höchstens 1 Punkt). Jeder Titel
  höchstens einmal pro Verkostung, nur bei eindeutigem Ergebnis (Gleichstand der Spanne entscheidet die Streuung,
  sonst kein Titel) und nur für Biere ab drei Bewertungen. Bei zwei, drei Gästen gibt es deshalb oft keinen Titel.
- **Siegerehrung** (`siegerehrung()` in `results.js`) – bildschirmfüllend über der Ergebnisseite, eine Karte pro
  Bier vom letzten Platz bis zum Sieger: Platz, Kronkorken (blind: mit Probenbuchstabe), Note, „deine
  Note“ (seit 22.12.2026 eigene Zeile mit Notenplakette), Titel, Zusammenfassung. „Weiter“/„Zurück“, Wischen, Pfeiltasten; „Überspringen“ bzw. Escape geht immer.
  Jeder blättert am eigenen Gerät (keine Synchronisierung). Startet von selbst nur direkt nach dem Aufdecken –
  Gästeseite und Verwaltung hängen dafür `&ehrung=1` an die Ergebnis-Adresse, der Zusatz wird sofort wieder entfernt –
  sonst über den Knopf „Siegerehrung ansehen“. Die Rangliste bleibt ohne Podest. Auf der Sieger-Karte (Platz 1) feuert die
  Kronkorken-Kanone (`kronkorkenKanone()`, seit 28.11.2026, ersetzt das Konfetti): aus beiden unteren Ecken drei Salven
  Kronkorken auf Wurfparabeln, die taumeln, abprallen, ausrollen und über den Knöpfen kurz als Haufen liegen bleiben und nach
  ~5 s alle zur näheren Seite aus dem Bild rollen (kein Ausblenden). Jeder dritte Deckel ist der Kronkorken des Siegerbiers, die übrigen in Seitenfarben (kein
  Grün/Rot). Gezeichnet auf einem `<canvas>`, fängt keine Klicks ab; nichts bei „Bewegung reduzieren“.
- **Bewegung der Siegerehrung (seit 19.11.2026):** Die Karte kommt aus der Blätterrichtung („Weiter“/Wischen von rechts,
  „Zurück“ von links). Der Kronkorken fällt beschleunigt auf die Karte und federt kurz nach, danach zählt die Note von 0
  auf den Schnitt hoch (`noteHochzaehlen()`, mit Sicherung, falls der Bildschirm aus ist). Beim Sieger fällt „Platz 1“
  mit Gewicht, der Kronkorken dreht sich ein, und das Konfetti startet erst nach der Landung. Bei „Bewegung reduzieren“
  nur ein kurzes Überblenden, die Note steht sofort da. Aufgeklappte Biere in der Rangliste blenden ihre Details ein.

**Verwaltung:** „Abschließen und aufdecken“ öffnet das Blatt „Aufdecken“ (`zusammenfassungen()`
in `admin.js`): Rangfolge mit Titeln und einem Textfeld je Bier, darunter der automatische Text, solange das Feld leer ist, „Texte neu laden“ (holt
neue Texte aus der Datenbank, ohne selbst Geändertes zu überschreiben), „Jetzt aufdecken“ (speichert und schließt
ab). Aufdecken geht auch ohne Texte. Bei abgeschlossenen Verkostungen öffnet „Zusammenfassungen“ dasselbe Blatt zum
nachträglichen Ändern.

**Woher die geschriebenen Texte kommen:** bewusst ohne API-Schlüssel – Claude schreibt sie im Chat (Projekt „Koldingbraeu“,
Supabase-Verbindung) direkt in `proben.zusammenfassung`. Der Braumeister schickt die im Blatt angezeigte Nachricht
(„Schreib die Zusammenfassungen für die Verkostung ‚…‘“) und lässt das Blatt offen: Seit 22.12.2026 sieht es alle 5 s
selbst nach und übernimmt neue Texte. Solange welche fehlen, heißt der Knopf „Ohne Claudes Texte aufdecken“; der
automatische Text ist nur die Notlösung. Eine
automatische Erzeugung per Edge Function kann später als zusätzlicher Knopf dazukommen (Stub
`verkostung-zusammenfassen` existiert in Supabase, wird nicht benutzt).

Regeln für die Texte: ein bis zwei Sätze, höchstens etwa 200 Zeichen; Noten und Kommentare mischen;
trocken-humorvoll, nicht verletzend; **keine Namen und keine Zuordnung, wer was gesagt hat** (wie auf der
Ergebnisseite); Zitate nur wörtlich aus den Kommentaren; ausgeblendete Bewertungen nicht verwenden; nichts
erfinden. Die Spalte `proben.zusammenfassung_test` enthält nur noch sechs alte Testtexte (mit Namen, veraltete
Noten) als Sicherung und wird nirgends angezeigt.

## Leitungsseite und Ergebnis (seit 01.01.2027)

Vorher stand in jeder Phase alles untereinander. Jetzt zeigt `?id=` je Phase nur, was gerade dran ist (`detailZeigen` in
`admin.js`); alles Seltene öffnet sich als Blatt.

- **Vorbereitung:** Biere, „Gäste einladen“ (Blatt mit Vorschau), „Verkostung starten“. Drei Punkte: Titelbild, Löschen.
- **Läuft:** „Selbst mitbewerten“ bzw. „Weiter bewerten“, QR-Code (antippen: groß, mit Code und Link), „Am Tisch“ mit dem
  Stand je Gast, „Abschließen und aufdecken“. Drei Punkte: Zwischenstand, Biere ändern, Fotos und Titelbild, Gäste einladen,
  Löschen. Einen Gast antippen: Dolde löschen oder (Admin) entfernen.
- **Nichts verraten:** Die Leitung bewertet oft auf demselben Handy mit. Darum stehen am Abend weder Biernamen noch Noten auf
  der Seite, und im Blatt „Aufdecken“ sind die Texte zugeklappt („Texte lesen und ändern“).
- **Danach** ist die Ergebnisseite `?e=` die einzige Anlaufstelle: Hauptknopf „Siegerehrung ansehen“, hinter den drei
  Punkten Bearbeiten, Zusammenfassungen, „Noten, Gäste und Fotos“, Wieder öffnen, Löschen (`ergebnisAktionen` in
  `admin.js`). „Noten, Gäste und Fotos“ ist `?id=` nach dem Abschluss, ohne QR-Code; sie führt nur zurück zum Ergebnis.
- **Weggefallen, weil nie benutzt:** Biervorschläge von Gästen (Tabelle `vorschlaege` und `vk_vorschlagen` bleiben in der
  Datenbank), „Eigenes Foto als Vorschau“, Hochladen von Galerie-Fotos auf dieser Seite. Fotos kommen beim Mitbewerten dazu.
