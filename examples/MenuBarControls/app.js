const bridge = window.HTMLtoApp || null;
const menuBar = bridge && bridge.menuBar ? bridge.menuBar : null;
const dockButtons = document.querySelectorAll("[data-dock-visible]");
const canControlDock = !bridge?.isPreview && typeof bridge?.dock?.setVisible === "function";

const state = {
  iconVisible: false,
  useImageIcon: true,
  showIconTitle: true,
  imagePosition: "left",
  templateImage: false,
  backgroundMode: true,
  quietMode: false,
  autoSync: true,
  selectedMode: "Work",
  badge: "3",
  menuBuildCount: 0,
  statusClickCount: 0,
  itemClickCount: 0,
  lastMenuGenerated: "Never",
  lastDomEvent: "None",
  logEntries: []
};

const els = {
  bridgeStatus: document.getElementById("bridgeStatus"),
  iconTitle: document.getElementById("iconTitle"),
  iconTooltip: document.getElementById("iconTooltip"),
  imagePosition: document.getElementById("imagePosition"),
  useImageIcon: document.getElementById("useImageIcon"),
  showIconTitle: document.getElementById("showIconTitle"),
  templateImage: document.getElementById("templateImage"),
  backgroundMode: document.getElementById("backgroundMode"),
  quietMode: document.getElementById("quietMode"),
  badgeValue: document.getElementById("badgeValue"),
  incrementBadge: document.getElementById("incrementBadge"),
  windowTitle: document.getElementById("windowTitle"),
  menuBuildCount: document.getElementById("menuBuildCount"),
  statusClickCount: document.getElementById("statusClickCount"),
  itemClickCount: document.getElementById("itemClickCount"),
  badgePreview: document.getElementById("badgePreview"),
  modePreview: document.getElementById("modePreview"),
  iconLayoutPreview: document.getElementById("iconLayoutPreview"),
  quietPreview: document.getElementById("quietPreview"),
  syncPreview: document.getElementById("syncPreview"),
  lastMenuPreview: document.getElementById("lastMenuPreview"),
  domEventPreview: document.getElementById("domEventPreview"),
  log: document.getElementById("log")
};

function bridgeReady() {
  return Boolean(
    menuBar && typeof menuBar.setIcon === "function" && typeof menuBar.setMenu === "function"
  );
}

function nowLabel() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
}

function log(message, payload, warning) {
  state.logEntries.unshift({
    time: nowLabel(),
    message,
    payload: payload || null,
    warning: Boolean(warning)
  });
  state.logEntries = state.logEntries.slice(0, 36);
  render();
}

function runNative(label, fn) {
  if (!bridgeReady()) {
    log(
      label +
        " is unavailable here. Choose Export App in HTML to App and open the exported app bundle to use the native menu bar controls.",
      null,
      true
    );
    return false;
  }

  try {
    fn();
    return true;
  } catch (error) {
    log(label + " failed.", { message: error.message || String(error) }, true);
    return false;
  }
}

function createGeneratedIcon(templateSafe) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, 64, 64);

  if (templateSafe) {
    ctx.fillStyle = "#000000";
    ctx.font = "800 38px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("H", 32, 34);
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(18, 18);
    ctx.lineTo(32, 8);
    ctx.lineTo(46, 18);
    ctx.stroke();
    return canvas.toDataURL("image/png");
  }

  ctx.fillStyle = "#0f8b8d";
  ctx.beginPath();
  roundedRect(ctx, 10, 8, 44, 48, 12);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 24px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("HTA", 32, 33);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(48, 16, 7, 0, Math.PI * 2);
  ctx.stroke();

  return canvas.toDataURL("image/png");
}

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function readControls() {
  state.useImageIcon = els.useImageIcon.checked;
  state.showIconTitle = els.showIconTitle.checked;
  state.imagePosition = els.imagePosition.value === "right" ? "right" : "left";
  state.templateImage = els.templateImage.checked;
  state.backgroundMode = els.backgroundMode.checked;
  state.quietMode = els.quietMode.checked;
  state.badge = els.badgeValue.value.trim();
}

function setMenuBarBadge(value) {
  state.badge = value;
  els.badgeValue.value = value;
  const changed = runNative("Set menu bar badge", () => {
    if (value) {
      menuBar.setBadge(value);
    } else {
      menuBar.clearBadge();
    }
  });
  render();
  return changed;
}

