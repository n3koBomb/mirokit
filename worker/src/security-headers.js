import { serviceHost } from "../../site/source/scripts/service-urls.js";
// Observation only. Review browser violations before enforcing this policy.
const CSP_REPORT_ONLY = [
	"default-src 'self'",
	"script-src 'self' https://challenges.cloudflare.com https://cdn.jsdelivr.net",
	"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com",
	"font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com",
	"img-src 'self' data: blob: https:",
	"media-src 'self' blob: https:",
	"frame-src https://challenges.cloudflare.com https://www.youtube.com https://www.youtube-nocookie.com https://www.openstreetmap.org",
	"connect-src 'self' https://api.mirokit.com https://api.mirokit.ru https://api.ligamirokit.com https://api.ligamirokit.ru https://challenges.cloudflare.com https://cdn.jsdelivr.net https://photon.komoot.io",
	"object-src 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'self'",
].join("; ");

// Only bundled scripts execute in the editorial UI. Inline styles remain needed
// by the existing editors; they do not enable inline JavaScript.
function adminSecurityHeaders(response, request) {
  const url = new URL(request.url);
  const root = serviceHost(url.hostname)?.root;
  const headers = new Headers(response.headers);
  headers.set("Content-Security-Policy", [
    "default-src 'none'", "script-src 'self'", "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'", "font-src 'self'",
    "img-src 'self' data: blob: https:", "media-src 'self' blob: https:",
    `connect-src 'self' blob:${root ? ` https://api.${root}` : ""}`,
    "worker-src 'self'", "frame-src 'none'", "object-src 'none'",
    "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; "));
  headers.set("X-Frame-Options", "DENY");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Cache-Control", "private, no-store");
  return new Response(response.body, { status: response.status, headers });
}

export { CSP_REPORT_ONLY, adminSecurityHeaders };
