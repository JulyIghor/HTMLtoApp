(function () {
  "use strict";

  const $ = function (id) {
    return document.getElementById(id);
  };
  const hasBridge = function () {
    return !!window.HTMLtoApp;
  };
  const isPreview = function () {
    return hasBridge() && window.HTMLtoApp.isPreview === true;
  };
  let notificationPending = false;
  let notificationError = "";
  let selectedItem = null;
  let menuChecked = false;
  let finderOpenAlertShown = false;
  let nativeMenuBarVisible = false;

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[char];
    });
  }

  function log(message, data) {
    const text =
      "[" +
      new Date().toLocaleTimeString() +
      "] " +
      message +
      (data === undefined ? "" : "\n" + stringify(data));
    $("log").textContent = text + "\n\n" + $("log").textContent;
  }

  function stringify(value) {
    try {
      return JSON.stringify(value, null, 2);
    } catch (error) {
      return String(value);
    }
  }

  function badge(text, mode) {
    return '<span class="badge ' + (mode || "") + '">' + escapeHtml(text) + "</span>";
  }

  function runtime() {
    return hasBridge() && window.HTMLtoApp.runtime
      ? normalizeRuntime(window.HTMLtoApp.runtime)
      : {};
  }

  // Read the active export settings. A bridge can be present without granting the project write access.
  function normalizeRuntime(rt) {
    return {
      raw: rt || {},
      enabled: rt && rt.enabled,
      role: rt && rt.role,
      allowFiles: rt && rt.allowFiles,
      allowFolders: rt && rt.allowFolders,
      canWriteBack: rt && rt.canWriteBack
    };
  }

  function itemList() {
    return hasBridge() && Array.isArray(window.HTMLtoApp.launchItems)
      ? window.HTMLtoApp.launchItems
      : [];
  }

  function itemReference(item) {
    if (!item) {
      return null;
    }
    return item.id || item.identifier || item.path || item;
  }

  function requireBridge(feature) {
    if (hasBridge()) {
      return true;
    }
    log(
      feature +
        " requires the exported HTML to App app bundle. A browser cannot run this feature."
    );
    return false;
  }

  function render() {
    if (hasBridge()) {
      $("browserOnly").classList.add("hidden");
      $("appOnly").classList.remove("hidden");
    } else {
      $("browserOnly").classList.remove("hidden");
      $("appOnly").classList.add("hidden");
      return;
    }

    const rt = runtime();
    $("workflowTitle").textContent = isPreview()
      ? "Workspace preview"
      : "Try the exported app";
    $("workflowIntro").textContent = isPreview()
      ? "Menu bar controls, window titles, and the file bridge can be tried here. Notifications and Dock badges are reserved for the exported app and do not request permissions for HTML to App."
      : "This page is running in an exported app bundle. Follow these steps to try its native features.";
    $("previewSteps").classList.toggle("hidden", !isPreview());
    $("exportSteps").classList.toggle("hidden", isPreview());
    $("finderHint").textContent = isPreview()
      ? "Drop a disposable file or folder into this preview to try reading it. Finder Open With registration is available after you choose Export App and open the exported app bundle."
      : "Open a file from Finder with the exported app bundle, or drop a file or folder into this window.";
    $("finderSteps").classList.toggle("hidden", isPreview());
    const rows = [
      ["Environment", isPreview() ? "Workspace preview" : "Exported app"],
      ["Bridge available", "Yes"],
      ["Open With enabled", valueOrUnknown(rt.enabled)],
      ["Open With role", valueOrUnknown(rt.role)],
      ["Files allowed", valueOrUnknown(rt.allowFiles)],
      ["Folders allowed", valueOrUnknown(rt.allowFolders)],
      ["Write-back available", valueOrUnknown(rt.canWriteBack)]
    ];

    $("runtimePanel").innerHTML = rows
      .map(function (row) {
        return (
          '<div class="row"><span>' +
          escapeHtml(row[0]) +
          "</span><span>" +
          escapeHtml(row[1]) +
          "</span></div>"
        );
      })
      .join("");

    $("bridgeStatus").innerHTML = badge("Available", "good");
    $("notificationStatus").innerHTML = notificationAvailabilityMessage()
      ? badge("Available after export", "warn")
      : badge(
          Notification.permission,
          Notification.permission === "granted" ? "good" : "warn"
        );
    updateNotificationGatedControls();
    updateMenuBarGatedControls();
    $("bridgeObject").textContent = stringify({
      runtime: rt.raw || rt,
      launchItems: itemList(),
      availableTopLevelMethods: Object.keys(window.HTMLtoApp || {}).sort(),
      availableFileMethods:
        window.HTMLtoApp && window.HTMLtoApp.fs
          ? Object.keys(window.HTMLtoApp.fs).sort()
          : [],
      availableMenuBarMethods:
        window.HTMLtoApp && window.HTMLtoApp.menuBar
          ? Object.keys(window.HTMLtoApp.menuBar).sort()
          : []
    });

    renderItems();
  }

  function valueOrUnknown(value) {
    return value === undefined || value === null || value === "" ? "Unknown" : value;
  }

  function notificationPermissionGranted() {
    return !notificationAvailabilityMessage() && Notification.permission === "granted";
  }

  function notificationAvailabilityMessage() {
    if (isPreview())
      return "Notifications and Dock badges are available after export. Choose Export App, open the exported app bundle, then request notification permission there. This preview does not request permission or change HTML to App's Dock badge.";
    if (
      !hasBridge() ||
      typeof window.Notification !== "function" ||
      typeof Notification.requestPermission !== "function"
    )
      return "The notification API is not available here. Choose Export App in HTML to App and open the exported app bundle to request notification permission.";
    return "";
  }

  function updateNotificationGatedControls() {
    const granted = notificationPermissionGranted();
    const unavailable = notificationAvailabilityMessage();
    const gatedButtonIds = ["showNotification", "badge1", "badgeText", "clearBadge"];
    gatedButtonIds.forEach(function (id) {
      const button = $(id);
      if (!button) {
        return;
      }
      button.disabled = !granted;
    });

    const requestButton = $("requestNotification");
    if (requestButton) {
      if (granted) {
        requestButton.disabled = true;
        requestButton.textContent = "Notification permission granted";
        requestButton.classList.remove("primary");
      } else {
        requestButton.disabled =
          !!unavailable || notificationPending || Notification.permission === "denied";
        requestButton.textContent = unavailable
          ? "Available after export"
          : notificationPending
            ? "Waiting for permission"
            : "Request notification permission";
        requestButton.classList.add("primary");
      }
    }

    const hint = $("permissionHint");
    if (hint) {
      hint.style.display = granted && !notificationError ? "none" : "";
      if (unavailable || notificationError) {
        hint.textContent = unavailable || notificationError;
      } else if (Notification.permission === "denied") {
        hint.textContent =
          "Notification permission was denied. Allow notifications for the exported app in macOS System Settings > Notifications, then return here.";
      } else {
        hint.textContent =
          "Notification permission is required before notification and Dock badge actions are enabled.";
      }
    }
  }

  function updateMenuBarGatedControls() {
    const menuBar = window.HTMLtoApp && window.HTMLtoApp.menuBar;
    const available = menuBar && typeof menuBar.setIcon === "function";
    $("menuBarHint").textContent = available
      ? "Create a native menu bar item to try menus and window controls here. Choose Export App to test standalone launch and background behavior."
      : "The native menu bar API is unavailable here. Choose Export App in HTML to App and open the exported app bundle to try native menus and window controls.";
    const gatedButtonIds = [
      "setMenuBarBadge",
      "clearMenuBarBadge",
      "hideWindow",
      "showWindow",
      "hideWindow2",
      "showWindow2",
      "destroyMenuBar"
    ];
    gatedButtonIds.forEach(function (id) {
      const button = $(id);
      if (button) {
        button.disabled = !available || !nativeMenuBarVisible;
      }
    });

    const createButton = $("createMenuBar");
    if (createButton) {
      createButton.disabled = !available || nativeMenuBarVisible;
      createButton.classList.toggle("primary", !nativeMenuBarVisible);
    }
  }

  function showFinderOpenAlertIfNeeded(items) {
    if (isPreview() || finderOpenAlertShown || !items.length) {
      return;
    }

    finderOpenAlertShown = true;
    window.alert(
      "Finder Open With passthrough received.\n\n" +
        "This HTML file was opened through the exported macOS app bundle and delivered into JavaScript through the HTML to App native bridge.\n\n" +
        "A regular browser or web clip cannot receive Finder Open With files this way."
    );
  }

  // Native launch items describe files or folders the user opened. Keep their IDs for later file calls.
  function renderItems() {
    const items = itemList();
    $("launchItemCount").textContent = String(items.length);
    showFinderOpenAlertIfNeeded(items);

    if (!items.length) {
      $("itemsBody").innerHTML =
        '<tr><td colspan="4" class="muted">Drop a file or folder into this window to try the file bridge. Use Export App to test Finder Open With.</td></tr>';
      selectedItem = null;
      return;
    }

    const body = $("itemsBody");
    const focused = body.contains(document.activeElement) ? document.activeElement.value : null;
    selectedItem = items.find(item => itemReference(item) === itemReference(selectedItem)) || items[0];
    const rows = items.map(function (item, index) {
      const row = document.createElement("tr");
      row.className = "file-row";
      const button = document.createElement("button");
      button.type = "button";
      button.value = item.itemId || item.id || item.identifier || item.path || String(index);
      button.textContent = item.name || item.displayName || item.path || "Item " + (index + 1);
      button.setAttribute("aria-pressed", String(item === selectedItem));
      row.insertCell().append(button);
      row.insertCell().textContent = item.kind || item.type || "Unknown";
      const ref = document.createElement("code");
      ref.textContent = item.id || item.identifier || item.path || "";
      row.insertCell().append(ref);
      row.insertCell().textContent = item.writable === undefined ? "Unknown" : String(item.writable);
      // A pointer can select anywhere on the row. Return and Space activate the
      // filename button and keep keyboard focus there for the next action.
      row.addEventListener("click", function () {
        selectedItem = item;
        for (const choice of body.querySelectorAll("button"))
          choice.setAttribute("aria-pressed", String(choice === button));
        log("Selected Finder-opened item", selectedItem);
      });
      return row;
    });
    body.replaceChildren(...rows);
    if (focused != null)
      Array.from(body.querySelectorAll("button")).find(button => button.value === focused)?.focus({ preventScroll: true });
  }

  function requireNotificationPermission(feature) {
    const unavailable = notificationAvailabilityMessage();
    if (unavailable) {
      log(unavailable);
      updateNotificationGatedControls();
      return false;
    }
    if (Notification.permission !== "granted") {
      log(
        feature +
          ' requires native notification permission. Press "Request notification permission" first.'
      );
      return false;
    }
    return true;
  }

  function setDockBadge(value) {
    if (!requireBridge("Dock badge")) {
      return;
    }
    if (!requireNotificationPermission("Dock badge")) {
      return;
    }
    if (typeof window.HTMLtoApp.setBadge === "function") {
      window.HTMLtoApp.setBadge(String(value));
      log("Dock badge set from JavaScript", value);
    } else {
      log("Dock badge API is unavailable in this runtime.");
    }
  }

  function clearDockBadge() {
    if (!requireBridge("Dock badge")) {
      return;
    }
    if (!requireNotificationPermission("Dock badge")) {
      return;
    }
    if (typeof window.HTMLtoApp.clearBadge === "function") {
      window.HTMLtoApp.clearBadge();
      log("Dock badge cleared from JavaScript");
    } else if (typeof window.HTMLtoApp.setBadge === "function") {
      window.HTMLtoApp.setBadge("");
      log("Dock badge cleared with empty value");
    } else {
      log("Dock badge clear API is unavailable.");
    }
  }

  function makeIcon() {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(32, 32, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "destination-out";
    ctx.font = "bold 24px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("JS", 32, 34);
    return canvas.toDataURL("image/png");
  }

  async function maybePromise(value) {
    if (value && typeof value.then === "function") {
      return await value;
    }
    return value;
  }

  // Menu descriptors are plain JavaScript. The bridge presents the actual menu in the macOS menu bar.
  async function createMenuBar() {
    if (!requireBridge("Menu bar")) {
      return;
    }
    const menuBar = window.HTMLtoApp.menuBar;
    if (!menuBar) {
      log("Menu bar bridge is unavailable.");
      return;
    }

    const items = [
      { id: "show", title: "Show Window (from JS)" },
      { id: "dockBadge", title: "Set Dock Badge from Menu" },
      { id: "clearDockBadge", title: "Clear Dock Badge" },
      { id: "toggle", title: "Toggle Checked Native Item", checked: menuChecked },
      {
        id: "submenu",
        title: "Native Submenu",
        submenu: [
          { id: "notify", title: "Show Native Notification" },
          { id: "runtime", title: "Log Runtime" }
        ]
      }
    ];

    try {
      if (typeof menuBar.setIcon === "function") {
        await maybePromise(
          menuBar.setIcon({ image: makeIcon(), template: false, title: "HTML to App Demo" })
        );
      }

      const menuBarOptions = {
        visible: true,
        closeToMenuBarOnWindowClose: true,
        defaultMenuItems: true,
        showWindowOnClick: true
      };
      if (typeof menuBar.configure === "function") {
        await maybePromise(menuBar.configure(menuBarOptions));
      }

      if (typeof menuBar.setMenu === "function") {
        await maybePromise(menuBar.setMenu(items));
      }

      nativeMenuBarVisible = true;
      updateMenuBarGatedControls();
      log(
        "Native menu bar item and menu created. Hide Window will now hide the app to the menu bar instead of asking to quit.",
        items
      );
    } catch (error) {
      log("Menu bar setup failed", error.message || String(error));
    }
  }

  async function destroyMenuBar() {
    if (!requireBridge("Menu bar")) {
      return;
    }
    if (!nativeMenuBarVisible) {
      log("Create the native menu bar item before destroying it.");
      return;
    }

    const menuBar = window.HTMLtoApp.menuBar;
    if (!menuBar) {
      log("Menu bar bridge is unavailable.");
      return;
    }

    try {
      if (typeof menuBar.hideIcon === "function") {
        await maybePromise(menuBar.hideIcon());
      } else if (typeof menuBar.configure === "function") {
        await maybePromise(menuBar.configure({ visible: false }));
      } else {
        log("Menu bar destroy API is unavailable.");
        return;
      }

      nativeMenuBarVisible = false;
      updateMenuBarGatedControls();
      log("Native menu bar item destroyed. Create it again to restart the menu bar test.");
    } catch (error) {
      log("Menu bar destroy failed", error.message || String(error));
    }
  }

  function requireMenuBarCreated(feature) {
    if (nativeMenuBarVisible) {
      return true;
    }
    log(feature + " requires creating the native menu bar item first.");
    return false;
  }

  function setMenuBarBadge() {
    if (!requireBridge("Menu bar badge")) {
      return;
    }
    if (!requireMenuBarCreated("Menu bar badge")) {
      return;
    }
    if (window.HTMLtoApp.menuBar && typeof window.HTMLtoApp.menuBar.setBadge === "function") {
      window.HTMLtoApp.menuBar.setBadge("2");
      log("Menu bar badge set from JavaScript");
    } else {
      log("Menu bar badge API is unavailable.");
    }
  }

  function clearMenuBarBadge() {
    if (!requireBridge("Menu bar badge")) {
      return;
    }
    if (!requireMenuBarCreated("Menu bar badge")) {
      return;
    }
    const menuBar = window.HTMLtoApp.menuBar;
    if (menuBar && typeof menuBar.clearBadge === "function") {
      menuBar.clearBadge();
      log("Menu bar badge cleared");
    } else if (menuBar && typeof menuBar.setBadge === "function") {
      menuBar.setBadge("");
      log("Menu bar badge cleared with empty value");
    } else {
      log("Menu bar badge clear API is unavailable.");
    }
  }

  // Track the outstanding permission request so repeated clicks cannot open competing prompts.
  async function requestNotification() {
    const unavailable = notificationAvailabilityMessage();
    if (unavailable || notificationPending) {
      if (unavailable) log(unavailable);
      updateNotificationGatedControls();
      return;
    }
    notificationPending = true;
    notificationError = "";
    updateNotificationGatedControls();
    try {
      const permission = await Notification.requestPermission();
      log("Notification permission result", permission);
    } catch (error) {
      notificationError =
        "Notification permission could not be requested. Open the exported app bundle and check its notification settings in macOS System Settings.";
      log(notificationError);
    } finally {
      notificationPending = false;
      render();
    }
  }

  function showNotification() {
    if (!requireNotificationPermission("Native notification")) {
      return;
    }
    try {
      notificationError = "";
      const notification = new Notification("HTML to App native notification", {
        body: "Triggered by JavaScript inside the generated macOS app.",
        tag: "htmltoapp-review-demo"
      });
      notification.onerror = function () {
        notificationError =
          "macOS could not display the notification. Check notification settings for the exported app.";
        updateNotificationGatedControls();
      };
      log("Native notification requested. macOS notification settings determine delivery.");
      updateNotificationGatedControls();
    } catch (error) {
      notificationError =
        "Notifications are unavailable in this runtime. Open the exported app bundle and allow notifications for that app.";
      updateNotificationGatedControls();
      log(notificationError);
    }
  }

  function showWindow() {
    if (!requireBridge("Window")) {
      return;
    }
    if (!requireMenuBarCreated("Show window")) {
      return;
    }
    if (typeof window.HTMLtoApp.showWindow === "function") {
      window.HTMLtoApp.showWindow();
      log("Show window requested");
    } else {
      log("Show window API is unavailable.");
    }
  }

  function hideWindow() {
    if (!requireBridge("Window")) {
      return;
    }
    if (!requireMenuBarCreated("Hide window")) {
      return;
    }

    if (!nativeMenuBarVisible) {
      const shouldQuit = window.confirm(
        "No native menu bar icon is visible.\n\n" +
          "If the window is hidden now, there is no menu bar icon to restore it. Quit the app instead?"
      );

      if (shouldQuit) {
        if (typeof window.HTMLtoApp.quit === "function") {
          window.HTMLtoApp.quit();
          return;
        }
        log("Quit API is unavailable.");
      } else {
        log("Hide window cancelled because no menu bar icon is visible.");
      }
      return;
    }

    if (typeof window.HTMLtoApp.hideWindow === "function") {
      window.HTMLtoApp.hideWindow();
      log("Hide window requested. The app should continue running in the native menu bar.");
    } else {
      log("Hide window API is unavailable.");
    }
  }

  function setTitle() {
    if (!requireBridge("Window title")) {
      return;
    }
    const title = $("newTitle").value;
    if (typeof window.HTMLtoApp.setWindowTitle === "function") {
      window.HTMLtoApp.setWindowTitle(title);
      log("Native window title changed", title);
    } else {
      document.title = title;
      log("Native title API unavailable. Document title changed only.", title);
    }
  }

  // Pass the selected item back to the file bridge. The native side resolves access within its scope.
  let readingFile = false;
  async function fsCall(method) {
    if (readingFile || !requireBridge("File bridge")) {
      return;
    }
    if (!window.HTMLtoApp.fs || typeof window.HTMLtoApp.fs[method] !== "function") {
      log("File bridge method is unavailable: " + method);
      window.alert("fs." + method + " is unavailable in this runtime.");
      return;
    }

    const ref = itemReference(selectedItem);
    if (!ref) {
      log("No Finder-opened item selected.");
      window.alert(
        "No item selected.\n\nClick a row in the table above to select an item first."
      );
      return;
    }

    readingFile = true;
    try {
      const action = { list: "Reading folder", stat: "Reading details for", readText: "Reading file" }[method];
      const result = await GalleryActivity.run(action + " " + (selectedItem.name || "selection") + "...",
        () => maybePromise(window.HTMLtoApp.fs[method](ref)));
      log("fs." + method + " result", result);

      let preview = stringify(result);
      if (method === "readText") {
        const text =
          typeof result === "string"
            ? result
            : String(result && result.text !== undefined ? result.text : "");
        const lines = text.split(/\r\n|\r|\n/);
        preview = lines.slice(0, 8).join("\n");
        if (lines.length > 8) {
          preview += "\n\n... (" + (lines.length - 8) + " more lines)";
        }
        preview += "\n\nFull data is visible in the log view at the bottom side.";
      }
      window.alert(
        "✅ fs." + method + " succeeded — native file bridge is working\n\n" + preview
      );
    } catch (error) {
      log("fs." + method + " failed", error.message || String(error));
      window.alert("❌ fs." + method + " failed\n\n" + (error.message || String(error)));
    } finally { readingFile = false; }
  }

  function handleMenuAction(id) {
    log("Native menu action received", id);
    if (id === "show") {
      showWindow();
    } else if (id === "dockBadge") {
      setDockBadge("7");
    } else if (id === "clearDockBadge") {
      clearDockBadge();
    } else if (id === "toggle") {
      menuChecked = !menuChecked;
      createMenuBar();
    } else if (id === "notify") {
      showNotification();
    } else if (id === "runtime") {
      log("Runtime", runtime());
    } else if (id === "quit") {
      if (typeof window.HTMLtoApp.quit === "function") {
        window.HTMLtoApp.quit();
      } else {
        log("Quit API is unavailable.");
      }
    }
  }

  // This is the map from controls to examples. Follow one handler at a time to isolate each native feature.
  function bind() {
    $("refresh").addEventListener("click", render);
    window.addEventListener("focus", render);
    $("badge1").addEventListener("click", function () {
      setDockBadge("1");
    });
    $("badgeText").addEventListener("click", function () {
      setDockBadge("JS");
    });
    $("clearBadge").addEventListener("click", clearDockBadge);
    $("requestNotification").addEventListener("click", requestNotification);
    $("showNotification").addEventListener("click", showNotification);
    $("createMenuBar").addEventListener("click", createMenuBar);
    $("destroyMenuBar").addEventListener("click", destroyMenuBar);
    $("setMenuBarBadge").addEventListener("click", setMenuBarBadge);
    $("clearMenuBarBadge").addEventListener("click", clearMenuBarBadge);
    $("hideWindow").addEventListener("click", hideWindow);
    $("showWindow").addEventListener("click", showWindow);
    $("hideWindow2").addEventListener("click", hideWindow);
    $("showWindow2").addEventListener("click", showWindow);
    $("setTitle").addEventListener("click", setTitle);
    $("readSelected").addEventListener("click", function () {
      fsCall("readText");
    });
    $("statSelected").addEventListener("click", function () {
      fsCall("stat");
    });
    $("listSelected").addEventListener("click", function () {
      fsCall("list");
    });

    window.addEventListener("htmltoapp-open", function (event) {
      log("Finder Open With event received", event.detail || event);
      finderOpenAlertShown = false;
      render();
    });

    window.addEventListener("htmltoapp-runtime", function (event) {
      if (window.HTMLtoApp) {
        window.HTMLtoApp.runtime = event.detail || window.HTMLtoApp.runtime;
      }
      log("Runtime update received", event.detail || event);
      render();
    });

    window.addEventListener("htmltoapp-menubar-item-click", function (event) {
      handleMenuAction(event.detail && event.detail.id ? event.detail.id : event.detail);
    });

    window.addEventListener("HTMLtoAppMenuBarItemClicked", function (event) {
      handleMenuAction(event.detail && event.detail.id ? event.detail.id : event.detail);
    });

    window.addEventListener("htmltoapp-menu", function (event) {
      handleMenuAction(event.detail && event.detail.id ? event.detail.id : event.detail);
    });

    if (
      window.HTMLtoApp &&
      window.HTMLtoApp.menuBar &&
      typeof window.HTMLtoApp.menuBar.onItemClick === "function"
    ) {
      window.HTMLtoApp.menuBar.onItemClick(function (detail) {
        handleMenuAction(detail && detail.id ? detail.id : detail);
      });
    }
  }

  bind();
  render();

  if (hasBridge()) {
    log("HTML to App bridge detected", runtime());
  }
})();
