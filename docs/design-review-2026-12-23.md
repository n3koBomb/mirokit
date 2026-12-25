# MIRoKIT · Design- und UX-Review

23. Dezember 2026 · Commit `4bff741` · better-design 1.8.0 · Firefox 162.0.1

## Entscheidung

**Vor der öffentlichen Freigabe zuerst den Zugang zur Seite, die Kontaktwege und das Impressum klären.** Der wichtigste Weg beginnt mit „Mitmachen!“. Wer hier klickt, wartet zunächst auf die Animation, springt dann fast ans Ende der Seite und landet mit der nächsten Tab-Taste wieder oben. Wer stattdessen „Partner werden“ wählt, erhält je nach zuvor ausgewähltem Formular ein anderes Ziel. Diese Fehler wiegen schwerer als die optische Feinabstimmung.

Die Bildsprache trägt das Projekt. Das Gruppenfoto, die Farben des Logos und die spielerische Typografie vermitteln Kindern und Erwachsenen einen gemeinschaftlichen Wettbewerb. Die Startseite sollte schneller zeigen, **wer teilnehmen kann, was ein Team macht und wie man den ersten Kontakt aufnimmt**. Ein grundlegender Markenwechsel ist dafür unnötig.

| Reihenfolge | Arbeitspaket | Abnahme |
|---|---|---|
| P0 vor Freigabe | Einstieg ohne Sperre, verlässlicher Kontaktweg, Impressum | Die Seite bleibt bei Skriptfehlern lesbar. Link, Tastatur und Neuladen führen zum richtigen Formular. Die Redaktion hat die Betreiberangaben geprüft. |
| P1 als Nächstes | Kontrast, Sprachen, Formularfehler, Medienzustände | Navigation ist in beiden Themes lesbar. Sprachwahl und eingegebene Daten bleiben erhalten. Fehler lassen sich gezielt beheben. |
| P2 danach | Gliederung, kleine Displays, Bewegung, Content Desk und CSS | Teilnahme lässt sich ohne langes Suchen erklären. Beschriftungen bleiben vollständig lesbar. Gleiche Bedienelemente reagieren gleich. |

P0 ist hier eine Empfehlung zur Freigabe. Die Einstufung berücksichtigt Häufigkeit, Auswirkung und mögliche Auswege. Die Angaben zum Impressum sind ein redaktioneller Befund ohne rechtliche Bewertung.

## P0 · Einstieg und Teilnahme

### 01 · Das Intro verdeckt bereits bedienbare Inhalte

**Im Browser und im Code bestätigt.** Schon während das Logo im Vollbild steht, erreicht Tab den Markenlink hinter der Fläche. Nach dem Laden des SVG wartet die Seite 3,65 Sekunden, dann bewegt sich das Logo weitere 1,45 Sekunden. Danach beginnt das Ausblenden. Bei aktivierter Bewegungsreduktion entfällt das Intro. Das HTML setzt die Sperre bereits beim Ausliefern. Falls das Hauptmodul vor der Initialisierung ausfällt, fehlt im normalen Modus ein unabhängiger Weg zum Freigeben.

**Änderung** — Inhalt sofort anzeigen. Das Logo kann kurz im Kopfbereich erscheinen. Eine dekorative Animation darf weder Klicks abfangen noch den Fokus verdecken. Den direkten Einstieg über einen Abschnittslink und die Rückkehr aus einer Unterseite ohne Wartezeit ermöglichen.

**Abnahme** — Kalter Start, erneuter Besuch, direktes Aufrufen von `/#contact` sowie blockiertes Hauptmodul. Das erste fokussierte Element ist sichtbar. Bei einem Skriptfehler bleiben zumindest die vorhandenen statischen Informationen lesbar.

Fundstellen in `site/index.html:133–149`, `site/source/style/style.css:177–193` und `site/source/scripts/main.js:616–726`.

### 02 · „Mitmachen!“ trennt Ansicht und Tastaturfokus

