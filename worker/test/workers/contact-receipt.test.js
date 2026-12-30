import { expect, it, vi } from "vitest";
import { sendContactReceipt } from "../../src/contact-receipt.js";

it("builds a valid Resend request in workerd without following redirects", async () => {
  let request;
  const mock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    request = new Request(url, init);
    return Response.json({ id: "simulated" });
  });
  try {
    await sendContactReceipt({ RESEND_API_KEY: "fake" }, {
      formType: "main-contact", language: "de", senderEmail: "test@example.org",
    });
    expect(request?.url).toBe("https://api.resend.com/emails");
    expect(request.redirect).toBe("manual");
    expect((await request.json()).from).toBe("MIRoKIT <no-reply@mirokit.com>");
  } finally {
    mock.mockRestore();
  }
});
