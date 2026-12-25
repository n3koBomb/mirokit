/* Document tabs follow the contacts page's keyboard and browser-history behavior. */
(() => {
  const tabs = [...document.querySelectorAll('.privacy-tabs [role="tab"]')];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute("aria-controls")));

  function activate(index) {
    tabs.forEach((tab, position) => {
      const selected = position === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[position].hidden = !selected;
    });
  }

  function select(index) {
    window.mirokitNavigate(panels[index].id, undefined, false);
  }

  document.addEventListener("mirokit:navigate", ({ detail: { target } }) => {
    const index = panels.findIndex((panel) => panel.contains(target));
    activate(index < 0 ? 0 : index);
  });

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(index));
    tab.addEventListener("keydown", (event) => {
      let next;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabs.length - 1;
      else return;
      event.preventDefault();
      select(next);
      tabs[next].focus();
    });
  });
})();