**Reproduziert bei 1280 × 800.** „Mitmachen!“ aktivieren, den Sprung zu `#contact` abwarten, Tab drücken. Der Fokus lag noch auf dem ursprünglichen Link. Tab fokussierte „Mehr erfahren“ und brachte die Startansicht zurück. Bei rund 19.900 CSS-Pixeln Seitenhöhe ist der Weg zurück zum Formular erheblich. Die Funktion scrollt und ersetzt den Verlaufseintrag. Eine eigenständige Zurück-Stufe für das zuvor gelesene Kapitel fehlt.

**Änderung** — Bei bewusster Navigation das Ziel öffnen, den Fokus auf die sichtbare Abschnittsüberschrift setzen und den fixierten Kopf berücksichtigen. Möglichst native Sprunglinks verwenden. Beim manuellen Wechsel von Ansichten den Verlauf ergänzen und bei Zurück wiederherstellen. Automatisches Scrollen darf den Fokus nicht verschieben.

**Abnahme** — Von der Startseite per Enter zum Kontakt, dann per Tab zum ersten Kontaktziel. Zurück führt an den Ausgangspunkt. Auch aus dem mobilen Menü und mit reduzierter Bewegung wiederholen.

Fundstellen in `site/index.html:369–370` und `site/source/scripts/main.js:894–917`.

### 03 · „Partner werden“ und Liga-Antrag haben keine verlässliche Adresse

| Reproduzierter Weg | Ergebnis |
|---|---|
| Frischer Einstieg → „Partner werden“ | `#contact` öffnet `main-contact`, obwohl der Link `extra-contact` angibt |
| Liga-Link im Über-uns-Bereich | `#contact` öffnet `extra-contact` |
| Liga-Antrag → Seite neu laden | Dieselbe Adresse zeigt wieder `main-contact` |

Dem Partner-Link fehlt `data-nav-link`. Der gemeinsame Handler verarbeitet ihn deshalb nicht. Außerdem initialisiert die Seite immer den allgemeinen Kontakt. Beide Formulare teilen sich dieselbe URL.

**Änderung** — Zuerst redaktionell festlegen, ob eine Partnerschaft einen Liga-Antrag oder eine eigene Anfrage bedeutet. Für die vorhandenen Ansichten stabile Ziele wie `#contact` und `#league` verwenden. Linkziel, aktive Ansicht, Fokus und Verlauf aus derselben Auswahl ableiten. Im Einstieg „Kontakt aufnehmen“ verwenden, falls der allgemeine Kontakt das gewünschte Ziel bleibt. Den konkreten „Liga-Beitritt beantragen“ direkt daneben oder im Kontaktabschnitt deutlich anbieten.

**Abnahme** — Jeden Einstieg aus beiden Ausgangszuständen prüfen, dann Adresse kopieren, neu laden und zurück navigieren. Der Formulartitel bleibt zum gewählten Ziel passend.

Fundstellen in `site/index.html:226–227,369,532,922–923,1638,1781,1796` und `site/source/scripts/main.js:729–751,905–917`.

### 04 · Das Impressum veröffentlicht zwölf Platzhalter

In `site/page/contactPersons/index.html:145–212` steht unter allen zwölf Überschriften „Steht noch nichts, ist nur als Platzhalter.“ Das betrifft auch Anbieter, Anschrift und Kontakt. Die Gliederung erweckt den Eindruck einer ausgefüllten Seite.

**Änderung und Abnahme** — Betreiberangaben durch die verantwortliche Redaktion verifizieren lassen, zutreffende Abschnitte ausfüllen und überflüssige entfernen. Den Footer-Link in allen drei Sprachen prüfen. Kein Absatz enthält interne Bearbeitungshinweise. Ebenso den RuTube-Link in `site/index.html:1679,1958` auf einen bestätigten Projektkanal setzen oder bis dahin ausblenden. Aktuell führt er zur Plattform-Startseite.

## P1 · Zugänglichkeit, Sprache und Rückmeldung

### 05 · Navigation und Hauptaktion haben zu wenig Textkontrast

