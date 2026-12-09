import { boundedJson } from "./request-json.js";
import { serviceHost } from "../../site/source/scripts/service-urls.js";
import { hashPassword, verifyPassword, usernameValue, digest, randomToken } from "./passwords.js";

const SESSION_SECONDS = 8 * 60 * 60;
const PREFIX = "/v1/auth/";
const dummyHash = `pbkdf2-sha256$100000$${"0".repeat(64)}$${"0".repeat(64)}`;
const localHost = (url) => ["localhost", "127.0.0.1"].includes(url.hostname);
const cookieName = (url) => localHost(url) ? "mirokit_session" : "__Secure-mirokit_session";
function sessionToken(request) {
  const name = cookieName(new URL(request.url));
  const matches = (request.headers.get("Cookie") || "").split(";").map((part) => part.trim()).filter((part) => part.startsWith(`${name}=`));
  return matches.length === 1 ? matches[0].slice(name.length + 1) : "";
}
function sessionCookie(request, token, maxAge = SESSION_SECONDS) {
  const url = new URL(request.url);
  const root = serviceHost(url.hostname)?.root;
  return `${cookieName(url)}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${localHost(url) ? "" : `; Secure; Domain=${root}`}`;
}
function response(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", ...headers } });
}
async function sessionIdentity(request, env) {
  const url = new URL(request.url);
  if (url.protocol !== "https:" && !localHost(url)) return null;
  const token = sessionToken(request);
  if (!/^[a-f0-9]{64}$/.test(token) || !env.SITE_DB) return null;
  try {
    return await env.SITE_DB.prepare(`SELECT u.id, u.username, u.role FROM admin_sessions s
      JOIN admin_users u ON u.id = s.user_id AND u.credential_version = s.credential_version WHERE s.token_hash = ? AND s.expires_at > ?`)
      .bind(await digest(token), Math.floor(Date.now() / 1000)).first();
  } catch { return null; } // Missing migration/storage never grants access.
}
async function throttle(db, key, now, limit) {
  const row = await db.prepare(`INSERT INTO admin_login_limits (key, attempts, expires_at) VALUES (?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET attempts = CASE WHEN expires_at <= ? THEN 1 ELSE attempts + 1 END,
    expires_at = CASE WHEN expires_at <= ? THEN excluded.expires_at ELSE expires_at END RETURNING attempts`)
    .bind(await digest(key), now + 900, now, now).first();
  return row.attempts <= limit;
}
async function payload(request) {
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) throw new Error("JSON erwartet.");
  let body;
  try { body = await boundedJson(request, 4096); } catch { throw new Error("Ungültiges oder zu großes JSON-Formular."); }
  if (!body || Array.isArray(body) || typeof body !== "object") throw new Error("Ungültiges Formular.");
  return body;
}
async function processAdminAuth(request, env) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith(PREFIX)) return null;
  if (env.ADMIN_AUTH_MODE !== "password") return response({ message: "Benutzeranmeldung ist nicht aktiviert." }, 404);
  if (url.protocol !== "https:" && !localHost(url)) return response({ message: "HTTPS erforderlich." }, 403);
  const path = url.pathname.slice(PREFIX.length - 1);
  const methods = { "/login": "POST", "/session": "GET", "/logout": "POST", "/password": "POST", "/users": "GET, POST" };
  const userPath = /^\/users\/[a-f0-9-]{36}$/.test(path);
  const allowed = userPath ? "DELETE" : methods[path];
  if (!allowed) return response({ message: "Nicht gefunden." }, 404);
  if (!allowed.split(", ").includes(request.method)) return response({ message: "Methode nicht erlaubt." }, 405, { Allow: allowed });
  if (request.method !== "GET" && request.headers.get("Origin") !== (localHost(url) ? url.origin : `https://admin.${serviceHost(url.hostname)?.root}`)) return response({ message: "Ursprung nicht erlaubt." }, 403);
  if (!env.SITE_DB) return response({ message: "Anmeldung derzeit nicht verfügbar." }, 503);
  try {
    const db = env.SITE_DB;
    const now = Math.floor(Date.now() / 1000);
    if (path === "/login") {
      const ipAllowed = await throttle(db, `ip:${request.headers.get("CF-Connecting-IP") || "local"}`, now, 30);
      if (!ipAllowed) return response({ message: "Zu viele Versuche. Bitte in 15 Minuten erneut versuchen." }, 429, { "Retry-After": "900" });
      let body;
      try { body = await payload(request); } catch (error) { return response({ message: error.message }, 400); }
      let username;
      try { username = usernameValue(body.username); } catch { username = ""; }
      if (!await throttle(db, `user:${username}`, now, 10)) return response({ message: "Zu viele Versuche. Bitte in 15 Minuten erneut versuchen." }, 429, { "Retry-After": "900" });
      const user = await db.prepare("SELECT * FROM admin_users WHERE username = ?").bind(username).first();
      const valid = await verifyPassword(body.password, user?.password_hash || dummyHash);
      if (!user || !valid) return response({ message: "Benutzername oder Passwort ist nicht richtig." }, 401);
      const token = randomToken();
      // Guard against a concurrent password change/deletion while deriving the hash.
      const inserted = await db.prepare(`INSERT INTO admin_sessions (token_hash, user_id, expires_at, credential_version)
        SELECT ?, id, ?, credential_version FROM admin_users WHERE id = ? AND password_hash = ? RETURNING user_id`)
        .bind(await digest(token), now + SESSION_SECONDS, user.id, user.password_hash).first();
      if (!inserted) return response({ message: "Bitte erneut anmelden." }, 401);
      await db.batch([
        db.prepare("DELETE FROM admin_sessions WHERE expires_at <= ?").bind(now),
        db.prepare("DELETE FROM admin_login_limits WHERE expires_at <= ?").bind(now),
      ]);
      return response({ success: true }, 200, { "Set-Cookie": sessionCookie(request, token) });
    }
    if (path === "/logout") {
      await db.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").bind(await digest(sessionToken(request))).run();
      return response({ success: true }, 200, { "Set-Cookie": sessionCookie(request, "", 0) });
    }
    const identity = await sessionIdentity(request, env);
    if (!identity) return response({ message: "Bitte anmelden." }, 401);
    if (path === "/session") return response({ user: identity });
    if (path === "/password") {
      if (!await throttle(db, `password:${identity.id}`, now, 10)) return response({ message: "Zu viele Versuche. Bitte später erneut versuchen." }, 429);
      let body, hash;
      try { body = await payload(request); hash = await hashPassword(body.password); } catch (error) { return response({ message: error.message }, 400); }
      const user = await db.prepare("SELECT password_hash FROM admin_users WHERE id = ?").bind(identity.id).first();
      if (!await verifyPassword(body.currentPassword, user?.password_hash)) return response({ message: "Das bisherige Passwort ist nicht richtig." }, 400);
      const updated = await db.prepare("UPDATE admin_users SET password_hash = ?, credential_version = credential_version + 1 WHERE id = ? AND password_hash = ? RETURNING id").bind(hash, identity.id, user.password_hash).first();
      if (!updated) return response({ message: "Passwort wurde zwischenzeitlich geändert. Bitte erneut anmelden." }, 409);
      await db.prepare("DELETE FROM admin_sessions WHERE user_id = ?").bind(identity.id).run();
      return response({ success: true }, 200, { "Set-Cookie": sessionCookie(request, "", 0) });
    }
    if (identity.role !== "owner") return response({ message: "Nur die Kontoverwaltung darf Benutzer verwalten." }, 403);
    if (path === "/users" && request.method === "GET") {
      const { results } = await db.prepare("SELECT id, username, role, created_at FROM admin_users ORDER BY username").all();
      return response({ users: results });
    }
    if (path === "/users") {
      let username, hash;
      try {
        const body = await payload(request);
        username = usernameValue(body.username);
        hash = await hashPassword(body.password);
      } catch (error) { return response({ message: error.message }, 400); }
      // Only the offline bootstrap creates owners, preventing privilege escalation.
      const created = await db.prepare(`INSERT INTO admin_users (id, username, password_hash, role, created_at)
        VALUES (?, ?, ?, 'editor', ?) ON CONFLICT(username) DO NOTHING RETURNING id`)
        .bind(crypto.randomUUID(), username, hash, now).first();
      return created ? response({ success: true }, 201) : response({ message: "Dieser Benutzername ist bereits vergeben." }, 409);
    }
    const id = path.slice("/users/".length);
    // Owners cannot delete themselves or another owner through the UI.
    const deleted = await db.prepare("DELETE FROM admin_users WHERE id = ? AND role = 'editor' RETURNING id").bind(id).first();
    return deleted ? response({ success: true }) : response({ message: "Dieses Konto kann nicht entfernt werden." }, 400);
  } catch {
    return response({ message: "Anmeldung derzeit nicht verfügbar. Datenbank und Migrationen 0011/0012 prüfen." }, 503);
  }
}
// Authentication belongs to api.<domain>/v1/auth/*; allow only its paired admin UI.
async function handleAdminAuth(request, env) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith(PREFIX)) return null;
  const host = serviceHost(url.hostname);
  if (!localHost(url) && host?.service !== "api") return response({ message: "Nicht gefunden." }, 404);
  const allowedOrigin = localHost(url) ? url.origin : `https://admin.${host.root}`;
  const origin = request.headers.get("Origin");
  let result;
  if (origin && origin !== allowedOrigin) result = response({ message: "Ursprung nicht erlaubt." }, 403);
  else if (request.method === "OPTIONS") {
    result = origin === allowedOrigin ? response(null, 200) : response({ message: "Ursprung nicht erlaubt." }, 403);
  } else {
    // Cheap location-local throttle before any D1 reads/writes or password hashing.
    // Durable per-account/IP counters still apply to login attempts afterwards.
    const path = url.pathname.slice(PREFIX.length);
    if (request.method !== "GET" && ["login", "password", "users", "logout"].includes(path)) {
      try {
        if (!env.AUTH_RATE_LIMITER) throw new Error("Missing auth limiter");
        const ip = request.headers.get("CF-Connecting-IP");
        if (!ip && !localHost(url)) throw new Error("Missing trusted client address");
        const limit = await env.AUTH_RATE_LIMITER.limit({ key: `auth:${ip || "local"}` });
        if (!limit.success) result = response({ message: "Zu viele Anfragen. Bitte in einer Minute erneut versuchen." }, 429, { "Retry-After": "60" });
      } catch {
        result = response({ message: "Anmeldung derzeit nicht verfügbar." }, 503);
      }
    }
    if (!result) result = await processAdminAuth(request, env);
  }
  const headers = new Headers(result.headers);
  headers.set("Vary", "Origin");
  if (origin === allowedOrigin) {
    headers.set("Access-Control-Allow-Origin", allowedOrigin);
    headers.set("Access-Control-Allow-Credentials", "true");
    headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
  }
  return new Response(result.body, { status: result.status, headers });
}
export { handleAdminAuth, sessionIdentity };
