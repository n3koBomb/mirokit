# MIRoKIT · Gestaltungsgrundlagen

Das Gruppenfoto, die Farben des Globus und das Zusammenspiel von Spiel und Dialog prägen den öffentlichen Auftritt. Teilnahmealter und Handlungsoptionen bleiben direkt beim Einstieg. Dekorative Zähler und wiederholte Hinweise entfallen.

## Gemeinsame Gestaltung

Die Variablen in `site/source/style/style.css` und `theme.css` sind die Grundlage. Dieser Stand dokumentiert die gemeinsamen Bedienelemente und die im Dezember 2026 überarbeiteten Bereiche. Ältere Module besitzen weitere lokale Regeln.

| Rolle | Wert oder Variable |
|---|---|
| Lesetext | `--font-body` mit Rubik und Systemschrift als Ersatz |
| Überschriften | `--font-display` mit Montserrat, für Hervorhebungen 800 oder 900 |
| Akzentschrift | `--font-accent` mit Caveat für bestehende Illustrationen |
| Hauptmenü | `--nav-ink` #102858 auf #60a5cb, beim Überfahren auf #559bc2 |
| Untermenü | Derselbe Text auf #72afd0 oder #83b9d6 |
| Primäraktion | Weiß auf `--action-fill` #145fe8, bei Interaktion `--action-hover` #01337b |
| Mitmachen | Weiß auf `--action-join` #c61d42, bei Interaktion `--action-join-hover` #a31636 |
| Formularhinweis | `--theme-text-primary` auf der jeweiligen Formularfläche, 0,75 rem vertikaler Abstand |
| Deaktivierter Versand | `--theme-text-secondary` auf `--theme-surface-3`, mit sichtbarem Hinweis zum Prüfstatus |

Die hellblauen Menüflächen behalten in beiden Themes dunkle Schrift. Kleine aktive Beschriftungen müssen mindestens 4,5 zu 1 erreichen. Die Navigation verwendet 13 px Montserrat mit Gewicht 800 und 16 px Eckenradius. Die beiden Aktionen im Einstieg sind mindestens 48 px hoch, mit 12 px Abstand und runden Enden. Kontaktaktionen haben mindestens 46 px Höhe. Symbole stammen aus dem vorhandenen Font-Awesome-Satz.

## Verhalten

- Schmale Ansichten lassen Status- und Medienlinks als ganze Einheiten umbrechen. Bei russischen Überschriften berücksichtigt die mobile Schriftgröße das längste Wort.
- Hover und Fokus verwenden dieselbe Akzentfarbe. Fokus bleibt durch den sichtbaren Umriss erkennbar. Reduzierte Bewegung deaktiviert die CSS-Übergänge der gemeinsamen Oberfläche.
- Eine manuelle Sprachwahl gilt im jeweiligen Browser-Ursprung. Ein gültiger Sprachparameter im Link hat Vorrang für diesen Aufruf.
- Meldungen zu Versand und Sicherheitsprüfung bleiben beim jeweiligen Formular. Nach Fehlern bleiben die Eingaben erhalten. Ein Archiv als Ersatz für nicht erreichbare Live-Inhalte ist erkennbar zu benennen.

## Stylesheets

Zuerst `style.css` für Grundlagen, Kopfbereich, Navigation und Formulare laden. Die Startseite bindet danach ihre Abschnitte, Projekte, Medien, Kontakt, Reservebereiche und Hero-Regeln ein. Die Datenschutzseite verwendet stattdessen `privacy.css`. Danach folgen `theme.css` und die jeweiligen Seitenstile. Die vom Worker erzeugten Nachrichtenartikel verwenden ebenfalls die beiden gemeinsamen Dateien.

Bei Änderungen die Kaskade in beiden Themes prüfen. Bestehende globale Überschreibungen schrittweise am jeweiligen Baustein auflösen. Für neue Regeln die passenden Farbrollen verwenden.

## Kontrast und Flächen

| Rolle | Hell | Dunkel |
|---|---|---|
| Feldrand und Suche `--theme-control-border` | #657799 | #8ca8cf |
| Rote Beschriftung `--theme-danger-text` | `--action-join` | #ffa5ab |
| Goldene Beschriftung `--theme-gold-text` | #805500 | #ffe08a |
| Sekundärtext `--theme-text-secondary` | #465574 | #c6d7f2 |
| Ergänzende Angaben `--theme-text-tertiary` | #5e6783 | #9fb8dc |
| Grüner Hintergrund mit weißer Schrift `--action-green` | #147454 | #147454 |