Im hellen Theme ergeben sich aus den deckenden Farbwerten folgende Verhältnisse. Ziel für diese kleinen Schriften sind mindestens 4,5 zu 1 nach WCAG 2.2, Kriterium 1.4.3. Die Werte sind zur Anzeige gerundet.

| Element | Text auf Fläche | Verhältnis | Bewertung |
|---|---|---:|---|
| Hauptmenü, auch mobil | Weiß auf `#60A5CB` | 2,71 zu 1 | zu niedrig |
| Verschachteltes mobiles Menü | Weiß auf `#83B9D6` | 2,13 zu 1 | zu niedrig |
| „Mitmachen!“ in beiden Themes | Weiß auf `#FF4963` | 3,29 zu 1 | zu niedrig |
| Aktive Sprachwahl mobil | Weiß auf `#1565FF` | 4,84 zu 1 | ausreichend für dieses Paar |

**Änderung** — Das bereits im dunklen Menü verwendete Marineblau `#102858` auf dem hellblauen Menü testen. Dieses Paar erreicht rund 5,28 zu 1. Für die Hauptaktion einen dunkleren Rotton unter weißer Schrift festlegen oder dunkle Schrift prüfen. Die Markenfarben können in Illustration und großen Flächen erhalten bleiben. Hover, Fokus, gedrückten Zustand und Untermenüs gesondert messen.

Fundstellen in `site/source/style/style.css:1212–1268,1807–1859,1960–2000`. Firefox lieferte für die Hauptaktion rund 12,5 px Schrift bei 48 px Höhe. Die Höhe ist gut, der Text braucht mehr Kontrast.

### 06 · Die Sprachwahl geht beim Seitenwechsel verloren

**Reproduziert.** Auf der Startseite RU und EN gewählt. Beide Wechsel funktionierten direkt. Nach dem Neuladen erschien wieder DE. Die lokale Vorgabe ist Deutsch. Auch für die anderen Hosts bestimmt die Funktion den Startwert aus Domain und Browser, ohne die zuvor gespeicherte Wahl zu lesen. Für News existiert eine Ausnahme per URL.

**Änderung** — Die gewünschte Priorität zwischen expliziter URL, manueller Auswahl und Domain mit der Redaktion klären. Empfehlung für frei wählbare Sprachen ist URL vor gespeicherter Auswahl vor automatischem Startwert. Falls russische Domains bewusst immer russisch starten sollen, diese Ausnahme dokumentieren und testen. Den aktiven mobilen Sprachbutton auch programmatisch markieren.

**Weitere belegte Sprachbrüche**

- `site/page/interviews/interviews.js:10,13` vertauscht die deutsche und englische Hauptüberschrift. Auf Deutsch passt „Interviews mit Autorinnen, Autoren und Fachleuten“.
- `site/index.html:149,373–386` enthält „logo placeholder“ im Bildtext und russische Beschriftungen im deutschen Einstieg. Dekorative Gruppen brauchen keine Ansage. Aussagekräftige Alternativtexte mitübersetzen.
- `site/404.html:2` bleibt englisch. Die Rückkehr zur Startseite funktioniert als erkennbare Aktion. Die gewählte Sprache sollte auch hier gelten.
- `site/page/privacyPolicy/index.html:38–43,315` zeigt im deutschen Test zuerst das russische Dokument. Beide Dokumente haben eigene Sprachkennzeichnungen. Region und Dokumentsprache vor der Auswahl klar nennen und die Auswahl aus den Formularen gezielt verlinken. Keine automatische Übersetzung verbindlicher Inhalte voraussetzen.

Fundstellen zur Sprachwahl in `site/source/scripts/language.js:2594–2617,3055–3084`. Abnahme über Startseite → Galerie → Interviews → Zurück → Neuladen je Sprache, zusätzlich ohne verfügbaren Browserspeicher.

### 07 · Nach einer fehlgeschlagenen Sicherheitsprüfung bleibt der Versand gesperrt

