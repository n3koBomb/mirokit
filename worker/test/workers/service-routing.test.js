import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

// Real workerd and Static Assets; no production bindings or credentials.
describe("subdomain routing in the Workers runtime", () => {
  it("serves the homepage with metadata rewriting and the restrictive report-only CSP", async () => {
    const response = await exports.default.fetch("https://mirokit.com/");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Security-Policy-Report-Only")).toContain("object-src 'none'");
    const html = await response.text();
    expect(html).toContain('href="mailto:info@mirokit.com"');
    expect(html).not.toContain('onclick=');
    expect(html).not.toContain('<object');
    expect(html).toContain('rel="canonical" href="https://mirokit.com/"');
  });

  it.each(["/", "/admin.js", "/v1/admin/news", "/v1/admin/media/news/pending/test.webp"])("requires authentication on admin%s", async (path) => {
    const response = await exports.default.fetch(`https://admin.mirokit.com${path}`);
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it.each(["/api/v1/news", "/admin/", "/media/v1/news/test.webp"])("retires website service path %s before static assets", async (path) => {
    const response = await exports.default.fetch(`https://mirokit.com${path}`);
    expect(response.status).toBe(404);
    expect(response.headers.has("Location")).toBe(false);
  });

  it("answers public API preflights only for configured website origins", async () => {
    for (const [origin, status] of [["https://mirokit.com", 204], ["https://evil.example", 403]]) {
      const response = await exports.default.fetch("https://api.mirokit.com/v1/contact", {
        method: "OPTIONS", headers: { Origin: origin, "Access-Control-Request-Method": "POST" },
      });
      expect(response.status).toBe(status);
      expect(response.headers.get("Access-Control-Allow-Origin")).toBe(status === 204 ? origin : null);
      expect(response.headers.has("Access-Control-Allow-Credentials")).toBe(false);
    }
  });
});
