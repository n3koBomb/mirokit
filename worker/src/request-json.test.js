import { it, expect, vi } from "vitest";
import { boundedJson } from "./request-json.js";
import worker from "./index.js";
it("bounds streamed JSON without relying on Content-Length", async () => {
  const cancel = vi.fn();
  const request = new Request("https://example.test", { method: "POST", duplex: "half", body: new ReadableStream({ pull(c) { c.enqueue(new Uint8Array(100)); }, cancel }) });
  await expect(boundedJson(request, 150)).rejects.toThrow("too large");
  expect(cancel).toHaveBeenCalled();
});
it("accepts JSON at the byte boundary", async () => {
  expect(await boundedJson(new Request("https://example.test", { method: "POST", body: '{"x":1}' }), 7)).toEqual({ x: 1 });
});
it.each([null, [], "text", 42])("rejects malformed contact payload shape %s without crashing", async (body) => {
  const response = await worker.fetch(new Request("http://localhost/api/v1/contact", { method: "POST", headers: { Origin: "http://localhost", "Content-Type": "application/json" }, body: JSON.stringify(body) }), { ALLOWED_ORIGINS: "http://localhost" });
  expect(response.status).toBe(400);
});