Beschriftete Farbflächen behalten in beiden Modi ihre Füllung und weiße Schrift. Die Weltgrafik verwendet dafür `--action-hover` und `--nav-ink`. Die Fotobeschriftung steht auf einem dunkelblauen Verlauf. Für kleine Rollen, Bildhinweise und Schlagwörter auf den Teamkarten gelten 0,75 rem. Die Datenschutzseite behält ihre Dokumenttypografie. Ihr Inhaltsverzeichnis übernimmt die Textfarbe des Dokuments ohne zusätzlichen Schatten. Die Fehlerseite verwendet die gespeicherte öffentliche Farbwahl und die Farben von Hintergrund, Fläche 2, Primärtext, Sekundärtext und Link.

Die gemeinsamen Unterseitenaktionen verwenden Montserrat 800 in 0,75 rem, 38 px Mindesthöhe und runde Enden. Auf schmalen Bildschirmen sind es 36 px. Artikel behalten 44 px. Kontaktangaben im Kleinformat und die Erläuterungen zu Projektzahlen verwenden 0,75 rem. Die Feldränder bleiben vom Fokusumriss unterscheidbar.

Anmeldung und Kontoeinstellungen folgen wie die Redaktion dem Systemmodus. Die dunklen Werte aus `admin.css` gelten auch für `account.css`. Hintergrund #111b29, Karten #182638, Eingaben #1e2d42, Text #eef3fb, Hinweis #b5c3d6, Link #98bfff und Fokus #b4d0ff. Aktionsflächen verwenden #295fa9 und beim Überfahren #3472c8, sekundäre Aktionen #182638 und #203a5d. Rückmeldungen verwenden #ffabb3 und #9ad8b3. Trennlinien verwenden #394c66. Eingaben in den Kontoseiten verwenden die gemeinsamen Feldrandfarben. Die Statusseiten behalten ihre eigenen Farbvariablen.

Fixierte Kopfbereiche sind deckend, damit darunter scrollende Texte und Bilder die Lesbarkeit nicht verändern. Die Startseite nutzt Fläche 1 im hellen und Fläche 2 im dunklen Modus, Unterseiten jeweils Fläche 1. Der 3 px breite Fokusrahmen des Logos liegt innerhalb der transparenten Bildränder.

## Durchgehende Startseite

`landing-panels.css` übernimmt für alle 14 Hauptabschnitte die Kanten und Verläufe des Einstiegs. Die Seitenfläche bleibt zwischen den Abschnitten durchgehend #eef3fa bzw. #07132f. Der Rahmen verwendet 1 px `--theme-border`. Die Verläufe von `.hero` in `landing-hero.css` und `theme.css` sind als `--panel-surface` zusammengeführt.

| Rolle | Wert |
|---|---|
| Außenkante | `--panel-edge` wie beim Hero, 12 px mobil, sonst 18 px bzw. 3 vw mit 18–46 px, bei geringer Höhe 16–40 px |
| Innenabstand | `--panel-inset` 4 vw mit 24–58 px, mobil 20 px, der Hero behält unten Platz für seine Fußzeile |
| Ecken | `--panel-radius` 1,9 rem, mobil und bei kurzer Ansicht 1,6 rem |
| Abstand zwischen Abschnitten | `--panel-space` 2,4 vw mit 18–30 px |
| Abschnittskopf | Logo 9 vw mit 72–116 px, linksbündige Montserrat 900 mit 1,625–3 rem, Zeilenhöhe 1,12 und Laufweite −0,035 em |
| Team | Foto 3:2, Rubik 1–1,25 rem mit Zeilenhöhe 1,65, 72 ch Lesebreite und 18 px Absatzabstand |
| Teamabschluss | `--theme-surface-glass`, 18 px Weichzeichnung, 1,6 rem Radius, unter 981 px unter dem Foto |

Die Wettbewerbsillustration steht rechts neben der Auswahl und entfällt bei höchstens 720 px. Der Bildbereich lässt den Links einen vollen Abschnittsabstand. Auf kleinen Geräten stehen die Projektregister untereinander. Die Kontaktnamen erhalten mindestens 9 rem Spaltenbreite, soweit Platz ist.

Zum Zurückschalten den Link auf `landing-panels.css` in `site/index.html` auskommentieren. Alle bisherigen Stylesheets und die Inhalte bleiben erhalten.

Unter 300 px Formularinnenbreite setzt die Startseite `--turnstile-size` auf `compact`. Das Kontaktmodul prüft den Platz auch beim Einblenden des zweiten Formulars. Ohne dieses Stylesheet bleibt die ursprüngliche flexible Darstellung aktiv.
