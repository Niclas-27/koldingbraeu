---
name: Koldingbräu
description: Braubuch, Verkostungen und Bierliga einer Hobbybrauerei – nüchternes Kellerbuch mit geselligem Stammtisch.
colors:
  kellerdunkel: "#16120e"
  kellerlicht: "#2a1e12"
  papier: "#201a14"
  schaum: "#efe8dc"
  treber: "#ada393"
  fuge: "#3b3127"
  wuerze: "#e59a3a"
  wuerze-soft: "#3a2a15"
  dolde: "#94c26f"
  dolde-soft: "#22301a"
  korkenblau: "#8fb6d3"
  korkenblau-soft: "#1c2933"
  sudrot: "#e2826b"
  sudrot-soft: "#3a1d16"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Arial Narrow, system-ui, sans-serif"
    fontSize: "clamp(2rem, 6vw, 3rem)"
    fontWeight: 800
    lineHeight: 1.05
    fontVariation: "'wdth' 80"
  headline:
    fontFamily: "Bricolage Grotesque, Arial Narrow, system-ui, sans-serif"
    fontSize: "clamp(1.7rem, 5vw, 2.4rem)"
    fontWeight: 800
    lineHeight: 1.05
    fontVariation: "'wdth' 80"
  title:
    fontFamily: "Bricolage Grotesque, Arial Narrow, system-ui, sans-serif"
    fontSize: "1.1rem"
    fontWeight: 700
  body:
    fontFamily: "Figtree, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Figtree, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 600
    letterSpacing: "0.09em"
  data:
    fontFamily: "IBM Plex Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.92rem"
    fontWeight: 400
    fontFeature: "'tnum'"
rounded:
  balken: "2px"
  feld: "8px"
  karte: "10px"
  panel: "16px"
  pille: "999px"
spacing:
  xs: "6px"
  sm: "10px"
  md: "16px"
  lg: "22px"
  xl: "28px"
components:
  button:
    backgroundColor: "{colors.papier}"
    textColor: "{colors.schaum}"
    rounded: "{rounded.pille}"
    padding: "9px 16px"
  button-primary:
    backgroundColor: "{colors.schaum}"
    textColor: "{colors.kellerdunkel}"
    rounded: "{rounded.pille}"
    padding: "9px 16px"
  button-danger:
    backgroundColor: "{colors.papier}"
    textColor: "{colors.sudrot}"
    rounded: "{rounded.pille}"
    padding: "9px 16px"
  chip:
    textColor: "{colors.schaum}"
    rounded: "{rounded.pille}"
    padding: "5px 12px"
  chip-selected:
    backgroundColor: "{colors.wuerze-soft}"
    textColor: "{colors.schaum}"
    rounded: "{rounded.pille}"
    padding: "5px 12px"
  input:
    backgroundColor: "{colors.papier}"
    textColor: "{colors.schaum}"
    rounded: "{rounded.karte}"
    padding: "8px 14px"
  card:
    backgroundColor: "{colors.papier}"
    textColor: "{colors.schaum}"
    rounded: "{rounded.karte}"
    padding: "16px 18px"
  menu-item-active:
    backgroundColor: "{colors.wuerze-soft}"
    textColor: "{colors.schaum}"
    rounded: "{rounded.pille}"
    padding: "8px 18px"
  status-laeuft:
    backgroundColor: "{colors.korkenblau-soft}"
    textColor: "{colors.korkenblau}"
    rounded: "{rounded.pille}"
    padding: "3px 10px"
---

# Design System: Koldingbräu

## Overview

**Creative North Star: "Kellerbuch mit Stammtisch"**

Der Grundton ist ein sauber geführtes Kellerbuch. Kennzahlen stehen in Monospace, Abschnitte trennen Haarlinien statt Kästen, Ranglisten beginnen mit einer kräftigen Schaum-Linie. Farbe kommt aus der Brauerei selbst: Würze-Bernstein als einziger Akzent, Dolden-Grün, Korkenblau und Sudrot nur dort, wo sie eine Bewertung oder einen Zustand tragen. Die Fläche ist ein tiefes Röstmalzbraun mit einem leisen Muster aus Brauzutaten.