function incrementBadge() {
  readControls();
  if (!state.useImageIcon) {
    log(
      "Image badge increment skipped. Enable the generated image icon to display menu bar badges.",
      null,
      true
    );
    return;
  }

  const next = String((parseInt(state.badge, 10) || 0) + 1);
  const changed = setMenuBarBadge(next);
  log(changed ? "Menu bar badge incremented." : "Badge value changed in the page only.", {
    badge: next
  });
}

function clearMenuBarBadge() {
  const changed = setMenuBarBadge("");
  log(changed ? "Menu bar badge cleared." : "Badge value cleared in the page only.");
}

function setNativeWindowTitle() {
  const title = els.windowTitle.value.trim() || "Menu Bar Controls";
  const changed = runNative("Set native window title", () => {
    if (typeof bridge.setWindowTitle !== "function") {
      throw new Error("window.HTMLtoApp.setWindowTitle is not available");
    }
    bridge.setWindowTitle(title);
  });
  if (changed) {
    log("Native window title requested.", { title });
  }
}

function applyIcon() {
  readControls();
  const title = els.iconTitle.value.trim() || "HTML to App";
  const options = {
    visible: true,
    title: state.useImageIcon && !state.showIconTitle ? "" : title,
    tooltip: els.iconTooltip.value.trim() || "Menu Bar Controls",
    imageVisible: state.useImageIcon,
    imagePosition: state.imagePosition,
    template: state.templateImage,
    closeToMenuBarOnWindowClose: state.backgroundMode
  };

  if (state.useImageIcon) {
    options.image = createGeneratedIcon(state.templateImage);
  }

  const changed = runNative("Create or update menu bar icon", () => {
    menuBar.setIcon(options);
    if (typeof menuBar.setCloseToMenuBarOnWindowClose === "function") {
      menuBar.setCloseToMenuBarOnWindowClose(state.backgroundMode);
    }
  });

  state.iconVisible = changed;
  if (changed) {
    log("Menu bar icon configured.", {
      title: options.title || "(image only)",
      imageVisible: options.imageVisible,
      imagePosition: options.imagePosition,
      tooltip: options.tooltip,
      rendering: state.templateImage ? "template requested" : "regular",
      closeToMenuBarOnWindowClose: options.closeToMenuBarOnWindowClose
    });
  }
}

function hideIcon() {
  const changed = runNative("Hide menu bar icon", () => menuBar.hideIcon());
  if (changed) {
    state.iconVisible = false;
    log("Menu bar icon hidden.");
  }
}

// Build a fresh menu from current state. The timestamp and checkmarks then match this particular popup.
function buildMenuItems() {
  state.menuBuildCount += 1;
  state.lastMenuGenerated = nowLabel();
  render();

  return [
    { id: "generated-at", title: "Generated " + state.lastMenuGenerated, enabled: false },
    { id: "show-window", title: "Show Window" },
    { id: "hide-window", title: "Hide Window" },
    { id: "set-title", title: "Apply Window Title" },
    { type: "separator" },
    { id: "quiet-mode", title: "Quiet Mode", checked: state.quietMode, toggle: true },
    { id: "auto-sync", title: "Auto Sync", checked: state.autoSync, toggle: true },
    {
      title: "Modes",
      submenu: [
        {
          id: "mode-work",
          title: "Work",
          checked: state.selectedMode === "Work",
          toggle: true
        },
        {
          id: "mode-break",
          title: "Break",
          checked: state.selectedMode === "Break",
          toggle: true
        },
        {
          title: "More Modes",
          submenu: [
            {
              id: "mode-deep-focus",
              title: "Deep Focus",
              checked: state.selectedMode === "Deep Focus",
              toggle: true
            },
            {
              id: "mode-review",
              title: "Review",
              checked: state.selectedMode === "Review",
              toggle: true
            },
            {
              title: "Nested Actions",
              items: [
                {
                  id: "increment-badge",
                  title: "Increment Image Badge",
                  enabled: state.useImageIcon
                },
                { id: "clear-badge", title: "Clear Badge" },
                { id: "disable-example", title: "Disabled Item", enabled: false }
              ]
            }
          ]
        }
      ]
    },
    {
      title: "Live Counters",
      items: [
        { id: "menu-count", title: "Menu rebuilds: " + state.menuBuildCount, enabled: false },
        {
          id: "status-count",
          title: "Status clicks: " + state.statusClickCount,
          enabled: false
        },
        { id: "item-count", title: "Item clicks: " + state.itemClickCount, enabled: false }
      ]
    },
    { type: "separator" },
    { id: "quit", title: "Quit" }
  ];
}

