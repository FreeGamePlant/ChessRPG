const panels = {
  main: document.querySelector("#main-menu"),
  start: document.querySelector("#start-panel"),
  settings: document.querySelector("#settings-panel"),
};

const status = document.querySelector("#screen-status");

function showPanel(name) {
  for (const [panelName, panel] of Object.entries(panels)) {
    panel.hidden = panelName !== name;
  }

  const activePanel = panels[name];
  activePanel?.querySelector("button")?.focus();

  if (name === "start") {
    status.textContent = "A aventura ainda está em desenvolvimento.";
  } else if (name === "settings") {
    status.textContent = "As configurações serão adicionadas posteriormente.";
  } else {
    status.textContent = "Menu principal.";
  }
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  switch (button.dataset.action) {
    case "start":
      showPanel("start");
      break;
    case "settings":
      showPanel("settings");
      break;
    case "back":
      showPanel("main");
      break;
    default:
      break;
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (panels.main.hidden) showPanel("main");
});
