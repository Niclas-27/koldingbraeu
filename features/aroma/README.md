# Nasenspiel („Nase des Abends“)

Duftfläschchen gehen herum, alle raten am eigenen Handy. Der Punktestand ist eine gemeinsame Hopfenranke, an der
alle mit ihrem eigenen Avatar hochklettern (seit 02.01.2027, vorher wuchs eine gezeichnete Nase). Wer mag, hängt das Flunker-Finale an, in dem alle Düfte erfinden und die anderen damit hereinlegen.

| Adresse | Ansicht |
|---|---|
| `nasenspiel.html` | Code eingeben; Braumeister sehen dazu alle Spiele und legen neue an |
| `nasenspiel.html?s=<code>` | mitspielen (Ziel des QR-Codes), ohne Konto |
| `nasenspiel.html?id=<id>` | leiten: Fläschchen bekleben, QR-Code, Mitspieler, löschen (Admin) |

## Ablauf

1. **Bekleben:** Die Datenbank lost aus, welcher Duft welchen Buchstaben bekommt. Die Klebe-Hilfe zeigt die Flaschennummer nur,
   solange man den Knopf hält. Wer selbst mitraten will, lässt jemand anderen kleben.
2. **Anmelden** per QR-Code: nur der Name. Den Avatar bringt Konto oder Handy mit, sonst „Bist du das?“, sonst ist er gewürfelt
   (`Dolden.mitbringen` in `lib/dolden.js`, wie bei Verkostungen). Nachzügler kommen bis zum Schluss dazu, den QR-Code zeigt die Leiste.
3. **Je Runde:** blind raten (Richtung, genauer Duft, „Erinnert mich an …“, ein Nasenjoker) → dieselben Fläschchen mit
   Aromaliste → Auflösung Fläschchen für Fläschchen, dabei Prosts für den lustigsten Satz → Rangliste.
4. **Flunker-Finale** (freiwillig) mit zwei Fläschchen: Die Spielleitung entscheidet nach der letzten Rangliste, ob es gespielt wird
   oder ob es direkt zur Siegerehrung geht (`nase_ohne_finale`). Ablauf: Lüge erfinden → echten Duft unter den Bierdeckeln finden → Auflösung.
5. **Siegerehrung:** Jede Nase bekommt einen Titel (`titelVergeben()` in `common.js`).

Kurz: 6 Fläschchen + 2 im Finale. Lang: zweimal 5 + 2, also das ganze Set.

| Punkte | |
|---|---|
| blind genau | 2 |
| blind richtige Richtung (statt genau) | 1 |
| mit Aromaliste richtig | 1 |
| Nasenjoker, einer je Runde | Fläschchen zählt doppelt |
| Finale: echten Duft gefunden | 2 |
| Finale: je Nase, die auf die eigene Lüge hereinfällt | 1 |
| Finale: aus Versehen die Wahrheit geschrieben | 2 |

## Aufbau

- `nasen.js` – gezeichnete Fläschchen und Kronkorken
- `common.js` – Aroma-Kacheln, Hopfenranke (`rankeHtml`, `rankeKlettern`), Titel, Helfer
- `spiel.js` – Ansicht der Spieler, fragt alle drei Sekunden `nase_laden` ab; Eingaben liegen im Speicher, damit das
  Nachladen nichts überschreibt
- `leitung.js` – Übersicht, Bekleben, QR-Code, Leiste zum Weiterschalten (auch in der Spieleransicht, wenn ein Braumeister mitspielt)
- `schema/01_nasenspiel.sql` – Tabellen, Rechte und `nase_*`-Funktionen; `02_finale_freiwillig.sql` – Abkürzung zur Siegerehrung;
  `03_avatare.sql` – Avatare aus der Tabelle `dolden` (ersetzt `nase_laden`)

## Oberfläche (vereinfacht am 02.01.2027, analog zur Verkostung)

- Wer mitspielt, sieht nur das Spiel: kein Logo, unten nur Impressum und Datenschutz (`body.ns-spielt`).
- Auf der Aromaliste genügt ein Tipp auf den Duft, ohne „Festlegen“. Ändern geht über das Fläschchen.
- Leiten (`?id=`): je Phase nur, was gerade dran ist; Link verschicken und Löschen liegen hinter den drei Punkten.
- Wer im Finale auf eine Lüge hereinfällt, rutscht an der Ranke kurz ab. Das kostet keine Punkte.

## Regeln

- **Die Lösung verlässt die Datenbank erst mit der Auflösung.** `nase_laden` liefert `aroma` nur für aufgelöste Fläschchen, und
  niemand hat Leserechte auf `nase_flaschen`, auch der Admin nicht. Braumeister spielen selbst mit.
- Die Aroma-Kacheln sind eine bewusste Kopie aus dem Bewertungsbogen (`features/tastings/common.js`). Wird dort ein Wort geändert,
  hier in `common.js` und im Schema nachziehen.
- Weiterschalten schickt den gesehenen `stand` mit: Ein doppelter Tipp überspringt keinen Schritt.

## Offene Punkte

- Ob ein blinder Tipp „genau“ ist, entscheiden Wortanfänge aus `private.nase_aromen.synonyme`. Tippfehler zählen nicht, und
  die Spielleitung kann einen Tipp noch nicht von Hand gelten lassen.
- Das Aromaset (12 Düfte, 4 Nieten) steht fest in der Datenbank; ein anderes Set braucht eine SQL-Änderung.
- Einzelne Mitspieler lassen sich nur mit dem ganzen Spiel löschen.
