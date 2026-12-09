# Sicherheitsprüfung – 9. Dezember 2026

## Umfang und Aussagekraft

Lokale Prüfung des Admin-Logins, der Sitzungen, Rollen, Origin-/CORS-Prüfungen, Medienauslieferung, JSON-Eingaben und Sicherheitsheader. Dazu Quellcodeprüfung, automatisierte Regressionstests, Abhängigkeitsprüfung und Firefox-Tests gegen einen lokalen Worker mit isolierter D1-Datenbank. Keine produktiven Daten verändert, keine Lastangriffe ausgeführt und keine Cloudflare-Einstellungen oder Deployments geändert.

Dies ist kein vollständiger externer Penetrationstest oder Nachweis, dass keine Schwachstellen existieren. Produktive DNS-/Access-/WAF-Regeln, weitere Subdomain-Betreiber, Cloudflare-Kontorechte, Geheimnisse im gesamten Git-Verlauf und sämtliche vendorten Bibliotheksinterna wurden nicht vollständig geprüft.

## Behobene Befunde

| Befund | Änderung und Nachweis |
| --- | --- |
| Admin-CSP war nur beobachtend | Blockierende CSP für Admin-Seiten: eigene Skripte, keine Inline-Skripte oder Event-Handler, kein Framing, keine Objekte. Firefox blockiert beide getesteten Skriptinjektionen. `nosniff`, `no-referrer`, `private, no-store` ergänzen die Absicherung. |
| Login-Throttling verursachte zunächst D1-Arbeit | Neues `AUTH_RATE_LIMITER`-Binding, 20 Anfragen/IP/Minute je Standort vor Datenbank und Hashing für Login, Passwortwechsel, Kontoanlage und Logout. Tests bestätigen: bei Sperre, fehlendem Binding und Binding-Fehler keine D1-Abfrage. Bestehende D1-Limits bleiben bestehen. |
| Sitzungswiderruf hing von nachfolgendem DELETE ab | Zugangsversion wird atomar mit dem Passwort geändert und bei jeder Sitzungsprüfung verglichen. Auch Offline-Reset nutzt sie. Test bestätigt Widerruf ohne erfolgreiche Sitzungsbereinigung. |
| Mehrdeutige Session-Cookies und HTTP | Doppelte gleichnamige Cookies werden abgewiesen; produktive Sitzungsprüfung akzeptiert kein HTTP. Regressionstests vorhanden. |
| R2-Content-Type wurde vertraut | Auslieferung setzt den Typ anhand der erlaubten Dateiendung, mit `nosniff` und Sandbox-CSP; Office-Dateien als Download. Test mit manipuliertem `text/html`-Metadatum. Dies ist kein Malware-Scan des Dateiinhalts. |
| JSON-Größenlimits konnten von Headern abhängen | Tatsächlich gelesene Bytes begrenzt: Auth 4.096, Content-JSON 1.000.000, Kontakt-JSON 100.000. Streams ohne Content-Length und ungültige Kontakt-Payloads getestet. |
| Passwortanzeige widersprach dem Backend | Neue Passwörter werden konsistent mit den bereits gewählten 10–120 Zeichen beschrieben und im Einstellungsformular geprüft. Login akzeptiert weiterhin ältere Passwörter bis 128 Zeichen. |

Bestehende Schutzmechanismen wurden mitgeprüft: parametrisierte Auth-SQL-Abfragen, zufällige Sitzungstokens mit ausschließlich gehashten Datenbankwerten, HttpOnly-/Secure-/SameSite-Cookies, exakte Origin-Prüfung schreibender Auth-Anfragen, getrennte Owner-/Editor-Berechtigungen und Autorisierung privater Medien vor Cache-Antworten. Die bestehenden Tests hierzu sind Bestandteil des Suite-Ergebnisses.

## Validierung