**Codebefund.** Beide Formulare starten mit deaktivierter Schaltfläche. Die Initialisierung wartet bis zu 15 Sekunden. Bei einem Fehler verschwindet der Hinweis nach 3,6 Sekunden. Die Startfunktion gilt weiterhin als ausgeführt. Eine dauerhaft sichtbare Erklärung und eine erneute Initialisierung durch den Besucher fehlen. Gruppenfehler, Länderprüfung sowie Erfolgs- und Fehlermeldungen sind teilweise fest auf Deutsch formuliert.

**Änderung** — Direkt am Formular den Zustand anzeigen, bei Fehler „Sicherheitsprüfung erneut laden“ und eine alternative Kontaktadresse anbieten. Eingaben behalten und alle Meldungen lokalisieren. Die vorhandene Live-Region, den Schutz vor Mehrfachversand und das Zurücksetzen erst nach Erfolg beibehalten.

**Abnahme** — Skript blockieren, Eingaben machen, Freigabe wiederherstellen, erneut prüfen. Anschließend mit Testantworten Timeout, Fehler und Erfolg simulieren. Kein doppelter Versand und kein Datenverlust. Diese Fälle wurden im Review nicht live abgeschickt.

Fundstellen in `site/source/scripts/contact-mail.js:56–71,115–145,187–225,331–400,448–468`.

### 08 · Ausfall, leeres Archiv und gespeicherter Stand sind uneinheitlich

Der statische Testserver lieferte absichtlich keine Worker-Daten. Die folgenden Beobachtungen beschreiben den Umgang mit fehlenden Endpunkten. Sie sagen nichts über die Produktionsverfügbarkeit aus.

| Ansicht | Beobachtung bei HTTP 404 | Empfehlung |
|---|---|---|
| News | Sechs gespeicherte Meldungen, Erklärung und „Erneut versuchen“ | Als Vorbild beibehalten |
| Galerie | Fehlermeldung und zugleich „1 Ordner“ mit Archivkarte | Archiv als lokalen Ersatz kennzeichnen. Bei einem leeren Fotoordner einen Fotohinweis zeigen. Der aktuelle Standardtext verweist auf neue Videos. |
| Interviews | „Das Interview-Archiv ist bereit für das erste veröffentlichte Gespräch.“ | Nur eine erfolgreiche leere Antwort als leer behandeln, sofern der API-Vertrag nichts anderes vorsieht. Bei Fehlern erneutes Laden anbieten und die Wartezeit begrenzen. |
| Online-Wettbewerbe | Fehler erscheint unter der langen Themenauswahl | Fehler mit Wiederholung nahe der Medienauswahl platzieren, gewählte Filter bewahren |
| Dienststatus | „Live-Prüfung fehlgeschlagen“ und „Live-Prüfung ausstehend“ zugleich | Einen eindeutigen Zustand und bei Bedarf den Zeitpunkt des letzten Erfolgs zeigen |
| Projekte und Partner | Der Code verwendet bei Fehlern mitgelieferte Inhalte | Für zeitabhängige Einträge den gespeicherten Stand kenntlich machen |

Fundstellen in `site/page/gallery/gallery.js:327–357,466–510`, `site/page/interviews/interviews.js:112–129`, `site/page/news/news.js:100–110`, `site/status/status.js:120–138` und `site/source/scripts/main.js:544–551,864–871`.

**Abnahme** — Je Datenquelle eine langsame Antwort, Erfolg mit Daten, Erfolg ohne Daten, 404, 503 und erneuten Erfolg prüfen. Während des Ladens darf kein falscher Leerzustand erscheinen. Bei Fehlern müssen Filter und Suchtext erhalten bleiben.

## P2 · Aufbau und visuelle Qualität

### 09 · Das Projektbild und das Teilnahmealter verdienen mehr Platz