Der Stammtisch zeigt sich in den Gegenständen, nicht in der Bedienung. Kronkorken (gezackter Clip), Flaschen, Bierdeckel auf Holztisch, die Logo-Flasche, deren Korken beim Laden herausschießt, und das Konfetti bei der Siegerehrung dürfen verspielt sein. Knöpfe, Felder und Karten bleiben handfest und knapp, wie Werkzeug am Braukessel. Am meisten Verspieltes trägt das Verkostungs-Ritual. Braubuch, Rezepte und Verwaltung bleiben ruhig.

Die Dichte ist mittel bis hoch. Der Text ist deutsch, oft lang zusammengesetzt (Ausschlagwürze, Hauptguss), und die Seiten werden überwiegend am Handy benutzt, am Verkostungsabend mit einer Hand.

**Key Characteristics:**
- Röstmalzbraun mit leisem Zutatenmuster als Grund, ein einziger Bernstein-Akzent, nur dunkel
- Schmal gesetzte, schwere Grotesk-Überschriften (Bricolage Grotesque, 80 % Breite)
- Messwerte und Zahlen immer in IBM Plex Mono mit Tabellenziffern
- Karten mit weichem Schatten statt Kontur; Haarlinien nur innerhalb der Karten und zwischen Abschnitten
- Pillenförmige Bedienelemente, 10px-Karten, gezackte Kronkorken als Bildform
- Spiel und Animation in den Bier-Objekten, nie in der Bedienlogik

## Colors

Seit 31.12.2026 gibt es nur noch die dunkle Fassung: Braun, Bernstein und wenige Nebenfarben. Grün trägt nur noch die gute Note.

### Primary
- **Würze** (`wuerze`, `--amber`): der einzige Akzent. Links, Fokusring, Abschnittsüberschriften, Kronkorken im Logo, Bierpegel der Ladeflasche und die mittlere Note (g2).
- **Dunkle Würze** (`wuerze-soft`, `--amber-soft`): Fläche für Auswahl und Hervorhebung (aktiver Menüpunkt, Avatar, Hinweise). „Zuletzt gebraut“ nimmt stattdessen einen dunklen Ton des Kronkorkens an (feste Helligkeit, damit die Schrift lesbar bleibt) und fällt ohne Farbe auf Dunkle Würze zurück.

### Secondary
- **Dolde** (`dolde`, `--gut`): gute Note (g1), sonst nichts.
- **Korkenblau** (`korkenblau`, `--blau`): Zustände, die weder gut noch schlecht sind: „läuft“, „Gärung läuft“, „öffentlich“, „bereit zum Abfüllen“, Erfolgsmeldungen.
- **Sudrot** (`sudrot`, `--warn`): schwache Note (g3), Fehler, Löschen, „intern“.

### Neutral
- **Kellerdunkel** (`--bg`): Seitengrund, Seitenblätter, Dialoge. **Kellerlicht** (`--bg-licht`): der wärmere Schein oben im Verlauf.
- **Papier** (`--surface`): Karten, Listen, Felder, Leisten.
- **Schaum** (`--ink`): Schrift, Primärknopf, gewählter Filter, kräftige Linie über Ranglisten.
- **Treber** (`--muted`): Nebentext, Beschriftungen, inaktive Menüpunkte.
- **Fuge** (`--line`): Haarlinien, Rahmen, leere Balken.

### Hintergrundmuster
**„Leise“** (`assets/muster.svg`): eine nahtlose Kachel mit Linienzeichnungen von Flaschen-Ä, Hopfendolde, Gerstenähre, Malzkörnern, Verkostungsglas, Braurührlöffel, Wasser und Hefe, einfarbig in Creme bei 8,5 % Deckkraft über dem braunen Verlauf. Gezeichnet von `scripts/muster.mjs`, eingebunden in `body::before`. Das Muster bleibt hinter allem: Listen und Karten liegen auf Papier, nie direkt darauf.

