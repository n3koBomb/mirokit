import { apiUrl, adminUrl } from "../source/scripts/service-urls.js";
export function goToLogin() { location.replace(adminUrl("/login/")); }
export async function accountApi(path, body, method = body === undefined ? "GET" : "POST") {
  const result = await fetch(apiUrl(`/v1/auth${path}`), {
    method, credentials: "include", cache: "no-store",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await result.json();
  if (!result.ok) {
    if (result.status === 401 && path !== "/login") goToLogin();
    throw new Error(data.message || "Die Anfrage konnte nicht abgeschlossen werden.");
  }
  return data;
}
export async function initAccountSession() {
  const result = await fetch(apiUrl("/v1/auth/session"), { credentials: "include", cache: "no-store" });
  // An explicit 404 retains compatibility during the staged Access migration.
  if (result.status === 404) return null;
  if (result.status === 401) { goToLogin(); throw new Error("Bitte anmelden."); }
  if (!result.ok) throw new Error("Die Anmeldung ist derzeit nicht verfügbar.");
  const { user } = await result.json();
  window.mirokitPasswordAuth = true;
  try { sessionStorage.removeItem("mirokitAdminToken"); } catch { /* Cookies suffice. */ }
  const name = document.getElementById("accountName");
  if (name) name.textContent = user.username;
  const settings = document.getElementById("accountSettings");
  if (settings) { settings.hidden = false; settings.href = adminUrl("/settings/"); }
  const logout = document.getElementById("accountLogout");
  if (logout) {
    logout.hidden = false;
    logout.addEventListener("click", async () => {
      logout.disabled = true;
      try { await accountApi("/logout", {}); goToLogin(); }
      catch (error) { logout.disabled = false; window.alert(error.message); }
    });
  }
  return user;
}