Die beste Wiedererkennung liefern das Gruppenfoto mit den Projektshirts, der Globus und das Zusammenspiel aus Blau und Rot. Im dunklen Theme hebt sich das Foto besonders gut ab. Der Text „Dialog. Spiel. Kreativität!“ wäre auch für viele andere Jugendprojekte denkbar. Erst der Absatz erklärt den Triathlon. „01 / 04“, „MIRoKIT / 2026“, „LIVE / WELTWEIT“ und die Schlagwörter beanspruchen Platz, ohne einen nächsten Schritt anzubieten. Der externe Pfeil bei „Mitmachen!“ suggeriert einen Seitenwechsel, obwohl der Link intern springt.

**Vorschlag für den Einstieg**

> **MIRoKIT – der kulturelle Spieltriathlon**\
> Kinder und Jugendliche von 7 bis 25 Jahren treten in Teams an und lernen andere Kulturen kennen.\
> **Kontakt aufnehmen** · So funktioniert das Spiel

Die Altersangabe ist aus der bestehenden Seite übernommen. Vor Veröffentlichung prüfen, ob sie für alle Programme gilt. Das Alter direkt im Einstieg erhalten. Die drei Disziplinen anhand eines realen Beispiels direkt danach erklären. News und Partner anschließend zeigen. Das allgemeine Organisationsporträt, die Geschichte und weiterführende Projekte können über die vorhandene Navigation erreichbar bleiben.

Bei 320 × 800 beginnt das Foto erst am unteren Bildschirmrand. Die Schlagwörter belegen drei Zeilen. Die beiden Aktionen sind mit 254 × 48 px bereits gut erreichbar. Zuerst wiederholte Etiketten entfernen. Das Foto und seine Bildunterschrift gewinnen so Raum. Auf dem Desktop stehen beide Aktionen bei 1280 × 800 ab etwa y = 467 px sichtbar nebeneinander, sobald das Intro vorbei ist.

**Abnahme** — Eine Person kann nach dem ersten Bildschirm Zielgruppe und nächsten Schritt nennen. Auf einem schmalen Gerät erkennt sie die Teilnehmer und erreicht die Kontaktaktion ohne horizontales Scrollen. Kein Zähler suggeriert eine Bedienung, die es nicht gibt.

### 10 · Schmale Ansichten brechen Wörter mitten im Begriff

Bei 320 px erscheinen „Dokume / nte“, „Serverstat / us“ und „Besucherst / atistik“. Die Gesamtbreite passt, aber die Worttrennungen erschweren das Scannen. In der Online-Bibliothek füllen zehn Themenfilter fast den gesamten ersten Bildschirm.

**Änderung** — Die Medienlinks bei Platzmangel in zwei Zeilen oder untereinander setzen. Den beiden Statuslinks eine eigene Zeile geben. Umbruch an beliebigen Stellen auf wirklich lange Datenwerte beschränken. Beim Themenfilter die aktive Wahl und „Alle Themen“ sichtbar lassen, weitere Themen bei Bedarf aufklappen. Bei 320, 375 und 500 px sowie mit vergrößertem Text nachprüfen.

Fundstellen in `site/page/onlineProjects/online-projects.css:30–32,147,167` und `site/status/status.css:8,15–17,72`.

### 11 · Unterseiten wiederholen Anweisungen und wechseln die Bildsprache

- **Galerie** — „Wähle einen Ordner und öffne seine Geschichte“ und „Öffne einen Ordner, um seine Bilder ohne zusätzliche Beschriftungen zu sehen“ wiederholen die Handlung. „Foto- und Videogalerie“ reicht als Einstieg. Suche, Sortierung und die Ordneransicht tragen die eigentliche Orientierung.
- **Ansprechpartner** — „Hinter der Seite. Mitten im Projekt.“ und der lange Einstieg schieben Namen und Zuständigkeiten nach unten. Rolle, Name und tatsächlich verfügbarer Kontaktweg gehören nach vorn. „Social-Media-Links folgen“ mit Pfeil sieht anklickbar aus. Bis zur Veröffentlichung weglassen.
- **Interviews** — „Jede Stimme kann eine neue Tür öffnen“ durch den konkreten Anlass „Interview vorschlagen“ ersetzen, sofern die Kontaktstelle Vorschläge annimmt. Unveröffentlichte Materialien klar als solche behandeln.
- **Status** — „Dienststatus“ benennt die Aufgabe schneller als „Ein Blick hinter die Kulissen“. Den Aktualisieren-Button und die Erläuterung bei Ausfall erhalten.
- **Navigation** — Das mobile Menü erklärt sein automatisches Schließen. Diesen Hinweis streichen. Die sichtbare Schließen-Schaltfläche und Escape beibehalten. In den Unterseiten wechseln unter anderem das Theme-Symbol und die Position der Rückkehr zur Startseite. Die gemeinsame Kopfzeile in `site/source/style/subpage.css` dafür ausbauen.