### Named Rules
**Die Eine-Würze-Regel.** Bernstein ist der einzige Akzent. Neue Bedeutungen bekommen keine neue Farbe, sondern eine der Nebenfarben in ihrer festen Rolle.

**Die Notenampel-Regel.** Grün heißt „gute Note“, Bernstein „mittel“, Sudrot „schwach“ (g1/g2/g3, `gradeCls` in core.js). Die Zahl steht immer dabei. Wer eine Auswahl oder eigene Wahl hervorheben will, nimmt Schaum.

**Die Grün-nur-für-Noten-Regel.** Grün steht in der Oberfläche nur für die gute Note, nie für Zustände, Knöpfe oder Flächen. Sonst sind nur Dinge grün, die selbst grün sind: die Hopfendolden der Gäste, die Hopfen-Symbole, grüne Kronkorken und hochgeladene Bilder.

**Die Würze-Schrift-Regel.** Würze als Textfarbe heißt immer `--amber-text`, nie `--amber`: im Druck ist sie dunkler.

**Die Nur-dunkel-Regel.** Jede Farbe kommt als Token aus `:root`. Helle Werte gibt es nur unter `@media print`. Feste Hexwerte im Feature-CSS gibt es nur auf Fotos, Lightbox und Holztisch.

## Typography

**Display Font:** Bricolage Grotesque (mit Arial Narrow, system-ui)
**Body Font:** Figtree (mit system-ui, -apple-system, Segoe UI)
**Label/Mono Font:** IBM Plex Mono (mit ui-monospace, Menlo)

**Character:** Eine schmale, schwere Grotesk mit Eigensinn für Überschriften, eine freundliche, gut lesbare Grotesk für alles andere, und eine Schreibmaschinen-Mono für alles, was gemessen wurde. Die Schriften liegen lokal in `fonts/`, ohne Verbindung zu Google.

### Hierarchy
- **Display** (800, clamp(2rem, 6vw, 3rem), 80 % Breite): Seitentitel der Textseiten.
- **Headline** (800, clamp(1.7rem, 5vw, 2.4rem), 1.05, 80 % Breite): Kopf einer Verkostung, eines Suds, eines Rezepts. Seitenblatt-Titel 1.5rem bei 82 %.
- **Title** (700, 1.1–1.25rem): Kartentitel und Zwischentitel.
- **Body** (400, 16px, 1.5): Fließtext; Textseiten max. 720px breit mit 1.6 Zeilenhöhe.
- **Label** (600, 0.75–0.8rem, 0.07–0.09em, Großbuchstaben): Abschnittsüberschriften und Legenden in Würze; Kennzahl-Beschriftungen in Treber.
- **Data** (Plex Mono 400/500, Tabellenziffern): Messwerte, Kennzahlen, Avatar-Initialen, Fotodaten.
- **Großzahl** (Bricolage 700, 2.2rem, 85 % Breite, Zeilenhöhe 1): Kennzahlen-Leiste.

### Named Rules
**Die Messwert-Regel.** Alles, was gemessen, gewogen oder gezählt wurde (°P, EBC, IBU, g, Noten), steht in Plex Mono mit Tabellenziffern (`.num`).

**Die Schmale-Überschrift-Regel.** Bricolage wird für Überschriften immer schmal (80–85 %) und schwer (700–800) gesetzt, nie in voller Breite oder dünn.

## Layout

Eine Spalte, max. 1040px breit, mittig, mit 28px Abstand zwischen Abschnitten und mindestens 16px Seitenrand (plus Safe-Area). Die Seite „Sude“ hat ab 900px zwei Spalten: links Titel, „Zuletzt gebraut“ und Kennzahlen, rechts Suche und Liste. An Handy und iPad stehen die vier Bereiche in einer Leiste unten. Am Handy (bis 760px) fallen Zweispalten-Raster (`.vk-grid`) auf eine Spalte, Formularpaare (`.grid2`) ab 480px. Kennzahlen-Leisten mit vier Werten gehen am Handy auf 2 × 2.

