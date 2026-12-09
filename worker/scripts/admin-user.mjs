import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { writeFile } from "node:fs/promises";
import { hashPassword, usernameValue } from "../src/passwords.js";

// Generate private SQL locally. Never pass a password in shell arguments.
const [operation, name, filename] = process.argv.slice(2);
if (!["create", "reset"].includes(operation) || !name || !filename || !process.stdin.isTTY) {
  console.error("Aufruf im Terminal: node scripts/admin-user.mjs create|reset BENUTZER /tmp/mirokit-admin.sql");
  process.exit(1);
}
let prompt;
try {
  const username = usernameValue(name);
  const silent = new Writable({ write(_chunk, _encoding, callback) { callback(); } });
  prompt = createInterface({ input: process.stdin, output: silent, terminal: true });
  process.stdout.write("Passwort (10–120 Zeichen, Eingabe unsichtbar): ");
  const password = await prompt.question("");
  process.stdout.write("\nPasswort wiederholen: ");
  const confirmation = await prompt.question("");
  process.stdout.write("\n");
  if (password !== confirmation) throw new Error("Die Passwörter stimmen nicht überein.");
  const hash = await hashPassword(password);
  // Username validation and hex-only hashes exclude SQL metacharacters.
  const sql = operation === "create"
    ? `INSERT INTO admin_users (id, username, password_hash, role, created_at)
SELECT '${crypto.randomUUID()}', '${username}', '${hash}', 'owner', ${Math.floor(Date.now() / 1000)}
WHERE NOT EXISTS (SELECT 1 FROM admin_users WHERE role = 'owner');\n`
    : `UPDATE admin_users SET password_hash = '${hash}', credential_version = credential_version + 1 WHERE username = '${username}';
DELETE FROM admin_sessions WHERE user_id IN (SELECT id FROM admin_users WHERE username = '${username}');\n`;
  await writeFile(filename, sql, { mode: 0o600, flag: "wx" });
  console.log(`Private SQL-Datei erstellt: ${filename}\nMit Wrangler auf die gewünschte Datenbank anwenden und anschließend löschen.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally { prompt?.close(); }
