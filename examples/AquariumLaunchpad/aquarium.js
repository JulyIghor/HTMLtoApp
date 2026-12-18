// Start here. The app list is the model, and each button in the tank represents one app.
// See swimming.js for the school and bubbles, and dock.js for the little clownfish.
(() => {
  const api = window.HTMLtoApp;
  const byId = (id) => document.getElementById(id);
  const search = byId("search");
  const tank = new AquariumTank(openFish);
  const state = { apps: [], page: 0, capacity: 12, ready: false, canOpen: false, keepOpen: false };
  const demo = !byId("browser-note").hidden;
  const demoNames = (
    "Safari Mail Calendar Notes Music Maps Photos Messages Terminal Xcode Figma Slack " +
    "Notion Spotify Chrome Firefox Pages Numbers Keynote Preview Reminders Podcasts Books Weather Clock Stocks " +
    "Home Shortcuts Dictionary Calculator"
  ).split(" ");
  let toastTimer;
  let loading = false;
  let opening = false;
  let lastRefresh = Date.now();
  try {
    state.keepOpen = localStorage.getItem("keep") === "1";
  } catch {
    /* Storage is optional. */
  }

  function toast(text) {
    const notice = byId("toast");
    notice.textContent = text;
    notice.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => notice.classList.remove("show"), 3200);
  }

  function message(title = "", text = "", retry = false) {
    byId("message-title").textContent = title;
    byId("message-detail").textContent = text;
    byId("retry").hidden = !retry;
    byId("message").hidden = !title;
  }

  function searchKey(text) {
    return text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function prepareApps(records) {
    const apps = new Map();
    for (const record of records) {
      if (!record?.id || apps.has(record.id)) continue;
      const name = String(record.name || record.id).replace(/\.app$/i, "");
      apps.set(record.id, { id: record.id, name, key: searchKey(name) });
    }
    return [...apps.values()].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
  }

  function matches() {
    const term = searchKey(search.value.trim());
    if (!term) return state.apps;
    // Search the entire list before paging. Names beginning with the term rank first.
    return state.apps
      .filter((app) => app.key.includes(term))
      .sort((a, b) => Number(b.key.startsWith(term)) - Number(a.key.startsWith(term)));
  }

  // Read only icons on the visible page, with at most three native requests in flight.
  // Keep the letter until its real icon arrives, and reuse artwork when paging back.
  const icons = new Map(),
    inFlight = new Set();
  let queue = [];
  function requestIcons(page) {
    if (demo || typeof api?.apps?.icon !== "function") return;
    queue = page.filter((app) => !icons.has(app.id) && !inFlight.has(app.id));
    for (const app of page) tank.showIcon(app.id, icons.get(app.id));
    drainQueue();
  }
  async function readIcon(app) {
    inFlight.add(app.id);
    try {
      const url = await api.apps.icon(app.id);
      icons.set(app.id, url);
      tank.showIcon(app.id, url);
    } catch {
      /* Leave the initial in place. Try again the next time the page is shown. */
    } finally {
      inFlight.delete(app.id);
      drainQueue();
    }
  }
  function drainQueue() {
    while (inFlight.size < 3 && queue.length) readIcon(queue.shift());
  }

  function render(direction = 1) {
    if (!state.ready) return; // Resizing must not clear loading or permission guidance.
    const list = matches();
    const pages = Math.max(1, Math.ceil(list.length / state.capacity));
    state.page = clamp(state.page, 0, pages - 1);
    const start = state.page * state.capacity;
    const page = list.slice(start, start + state.capacity);
    tank.showApps(page, direction);
    requestIcons(page);
    byId("prev").disabled = state.page === 0;
    byId("next").disabled = state.page === pages - 1;
    const dots = byId("dots");
    dots.replaceChildren();
    if (pages > 1 && pages <= 9) {
      for (let i = 0; i < pages; i++) {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = i === state.page ? "dot on" : "dot";
        dot.setAttribute("aria-label", "Page " + (i + 1));
        if (i === state.page) dot.setAttribute("aria-current", "page");
        dot.onclick = () => goToPage(i);
        dots.append(dot);
      }
    }
    byId("info").textContent = list.length
      ? `${state.page + 1} / ${pages} · ${list.length} app${list.length === 1 ? "" : "s"}`
      : "";
    search.placeholder = state.apps.length ? `Search ${state.apps.length} apps` : "Search apps";
    if (!state.apps.length) message("No apps found", "No installed apps were reported.", true);
    else if (!list.length)
      message("No fish found", `Nothing matches "${search.value.trim()}". Try another name.`);
    else message();
  }

  function goToPage(index) {
    if (!state.ready) return;
    const page = clamp(index, 0, Math.max(0, Math.ceil(matches().length / state.capacity) - 1));
    if (state.page === page) return;
    const direction = page > state.page ? 1 : -1;
    state.page = page;
    render(direction);
  }

  async function loadApps(quiet = false) {
    if (loading) return;
    loading = true;
    byId("retry").disabled = true;
    if (!quiet) message("Waking up the fish...", "Looking for your apps.");
    try {
      if (demo) {
        state.apps = prepareApps(demoNames.map((name, index) => ({ id: "demo." + index, name })));
      } else {
        const apps = api.apps;
        if (typeof apps?.list !== "function")
          throw new Error("This version of HTML to App does not support listing apps.");
        const permission = await apps.permissions?.();
        state.canOpen = permission?.open !== false && typeof apps.open === "function";
        if (permission?.list === false)
          throw new Error("Enable List Installed Apps in the project permissions and run it again.");
        state.apps = prepareApps(await apps.list());
      }
      state.ready = true;
      render();
    } catch (error) {
      if (!quiet || !state.ready) {
        state.ready = false;
        message(
          "Could not list your apps",
          error.message || "Check the List Installed Apps permission.",
          true,
        );
      }
    } finally {
      loading = false;
      byId("retry").disabled = false;
    }
  }

  async function openFish(fish) {
    if (opening || fish.leaving) return;
    if (demo)
      return toast("Demo fish cannot open apps. Open this project in HTML to App to launch yours.");
    if (!state.canOpen)
      return toast("Enable Open Installed Apps in the project permissions to launch an app.");
    opening = true;
    fish.button.classList.add("go");
    try {
      // Use the ID returned by the bridge. On Android this is a session token.
      if (await api.apps.open(fish.app.id)) {
        tank.water.burst(fish);
        if (!state.keepOpen) setTimeout(() => api.hideWindow?.(), 260);
      }
    } catch (error) {
      toast(error.message || "Could not open " + fish.app.name + ".");
    } finally {
      opening = false;
      fish.button.classList.remove("go");
    }
  }

  function resize() {
    const first = state.page * state.capacity;
    state.capacity = tank.resize();
    state.page = Math.floor(first / state.capacity);
    render();
  }

  function updatePin() {
    byId("pin").classList.toggle("on", state.keepOpen);
    byId("pin").setAttribute("aria-pressed", String(state.keepOpen));
  }
  byId("pin").onclick = () => {
    state.keepOpen = !state.keepOpen;
    try {
      localStorage.setItem("keep", state.keepOpen ? "1" : "0");
    } catch {
      /* The session setting still works. */
    }
    updatePin();
    toast(state.keepOpen ? "Aquarium stays open after launching." : "Aquarium hides after launching.");
  };
  search.oninput = () => {
    state.page = 0;
    byId("clear-search").hidden = !search.value;
    render();
  };
  byId("clear-search").onclick = () => {
    search.value = "";
    search.dispatchEvent(new Event("input"));
    search.focus();
  };
  byId("retry").onclick = () => loadApps();
  byId("prev").onclick = () => goToPage(state.page - 1);
  byId("next").onclick = () => goToPage(state.page + 1);
  byId("hide").onclick = () => api?.hideWindow?.();
  byId("quit").onclick = () => api?.quit?.();
  search.onkeydown = (event) => {
    if (event.key !== "Enter" || event.isComposing || !search.value.trim()) return;
    const first = matches()[state.page * state.capacity];
    const fish = tank.fish.find((item) => !item.leaving && item.app.id === first?.id);
    if (fish) openFish(fish);
  };
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (search.value) byId("clear-search").click();
      else api?.hideWindow?.();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) {
      if ((event.metaKey || event.ctrlKey) && ["f", "k"].includes(event.key)) {
        event.preventDefault();
        search.focus();
      }
      return;
    }
    const editing = document.activeElement === search && search.value;
    if (event.key === "PageDown" || (!editing && event.key === "ArrowRight")) goToPage(state.page + 1);
    else if (event.key === "PageUp" || (!editing && event.key === "ArrowLeft")) goToPage(state.page - 1);
    else if (
      document.activeElement !== search &&
      (event.key === "/" ||
        (event.key.length === 1 && !/\s/.test(event.key) && document.activeElement.tagName !== "BUTTON"))
    )
      search.focus();
  });
  let scrollDistance = 0,
    lastTurn = 0;
  window.addEventListener(
    "wheel",
    (event) => {
      if (Math.abs(event.deltaX) < Math.abs(event.deltaY) || Date.now() - lastTurn < 600) return;
      scrollDistance += event.deltaX;
      if (Math.abs(scrollDistance) > 40) {
        goToPage(state.page + Math.sign(scrollDistance));
        scrollDistance = 0;
        lastTurn = Date.now();
      }
    },
    { passive: true },
  );

  async function centerOnDisplay() {
    const win = api?.window;
    if (!win?.getDisplays) return;
    const [state, displays] = await Promise.all([win.getState(), win.getDisplays()]);
    if (state.userRestored) return; // Respect a window the user already positioned.
    const display =
      displays.find((item) => item.id === state.displayId) ||
      displays.find((item) => item.primary) ||
      displays[0];
    if (!display) return;
    const area = display.visibleBounds;
    const width = Math.round(Math.min(area.width - 24, clamp(area.width * 0.8, 640, 1360)));
    const height = Math.round(Math.min(area.height - 24, clamp(area.height * 0.8, 460, 860)));
    await win.setBounds({
      x: Math.round(area.x + (area.width - width) / 2),
      y: Math.round(area.y + (area.height - height) / 2),
      width,
      height,
    });
  }
  function reopen() {
    api?.showWindow?.();
    centerOnDisplay().catch(console.warn);
    search.focus();
    if (Date.now() - lastRefresh > 30000) {
      lastRefresh = Date.now();
      loadApps(true);
    }
  }
  window.addEventListener("htmltoapp-displayschange", () => centerOnDisplay().catch(console.warn));
  if (typeof api?.dock?.onClick === "function") api.dock.onClick(reopen);
  else window.addEventListener("htmltoapp-dockclick", reopen);

  async function start() {
    document.documentElement.classList.toggle("web", demo);
    byId("pin").hidden = typeof api?.hideWindow !== "function";
    byId("hide").hidden = typeof api?.hideWindow !== "function";
    byId("quit").hidden = typeof api?.quit !== "function";
    updatePin();
    const release = api?.window?.deferInitialPresentation?.();
    try {
      await api?.window?.configure?.({ titleBar: "borderless", transparent: true, level: "floating" });
      await centerOnDisplay();
    } catch (error) {
      console.warn(error);
    } finally {
      release?.();
    }
    resize();
    // Paging can change the footer height. Apply the new layout on the next frame,
    // after WebKit has finished delivering this batch of size changes.
    let pendingLayout = 0;
    const observer = new ResizeObserver(() => {
      if (!pendingLayout) pendingLayout = requestAnimationFrame(() => {
        pendingLayout = 0;
        resize();
      });
    });
    observer.observe(byId("pond"));
    tank.start();
    window.addEventListener(
      "pagehide",
      () => {
        observer.disconnect();
        cancelAnimationFrame(pendingLayout);
        tank.stop();
      },
      { once: true },
    );
    animateAquariumDock(api?.dock);
    if (api?.android && typeof api.apps?.list === "function") {
      // Android requires a tap to request a list of user-selected apps.
      byId("retry").textContent = "Choose apps";
      message("Choose your fish", "Only the apps you select will appear here.", true);
      return;
    }
    await loadApps();
    search.focus();
  }
  start();
})();