Details öffnen sich als Seitenblatt von rechts (max. 640px, Kopf und Fuß mit Haarlinie, Körper scrollt). Bearbeiten-Ansichten und der Bewertungsbogen haben eine feste Knopfleiste unten; Meldungen (Toast) rücken dann darüber. Abstände folgen grob 6 / 10 / 16 / 22 / 28px.

**Die Kein-Seitwärts-Regel.** Nichts darf am Handy seitlich scrollen. `html` und `body` schneiden horizontal ab, schwebende Panels verankern sich an der Kopfzeile, Eingabefelder haben mindestens 16px Schrift gegen den iOS-Zoom.

## Elevation & Depth

Karten liegen auf Papier und heben sich durch einen weichen Schatten vom Muster ab, ohne Kontur (seit 01.01.2027). Haarlinien in Fuge gliedern nur ihr Inneres. Eigene Schatten haben die Ebenen, die über der Seite schweben: Konto-Panel, Seitenblatt, Rückfrage, Mehr-Menü, Toast, Plus-Knopf an Handy und iPad. Die Kopfzeile hat keine Fläche und keine Linie: Logo, Menü und Konto stehen frei auf dem Muster. Bis 980px Breite und auf allen Geräten mit Touch (iPad quer) bleiben oben 34px zusätzlich frei, weil iOS die Seite direkt unter der Statusleiste weich zeichnet.

### Shadow Vocabulary
- **Karte** (`--karten-schatten`: `0 6px 18px rgba(0,0,0,.55), 0 1px 3px rgba(0,0,0,.5)`): alle Karten und Listenkarten. Auf der hellen Bühne des Flunker-Finales weicher, im Druck aus (dort Fuge-Rahmen über `--karten-rand`).
- **Panel** (`box-shadow: 0 14px 34px rgba(0,0,0,.2)`): Anmelden oben rechts.
- **Blatt** (`box-shadow: -8px 0 30px rgba(0,0,0,.2)`): Seitenblatt von rechts.
- **Rückfrage** (`box-shadow: 0 12px 40px rgba(0,0,0,.25)`): Bestätigungsdialog.
- **Menü** (`box-shadow: 0 8px 24px rgba(0,0,0,.15)`): Mehr-Menü.
- **Toast** (`box-shadow: 0 6px 20px rgba(0,0,0,.35)`): Meldung unten.
- **Deckel** (`filter: drop-shadow(0 4px 5px rgba(0,0,0,.55))`): Bierdeckel auf dem Holztisch.

**Die Schatten-oder-Kontur-Regel.** Karten haben Schatten und keine Kontur. Was man antippt oder ausfüllt (Knöpfe, Felder, Chips, Auswahlkacheln), und Kästen innerhalb einer Karte haben eine Kontur und keinen Schatten.

## Shapes

Zwei Formfamilien. Die Bedienung ist rund: Knöpfe, Chips, Menü und Status sind Pillen (999px), die Suche hat 14px Ecken, Kreisknöpfe fürs Schließen. Die Inhalte sind weich-eckig: Karten, Hinweise und Dialoge und Felder 10px, Fotos 8px, das Konto-Panel 16px. Dazu kommen die Bier-Formen: der gezackte Kronkorken als Clip-Pfad für Fotos (`.kb-zack`), die Flasche im Hochformat 3:4, die eckigen Bierdeckel und die Logo-Flasche.

## Components

