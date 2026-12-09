import { apiUrl, adminUrl } from "../../source/scripts/service-urls.js";
const form = document.getElementById("loginForm");
const notice = document.getElementById("loginNotice");
document.getElementById("showPassword").addEventListener("change", (event) => {
  document.getElementById("password").type = event.target.checked ? "text" : "password";
});
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true;
  notice.textContent = "Anmeldung wird geprüft…";
  try {
    const response = await fetch(apiUrl("/v1/auth/login"), {
      method: "POST", credentials: "include", cache: "no-store", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: form.elements.username.value, password: form.elements.password.value }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.message || "Anmeldung derzeit nicht möglich.");
    form.reset();
    location.replace(adminUrl());
  } catch (error) {
    notice.textContent = error.message || "Anmeldung derzeit nicht möglich.";
    button.disabled = false;
  }
});
