import { apiUrl } from "./service-urls.js";

(() => {
   "use strict";

   const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1"]);
   const IS_LOCAL = LOCAL_HOSTNAMES.has(window.location.hostname);

   const LOCAL_WORKER_HOST =
      window.location.hostname === "127.0.0.1"
         ? "127.0.0.1"
         : "localhost";

   const CONTACT_ENDPOINT = IS_LOCAL
      ? `http://${LOCAL_WORKER_HOST}:8787/api/v1/contact`
      : apiUrl("/v1/contact");

   // Official Cloudflare Turnstile always-pass test site key.
   // It is used only on localhost / 127.0.0.1.
   const TURNSTILE_TEST_SITE_KEY = "1x00000000000000000000AA";

   // Put the real production site key in the meta tag in index.html.
   const productionSiteKey =
      document
         .querySelector('meta[name="mirokit-turnstile-sitekey"]')
         ?.getAttribute("content")
         ?.trim() || "";

   const TURNSTILE_SITE_KEY = IS_LOCAL
      ? TURNSTILE_TEST_SITE_KEY
      : productionSiteKey;

   const TURNSTILE_PLACEHOLDERS = new Set([
      "",
      "PASTE_YOUR_PRODUCTION_SITE_KEY_HERE",
      "DEIN_TURNSTILE_SITE_KEY",
   ]);

   const FORM_CONFIGS = [
      {
         element: document.getElementById("contactForm"),
         type: "main-contact",
         turnstileContainerId: "contactTurnstile",
         action: "contact",
      },
      {
         element: document.getElementById("leagueForm"),
         type: "extra-contact",
         turnstileContainerId: "leagueTurnstile",
         action: "league",
      },
   ];

   const turnstileState = new Map();

   /* global T, currentLang */
   const messages = {
      de: {
         activities: "Bitte mindestens einen Tätigkeitsbereich auswählen.",
         goals: "Bitte mindestens ein Ziel für den Liga-Beitritt auswählen.",
         country: "Bitte gib ein Land ein.",
         checking: "Sicherheitsprüfung läuft…",
         blocked: "Sicherheitsprüfung nicht abgeschlossen. Versuche es erneut oder schreibe an",
         retry: "Sicherheitsprüfung wiederholen",
         sending: "Wird gesendet…",
         sent: "Deine Nachricht wurde gesendet.",
         applied: "Dein Liga-Antrag wurde gesendet.",
         preview: "Lokaler Test abgeschlossen. Es wurde keine E-Mail gesendet.",
         failed: "Versand fehlgeschlagen. Prüfe deine Angaben und versuche es erneut.",
         timeout: "Keine Antwort vom Server. Der Versand konnte nicht bestätigt werden.",
         limited: "Zu viele Anfragen. Bitte versuche es später erneut.",
      },
      en: {
         activities: "Select at least one area of activity.",
         goals: "Select at least one reason for joining the League.",
         country: "Enter a country.",
         checking: "Running security check…",
         blocked: "Security check incomplete. Try again or email",
         retry: "Retry security check",
         sending: "Sending…",
         sent: "Your message has been sent.",
         applied: "Your League application has been sent.",
         preview: "Local test complete. No email was sent.",
         failed: "Could not send. Check your entries and try again.",
         timeout: "The server did not respond. Delivery could not be confirmed.",
         limited: "Too many requests. Please try again later.",
      },
      ru: {
         activities: "Выберите хотя бы одно направление деятельности.",
         goals: "Выберите хотя бы одну цель вступления в Лигу.",
         country: "Укажите страну.",
         checking: "Идёт проверка безопасности…",
         blocked: "Проверка безопасности не завершена. Повторите попытку или напишите на",
         retry: "Повторить проверку",
         sending: "Отправка…",
         sent: "Ваше сообщение отправлено.",
         applied: "Ваша заявка на вступление в Лигу отправлена.",
         preview: "Локальная проверка завершена. Письмо не отправлено.",
         failed: "Не удалось отправить. Проверьте данные и повторите попытку.",
         timeout: "Сервер не ответил. Отправка не подтверждена.",
         limited: "Слишком много запросов. Повторите попытку позже.",
      },
   };

   const text = (key) => (messages[document.documentElement.lang] || messages.en)[key];

   function renderFeedback(config) {
      const state = turnstileState.get(config.type);
      const button = getSubmitButton(config.element);
      button.disabled = !state.ready || state.sending;
      button.setAttribute("aria-disabled", String(button.disabled));
      button.setAttribute("aria-busy", String(state.sending));
      const label = button.querySelector("[data-submit-label]");
      label.textContent = state.sending ? text("sending") : (T[currentLang]?.[label.dataset.key] || label.textContent);
      state.resultNode.textContent = state.result ? text(state.result) : "";
      state.securityNode.textContent = state.security ? text(state.security) : "";
      state.retry.hidden = state.security !== "blocked" || state.sending;
      state.retry.textContent = text("retry");
      if (state.security === "blocked") {
         state.securityNode.append(" ", document.getElementById("contactFallback").content.cloneNode(true));
      }
   }

   function formDataToObject(form) {
      const result = {};
      const formData = new FormData(form);

      for (const [key, value] of formData.entries()) {
         if (Object.prototype.hasOwnProperty.call(result, key)) {
            if (!Array.isArray(result[key])) {
               result[key] = [result[key]];
            }
            result[key].push(value);
         } else {
            result[key] = value;
         }
      }

      return result;
   }

   function getSubmitButton(form) {
      return form?.querySelector('button[type="submit"]') || null;
   }

   let turnstileScriptPromise;

   function loadTurnstileScript() {
      if (window.turnstile?.render) return Promise.resolve(window.turnstile);
      if (turnstileScriptPromise) return turnstileScriptPromise;

      turnstileScriptPromise = new Promise((resolve, reject) => {
         const script = document.createElement("script");
         const fail = () => {
            window.clearTimeout(timer);
            script.remove();
            turnstileScriptPromise = null;
            reject(new Error("Turnstile unavailable"));
         };
         const timer = window.setTimeout(fail, 15000);
         script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
         script.async = true;
         script.onload = () => {
            if (!window.turnstile?.render) return fail();
            window.clearTimeout(timer);
            resolve(window.turnstile);
         };
         script.onerror = fail;
         document.head.append(script);
      });
      return turnstileScriptPromise;
   }

   function widgetSize(container) {
      return getComputedStyle(container).getPropertyValue("--turnstile-size").trim() || "flexible";
   }

   async function startCheck(config) {
      const state = turnstileState.get(config.type);
      const attempt = ++state.attempt;
      const update = (security, token = "") => {
         if (state.attempt !== attempt) return;
         state.token = token;
         state.ready = Boolean(token);
         state.security = security;
         renderFeedback(config);
      };
      update("checking");
      const blocked = () => update("blocked");
      try {
         if (!IS_LOCAL && TURNSTILE_PLACEHOLDERS.has(TURNSTILE_SITE_KEY)) {
            return blocked();
         }
         const turnstile = await loadTurnstileScript();
         if (state.attempt !== attempt) return;
         if (state.widgetId !== null) turnstile.remove(state.widgetId);
         const container = document.getElementById(config.turnstileContainerId);
         state.size = widgetSize(container);
         state.widgetId = turnstile.render(container, {
            sitekey: TURNSTILE_SITE_KEY,
            action: config.action,
            theme: "auto",
            language: document.documentElement.lang,
            size: state.size,
            callback: (token) => update("", token),
            "error-callback": blocked,
            "expired-callback": blocked,
            "timeout-callback": blocked,
         });
      } catch {
         blocked();
      }
   }

   function validateLeagueGroups(form) {
      if (form.id !== "leagueForm") return true;

      for (const name of ["activities", "goals"]) {
         const inputs = [...form.querySelectorAll(`input[name="${name}"]`)];
         if (!inputs.length) continue;

         const valid = inputs.some((input) => input.checked);
         inputs.forEach((input) => input.setCustomValidity(""));

         if (!valid) {
            inputs[0].setCustomValidity(text(name));
            inputs[0].reportValidity();
            return false;
         }
      }

      return true;
   }

   function validateCountry(form) {
      const country = form.querySelector('input[name="country"]');
      if (!country) return true;

      const valid = country.value.trim() !== "";
      country.setCustomValidity(valid ? "" : text("country"));
      return valid;
   }

   function bindCountryValidation(form) {
      const country = form.querySelector('input[name="country"]');
      if (!country) return;

      const validate = () => validateCountry(form);
      country.addEventListener("input", validate);
      validate();
   }

   function bindLeagueGroupValidation(form) {
      if (form.id !== "leagueForm") return;

      for (const name of ["activities", "goals"]) {
         const inputs = [...form.querySelectorAll(`input[name="${name}"]`)];
         inputs.forEach((input) => {
            input.addEventListener("change", () => {
               if (inputs.some((item) => item.checked)) {
                  inputs.forEach((item) => item.setCustomValidity(""));
               }
            });
         });
      }
   }

   async function submitContactForm(config) {
      const { element: form, type: formType } = config;
      const fields = formDataToObject(form);
      const turnstileToken = turnstileState.get(config.type).token;

      // Never include the automatic Turnstile field twice in the payload.
      delete fields["cf-turnstile-response"];

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 20000);

      try {
         const response = await fetch(CONTACT_ENDPOINT, {
            method: "POST",
            headers: {
               "Content-Type": "application/json",
               Accept: "application/json",
            },
            signal: controller.signal,
            body: JSON.stringify({
               formType,
               fields,
               turnstileToken,
               meta: {
                  language: document.documentElement.lang || "ru",
                  page: window.location.href,
                  submittedAt: new Date().toISOString(),
               },
            }),
         });

         if (!response.ok) throw new Error(response.status === 429 ? "limited" : "failed");
         const result = await response.json();
         if (result?.success !== true) throw new Error("failed");
         return result;
      } finally {
         window.clearTimeout(timeoutId);
      }
   }

   function bindForm(config) {
      const form = config.element;
      if (!form) return;

      const state = {
         widgetId: null,
         token: "",
         ready: false,
         attempt: 0,
         sending: false,
         result: "",
         security: "",
         resultNode: form.querySelector(".form-result"),
         securityNode: form.querySelector(".form-check-status"),
         retry: form.querySelector(".form-retry"),
      };
      turnstileState.set(config.type, state);
      // The second form can be hidden when both widgets are first rendered.
      // Only restart a check if the wide widget no longer fits.
      const container = document.getElementById(config.turnstileContainerId);
      if (container && "ResizeObserver" in window) {
         new ResizeObserver(() => {
            if (state.widgetId === null || state.sending || state.size !== "flexible" || !container.clientWidth) return;
            if (widgetSize(container) === "compact") startCheck(config);
         }).observe(container);
      }
      bindLeagueGroupValidation(form);
      bindCountryValidation(form);
      renderFeedback(config);

      state.retry.addEventListener("click", () => startCheck(config));
      form.addEventListener("input", () => {
         if (!state.result) return;
         state.result = "";
         state.resultNode.textContent = "";
      });
      document.addEventListener("mirokit:languagechange", () => {
         validateCountry(form);
         for (const input of form.querySelectorAll('input[type="checkbox"]')) {
            if (input.validity.customError && ["activities", "goals"].includes(input.name)) {
               input.setCustomValidity(text(input.name));
            }
         }
         renderFeedback(config);
      });
      form.addEventListener("reset", () => {
         state.result = "";
         form.querySelectorAll('input[type="checkbox"]').forEach((input) => input.setCustomValidity(""));
         queueMicrotask(() => validateCountry(form));
         if (!state.sending) startCheck(config);
      });
      form.addEventListener("submit", async (event) => {
         event.preventDefault();
         if (state.sending || !state.ready) return;
         validateCountry(form);
         if (!form.reportValidity() || !validateLeagueGroups(form)) return;
         state.result = "";
         state.sending = true;
         renderFeedback(config);
         try {
            const result = await submitContactForm(config);
            form.reset();
            state.result = IS_LOCAL && result.mode === "local-preview"
               ? "preview" : config.type === "extra-contact" ? "applied" : "sent";
         } catch (error) {
            state.result = error.name === "AbortError" ? "timeout" : error.message === "limited" ? "limited" : "failed";
         } finally {
            state.sending = false;
            startCheck(config);
         }
      });
   }

   FORM_CONFIGS.forEach(bindForm);

   function scheduleTurnstileInitialization() {
      const contactSection = document.getElementById("contact");
      if (!contactSection) return;
      const start = () => {
         for (const config of FORM_CONFIGS) {
            if (turnstileState.get(config.type)?.attempt === 0) startCheck(config);
         }
      };
      contactSection.addEventListener("focusin", start, { once: true });
      contactSection.addEventListener("pointerdown", start, { once: true });

      if (!("IntersectionObserver" in window)) {
         window.addEventListener("load", () => window.setTimeout(start, 1200), { once: true });
         return;
      }

      const observer = new IntersectionObserver(
         (entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            observer.disconnect();
            start();
         },
         { rootMargin: "700px 0px", threshold: 0.01 },
      );
      observer.observe(contactSection);
   }

   scheduleTurnstileInitialization();
})();