### Buttons
Handfest, knapp, pillenförmig.
- **Shape:** Pille (999px), 600er Gewicht, 0.9rem, Abstand 9px 16px.
- **Standard:** Papier mit Fuge-Rahmen; Hover zieht den Rahmen auf Treber.
- **Primary:** Schaum-Fläche mit dunkler Schrift; Hover 90 % Deckkraft. Eine pro Ansicht.
- **Neu (`.neu-knopf`):** „+ Neuer Sud“, „+ Neue Verkostung“ und die übrigen Anlegen-Knöpfe der Übersichten. Am Rechner ein Primärknopf mit Text, an Handy und iPad ein runder Plus-Knopf (58px) in Würze unten rechts über der Leiste. Der Text bleibt im Knopf für Vorleseprogramme.
- **Aktionen einer Detailseite (`KB.aktionenZeile`):** Auf der Seite steht höchstens ein Primärknopf (`.akt-haupt`, am Handy volle Breite). Oben rechts neben „← Alle …“ der Stift und drei Punkte, 44px, am Handy rund und nur mit Symbol. Hinter den drei Punkten liegt alles Übrige als Zeilen mit Symbol und kurzer Erklärung, Löschen abgesetzt ganz unten.
- **Danger:** Sudrot-Schrift und -Rahmen; als Ghost ohne Rahmen.
- **Ghost:** ohne Rahmen und Fläche, für Nebenaktionen.
- **Fokus:** 2px Würze-Ring mit 2px Abstand (global).
- **Disabled:** 50 % Deckkraft.

### Seitenkopf
Übersichten tragen nur die Überschrift, keinen erklärenden Satz darunter. Die Zeile unter dem Titel gibt es nur auf Detailseiten, mit echten Angaben wie Datum, Ort und Anzahl der Biere.

### Suche
`.search`, überall gleich: Schaum-Fläche mit dunkler Schrift und Lupe links, 52px hoch, 14px Ecken, ohne Rahmen.

### Chips
- **Style:** Pille auf Papier, Fuge-Rahmen, 0.84rem.
- **State:** gewählt (`aria-pressed`) = dunkle Würze mit Würze-Rahmen; auf der Seite „Sude“ Schaum-Fläche mit dunkler Schrift, 12px Ecken.

### Cards / Containers
- **Corner Style:** 10px.
- **Background:** Papier auf Kellerdunkel.
- **Shadow Strategy:** `box-shadow:var(--karten-schatten)` (siehe Elevation).
- **Border:** `1px solid var(--karten-rand)`, also durchsichtig; Hover färbt ihn.
- **Internal Padding:** 16px 18px, 12px Abstand innen.

### Inputs / Fields
- **Style:** Papier, 1px Fuge, 10px Ecken, 48px hoch, 8px 14px, mindestens 16px Schrift. Beschriftung darüber in Treber, 0.9rem, bleibt sichtbar. Dieselben Maße wie in Elia, die Farben sind eigen.
- **Zeilenlisten (Malz, Hopfen, Rasten):** Felder und Löschen-Knopf 44px hoch, 8px 10px, Mini-Beschriftung 0.8rem.
- **Ankreuzfelder:** 22px, die Zeile ist mindestens 44px hoch und ganz antippbar.
- **Knöpfe in Formularen:** mindestens 44px hoch.
- **Focus:** globaler Würze-Ring.
- **Error:** Sudrot-Text darunter (`.err`).

### Navigation
- **Rechner (ab 981px, ohne Touch):** Pillen-Leiste auf Papier mit Fuge-Rahmen; Punkte in Treber, 600, 0.88rem; aktiv = dunkle Würze mit Schaum-Schrift.
- **Konto oben rechts:** angemeldet die eigene Hopfendolde mit Vornamen, bei bekannten Gästen ebenso (öffnet „Deine Seite“), sonst eine graue Dolde (`assets/dolde-gast.svg`) ohne Text, die das Anmelden öffnet. Ein Tipp auf die eigene Dolde öffnet die Kontoseite im Seitenblatt (`core/konto.js`): Dolde groß, Name mit Stift, darunter Karten mit Zeilen.
- **Handy und iPad (bis 980px Breite und alle Geräte mit Touch):** feste Leiste unten (`.leiste`, gebaut in core.js) mit Symbol und Wort für Sude, Rezepte, Verkostungen, Liga; aktiv = Würze mit 3px-Strich oben. Beim Verkosten, im laufenden Nasenspiel und bei der Siegerehrung fehlt sie ganz (`body.ohne-leiste`), damit der Platz bis unten dem Inhalt gehört. Auch anderen festen Leisten (Bearbeiten, Assistent) weicht sie. Daneben gibt es kein zweites Menü, auch keinen Hamburger: Bierkeller und Nasenspiel stehen für Braumeister auf der Kontoseite (Dolde mit Vornamen oben rechts), und wo die Leiste fehlt, dort alle Bereiche (`[data-leiste]`).