// Pass the function itself, not its result. The bridge calls it when the user opens the menu.
function installMenuProvider() {
  const changed = runNative("Install dynamic menu provider", () => {
    menuBar.setMenu(buildMenuItems);
  });
  if (changed) {
    log(
      "Dynamic menu provider installed. The native app will ask JavaScript for fresh menu items on each popup."
    );
  }
}

function handleStatusClick(event) {
  state.statusClickCount += 1;
  log("Status item click callback delivered.", event);
}

// Match a stable item ID instead of the displayed title so changing a label does not break the action.
function handleMenuItemClick(event) {
  state.itemClickCount += 1;

  if (event.id === "show-window" && typeof bridge.showWindow === "function") {
    bridge.showWindow();
  } else if (event.id === "hide-window" && typeof bridge.hideWindow === "function") {
    bridge.hideWindow();
  } else if (event.id === "set-title") {
    setNativeWindowTitle();
  } else if (event.id === "quiet-mode") {
    state.quietMode = Boolean(event.checked);
    els.quietMode.checked = state.quietMode;
  } else if (event.id === "auto-sync") {
    state.autoSync = Boolean(event.checked);
  } else if (event.id && event.id.indexOf("mode-") === 0 && event.checked) {
    state.selectedMode = event.title;
  } else if (event.id === "increment-badge") {
    incrementBadge();
  } else if (event.id === "clear-badge") {
    clearMenuBarBadge();
  } else if (event.id === "quit" && typeof bridge.quit === "function") {
    bridge.quit();
  }

  log("Menu item click callback delivered.", event);
}

function registerCallbacks() {
  if (canControlDock && typeof bridge.dock.onClick === "function") {
    bridge.dock.onClick(({detail}) => log("Dock reopen received.", {hadVisibleWindows: detail.hadVisibleWindows}));
  }
  if (!bridgeReady()) {
    log(
      "Open this file in HTML to App preview or in an exported app to use the native menu bar bridge.",
      null,
      true
    );
    return;
  }

  if (typeof menuBar.onClick === "function") menuBar.onClick(handleStatusClick);
  if (typeof menuBar.onItemClick === "function") menuBar.onItemClick(handleMenuItemClick);

  window.addEventListener("htmltoapp-menubar-click", (event) => {
    state.lastDomEvent = "status item";
    render();
  });

  window.addEventListener("htmltoapp-menubar-item-click", (event) => {
    const detail = event.detail || {};
    state.lastDomEvent = detail.id ? "item: " + detail.id : "menu item";
    render();
  });

  log("Menu bar click callbacks registered.");
}

function render() {
  els.bridgeStatus.textContent = bridgeReady()
    ? bridge.isPreview
      ? "Workspace preview"
      : "Native bridge available"
    : "Export to use native controls";
  els.bridgeStatus.classList.toggle("ready", bridgeReady());
  els.bridgeStatus.classList.toggle("warning", !bridgeReady());

  els.menuBuildCount.textContent = String(state.menuBuildCount);
  els.statusClickCount.textContent = String(state.statusClickCount);
  els.itemClickCount.textContent = String(state.itemClickCount);
  els.badgePreview.textContent = state.badge || "Clear";
  els.modePreview.textContent = state.selectedMode;
  els.iconLayoutPreview.textContent = state.useImageIcon
    ? "Image " + state.imagePosition + (state.showIconTitle ? " + title" : " only")
    : "Text only";
  els.quietPreview.textContent = state.quietMode ? "On" : "Off";
  els.syncPreview.textContent = state.autoSync ? "On" : "Off";
  els.lastMenuPreview.textContent = state.lastMenuGenerated;
  els.domEventPreview.textContent = state.lastDomEvent;
  document.getElementById("runtimeHint").textContent = !bridgeReady()
    ? "The native menu bar API is unavailable in this environment. Choose Export App in HTML to App, then open the exported app bundle. You can still explore the controls here."
    : bridge.isPreview
      ? "Menu bar icons, menus, and window controls work in this workspace preview. Choose Export App to test standalone launch, Dock visibility, and background behavior."
      : "These controls operate this exported app's menu bar item and window. Use the menu bar item to show the window again after hiding it.";
  [
    "applyIcon",
    "hideIcon",
    "installMenu",
    "setBadge",
    "incrementBadge",
    "clearBadge",
    "setTitle",
    "showWindow",
    "hideWindow",
    "backgroundMode"
  ].forEach((id) => {
    document.getElementById(id).disabled = !bridgeReady();
  });
  els.incrementBadge.disabled = !bridgeReady() || !state.useImageIcon;

  els.log.innerHTML = state.logEntries
    .map((entry) => {
      const payload = entry.payload
        ? "<code>" + escapeHTML(JSON.stringify(entry.payload, null, 2)) + "<\/code>"
        : "";
      return (
        '<div class="log-entry' +
        (entry.warning ? " warning" : "") +
        '"><time>' +
        escapeHTML(entry.time) +
        "<\/time>" +
        escapeHTML(entry.message) +
        payload +
        "<\/div>"
      );
    })
    .join("");
}

