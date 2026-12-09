// Section logos share one SVG symbol; labels remain accessible and localized.
// The artwork is parsed as data. It is never loaded as an executable document.
export async function initializeSectionLogos() {
  if (!document.querySelector(".section-logo[data-logo-key]") || document.getElementById("mirokit-section-logo-symbol")) return;
  const response = await fetch("/public/assets/logos/multilingual-logo_without_below_text.svg", { cache: "force-cache" });
  if (!response.ok) throw new Error(`Section logo artwork returned ${response.status}`);
  const artworkDocument = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
  if (artworkDocument.querySelector("parsererror") || artworkDocument.documentElement.localName !== "svg") {
    throw new Error("Invalid section logo SVG");
  }
  mountSectionLogos(artworkDocument);
}

function mountSectionLogos(artworkDocument) {
  const labels = {
    about_us_page: { ru: "Что такое МИРоКИТ", en: "What is MIRoKIT", de: "Was ist MIRoKIT" },
    history_of_the_game_page: { ru: "История игры", en: "History of the Game", de: "Geschichte des Spiels" },
    our_team_page: { ru: "Наша команда", en: "Our Team", de: "Unser Team" },
    world_page: { ru: "МИРоКИТ в мире", en: "MIRoKIT Worldwide", de: "MIRoKIT weltweit" },
    our_partners_page: { ru: "Наши партнёры", en: "Our Partners", de: "Unsere Partner" },
    principle_of_the_game_page: { ru: "Принцип игры", en: "Game Principle", de: "Spielprinzip" },
    how_to_participate_page: { ru: "Как участвовать", en: "How to Participate", de: "So funktioniert's" },
    age_groups_page: { ru: "Возрастные группы", en: "Age Groups", de: "Altersgruppen" },
    current_projects_page: { ru: "Текущие проекты", en: "Current Projects", de: "Aktuelle Projekte" },
    threeBears_page: { ru: "Три медведя", en: "Three Bears", de: "Drei Bären" },
    news_page: { ru: "Новости", en: "News", de: "News" },
    gallery_page: { ru: "Галерея", en: "Gallery", de: "Galerie" },
    contact_form_page: { ru: "Контактная форма", en: "Contact Form", de: "Kontaktformular" },
    contact_liga_admission_form_page: { ru: "Вступление в Лигу", en: "League Admission", de: "Liga-Beitritt" }
  };
  const pastLabels = { ru: "Завершённые проекты", en: "Past Projects", de: "Vergangene Projekte" };
  const svgNamespace = "http://www.w3.org/2000/svg";
  const curveData = artworkDocument.getElementById("footer-ribbon-text-curve")?.getAttribute("d");
  if (!curveData) throw new Error("Section logo ribbon curve is missing");
  let projectView = "current_projects";

  function makeSvgElement(name, attributes = {}) {
    const element = document.createElementNS(svgNamespace, name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
    return element;
  }

  function buildSharedArtwork() {
    const sprite = makeSvgElement("svg", {
      "aria-hidden": "true",
      focusable: "false",
      width: "0",
      height: "0",
      class: "section-logo-sprite"
    });
    const definitions = makeSvgElement("defs");
    const symbol = makeSvgElement("symbol", {
      id: "mirokit-section-logo-symbol",
      viewBox: artworkDocument.documentElement.getAttribute("viewBox") || "0 0 1316 1195"
    });

    Array.from(artworkDocument.documentElement.children)
      .filter((child) => child.localName === "g")
      .forEach((group) => {
        const artwork = document.importNode(group, true);
        artwork.querySelectorAll("text, script").forEach((text) => text.remove());
        symbol.append(artwork);
      });

    definitions.append(symbol);
    sprite.append(definitions);
    document.body.prepend(sprite);
  }

  function makeLogo(container, index) {
    const logoKey = container.dataset.logoKey;
    const definition = labels[logoKey];
    if (!definition) return null;

    const logo = makeSvgElement("svg", {
      class: "section-logo-object",
      viewBox: "0 0 1316 1195",
      preserveAspectRatio: "xMidYMid meet",
      role: "img"
    });
    const title = makeSvgElement("title", { id: `section-logo-title-${index}` });
    const use = makeSvgElement("use", { href: "#mirokit-section-logo-symbol" });
    const definitions = makeSvgElement("defs");
    const curveId = `section-logo-curve-${index}`;
    const curve = makeSvgElement("path", { id: curveId, d: curveData, fill: "none" });
    const textNode = makeSvgElement("text", {
      fill: "#ffffff",
      "font-family": "Montserrat, Arial, Helvetica, sans-serif",
      "font-size": "82",
      "font-weight": "800",
      "text-anchor": "middle",
      "text-rendering": "geometricPrecision"
    });
    const textPath = makeSvgElement("textPath", { href: `#${curveId}`, startOffset: "50%" });

    logo.setAttribute("aria-labelledby", title.id);
    definitions.append(curve);
    textNode.append(textPath);
    logo.append(title, definitions, use, textNode);
    container.replaceChildren(logo);

    const maxTextLength = curve.getTotalLength() - 44;

    function fitText(preferredSize) {
      textNode.setAttribute("font-size", preferredSize);
      textPath.removeAttribute("textLength");
      textPath.removeAttribute("lengthAdjust");

      const fit = () => {
        let size = preferredSize;
        while (textNode.getComputedTextLength() > maxTextLength && size > 30) {
          size -= 2;
          textNode.setAttribute("font-size", size);
        }
        if (textNode.getComputedTextLength() > maxTextLength) {
          textPath.setAttribute("textLength", maxTextLength);
          textPath.setAttribute("lengthAdjust", "spacingAndGlyphs");
        }
      };

      window.requestAnimationFrame(fit);
      if (document.fonts?.ready) document.fonts.ready.then(fit).catch(() => {});
    }

    function update(language = document.documentElement.lang) {
      const lang = definition[language] ? language : "en";
      const text = logoKey === "current_projects_page" && projectView === "pas_projects"
        ? pastLabels[lang]
        : definition[lang];
      textPath.textContent = text;
      title.textContent = `MIRoKIT — ${text}`;
      logo.setAttribute("aria-label", `MIRoKIT — ${text}`);
      fitText(lang === "en" ? 82 : 74);
    }

    return update;
  }

  function initializeLogos() {
    if (document.getElementById("mirokit-section-logo-symbol")) return;
    buildSharedArtwork();

    const logoUpdates = Array.from(document.querySelectorAll(".section-logo[data-logo-key]"))
      .map(makeLogo)
      .filter(Boolean);

    document.addEventListener("mirokit:languagechange", (event) => {
      logoUpdates.forEach((update) => update(event.detail?.lang));
    });
    document.addEventListener("mirokit:projectviewchange", (event) => {
      projectView = event.detail?.viewKey === "pas_projects" ? "pas_projects" : "current_projects";
      logoUpdates.forEach((update) => update());
    });

    projectView = document.querySelector(".projects-switch-btn.is-active")?.dataset.linkKey === "pas_projects"
      ? "pas_projects"
      : "current_projects";
    logoUpdates.forEach((update) => update());
  }

  initializeLogos();
}
