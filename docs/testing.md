# Worker- und Website-Prüfungen

Stand: **18. Oktober 2026**. Die Tests liegen neben dem Worker-Code unter `worker/src/`; der SQLite-Helfer liegt unter `worker/test/helpers/`. Einstieg und Betriebsgrenzen stehen in [CONTRIBUTING.md](../CONTRIBUTING.md).

## Befehle

Node.js 24 oder neuer verwenden. Im Repository-Stamm existiert kein npm-Paket. Zuerst `npm ci` aus `worker/` ausführen: Auch der Syntaxprüfer benötigt die dort installierte Entwicklungsabhängigkeit `parse5`. CI installiert die Pakete deshalb vor dem Syntaxcheck.

```bash
# Repository-Stamm
node scripts/check-js.mjs
git diff --check
```

```bash
# worker/
npm ci
npm test -- --run
npm test -- --run src/media.test.js
npm test -- --run --reporter=dot
npm run test:workers -- --run
npm run audit
```

`npm test` verwendet `vitest --pool=threads`; ohne `--run` bleibt Vitest im Watch-Modus. Der Konfigurationsstand wählt den ausführlichen Reporter, `--reporter=dot` überschreibt ihn für einen kompakten Lauf. `@vitest/ui` ist eine Entwicklungsabhängigkeit; eine optionale lokale Oberfläche kann mit `npm test -- --ui` geöffnet werden. Ein eigener `test:ui`-Befehl ist nicht definiert.

`worker/html/` enthält im vorliegenden Arbeitsstand einen generierten Vitest-Bericht. Er gehört weder zum Worker-Einstieg noch zum Static-Assets-Verzeichnis `site/` und ist kein Anwendungscode. Der derzeitige Vitest-Konfigurationsstand definiert selbst keinen HTML-Reporter; das Vorhandensein des Ordners macht ihn nicht zu einem reproduzierbaren Build-Schritt.

## Testdateien

| Testdatei unter `worker/src/` | Wesentliche Verträge |
| --- | --- |
| `access.test.js` | Echte RSA-Signaturen, Claims, Allowlist, JWKS-TTL/Rotation/Fehler |
| `admin-methods.test.js` | Alle deklarierten Content-Adminpfade, Methoden, Trailing Slash und `Allow` |
| `contact-receipt.test.js` | Kontakt-/Liga-Versand, Sprachen, Schalter, Inhaltsgrenzen und Versandfehler |
| `content.test.js` | World-/Partner-Validierung, SQL-Upserts, Übersetzungen und öffentliche Sortierung |
| `email.test.js` | E-Mail-Format, 254-Zeichen-Grenze und problematische RegEx-Eingaben |
| `hosts.test.js` | Alle acht Hostzuordnungen und unerlaubte Hostformen |
| `index.test.js` | Formularfelder, Rate-Limit, Inhalte und API-/Admin-Verträge |
| `inline-scripts.test.js` | Browser-kompatible Script-Tags, ungewöhnliche Endtags, Attribute und inerte Inhalte |
| `interviews.test.js` | Materialien, Metadaten, Dateipfade, SQL und öffentliche Projektion |
| `media.test.js` | Veröffentlichungsstatus, D1-Referenzen, Cache, ETag, Range und Vorschau |
| `news.test.js` | Datums-/Link-/Übersetzungsvalidierung, SQL, Terminfreigabe und Datenformen |
| `online-project-media.test.js` | Video/PDF, Signaturen, private Datensätze, Publish/Archive, Konflikte und Cleanup |
| `projects.test.js` | Datumsgrenzen, Phasen, Übersetzungen und SQL |
| `remote-media.test.js` | Drive-Hosts, Weiterleitungen, Formate, Streamlimits, Reader-Cleanup und Fehler |
| `security-headers.test.js` | CSP-Direktiven und Gleichheit statischer/Worker-Header |
| `service-routing.test.js` | Subdomains, abgeschaltete Service-Pfade ohne Weiterleitung, Admin-Assets, CORS, Medien-URLs, Range und Statistikzuordnung |
| `seed-news.test.js` | Gemeinsame News-Daten und Seed-Dry-Run ohne dynamische Code-Auswertung |
| `status.test.js` | Zähler, Datenschutzfilter, Bot-/DNT-/GPC-Gruppen, Paginierung, Routing und Probes |
| `videos.test.js` | Quellen, Collections, YouTube, WebVTT, Join-Deduplizierung und SQL |
| `admin-preview.test.js` | Frontend-Helfer für Token-, URL-, Blob- und konkurrierende Vorschauen |
| `gallery-page.test.js` | Gallery-Routing, Sammlungsgrenzen und Video-Zeitstempel |
| `online-projects.test.js` | Topics und normale Gallery-Ordner einschließlich Upload, Append und Reorder |
| `security.test.js` | Übergreifende Hosts, CSP, Methoden und Drive-Grenzen |

