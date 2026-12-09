import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { createDatabase } from "../test/helpers/database.js";
import { hashPassword, verifyPassword } from "./passwords.js";
import { authorizeAdmin } from "./access.js";
import { handleAdminAuth } from "./admin-auth.js";
import worker from "./index.js";
import { apiUrl, ROOT_DOMAINS } from "../../site/source/scripts/service-urls.js";
let database, env, ownerHash;
const origin = "https://admin.mirokit.com";
const apiOrigin = "https://api.mirokit.com";
const password = "A long initial passphrase!";
const ownerId = "11111111-1111-4111-8111-111111111111";
const editorId = "22222222-2222-4222-8222-222222222222";
function request(path, { method = "GET", body, cookie, headers = {}, host = origin } = {}) {
  return new Request(`${host}${path}`, { method, headers: {
    ...(method !== "GET" ? { Origin: host === apiOrigin ? origin : host } : {}),
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(cookie ? { Cookie: cookie } : {}), "CF-Connecting-IP": "192.0.2.1", ...headers,
  }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
}
const auth = (path, options) => worker.fetch(request(`/v1/auth${path}`, { host: apiOrigin, ...options }), env);
const login = async (username = "owner") => {
  const result = await auth("/login", { method: "POST", body: { username, password } });
  expect(result.status).toBe(200);
  return result.headers.get("Set-Cookie").split(";")[0];
};
beforeEach(async () => {
  database = createDatabase();
  function statement(sql, values = []) {
    return { bind: (...params) => statement(sql, params), first: async () => database.prepare(sql).get(...values) || null,
      all: async () => ({ results: database.prepare(sql).all(...values) }), run: async () => database.prepare(sql).run(...values) };
  }
  env = { AUTH_RATE_LIMITER: { limit: vi.fn(async () => ({ success: true })) }, ADMIN_AUTH_MODE: "password", ADMIN_DEV_TOKEN: "ignored", SITE_DB: {
    prepare: (sql) => statement(sql),
    batch: async (statements) => {
      database.exec("BEGIN");
      try { const results = []; for (const item of statements) results.push(await item.run()); database.exec("COMMIT"); return results; }
      catch (error) { database.exec("ROLLBACK"); throw error; }
    },
  }, ASSETS: { fetch: async (req) => new Response(new URL(req.url).pathname) } };
  ownerHash ||= await hashPassword(password);
  for (const [id, name, role] of [[ownerId, "owner", "owner"], [editorId, "editor", "editor"]])
    database.prepare("INSERT INTO admin_users (id, username, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)").run(id, name, ownerHash, role, 1);
});
afterEach(() => database.close());
describe("password authentication through the real host router", () => {
  it("rejects traffic before D1 when the edge limiter blocks, fails or is missing", async () => {
    const prepare = vi.spyOn(env.SITE_DB, "prepare");
    env.AUTH_RATE_LIMITER.limit.mockResolvedValue({ success: false });
    const blocked = await auth("/login", { method: "POST", body: { username: "owner", password } });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBe("60");
    expect(prepare).not.toHaveBeenCalled();
    env.AUTH_RATE_LIMITER.limit.mockRejectedValue(new Error("unavailable"));
    expect((await auth("/login", { method: "POST", body: {} })).status).toBe(503);
    delete env.AUTH_RATE_LIMITER;
    expect((await auth("/login", { method: "POST", body: {} })).status).toBe(503);
    expect(prepare).not.toHaveBeenCalled();
  });
  it("invalidates an old credential version even when session cleanup did not run", async () => {
    const cookie = await login();
    database.prepare("UPDATE admin_users SET credential_version = credential_version + 1 WHERE id = ?").run(ownerId);
    expect(database.prepare("SELECT COUNT(*) AS n FROM admin_sessions").get().n).toBe(1);
    expect((await auth("/session", { cookie })).status).toBe(401);
  });
  it("rejects ambiguous cookies and insecure production requests", async () => {
    const cookie = await login();
    expect((await auth("/session", { cookie: `${cookie}; ${cookie}` })).status).toBe(401);
    expect(await authorizeAdmin(request("/", { host: "http://admin.mirokit.com", cookie }), env)).toBeNull();
  });
  it("enforces script and framing restrictions on login, settings and the content desk", async () => {
    const cookie = await login();
    for (const [host, paths] of [[origin, ["/login/", "/", "/settings/", "/status/"]], ["http://localhost:8787", ["/admin/login/"]]]) {
      for (const path of paths) {
        const result = await worker.fetch(request(path, { host, cookie }), env);
        expect(result.status).toBe(200);
        const csp = result.headers.get("Content-Security-Policy");
        expect(csp).toContain("script-src 'self';");
        expect(csp).toContain("script-src-attr 'none'");
        expect(csp).toContain("frame-ancestors 'none'");
        expect(csp).toContain("base-uri 'none'");
        expect(csp).not.toContain("unsafe-eval");
        expect(result.headers.get("X-Frame-Options")).toBe("DENY");
      }
    }
  });
  it("handles /v1/auth/ directly without an internal /api prefix", async () => {
    const result = await handleAdminAuth(request("/v1/auth/login", {
      host: apiOrigin, method: "POST", body: { username: "owner", password },
    }), env);
    expect(result).not.toBeNull();
    expect(result.status).toBe(200);
    const cookie = result.headers.get("Set-Cookie").split(";")[0];
    const session = await handleAdminAuth(request("/v1/auth/session", { host: apiOrigin, cookie }), env);
    expect(session.status).toBe(200);
    expect((await session.json()).user.username).toBe("owner");
    for (const path of ["/api/v1/auth/session", "/v1/admin/auth/session", "/v1/authentication/session"]) {
      expect(await handleAdminAuth(request(path, { host: apiOrigin, cookie }), env)).toBeNull();
      expect((await worker.fetch(request(path, { host: apiOrigin, cookie }), env)).status).toBe(404);
    }
  });
  it.each(ROOT_DOMAINS)("uses the exact auth API host and allows credentialed CORS only from admin on %s", async (root) => {
    const host = `https://api.${root}`;
    const admin = `https://admin.${root}`;
    expect(apiUrl("/v1/auth/session", admin)).toBe(`${host}/v1/auth/session`);
    expect(apiUrl("/v1/auth/login", admin)).toBe(`${host}/v1/auth/login`);
    const preflight = await worker.fetch(request("/v1/auth/login", { host, method: "OPTIONS", headers: { Origin: admin, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" } }), env);
    expect(preflight.status).toBe(200);
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe(admin);
    expect(preflight.headers.get("Access-Control-Allow-Credentials")).toBe("true");
    const result = await worker.fetch(request("/v1/auth/login", { host, method: "POST", headers: { Origin: admin }, body: { username: "owner", password } }), env);
    expect(result.status).toBe(200);
    expect(result.headers.get("Set-Cookie")).toContain(`Domain=${root}`);
    const cookie = result.headers.get("Set-Cookie").split(";")[0];
    const session = await worker.fetch(request("/v1/auth/session", { host, cookie, headers: { Origin: admin } }), env);
    expect(session.status).toBe(200);
    expect(session.headers.get("Access-Control-Allow-Origin")).toBe(admin);
    expect((await worker.fetch(request("/settings/", { host: admin, cookie }), env)).status).toBe(200);
    for (const Origin of [`https://${root}`, "https://admin.evil.test", "null"]) {
      const denied = await worker.fetch(request("/v1/auth/session", { host, cookie, headers: { Origin } }), env);
      expect(denied.status).toBe(403);
      expect(denied.headers.has("Access-Control-Allow-Origin")).toBe(false);
    }
  });
  it("serves login dependencies anonymously and protects pages, APIs and private media", async () => {
    for (const path of ["/login/", "/login/login.js", "/account.css", "/source/scripts/service-urls.js"])
      expect((await worker.fetch(request(path), env)).status).toBe(200);
    for (const path of ["/", "/settings/", "/status/", "/admin.js"]) {
      const result = await worker.fetch(request(path), env);
      expect(result.status).toBe(303);
      expect(result.headers.get("Location")).toBe(`${origin}/login/`);
    }
    for (const path of ["/v1/admin/news", "/v1/admin/media/news/pending/test.webp", "/v1/admin/status/visits"])
      expect((await worker.fetch(request(path), env)).status).toBe(401);
    expect(await authorizeAdmin(request("/", { headers: { "X-MiroKIT-Admin-Token": "ignored", "Cf-Access-Jwt-Assertion": "forged" } }), env)).toBeNull();
  });
  it("issues a secure host cookie, stores only its hash, expires sessions and revokes logout", async () => {
    const result = await auth("/login", { method: "POST", body: { username: "OWNER", password } });
    const setCookie = result.headers.get("Set-Cookie");
    expect(setCookie).toMatch(/^__Secure-mirokit_session=/);
    for (const attribute of ["HttpOnly", "Secure", "SameSite=Strict", "Path=/", "Max-Age=28800", "Domain=mirokit.com"]) expect(setCookie).toContain(attribute);
    const cookie = setCookie.split(";")[0];
    expect(cookie).not.toContain(database.prepare("SELECT token_hash FROM admin_sessions").get().token_hash);
    expect((await (await auth("/session", { cookie })).json()).user).toEqual({ id: ownerId, username: "owner", role: "owner" });
    expect((await worker.fetch(request("/settings/", { cookie }), env)).status).toBe(200);
    expect((await auth("/logout", { method: "POST", body: {}, cookie })).status).toBe(200);
    expect((await auth("/session", { cookie })).status).toBe(401);
    const nextCookie = await login();
    database.prepare("UPDATE admin_sessions SET expires_at = 1").run();
    expect((await auth("/session", { cookie: nextCookie })).status).toBe(401);
  });
  it("rejects foreign/missing origins for auth and content mutations", async () => {
    const cookie = await login();
    for (const Origin of ["https://evil.test", "null", ""]) for (const path of ["/v1/auth/login", "/v1/auth/password", "/v1/auth/logout", "/v1/admin/news"]) {
      const result = await worker.fetch(request(path, { method: "POST", cookie, body: {}, headers: { Origin }, host: path.startsWith("/v1/auth/") ? apiOrigin : origin }), env);
      expect([401, 403]).toContain(result.status);
    }
    expect((await auth("/session", { cookie })).status).toBe(200);
  });
  it("rejects bad credentials uniformly and enforces durable account/IP throttling", async () => {
    for (const username of ["owner", "absent"]) {
      const result = await auth("/login", { method: "POST", body: { username, password: "wrong" } });
      expect(result.status).toBe(401);
      expect((await result.json()).message).toBe("Benutzername oder Passwort ist nicht richtig.");
    }
    for (let n = 0; n < 9; n++) await auth("/login", { method: "POST", body: { username: "owner", password: "wrong" } });
    expect((await auth("/login", { method: "POST", body: { username: "owner", password } })).status).toBe(429);
    database.prepare("UPDATE admin_login_limits SET expires_at = 1").run();
    expect((await auth("/login", { method: "POST", body: { username: "owner", password } })).status).toBe(200);
    for (let n = 0; n < 30; n++) await auth("/login", { method: "POST", body: null });
    expect((await auth("/login", { method: "POST", body: {} })).status).toBe(429);
  });
  it("restricts user management, prevents owner removal and revokes removed users", async () => {
    const owner = await login();
    const editor = await login("editor");
    expect((await auth("/users", { cookie: editor })).status).toBe(403);
    expect((await auth("/users", { method: "POST", cookie: editor, body: { username: "evil", password } })).status).toBe(403);
    expect((await auth(`/users/${ownerId}`, { method: "DELETE", cookie: owner })).status).toBe(400);
    const body = { username: "trusted", password, role: "owner" };
    expect((await auth("/users", { method: "POST", cookie: owner, body })).status).toBe(201);
    expect(database.prepare("SELECT role FROM admin_users WHERE username='trusted'").get().role).toBe("editor");
    const listing = await (await auth("/users", { cookie: owner })).json();
    expect(JSON.stringify(listing)).not.toContain(ownerHash);
    expect((await auth("/users", { method: "POST", cookie: owner, body })).status).toBe(409);
    expect((await auth(`/users/${editorId}`, { method: "DELETE", cookie: owner })).status).toBe(200);
    expect((await auth("/session", { cookie: editor })).status).toBe(401);
  });
  it("checks the old password and revokes all devices on password change", async () => {
    const cookie = await login(); const second = await login();
    const change = (currentPassword, nextPassword) => auth("/password", { method: "POST", cookie, body: { currentPassword, password: nextPassword } });
    expect((await change("wrong", "A replacement passphrase!")).status).toBe(400);
    expect((await change(password, "short")).status).toBe(400);
    expect((await change(password, "A replacement passphrase!")).status).toBe(200);
    for (const value of [cookie, second]) expect((await auth("/session", { cookie: value })).status).toBe(401);
    expect((await auth("/login", { method: "POST", body: { username: "owner", password } })).status).toBe(401);
    expect((await auth("/login", { method: "POST", body: { username: "owner", password: "A replacement passphrase!" } })).status).toBe(200);
  });
  it("fails closed without storage/schema and rejects malformed/oversized payloads", async () => {
    for (const body of [null, [], "text", { password: "x".repeat(5000) }])
      expect((await auth("/login", { method: "POST", body })).status).toBe(400);
    database.exec("DROP TABLE admin_login_limits");
    expect((await auth("/login", { method: "POST", body: { username: "owner", password } })).status).toBe(503);
    expect((await worker.fetch(request("/v1/auth/session", { host: apiOrigin }), { ADMIN_AUTH_MODE: "password" })).status).toBe(503);
  });
  it("protects local pages using cookies instead of the old dev token", async () => {
    const host = "http://localhost:8787";
    const result = await worker.fetch(request("/api/v1/auth/login", { method: "POST", body: { username: "owner", password }, host }), env);
    const cookie = result.headers.get("Set-Cookie");
    expect(cookie).toMatch(/^mirokit_session=/); expect(cookie).not.toContain("Secure");
    for (const path of ["/v1/auth/session", "/api/v1/auth/session"]) {
      const session = await worker.fetch(request(path, { host, cookie: cookie.split(";")[0] }), env);
      expect(session.status).toBe(200);
      expect((await session.json()).user.username).toBe("owner");
    }
    expect((await worker.fetch(request("/admin/settings/", { host, cookie: cookie.split(";")[0] }), env)).status).toBe(200);
    expect((await worker.fetch(request("/admin/", { host, headers: { "X-MiroKIT-Admin-Token": "ignored" } }), env)).status).toBe(303);
    expect((await worker.fetch(request("/api/v1/admin/news", { host }), env)).status).toBe(401);
  });
  it("uses random salts and checks matching passwords only", async () => {
    const first = await hashPassword(password); const second = await hashPassword(password);
    expect(first).not.toBe(second); expect(await verifyPassword(password, first)).toBe(true);
    expect(await verifyPassword("wrong", first)).toBe(false); expect(await verifyPassword(password, "malformed")).toBe(false);
  });
});
