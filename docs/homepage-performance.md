# Ladeverhalten der Startseite

Stand 26. Dezember 2026. Die Angaben beziehen sich auf den lokalen Arbeitsstand. Für die Messung der gebauten Startseite lädt Firefox mit deaktiviertem Cache über einen lokalen statischen Server. Die Ressourcenmessung erfolgt nach dem Laden der Sprache und der Schriften, vor dem ersten Scrollen. Die HTML-Datei kommt separat hinzu. Die Messung enthält weder Netzwerklatenz eines Mobilfunknetzes noch Felddaten.

## Ergebnisse

| Änderung | Ausgangswert | Ergebnis |
|---|---:|---:|
| Blockierende Einführung | 5,48 s bis zur Freigabe am Desktop | 0 s erzwungene Wartezeit, SVG animiert 1,2 s beim ersten Besuch |
| Gruppenfoto | 2.276.614 B | 16.334 / 34.716 / 69.895 B als AVIF |
| Kopfzeilenlogo | 323.348 B | 23.514 B |
| Acht Logos im Partnerbereich der Startseite | 3.324.443 B | 122.394 B zusammen, Laden bei Annäherung |
| Zwei Nachrichtenbilder | 5.614.193 B | 293.416 B für beide Vorschauen, Laden einzeln |
| Lokale Stylesheets beim Start | 12 Dateien, 72.360 B gzip | 2 Dateien, 49.864 B gzip einschließlich Schriftdefinitionen |
| Startskripte | 101.125 B gzip | 34.639 B gzip einschließlich größtem Sprachpaket |
| News, Partner und Projekte | 3 API-Aufrufe beim Start | 0 beim Start in den geprüften Ansichten |

Die erste Bildkonvertierung mit Sharp 0.34.5 wurde wegen des Abhängigkeitsaudits verworfen. Die Ergebnisse stammen aus Sharp 0.35.6. Beim Test der verzögerten Bildauslieferung wurden ausgeblendete Nachrichten durch die Grid-Regel sichtbar. Die Regel gilt jetzt nur für den aktiven Beitrag. Die ursprüngliche E-Mail für die Formularhilfe bleibt in einer Vorlage verfügbar, falls das Kontaktmodul ausfällt.

| Firefox, CSS-Pixel | Sprache | Ressourcen ohne HTML | Größe ohne HTTP-Kompression |
|---|---|---:|---:|
| 1440 × 900 | DE | 19 | 612.298 B |
| 390 × 844 | EN | 18 | 546.180 B |
| 320 × 760 | RU | 18 | 559.136 B |

Die erste Messung umfasst die SVG (27.240 B). Danach überspringt derselbe Browser die Animation mit `mirokitWelcomed=1`. Direkte Abschnittslinks und reduzierte Bewegung überspringen sie ohne Speicherung. Bei gesperrtem lokalem Speicher wird nach Möglichkeit der Sitzungsspeicher verwendet.

Das HTML umfasst zusätzlich 147.678 B. Die frühere Liste aus dem Wrangler-Protokoll enthielt keine externen Schriftdateien. Ein direkter Vergleich der gesamten Request-Zahlen wäre daher ungenau.

Die acht statischen Seiten beziehen die Texte der `data-key`-Elemente aus den Sprachdateien. Ohne JavaScript bleiben diese Elemente leer. Falls das erste Sprachpaket der Startseite ausfällt, versucht die Seite eine zweite Sprache.

## Pflege und Prüfung

Alle Befehle laufen in `worker/`. Der Quellstand bleibt in `site/`.

- `npm run images` erzeugt WebP- und AVIF-Varianten aus den lokalen Originalen. Originale bleiben für Downloads erhalten. Neue CMS-Uploads benötigen eine eigene Bildpipeline.
- `npm run build` erzeugt `build/site/`. Wrangler führt den Build auch bei der Entwicklung und beim Deployment aus. Die Größenprüfung begrenzt CSS auf 50.000 B gzip und JavaScript mit einem Sprachpaket auf 75.000 B gzip. Die CI führt diese Prüfung im Wrangler-Dry-Run aus.
- `npm run test:homepage` startet Firefox mit temporärem Profil. Bei Bedarf legt die Umgebungsvariable `FIREFOX` den Programmpfad fest. Die Prüfung umfasst die Ressourcen vor dem Scrollen, horizontales Überlaufen, Themewechsel, Sprachen, Galerie der Partnerlogos, einzelne Nachrichtenbilder, Folienwechsel und den direkten Projekteinstieg. Die API fehlt in diesem Test absichtlich, damit die lokalen Nachrichten geprüft werden.
- `npm run dev` startet Wrangler mit lokalen Bindings. Bei einer erfolgreichen leeren News-Antwort bleibt die Liste leer. Die lokalen Ersatzdaten erscheinen nur bei einem Fehler. Die öffentlichen Endpunkte behalten die Cache-Regeln des Workers.
- Für die Abnahme nach einer Veröffentlichung LCP, INP und CLS am 75. Perzentil je Geräteklasse prüfen. Zielwerte sind höchstens 2,5 s, 200 ms und 0,1. Es wurde keine externe Telemetrie eingerichtet.