### Rangliste
Das Herz der Ergebnisse. Liegt auf Papier und beginnt mit 2px Schaum-Linie, Zeilen mit Fuge-Haarlinie. Platz in Treber links, Name fett, Note rechts in Mono, darunter ein 4px-Balken in der Notenfarbe. Die Zeilen klappen auf zu Geschmacksprofil, Zitaten (kursiv, Würze-Linie links) und Einzelnoten.

### Kronkorken, Flasche, Bierdeckel
Bierbilder werden nie rechteckig gezeigt. Kronkorken-Fotos laufen durch den gezackten Clip, Flaschen im Hochformat; ohne Foto gibt es einen gezeichneten Kronkorken in Korkenfarbe mit Kürzel. In der Sude-Liste steht immer der Kronkorken, nie Flasche oder Glas. Die Vorschau einer Verkostung ist eine Reihe eckiger Bierdeckel auf Holztisch, leicht gedreht.

### Symbole
Biergläser nach Braustil, Zutaten und Braugeräte aus `lib/symbole.js`: flächig, Licht von links, rechts eine Schattenkante, ohne Kontur. Sie stehen vor Kennzahlen, Abschnittsüberschriften, Stilnamen und in den Stilfiltern, immer mit dem Wort daneben. Ein Glas steht für einen Bierstil, nie für ein bestimmtes Bier; das zeigt der Kronkorken, auch in „Zuletzt gebraut“.

### Logo- und Ladeflasche
Die Flasche aus dem Logo staucht sich, der Korken schießt heraus, das Bier läuft aus und wird nachgefüllt. Beim Laden der Seite und beim Hover einmal, als Ladeanzeige in Schleife (erst nach 0,3 s). Bei reduzierter Bewegung steht alles still.

## Do's and Don'ts

### Do:
- **Do** Farben nur über die `:root`-Tokens aus `core/base.css` setzen.
- **Do** Messwerte und Noten in IBM Plex Mono mit Tabellenziffern setzen.
- **Do** Noten immer mit der Notenampel färben: Dolde gut, Würze mittel, Sudrot schwach.
- **Do** Abschnitte mit Haarlinien (1px Fuge) und Ranglisten/Kennzahlen mit 2px Schaum-Linie oben gliedern.
- **Do** Verspieltes in Bier-Objekte legen: Kronkorken, Flasche, Bierdeckel, Konfetti bei der Siegerehrung.
- **Do** jede Animation unter `prefers-reduced-motion: reduce` abschalten.
- **Do** Tippflächen am Handy mindestens 40px groß und Eingabefelder mit mindestens 16px Schrift bauen.

### Don't:
- **Don't** einen zweiten Akzent neben Würze einführen oder Grün für etwas anderes als gute Noten verwenden.
- **Don't** Karten eine sichtbare Kontur geben oder Knöpfe, Felder und Kästen innerhalb einer Karte mit Schatten versehen.
- **Don't** Bedienelemente verspielt machen (wackelnde Knöpfe, bunte Verläufe); das Spiel gehört den Objekten.
- **Don't** Bricolage Grotesque in voller Breite oder dünn setzen.
- **Don't** Bierfotos als nackte Rechtecke zeigen, wenn es Kronkorken- oder Flaschenform gibt.
- **Don't** etwas bauen, das am Handy seitlich scrollt.