### 12 · Bewegung sollte das Lesen unterstützen

Der Newswechsel erfolgt alle 6,5 Sekunden. Hover, Tastaturfokus und die Einstellung für reduzierte Bewegung werden berücksichtigt. Eine sichtbare Pause für Touch-Nutzer fehlt im erzeugten Bedienfeld. Die normale Abschnittsnavigation fordert unabhängig von der Einstellung sanftes Scrollen an. Die Zurück-nach-oben-Funktion berücksichtigt die Einstellung bereits.

**Änderung** — News manuell weiterschalten oder eine beschriftete Pause mit Fortsetzen vorsehen. Keine fortlaufenden Ansagen des automatischen Zählers. Dieselbe Regel für reduzierte Bewegung auf alle Sprunglinks anwenden. Die vorhandenen Rückmeldungen bei Fokus und Auswahl erhalten. Nach der Änderung mit Touch, Tastatur und unterbrochenen Übergängen prüfen.

Fundstellen in `site/source/scripts/main.js:29–31,366–386,432–447,502–510,894–931`.

### 13 · Der Content Desk braucht einheitliche Upload-Rückmeldungen

Das Login zeigt dauerhaft beschriftete Felder, eine Passwortanzeige und einen verständlichen Hinweis zur Kontowiederherstellung. Im geschützten Bereich ist eine Dropzone für die Galerie erkennbar. Für Newsbilder, Online-Medien, Poster, Untertitel, Projektbilder und Partnerlogos bestehen eigene Dateifelder. Im geprüften Code ist keine gleichwertige gemeinsame Dropzone für alle diese Eingaben erkennbar.

**Änderung** — Gemeinsame Dateiauswahl mit sichtbaren Formaten, Größenlimit, Vorschau, Ersetzen und Wiederholen anbieten. Am Desktop zusätzlich Ablage per Drag-and-drop unterstützen. Beim Ablegen außerhalb der Fläche den Entwurf schützen. Die Dateiauswahl per Tastatur und Touch bleibt der Grundweg. Dies ist eine Empfehlung aus dem Code, kein nachgewiesener Verlust eines Entwurfs.

Fundstellen in `site/admin/admin.js:512–564,2017` und `site/admin/index.html:240,460–466,611–613,819–824,1036,1212,1537`. Vor Freigabe mit einem Testkonto fehlerhafte, übergroße und mehrere Dateien, Abbruch, Serverfehler und erneuten Upload prüfen.

### 14 · CSS und Medien gezielt vereinfachen

Ein zentrales `DESIGN.md` fehlt. Die bestehenden CSS-Variablen, Montserrat und Rubik sowie die beiden Themes bilden die Grundlage. `site/source/style/style.css` umfasst 16.230 Zeilen, davon 428 mit `!important`. In `landing-deck.css` kommen 31 solche Zeilen hinzu. Die Anzahl ist ein Wartungshinweis. Sie belegt für sich keinen Darstellungsfehler.

**Änderung** — Zuerst die geprüften Farbpaare, Fokusdarstellung, Größen der Hauptaktionen und Bewegungsregeln dokumentieren. Gemeinsame Kopfzeile und Buttons schrittweise zusammenführen. Jede Änderung gegen beide Themes und alle Sprachen vergleichen. Die bereits verschiedenen Anwendungsfälle von Galerie, Leseseite und Redaktion dürfen unterschiedlich dicht bleiben.

