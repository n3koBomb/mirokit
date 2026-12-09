// Workers WebCrypto caps each PBKDF2 derivation at 100,000 iterations.
const ITERATIONS = 100000;
const encoder = new TextEncoder();
const hex = (bytes) => [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const digest = async (value) => hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
function usernameValue(value) {
  const name = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(name)) throw new Error("Benutzername: 3–40 Zeichen (a–z, Zahlen, Punkt, Bindestrich, Unterstrich).");
  return name;
}
function validatePassword(password) {
  if (typeof password !== "string" || password.length < 10 || password.length > 120) throw new Error("Das Passwort muss 10 bis 120 Zeichen lang sein. Eine lange Passphrase ist gut geeignet.");
}
async function derive(password, salt) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: ITERATIONS }, key, 256));
}
async function hashPassword(password) {
  validatePassword(password);
  const salt = randomToken();
  return `pbkdf2-sha256$${ITERATIONS}$${salt}$${await derive(password, salt)}`;
}
async function verifyPassword(password, stored) {
  if (typeof password !== "string" || password.length > 128) return false;
  const [algorithm, iterations, salt, hash] = String(stored).split("$");
  if (algorithm !== "pbkdf2-sha256" || Number(iterations) !== ITERATIONS || !/^[a-f0-9]{64}$/.test(salt || "") || !/^[a-f0-9]{64}$/.test(hash || "")) return false;
  const actual = await derive(password, salt);
  let mismatch = 0;
  for (let i = 0; i < hash.length; i++) mismatch |= hash.charCodeAt(i) ^ actual.charCodeAt(i);
  return mismatch === 0;
}
export { hashPassword, verifyPassword, validatePassword, usernameValue, digest, randomToken };
