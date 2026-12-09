# Anmeldung mit Benutzername und Passwort

Der Content Desk verwendet mit `ADMIN_AUTH_MODE=password` eigene Konten in D1. Die Wrangler-Konfigurationen aktivieren diesen Modus lokal und produktiv. Ein bisheriger Cloudflare-Access-Login oder lokaler Entwicklungstoken gewährt darin keinen Zugang. Der Worker bleibt auf Cloudflare gehostet; die Anmeldung benötigt keine E-Mail und keinen Cloudflare-Account.

## Bedienung

- `https://admin.mirokit.com/` führt ohne Sitzung zur eigenen Seite `/login/`.
- Authentifizierungsanfragen gehen an **`https://api.mirokit.com/v1/auth/...`**. Entsprechend gilt das für die anderen drei Domains. Kein zusätzliches `/api` und kein `/admin` im produktiven Auth-Pfad.
- Unter **Einstellungen** kann jeder sein Passwort ändern. Mindestens 10, höchstens 120 Zeichen; lange individuelle Passphrasen verwenden. Danach werden alle Sitzungen dieses Kontos ungültig und eine neue Anmeldung ist erforderlich.
- Die erste Person erhält die Rolle `owner` (Kontoverwaltung). Nur sie kann unter Einstellungen weitere Benutzer anlegen und Zugänge entfernen. Neue Benutzer erhalten `editor`, dürfen sämtliche redaktionellen Inhalte bearbeiten und veröffentlichen, aber keine Konten verwalten. Keine öffentliche Registrierung.
- **Abmelden** beendet die aktuelle Sitzung. **Zugang entfernen** löscht ein Redaktionskonto und dessen Sitzungen; Inhalte bleiben erhalten. Owner-Konten können über die Oberfläche nicht gelöscht werden.
- Eine Sitzung gilt acht Stunden, ohne automatische Verlängerung. Jede Domain hat ihr eigenes Cookie; die Konten liegen in der gemeinsamen Datenbank. Passwortwechsel oder Kontolöschung wirken domainübergreifend.

## Lokal einrichten

Aus `worker/`:

```bash
npm run db:migrate:local
node scripts/admin-user.mjs create dein-benutzer /tmp/mirokit-admin.sql
npx wrangler d1 execute mirokit-database-local --local --config wrangler.local.jsonc --file /tmp/mirokit-admin.sql
rm /tmp/mirokit-admin.sql
npm run dev
```

Das Hilfsprogramm fragt das Passwort zweimal verdeckt ab. Es schreibt ausschließlich den gesalzenen Hash in eine neu anzulegende private SQL-Datei, kein Klartextpasswort und keine Passwörter als Shellargumente. Vorhandene Ausgabedateien werden nicht überschrieben. `create` legt nur dann ein Owner-Konto an, wenn noch keines existiert. Nach dem Import prüfen, dass ein Datensatz angelegt wurde.

Öffne `http://localhost:8787/admin/`. Lokal lautet der Auth-Endpunkt `/api/v1/auth/session`, der Login `/admin/login/`. Bestehende `.dev.vars` dürfen `ADMIN_AUTH_MODE` nicht mit einem anderen Wert überschreiben. Ein statischer Server reicht nicht für die Anmeldung.

## Produktiv umstellen

Diese Schritte verändern die produktive Umgebung. Der Quellcode allein stellt Cloudflare Access nicht um.

1. Den bestehenden Access-Schutz zunächst aktiv lassen. `npm run db:migrate:remote` aus `worker/` führt die Migrationen einschließlich `0011_admin_accounts.sql` und `0012_admin_session_versions.sql` auf `mirokit-database` aus. Vor Änderungen einen aktuellen Datenbankexport aufbewahren.
2. Mit `node scripts/admin-user.mjs create dein-benutzer /tmp/mirokit-admin.sql` den ersten Zugang vorbereiten. Anschließend `npx wrangler d1 execute mirokit-database --remote --file /tmp/mirokit-admin.sql` ausführen und die lokale SQL-Datei entfernen. Prüfen, dass ein Owner angelegt wurde. Keine Standardzugangsdaten verwenden.
3. Den Worker mit `ADMIN_AUTH_MODE=password` und dem eingecheckten `AUTH_RATE_LIMITER`-Binding deployen. Migration 0012 muss vorher angewendet sein. Ohne Binding verweigern Login und Passwortänderung den Betrieb (503). Bestehende Access-Policies können die eigene Anmeldung weiterhin vorschalten. Hinter dem bisherigen Schutz den neuen Login, Passwortwechsel, private Vorschauen und Abmelden prüfen. Ein Access-Schutz vor `api.<domain>/v1/auth/*` darf die neuen Browseranfragen nicht mit einer Access-Anmeldung unterbrechen.
4. Erst nach erfolgreichem Test die bisherigen Zero-Trust-Access-Anwendungen für die Admin-Hosts deaktivieren/entfernen bzw. die Auth-API daraus ausnehmen. **Die Domains müssen weiter durch diesen Worker laufen, und der R2-Bucket bleibt privat.** Danach im privaten Browserfenster prüfen: eigener Login erreichbar, API/Medien ohne Anmeldung gesperrt, neue Konten funktionieren. Alle verwendeten Domains prüfen.

Zur vorübergehenden Rückkehr zum alten Zugang müssen zuerst die bisherigen Access-Policies wieder aktiv sein. Anschließend `ADMIN_AUTH_MODE=access` sowie die vorhandenen `ACCESS_TEAM_DOMAIN`, `ACCESS_AUDIENCE`, `ACCESS_ADMIN_EMAILS` konfigurieren und deployen. Ein aktives Access-Cookie ersetzt im Passwortmodus keine eigene Sitzung.