Das priorisiert geladene Hero-PNG `site/public/assets/backgrounds/content-bg-home-right-4.png` belegt lokal rund 2,2 MiB. In `site/index.html:385` fehlt eine Auswahl nach Bildschirmbreite. Vergleichbare WebP- oder AVIF-Varianten und kleinere Breiten mit `srcset` testen. Das Bildformat und die Schärfe des Logos auf den Shirts vergleichen. Die lokale Dateigröße erlaubt keine Aussage zur tatsächlichen Ladezeit im Feld.

## Prüfprotokoll und Grenzen

| Prüfung | Umfang und Ergebnis |
|---|---|
| Bestand | 13 HTML-Dateien im Projekt erfasst. Öffentliche Startseite, sechs Unterseiten, Status, Login und 404 im Browser angesehen. Geschützte Bereiche nur ausschnittweise im Code geprüft. |
| Browser | Firefox 162.0.1, isolierte Profile, lokaler statischer Server über 127.0.0.1. Die fehlenden API-Routen erzeugten reale HTTP-404-Antworten. Keine Produktionsprüfung. |
| Layout | Startseite bei 320, 375, 500, 768, 1024, 1280, 1440 und 2560 CSS-Pixeln erfasst. 320 und 375 als Browserrahmen, ohne reale Touch-Hardware. Die ersten großen Aufnahmen zeigen teilweise noch das Intro. Die fertige Startseite wurde besonders bei 320, 375, 500 und 1280 geprüft. |
| Unterseiten | Jeweils 1280 und 500 px, zusätzlich 320 und 375 px außer 404. Bei den schmalen deutschen Ansichten entsprach die Dokumentbreite der Rahmenbreite. Die Wortumbrüche zeigen die Grenzen dieses Werts. |
| Skill-Messung | DOM-Dumps mit `dump-dom.js` und Auswertung durch `check_layout.py`. Der Prüfer meldete etwa bei 320 px auf der Startseite 64 Fehler und 7 Warnungen. Er gruppierte dabei auch voneinander unabhängige Seitenabschnitte. Die Rohzahl ist keine Anzahl bestätigter Defekte. Relevante Meldungen wurden mit den Aufnahmen und Elementmaßen abgeglichen. |
| Interaktion | Mobile Navigation öffnen, Tab zum Theme-Schalter, Escape zurück zum Menüknopf funktionierten. Hauptaktion, Folgetaste Tab, Partner- und Liga-Ziel, Neuladen, Hell/Dunkel, RU/EN-Wechsel am Desktop und reduzierte Bewegung geprüft. |
| Projektprüfungen | `node scripts/check-js.mjs` meldete 85 geprüfte Dateien und Inline-Skripte. `npm --prefix worker test -- --run` bestand außerhalb der Sandbox mit 760 Tests in 27 Dateien. Zunächst blockierte die Sandbox vier Unterprozesstests mit EPERM. Kein Frontend-Build vorgesehen. |
| Offen | Zoomversuche veränderten die gemessene Browserbreite nicht. 75 und 150 Prozent Browserzoom sowie 200 Prozent Textgröße bleiben unbestätigt. Keine vollständige Prüfung mit Screenreader, physischen Geräten, allen Themes je Unterseite oder allen Sprachkombinationen. Keine authentifizierten Änderungen, echten Uploads oder Nachrichten. Kein vollständiger Worker-Browserdurchlauf, keine Feldmessung und kein vollständiges WCAG-Audit. |

**Empfohlener Regressionstest** — Auf 320 und 1280 px in beiden Themes mit der Tastatur von „Mitmachen!“ zum Kontakt, zum Liga-Antrag, zurück und anschließend per direkter Adresse wieder zum Antrag navigieren. Dann die Sprache wechseln und einen fehlgeschlagenen Ladevorgang wiederholen. Dabei müssen Überschrift, URL, Fokus und sichtbares Ergebnis jeweils zusammenpassen.