Der aktuelle Lauf umfasst **735 Tests in 25 Dateien**, einschließlich der [Subdomain-Verträge](subdomain-migration.md). Eine eigene Testdatei für jedes Laufzeitmodul ist keine Zusage von 100 Prozent Zeilen-/Zweigabdeckung. Die offenen Fälle im [Audit](repository-audit.md#konkrete-offene-befunde) sind trotz erfolgreicher Suite nicht abgesichert.

## Umgebung und Isolation

Die Tests rufen den Worker direkt mit Request-/Response-Objekten auf. R2, Assets, Mail, Rate-Limit und Netzwerk werden je Test durch Fakes oder Mocks ersetzt. Access-Tests signieren und prüfen echte RSA-JWTs.

`createDatabase()` öffnet SQLite im Arbeitsspeicher und wendet alle zehn SQL-Migrationen sortiert an. `executeStatements()` führt erzeugte Statements innerhalb einer lokalen Transaktion aus und rollt sie bei Fehler zurück. Die Domänentests prüfen damit echte SQL-/Schema-Verträge; sie emulieren keine D1-Replikation, Cloudflare-Limits oder R2-Transaktionen. Weitere Testdateien verwenden gezielt reduzierte Schemas oder eigene Fakes.

Der Test für einen fehlenden Kontakt-Rate-Limiter übergibt absichtlich eine leere Umgebung. Er fängt `console.error` lokal ab und prüft die erwartete Meldung sowie das sichere Fehlerergebnis. Produktionslogging wird dadurch nicht deaktiviert. Taucht dieselbe Meldung außerhalb des Tests auf, Binding und tatsächlich gestartete Wrangler-Konfiguration prüfen.

## Cloudflare-Laufzeit und Bundle

```bash
# worker/, keine Veröffentlichung
XDG_CONFIG_HOME=/tmp/mirokit-wrangler-config npx --no-install wrangler deploy --dry-run
```

Ein Bundle-Dry-Run prüft Zusammenstellung und Konfiguration, führt aber keine reale Anfrage, Migration, Access-Anmeldung oder Mailzustellung aus.

`npm run test:workers -- --run` verwendet `vitest.workers.config.mjs`, das aktuelle `@cloudflare/vitest-plugin` und eine eigene Konfiguration unter `test/workers/`. Dort laufen neun Routing-/CSP-Prüfungen mit echtem workerd und Static Assets. `envDir` und Wrangler-Konfiguration liegen im Testverzeichnis, damit lokale `.dev.vars` die Testwerte nicht überschreiben. Remote-Bindings sind deaktiviert; produktive Bindings und Credentials sind nicht konfiguriert. Die 735 Node-/SQLite-Tests bleiben in `vitest.config.mjs` beim Thread-Pool und werden nicht in workerd ausgeführt. Cloudflare beschreibt die Laufzeitintegration in der [Vitest-Dokumentation](https://developers.cloudflare.com/workers/testing/vitest-integration/).

## Browser- und Produktionsgrenzen

`check-js.mjs` prüft Syntax und Inline-JavaScript, aber weder DOM-Verträge noch CSS-Rendering, Barrierefreiheit, Bildrechte oder externe Medien. `worker/scripts/inline-scripts.mjs` extrahiert ausführbare Inline-Skripte mit `parse5`, einschließlich der von Browsern akzeptierten ungewöhnlichen Script-Endtags. Der Check überspringt `public/`, Abhängigkeiten und generierte Worker-Berichte; der SQLite-Helfer wird durch die importierenden Tests geladen.

Frontend-Änderungen separat mit Firefox prüfen. Der vorhandene Chromium-/Edge-Harness für Online-Medien ist optional und arbeitet mit lokalen Testdaten; Anleitung und Grenzen stehen in [online-project-media.md](online-project-media.md#optionale-browserprüfung). Ein alter Screenshot oder HTML-Testbericht bestätigt den aktuellen Stand nicht.

Produktionsnachweise benötigen die tatsächliche Umgebung: Hostrouting, Access-Policies, Bindings, private Bucket-Einstellungen, Turnstile und E-Mail-Berechtigungen. Diese Tests greifen nicht auf produktive Daten zu.

## Getrennter lokaler Prototyp

Das ignorierte `claude-philosophy/` besitzt eigene TypeScript-, ESLint-,
i18n- und Webtests. Es gehört nicht zur Worker-Testsuite. Vor den
workspaceübergreifenden Checks muss `npm run build --workspace @mirokit/shared`
seine importierten JS-/Typausgaben erzeugen. Im aktuellen Audit bestanden
dieser Build, ESLint und der i18n-Check mit Warnungen; der Web-Typecheck
scheitert weiterhin an nicht auflösbarem `@mirokit/shared` (vorhandener Workspace-Symlink zeigt auf einen alten Pfad), Folge-Typfehlern und der `test`-Eigenschaft in `vite.config.ts`. Alle drei Webtestsuiten
brechen beim Import an nicht verfügbarem `localStorage` ab. Details und
Befehle stehen im [Audit](repository-audit.md#ignorierter-react-express-prototyp).

## Sicherheitsaktualisierung vom 9. Dezember 2026

Vitest und UI verwenden 5.1.2, das Cloudflare-Plugin 1.11.1 und Wrangler 4.172.1. `npm run audit` prüft alle Abhängigkeiten ab Schweregrad niedrig und läuft auch in CI. Die ursprünglichen 13 Paketbefunde wurden durch die aktualisierten direkten und transitiven Abhängigkeiten behoben; der aktuelle Audit meldet null Schwachstellen. Die [Aufarbeitung](dependency-security-fixes.md) dokumentiert die Änderungen und Browserprüfung.

## Abschnittslogos in Firefox

`worker/scripts/check-section-logos.mjs` prüft alle 13 aktiven Abschnittslogos. Ein weiterer Logo-Container im HTML gehört zur auskommentierten News-Sektion. Der lokale Browserlauf verwendet die echte Startseite und die SVG-Datei, ohne produktive APIs oder externe Dienste. Er vergleicht alle Bannertexte und zugänglichen Namen in DE/EN/RU bei 1440 und 390 Pixel Breite, prüft sichtbare SVG-Geometrie, beide Projekt-Tabs, beide Kontaktansichten und wiederholte Initialisierung. 26 Screenshots liegen anschließend im ignorierten Verzeichnis `worker/.wrangler/section-logos-check/`.

Der optionale Lauf benötigt `puppeteer-core` außerhalb des produktiven Abhängigkeitsbaums sowie Firefox. Beispiel aus dem Repository-Stamm; den Modulpfad an die lokale Installation anpassen:

```sh
MIROKIT_PUPPETEER_MODULE=/tmp/mirokit-browser/node_modules/puppeteer-core \
  node worker/scripts/check-section-logos.mjs
```

`MIROKIT_BROWSER_PATH` kann den Firefox-Pfad überschreiben. Der Lauf blockiert externe Anfragen und Videodownloads; dabei erwartete Firefox-CORS-Diagnosen für die drei CDN-Kartendateien werden separat ausgewiesen. CSP-Verletzungen und andere JavaScript-Fehler lassen die Prüfung fehlschlagen. Bei der Logo-Korrektur bestanden alle 78 Sprach-/Breitenkombinationen ohne CSP-Verletzung oder andere JavaScript-Fehler.


## Benutzeranmeldung

`src/admin-auth.test.js` prüft die Migration 0011 gegen echtes SQLite und die Requests durch das produktive Host-Routing: Login, Session, Widerruf, Ablauf, Origin-/CORS-Grenzen aller vier Domainfamilien, Owner-Rechte, Benutzerentfernung, Passwortwechsel, Versuchslimits, fehlerhafte Payloads und fehlende Speicherbindung. Produktiver Auth-Pfad: `https://api.mirokit.com/v1/auth/session`; lokal `/api/v1/auth/session`.

Am 9. Dezember 2026 bestanden 748 Tests in 26 Dateien. Vier Unterprozessprüfungen scheiterten zunächst innerhalb der eingeschränkten Sandbox und bestanden bei einem erneuten Lauf mit erlaubten lokalen Unterprozessen. Die JavaScript-Syntaxprüfung (83 Skripte), `git diff --check`, Wrangler-Typgenerierung und Deployment-Dry-Run bestanden ebenfalls. Alle elf Migrationen wurden auf eine isolierte lokale D1-Datenbank unter `/tmp` angewendet.

Firefox prüfte im lokalen Worker mit einem ausschließlich dort angelegten Testkonto: Weiterleitung zum Login, Anmeldung ohne Tokenprompt, Benutzeranlage in Einstellungen, Passwortwechsel mit erneuter Anmeldung und Abmelden mit anschließend verweigertem Zugriff. Die Login- und Einstellungsansichten wurden außerdem bei 390 Pixeln Breite ohne horizontales Überlaufen geprüft. Diese Prüfungen bestätigen keine produktive Access-/CORS-Konfiguration; vor dem Abschalten der bisherigen Access-Anwendung den Ablauf hinter dem vorhandenen Schutz in der Zielumgebung prüfen. [Einrichtungsanleitung](admin-login.md).