function escapeHTML(value) {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[char]
  );
}

document.getElementById("applyIcon").addEventListener("click", applyIcon);
document.getElementById("hideIcon").addEventListener("click", hideIcon);
if (canControlDock) {
  document.getElementById("dockVisibilityHint").textContent =
    "Choose Show Dock icon, then click the icon in the Dock to see a reopen event in the log. Hiding the icon again leaves this window open.";
  for (const button of dockButtons) {
    button.disabled = false;
    button.addEventListener("click", async () => {
      dockButtons.forEach(control => { control.disabled = true; });
      const visible = button.dataset.dockVisible === "true";
      try {
        await bridge.dock.setVisible(visible);
        log(visible ? "Dock icon shown." : "Dock icon hidden.");
      } catch (error) {
        log("Dock visibility could not be changed.", {message: String(error)}, true);
      } finally {
        dockButtons.forEach(control => { control.disabled = false; });
      }
    });
  }
}
document.getElementById("installMenu").addEventListener("click", installMenuProvider);
document.getElementById("setBadge").addEventListener("click", () => {
  readControls();
  const changed = setMenuBarBadge(state.badge);
  const visibleNote = state.useImageIcon
    ? "Menu bar badge set."
    : "Badge stored, but text-only menu bar items do not display it.";
  log(changed ? visibleNote : "Badge value changed in the page only.", {
    badge: state.badge,
    imageVisible: state.useImageIcon
  });
});
document.getElementById("incrementBadge").addEventListener("click", incrementBadge);
document.getElementById("clearBadge").addEventListener("click", clearMenuBarBadge);
document.getElementById("setTitle").addEventListener("click", setNativeWindowTitle);
document.getElementById("showWindow").addEventListener("click", () => {
  const changed = runNative("Show native window", () => {
    if (typeof bridge.showWindow !== "function") {
      throw new Error("window.HTMLtoApp.showWindow is not available");
    }
    bridge.showWindow();
  });
  if (changed) {
    log("Show window requested.");
  }
});
document.getElementById("hideWindow").addEventListener("click", () => {
  const changed = runNative("Hide native window", () => {
    if (typeof bridge.hideWindow !== "function") {
      throw new Error("window.HTMLtoApp.hideWindow is not available");
    }
    bridge.hideWindow();
  });
  if (changed) {
    log("Hide window requested.");
  }
});
els.backgroundMode.addEventListener("change", () => {
  readControls();
  const changed = runNative("Update close-to-menu-bar behavior", () => {
    if (typeof menuBar.setCloseToMenuBarOnWindowClose !== "function") {
      throw new Error(
        "window.HTMLtoApp.menuBar.setCloseToMenuBarOnWindowClose is not available"
      );
    }
    menuBar.setCloseToMenuBarOnWindowClose(state.backgroundMode);
  });
  if (changed) {
    log("Close-to-menu-bar behavior updated.", { enabled: state.backgroundMode });
  }
});
els.quietMode.addEventListener("change", () => {
  state.quietMode = els.quietMode.checked;
  log(
    "Quiet mode state changed in the page. Open the menu again to see the refreshed checkmark.",
    { checked: state.quietMode }
  );
  render();
});
[els.useImageIcon, els.showIconTitle, els.imagePosition, els.templateImage].forEach(
  (control) => {
    control.addEventListener("change", () => {
      readControls();
      render();
    });
  }
);

render();
registerCallbacks();
if (bridgeReady()) {
  installMenuProvider();
  applyIcon();
  setMenuBarBadge(state.badge);
  setNativeWindowTitle();
}
