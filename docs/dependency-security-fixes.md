# Entwicklungsabhängigkeiten und CSP-Browsermeldungen

Stand: 9. Dezember 2026. Dieses Update ergänzt die Admin-/API-Subdomain-Integration. Es ändert keine produktiven Access-Policies, Secrets, DNS-Einträge oder Datenbestände.

## Abhängigkeiten

Der Ausgangs-Audit meldete 13 betroffene Pakete: zwei kritisch, acht hoch, zwei mittel und eines niedrig. Es handelt sich um Entwicklungswerkzeuge und deren transitive Abhängigkeiten. Die kritischen Befunde betreffen Vitest (Dateizugriff über Mock-Registrierung) sowie Tinypool (Prototype-Pollution-Gadgets bis zur Codeausführung). Sie werden durch das Upgrade bzw. das Entfernen der alten Abhängigkeitskette behoben, nicht durch Audit-Ausnahmen.

| Paket | Schweregrad vorher | Vorher im Lockfile | Nachher |
| --- | --- | --- | --- |
| `vitest` | kritisch | 3.2.7 | 5.1.2 |
| `tinypool` | kritisch | 1.1.1 | entfernt |
| `@cloudflare/vitest-pool-workers` | hoch | 0.12.21 | ersetzt durch `@cloudflare/vitest-plugin` 1.11.1 |
| `miniflare` | hoch | 4.20260310.0, 5.20261023.0-beta | 5.20261207.1 |
| `sharp` | hoch | 0.34.5, 0.35.5 | 0.35.5 |
| `source-map-js` | hoch | 1.2.1 | 1.3.0 |
| `undici` | hoch | 7.18.2, 7.30.1 | 7.30.2 |
| `vite` | hoch | 7.3.6 | 8.4.2 |
| `wrangler` | hoch | 4.72.0, 4.153.0 | 4.172.1 |
| `ws` | hoch | 8.18.0, 8.21.0 | 8.23.1 |
| `@vitest/mocker` | mittel | 3.2.7 | 5.1.2 |
| `@vitest/ui` | mittel | 3.2.7 | 5.1.2 |
| `esbuild` | niedrig | 0.27.3, 0.28.2 | 0.28.2 |

Die direkten Versionen sind exakt festgelegt; das Lockfile wurde neu aufgelöst. `npm audit` meldet anschließend **null Schwachstellen** für alle Abhängigkeiten. Ein Audit beschreibt den bekannten Advisory-Stand des Prüflaufs, keine Zusicherung gegen unbekannte Fehler.

Quellen der kritischen Befunde: [Vitest-Dateizugriff](https://github.com/advisories/GHSA-82fw-gwwq-j7x9), [Tinypool-Worker-Optionen](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3), [Tinypool-run-Optionen](https://github.com/advisories/GHSA-85c8-ppgw-ccpr).

Die Testkonfiguration folgt der [Cloudflare-Plugin-Migration](https://developers.cloudflare.com/workers/testing/vitest-integration/migration-guides/migrate-to-vitest-plugin/). Der veraltete `/config`-Import entfällt. `vitest.config.mjs` führt die Node-/SQLite-Suite im Thread-Pool aus. `vitest.workers.config.mjs` verwendet `cloudflareTest()` für eigene Tests in workerd. Die Testkonfiguration und `envDir` liegen unter `test/workers/`, damit lokale `.dev.vars` die isolierten Testwerte nicht überschreiben. Remote-Bindings sind deaktiviert.

## CSP-Meldungen

Die bisherige Firefox-Prüfung meldete drei Verletzungen derselben Report-Only-Policy:

- Ein Inline-`onclick` für E-Mail wird durch einen nativen `mailto:`-Link ersetzt; das bisherige Linkziel bleibt erhalten.
- Das unsichtbare `.section-logo-source`-`object` war die Quelle der `object-src`-Meldung. Seine Entfernung allein war fehlerhaft: Das eingebettete Skript erzeugte die 13 aktiven sichtbaren Abschnittslogos im übergeordneten Dokument.
- Die Initialisierung wurde deshalb nach `site/source/scripts/section-logos.js` verschoben. Das Modul lädt das SVG als Daten, erzeugt ein gemeinsames Artwork-Symbol und die 13 aktiven lokalisierten Logos mit ihren Bannertexten. Das eingebettete Skript wurde aus der SVG-Datei entfernt. Damit bleiben Sprache und Projekt-Tabwechsel erhalten, ohne Object oder Inline-Skript auszuführen.

Die Policy bleibt Report-Only und erlaubt weiterhin weder Inline-Skripte noch Objects. Es wurden keine `unsafe-inline`-Skriptfreigaben, Hash-Ausnahmen oder pauschalen Object-Freigaben ergänzt. [MDN empfiehlt Ereignisbehandlung außerhalb von Inline-Attributen](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src).

## Prüfung und CI

- 735 Node-Tests in 25 Dateien.
- Neun zusätzliche workerd-Tests mit echter Asset-Bindung: Homepage/CSP/Metadaten, anonyme Admin-Sperre, abgeschaltete Website-Service-Pfade und API-CORS.
- JavaScript-Syntaxprüfung, Whitespace-Prüfung und Wrangler-Bundle-Dry-Run.
- Isolierter Firefox-Smokecheck mit neun Ansichten, den neuen Service-URLs und signierten Test-JWTs: keine CSP-Meldungen oder unbehandelten JavaScript-Fehler. Externe Anfragen und Videodownloads waren blockiert; D1/R2 waren nicht verbunden. Der Node-Browseradapter ersetzt die HTMLRewriter-Passage; der separate workerd-Test prüft diese mit der echten Laufzeit.

CI führt jetzt auch `npm run audit` und `npm run test:workers -- --run` aus. Die Tests ersetzen keine produktive DNS-/TLS-/Access-Prüfung und keinen vollständigen redaktionellen End-to-End-Ablauf mit echten Bindings. Die produktive Einrichtung bleibt in [subdomain-migration.md](subdomain-migration.md) beschrieben.

### Korrektur der Abschnittslogos

Die erste Browserprüfung hatte nur das Laden der Ansichten und JavaScript-/CSP-Meldungen geprüft. Sie erkannte die leeren Abschnittslogo-Container nicht. Das wurde mit dem [gezielten Firefox-Logotest](testing.md#abschnittslogos-in-firefox) korrigiert: Alle 13 aktiven Logos werden in drei Sprachen auf Desktop und Mobilgeräten geprüft, einschließlich beider Kontaktansichten und Projekt-Tabs. Die auskommentierte News-Sektion bleibt unverändert. Die SVG-Grafik enthält jetzt kein eingebettetes Skript mehr; die Initialisierung läuft als reguläres Modul im Hauptdokument.
