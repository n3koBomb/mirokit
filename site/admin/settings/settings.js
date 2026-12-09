import { accountApi, initAccountSession, goToLogin } from "../account-session.js";
import { adminUrl } from "../../source/scripts/service-urls.js";
document.getElementById("backToAdmin").href = adminUrl();
const feedback = (id, message, success = false) => {
  const node = document.getElementById(id);
  node.textContent = message;
  node.toggleAttribute("data-success", success);
};
async function submit(event, notice, action) {
  event.preventDefault();
  const button = event.target.querySelector("button");
  button.disabled = true;
  feedback(notice, "Wird gespeichert…");
  try { await action(event.target); }
  catch (error) { feedback(notice, error.message); }
  finally { button.disabled = false; }
}
async function loadUsers() {
  const { users } = await accountApi("/users");
  const container = document.getElementById("users");
  container.replaceChildren();
  for (const user of users) {
    const row = document.createElement("div");
    row.className = "user-row";
    const copy = document.createElement("span");
    copy.textContent = user.username;
    const role = document.createElement("small");
    role.textContent = user.role === "owner" ? "Kontoverwaltung" : "Redaktion";
    copy.append(role);
    row.append(copy);
    if (user.role !== "owner") {
      const button = document.createElement("button");
      button.className = "secondary";
      button.textContent = "Zugang entfernen";
      button.setAttribute("aria-label", `Zugang für ${user.username} entfernen`);
      button.addEventListener("click", async () => {
        if (!window.confirm(`Zugang für „${user.username}“ entfernen? Die Person wird auf allen Geräten abgemeldet.`)) return;
        button.disabled = true;
        try { await accountApi(`/users/${user.id}`, undefined, "DELETE"); await loadUsers(); feedback("usersNotice", "Zugang entfernt.", true); }
        catch (error) { feedback("usersNotice", error.message); button.disabled = false; }
      });
      row.append(button);
    }
    container.append(row);
  }
}
document.getElementById("passwordForm").addEventListener("submit", (event) => submit(event, "passwordNotice", async (form) => {
  if (form.elements.password.value !== form.elements.confirmation.value) throw new Error("Die neuen Passwörter stimmen nicht überein.");
  await accountApi("/password", { currentPassword: form.elements.currentPassword.value, password: form.elements.password.value });
  form.reset();
  goToLogin();
}));
document.getElementById("userForm").addEventListener("submit", (event) => submit(event, "usersNotice", async (form) => {
  await accountApi("/users", { username: form.elements.username.value, password: form.elements.password.value });
  form.reset();
  await loadUsers();
  feedback("usersNotice", "Benutzer angelegt. Zugangsdaten persönlich weitergeben.", true);
}));
try {
  const user = await initAccountSession();
  if (!user) throw new Error("Die Benutzeranmeldung ist noch nicht aktiviert.");
  if (user.role === "owner") {
    document.getElementById("userManagement").hidden = false;
    await loadUsers();
  }
} catch (error) { feedback("passwordNotice", error.message); }