## Passwort vergessen

Es gibt bewusst keinen öffentlichen E-Mail-Reset. Die Kontoverwaltung kann ein Redaktionskonto entfernen und mit neuem Passwort wieder anlegen. Für den Owner ist mit Zugriff auf das Cloudflare-Projekt ein gezieltes Zurücksetzen möglich:

```bash
node scripts/admin-user.mjs reset dein-benutzer /tmp/mirokit-reset.sql
npx wrangler d1 execute mirokit-database --remote --file /tmp/mirokit-reset.sql
rm /tmp/mirokit-reset.sql
```

Lokal entsprechend die lokale Datenbank und `--local --config wrangler.local.jsonc` verwenden. Der Reset widerruft alle Sitzungen des betroffenen Kontos. Prüfen, dass das Konto existiert und die UPDATE-Anweisung einen Datensatz geändert hat.

## Technischer Vertrag

Auf `api.<domain>/v1/auth/`:

| Endpunkt | Methode | Inhalt |
| --- | --- | --- |
| `login` | POST | JSON `{username, password}`; setzt Sitzungscookie |
| `session` | GET | `{user: {id, username, role}}`, sonst 401 |
| `logout` | POST | Widerruft die aktuelle Sitzung, löscht Cookie |
| `password` | POST | `{currentPassword, password}`; widerruft alle eigenen Sitzungen |
| `users` | GET / POST | Nur Owner: Liste oder `{username, password}` anlegen |
| `users/:id` | DELETE | Nur Owner: Redaktionskonto entfernen |

Der Browser sendet `credentials: include`. CORS erlaubt mit Credentials nur den exakt zugehörigen `https://admin.<domain>`-Ursprung. Schreibende Requests benötigen diesen Origin; öffentliche Website-Origins erhalten keinen Auth-CORS-Zugriff. Content-APIs verbleiben wie bisher unter `admin.<domain>/v1/admin/...`.

Das produktive Cookie heißt `__Secure-mirokit_session`, ist `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/` und auf die zugehörige Hauptdomain begrenzt (`Domain=mirokit.com` usw.). So können API-Host und Admin-Host dieselbe Sitzung prüfen, einschließlich direkter Medienvorschauen. Sämtliche Subdomains dieser Hauptdomain gehören damit zur Vertrauensgrenze und dürfen nicht an fremde Betreiber delegiert sein. Lokal wird ein anderes Cookie ohne Secure verwendet. Tokens landen weder in URLs noch im Web Storage; D1 speichert nur deren SHA-256-Hash.

Passwörter werden mit zufälligem 256-Bit-Salt und PBKDF2-SHA-256 (100.000 Iterationen) gespeichert. Diese Arbeitszahl berücksichtigt die Workers-WebCrypto-Grenze und liegt unter der allgemeinen OWASP-Empfehlung für PBKDF2-SHA-256; daher lange, individuelle Passphrasen. Bei höheren Schutzanforderungen einen spezialisierten Identitätsdienst oder eine geeignete Argon2-Laufzeit vorsehen. Referenzen: [Cloudflare WebCrypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/), [workerd PBKDF2-Limit](https://github.com/cloudflare/workerd/issues/1346).

D1 begrenzt Loginversuche dauerhaft pro normalisiertem Benutzernamen auf zehn und pro IP auf dreißig je 15-Minuten-Fenster. Auch erfolgreiche Anmeldungen zählen; die Begrenzung ist domainübergreifend. IP-Schlüssel werden gehasht gespeichert, abgelaufene Limits und Sitzungen nach erfolgreichen Anmeldungen bereinigt. Passwortänderungsversuche haben ein eigenes Limit. Es gibt keine automatische IP-Ermittlung aus frei gesetzten Forwarded-Headern. Fehlende Datenbank/Migration gewährt niemals Zugriff.


## Zusätzliche Absicherung (9. Dezember 2026)

Der Admin-Bereich hat eine **blockierende** Content Security Policy: nur eigene Skripte, keine Inline-Skripte, Event-Handler, Frames oder eingebetteten Objekte. Inline-CSS bleibt für die vorhandenen Editoren erlaubt. Öffentliche Seiten behalten vorerst ihre Report-Only-CSP.

`AUTH_RATE_LIMITER` begrenzt Login, Passwortänderung, Kontoanlage und Logout gemeinsam auf 20 Anfragen pro IP und 60 Sekunden je Cloudflare-Standort, vor D1 und Passwortberechnung. Das ist ein ungefährer Worker-interner Grenzwert, kein globales Limit und keine vor dem Worker ausgeführte WAF-Regel. Die bestehenden D1-Limits bleiben zusätzlich aktiv. Bei vielen Personen hinter derselben IP können auch legitime Anfragen ein 429 erhalten.

Migration 0012 ergänzt eine Zugangsversion. Passwortwechsel und Offline-Reset machen damit vorhandene Sitzungen bereits beim Passwort-UPDATE ungültig, auch wenn die anschließende Bereinigung scheitert. Bestehende Sitzungen bleiben bei der Migration zunächst gültig.

Vor Abschalten von Access die produktive WAF-/DDoS-Konfiguration prüfen und bei Bedarf eine vorgelagerte Rate-Limiting-Regel für `POST /v1/auth/login` auf allen vier API-Hosts konfigurieren. Die Worker-Konfiguration richtet keine WAF-Regel im Dashboard ein. Auch bisher geschützte `api.<domain>/v1/admin/*`-Destinations auf tatsächliche Verwendung prüfen; Auth bleibt `/v1/auth/*`.

Prüfumfang, Ergebnisse, verbleibende Risiken und Rollout: [Sicherheitsprüfung vom 9. Dezember 2026](security-review-2026-12-09.md).