- Vollständige Node/SQLite-Suite: **760 Tests in 27 Dateien bestanden**. Der erste Sandbox-Lauf konnte vier subprocessbasierte Prüfungen nicht ausführen; der Lauf mit den nötigen Ausführungsrechten bestand.
- JavaScript-Syntaxprüfung: 85 Dateien/Inline-Skripte; `git diff --check` ohne Befund.
- Wrangler-Bundle via `deploy --dry-run` erfolgreich; Binding-Typen neu in eine temporäre Datei generiert. Kein Deployment.
- Migration 0012 lokal auf die isolierte Testdatenbank angewendet.
- Firefox bei 390 × 844: Login, Editor-Tabs, Einstellungen, Passwortwechsel, erneuter Login, Logout und verweigerter Zugriff nach Logout erfolgreich; getestete Inline-Skripte und Event-Handler durch CSP blockiert.
- Gebündeltes PDF.js samt Worker rendert ein einfaches Test-PDF unter der blockierenden CSP. Das prüft nicht alle PDF-Formate, Fonts oder Codecs.
- `npm audit`: keine bekannten gemeldeten Schwachstellen im npm-Abhängigkeitsbaum zum Prüfzeitpunkt. Keine Aussage über unbekannte Schwachstellen oder separat vendorte Dateien.
- Fallow 3.56.0 meldete 82 heuristische Kandidaten: 39 HTML-Sinks, 23 SSRF-, 13 Pfad-, vier dynamische Modul- und drei Redirect-Kandidaten. Relevante Auth-/Admin-/Medienpfade wurden manuell eingeordnet; Browser-fetch, maskierte HTML-Ausgabe und konfigurierte Hosts sind nicht automatisch ausnutzbar. Nicht alle 82 Stellen oder vendorten PDF.js-Interna wurden abschließend auditiert.

## Grenzen und verbleibende Risiken

- **DDoS:** Der neue Limiter läuft innerhalb des Workers, ungefähr und standortbezogen. Er verhindert keine Worker-Aufrufe und ersetzt keine vorgelagerte WAF-Regel. GET-Sitzungsabfragen und andere API-Pfade sind damit nicht pauschal limitiert. Verteilte Angriffe und Kosten-/Datenbanklast brauchen zusätzlich produktive WAF-Regeln, Monitoring und passende Kontolimits. [Cloudflare Rate Limiting Binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
- **Passwörter:** Kein MFA. PBKDF2-SHA-256 nutzt weiterhin 100.000 Iterationen unter Berücksichtigung der bestehenden Runtime-Grenze; dies bleibt ein bewusster Schutzkompromiss. Lange, individuelle Passphrasen verwenden. Eine stärkere Passwort-KDF bzw. ein Identitätsdienst braucht eine separate Laufzeit-/Migrationsentscheidung.
- **Subdomains:** Das Domain-Cookie teilt die Vertrauensgrenze mit sämtlichen Subdomains der jeweiligen Hauptdomain. Fremdverwaltete oder übernehmbare Subdomains sind damit ein Risiko; die Prüfung doppelter Cookies löst das nicht vollständig.
- **Verfügbarkeit:** Account-Limits können gezielt legitime Anmeldungen sperren. Viele Nutzer hinter einer IP teilen sich das Worker-Limit. Abgelaufene D1-Limits werden derzeit nach erfolgreichen Logins bereinigt; eine regelmäßige Bereinigung und Speicherüberwachung bleiben sinnvoll.
- **XSS:** CSP ist zusätzliche Abwehr, kein Ersatz für korrektes Escaping. Eigene Skripte bleiben vertrauenswürdig auszuführen; Inline-CSS und externe HTTPS-Bilder/-Medien bleiben erlaubt. Öffentliche Seiten haben weiter Report-Only-CSP. [MDN zu CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy)

## Produktiver Rollout

1. Datenbankexport sichern; Access vorerst aktiv lassen.
2. Aus `worker/` die produktiven Migrationen einschließlich **0012_admin_session_versions.sql** anwenden (`npm run db:migrate:remote`). Sie muss vor dem neuen Code verfügbar sein.
3. Worker mit der aktualisierten Wrangler-Konfiguration deployen. `AUTH_RATE_LIMITER` mit Namespace-ID `1002` muss vorhanden sein; prüfen, dass diese ID im Projekt nicht anderweitig verwendet wird. Ohne Binding schlägt die Anmeldung geschlossen mit 503 fehl.
4. Hinter dem bestehenden Schutz Login, Passwortwechsel, Sitzungswiderruf, private Medien und Logout auf allen verwendeten Domains prüfen. Produktive Auth-URLs bleiben `https://api.<domain>/v1/auth/*`.
5. Im Cloudflare-Konto WAF-/DDoS-Schutz und vorgelagertes Login-Rate-Limiting prüfen/konfigurieren. Erst anschließend die alten Access-Regeln passend zur eigenen Anmeldung umstellen und anonymen Zugriff erneut kontrollieren. Diese externen Prüfungen sind hier noch offen.

Die lokale Implementierung ist vorbereitet und geprüft; die Schutzänderungen werden erst nach Migration und Deployment produktiv wirksam. Die genaue Login-Einrichtung steht in [admin-login.md](admin-login.md).
