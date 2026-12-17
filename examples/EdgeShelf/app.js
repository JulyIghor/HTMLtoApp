(() => {
  "use strict";
  const $ = (id) => document.getElementById(id),
    api = window.HTMLtoApp,
    win = api?.window,
    manager = api?.windows,
    rail = !!manager && location.hash === "#shelf";
  const base = [
    { id: "com.apple.calculator", name: "Calculator", glyph: "calc", color: "#425575" },
    { id: "com.apple.Notes", name: "Notes", glyph: "notes", color: "#9b6a1c" },
    { id: "com.apple.iCal", name: "Calendar", glyph: "calendar", color: "#aa494a" },
    { id: "com.apple.TextEdit", name: "TextEdit", glyph: "editor", color: "#38756d" }
  ];
  const known = new Map(base.map((a) => [a.id, a])),
    icons = new Map(),
    key = "edge-shelf.preferences.v1",
    safeId = (id) => typeof id === "string" && /^[a-z\d._-]{1,255}$/i.test(id);
  let favorites = base.slice(),
    screens = [],
    collection = base,
    permissions = { list: false, open: false, dockArtwork: false };
  let pinned = false,
    resumePinned = false,
    preferredDisplay = "",
    selected = new Map(),
    single = "",
    singleName = "",
    applied = null,
    railKey = "",
    draggingRail = false,
    menuInstalled = false,
    syncQueue = Promise.resolve(),
    busy = false,
    listed = false,
    listRequest = null,
    page = 0,
    current = "",
    zoom = 1,
    frame = 0,
    pendingFit = 0,
    fitting = false,
    dirtyFit = false,
    animation = 0,
    drawing = false,
    change = 0;
  const say = (text) => {
    $("status").textContent = text;
    if (rail && manager.send) manager.send("main", { notice: text }).catch(() => {});
  };
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (saved?.version === 1 && Array.isArray(saved.apps)) {
      const valid = saved.apps
        .filter((a) => a && safeId(a.id) && typeof a.name === "string" && a.name.length < 256)
        .slice(0, 12);
      if (valid.length)
        favorites = Array.from(
          new Map(
            valid.map((a) => [a.id, known.get(a.id) || { id: a.id, name: a.name }])
          ).values()
        );
      if (["left", "right", "top", "bottom"].includes(saved.edge))
        $("edge").value = saved.edge;
      $("mirror").checked = saved.mirror === true;
      resumePinned = saved.pinned === true;
      preferredDisplay = typeof saved.display === "string" ? saved.display : "";
      $("scope").value = ["one", "selected", "all"].includes(saved.scope) ? saved.scope : saved.mirror ? "all" : "one";
      single = typeof saved.single === "string" ? saved.single : "";
      singleName = typeof saved.singleName === "string" ? saved.singleName : "";
      if (saved.applied && ["one", "selected", "all"].includes(saved.applied.scope) &&
          ["left", "right", "top", "bottom"].includes(saved.applied.edge) && Array.isArray(saved.applied.ids))
        applied = { ...saved.applied, ids: saved.applied.ids.filter(safeId).slice(0, 32) };
      if (Array.isArray(saved.selected)) selected = new Map(saved.selected.filter(row =>
        Array.isArray(row) && row.length === 2 && safeId(row[0]) && typeof row[1] === "string").slice(0, 32));
    }
  } catch {
    say("Saved preferences could not be read. You can still use this shelf.");
  }
  // Preview opens settings each run. Preserve choices without claiming any rails are live.
  if (manager && api.isPreview && !rail) { applied = null; resumePinned = false; }

  function save() {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          version: 1,
          apps: favorites.map(({ id, name }) => ({ id, name })),
          edge: $("edge").value,
          mirror: $("mirror").checked,
          pinned: resumePinned,
          display: preferredDisplay,
          scope: $("scope").value, single, singleName, selected: Array.from(selected), applied
        })
      );
    } catch {
      say("Your changes apply for this session.");
    }
  }
  const run =
    (fn) =>
    async (...args) => {
      try {
        await fn(...args);
      } catch (e) {
        say(e.message || String(e));
      }
    };

  function glyph(name) {
    const ns = "http://www.w3.org/2000/svg",
      svg = document.createElementNS(ns, "svg"),
      use = document.createElementNS(ns, "use");
    svg.setAttribute("class", "glyph");
    svg.setAttribute("aria-hidden", "true");
    use.setAttribute("href", "#g-" + name);
    svg.append(use);
    return svg;
  }

  // Draw a fallback immediately. Looking up a real app icon is optional and needs listing access.
  function picture(app) {
    const box = document.createElement("span"),
      fallback = known.get(app.id);
    box.className = "picture";
    if (fallback) box.style.setProperty("--tile", fallback.color);
    box.append(glyph(fallback?.glyph || "grid"));
    if (permissions.list && typeof api?.apps?.icon === "function") {
      if (!icons.has(app.id))
        icons.set(
          app.id,
          api.apps.icon(app.id).catch(() => null)
        );
      const progress = document.createElement("progress");
      progress.setAttribute("aria-label", "Loading icon for " + app.name);
      box.setAttribute("aria-busy", "true");
      // Cached artwork is usually instant. Only show a bar for a slow lookup.
      const timer = setTimeout(() => box.append(progress), 150);
      icons.get(app.id).then(async src => {
        if (!src || !src.startsWith("data:image/png;base64,")) return;
        const image = new Image();
        image.alt = "";
        image.draggable = false;
        image.src = src;
        await image.decode();
        box.append(image); box.classList.add("real");
      }).catch(() => { /* Keep the usable fallback shortcut. */ }).finally(() => {
        clearTimeout(timer); progress.remove(); box.removeAttribute("aria-busy");
      });
    }
    return box;
  }

  // Listing apps and opening them are separate export permissions. A visible tile is not a grant.
  async function launch(app) {
    if (!permissions.open) {
      if (pinned) await edit();
      say("Enable Open Installed Apps in the project's permissions to launch shortcuts.");
      return;
    }
    try {
      // Cancel is a normal outcome. Leave the shelf pinned and do not retry.
      if ((await api.apps.open(app.id)) === false) say("App was not opened.");
    } catch (e) {
      if (pinned) await edit();
      say(e.message || "This application could not be opened.");
    }
  }

  function renderFavorites() {
    const buttons = favorites.map((app) => {
      const b = document.createElement("button");
      b.className = "tile";
      b.dataset.appId = app.id;
      b.title = app.name;
      b.setAttribute("aria-label", "Open " + app.name);
      const label = document.createElement("span");
      label.className = "caption";
      label.textContent = app.name;
      b.append(picture(app), label);
      b.onclick = run(() => launch(app));
      return b;
    });
    $("launchers").replaceChildren(...buttons);
    requestFit();
  }

  function renderChoices() {
    const q = $("search").value.trim().toLocaleLowerCase(),
      matches = collection.filter((a) => a.name.toLocaleLowerCase().includes(q)),
      pages = Math.max(1, Math.ceil(matches.length / 5));
    page = Math.min(page, pages - 1);
    $("results").replaceChildren();
    for (const a of matches.slice(page * 5, page * 5 + 5)) {
      const b = document.createElement("button"),
        name = document.createElement("span"),
        flag = document.createElement("span");
      b.className = "item";
      name.className = "name";
      name.textContent = a.name;
      flag.className = "flag";
      function showSelection(selected) {
        flag.textContent = selected ? "Remove" : "Add";
        b.setAttribute("aria-pressed", String(selected));
        b.setAttribute("aria-label", (selected ? "Remove " : "Add ") + a.name);
      }
      showSelection(favorites.some((x) => x.id === a.id));
      // Only the visible page requests icons. Favorites and picker rows share the same cache.
      b.append(picture(a), name, flag);
      b.onclick = () => {
        const selected = favorites.some((x) => x.id === a.id);
        if (selected && favorites.length === 1)
          return say("Keep at least one shortcut on your shelf.");
        if (!selected && favorites.length >= 12)
          return say("Your shelf holds up to 12 shortcuts.");
        favorites = selected
          ? favorites.filter((x) => x.id !== a.id)
          : favorites.concat({ id: a.id, name: a.name });
        save();
        renderFavorites();
        // Keep this row, its decoded artwork, and keyboard focus in place.
        showSelection(!selected);
      };
      $("results").append(b);
    }
    if (!matches.length) $("results").textContent = "No applications match your search.";
    $("pages").hidden = pages === 1;
    $("page").textContent = page + 1 + " / " + pages;
    $("prev").disabled = !page;
    $("next").disabled = page + 1 >= pages;
  }
  $("list").onclick = run(async () => {
    const open = $("picker").hidden;
    $("picker").hidden = !open;
    $("list").setAttribute("aria-expanded", String(open));
    if (!open) return;
    renderChoices();
    $("search").focus();
    if (!permissions.list) {
      $("access").textContent = "These starter shortcuts work without listing your apps. Enable List Installed Apps in the project's permissions to choose others.";
      return;
    }
    if (!listed) {
      $("access").textContent = "Reading installed apps...";
      try {
        // Reopening the picker during a slow scan shares the same request.
        const apps = await (listRequest ||= api.apps.list());
        collection = apps.length ? apps : base;
        listed = true;
        if (!$("picker").hidden) renderChoices();
      } catch (e) {
        $("access").textContent = "The app list could not be read. Close and reopen the picker to try again.";
        say(e.message);
        return;
      } finally { listRequest = null; }
    }
    $("access").textContent = "Select up to 12 shortcuts for your shelf.";
  });
  $("search").oninput = () => {
    page = 0;
    renderChoices();
  };
  $("prev").onclick = () => {
    page--;
    renderChoices();
  };
  $("next").onclick = () => {
    page++;
    renderChoices();
  };

  function selectDisplay(id) {
    if (!manager && screens.some((s) => s.id === id)) $("display").value = id;
  }

  // A live ID is useful for an explicit selection. Save the persistent ID, never a menu
  // index, display name, or transient screen number, when restoring on a later launch.
  function drawPlacement() {
    if (!manager || rail) return;
    const scope = $("scope").value;
    $("scopeLabel").hidden = false;
    $("legacyMirror").hidden = true;
    $("placementHint").hidden = false;
    $("displayLabel").hidden = scope !== "one";
    $("screenChoices").hidden = scope !== "selected";
    const here = screens.find(s => s.id === current);
    if (!single && here) { single = here.persistentId; singleName = here.name; }
    // Identical models can have identical names and resolutions. Describe where each
    // one sits, but never use this description as its saved identity.
    const main = screens.find(s => s.primary)?.bounds;
    function locationLabel(s) {
      if (s.primary) return "main display";
      if (!main) return "";
      const b = s.bounds, x = b.x + b.width / 2, y = b.y + b.height / 2;
      return [y < main.y ? "above" : y > main.y + main.height ? "below" : "",
        x < main.x ? "left" : x > main.x + main.width ? "right" : ""].filter(Boolean).join(" ");
    }
    const choices = new Map(screens.map(s => [s.persistentId,
      (s.name || "Display") + " (" + s.bounds.width + " × " + s.bounds.height + ")" +
      (locationLabel(s) ? " · " + locationLabel(s) : "") +
      (s.id === current ? " · this window" : "") + (s.needsConfirmation ? " · confirm placement" : "")]));
    const options = [...choices].map(([id, label]) => new Option(label, id));
    if (single && !choices.has(single)) options.push(new Option((singleName || "Saved display") + " · disconnected", single));
    $("display").replaceChildren(...options);
    $("display").value = single;
    for (const [id, name] of selected)
      if (!choices.has(id)) choices.set(id, name + " · disconnected");
    $("screenRows").replaceChildren(...Array.from(choices, ([id, label]) => {
      const row = document.createElement("label"), box = document.createElement("input");
      row.className = "check"; box.type = "checkbox"; box.value = id; box.checked = selected.has(id);
      box.onchange = () => {
        if (box.checked) selected.set(id, screens.find(s => s.persistentId === id)?.name || label);
        else selected.delete(id);
        pinEnabled();
      };
      row.append(box, document.createTextNode(label)); return row;
    }));
    $("unpin").hidden = !applied;
    $("pin").textContent = applied ? "Apply placement" : "Pin shelf";
    pinEnabled();
  }

  function pinEnabled() {
    $("pin").disabled = busy || ($("scope").value === "selected" ? !selected.size : !screens.length);
  }

  async function displays() {
    const [list, state] = await Promise.all([win.getDisplays(), win.getState()]);
    screens = manager ? list.filter(s => s.persistentId) : list;
    current = state.displayId;
    if (manager) drawPlacement();
    else {
      $("display").replaceChildren(...screens.map((s, i) => new Option(s.name || "Display " + (i + 1), s.id)));
      selectDisplay(current);
    }
    requestFit();
  }

  function axis(edge) {
    document.body.dataset.axis = /^(top|bottom)$/.test(edge) ? "horizontal" : "vertical";
  }

  function requestFit() {
    if (!pinned || busy) return;
    dirtyFit = true;
    if (pendingFit || fitting) return;
    pendingFit = requestAnimationFrame(async () => {
      pendingFit = 0;
      if (!pinned || busy) return;
      dirtyFit = false;
      fitting = true;
      try { await fit(); }
      catch (e) { say(e.message); }
      finally {
        fitting = false;
        if (dirtyFit) requestFit();
      }
    });
  }

  // Measure the rendered tiles after choosing their row or column count. Convert page units
  // to window points so the shelf still fits when the user has changed the zoom.
  async function fit() {
    const ticket = change;
    const state = await win.getState();
    if (state.pageZoom > 0) zoom = state.pageZoom;
    const horizontal = document.body.dataset.axis === "horizontal",
      screen = screens.find((s) => s.id === current) || screens[0],
      room = (horizontal ? screen?.visibleBounds?.width : screen?.visibleBounds?.height) || 600,
      tracks = Math.min(favorites.length, Math.max(1, Math.floor((room / zoom - 90) / 43)));
    const shelf = $("shelf");
    if (shelf.style.getPropertyValue("--tracks") !== String(tracks))
      shelf.style.setProperty("--tracks", tracks);
    const r = shelf.getBoundingClientRect(),
      width = Math.ceil((r.width + 8) * zoom),
      height = Math.ceil((r.height + 8) * zoom);
    if (pinned && ticket === change &&
        (Math.abs(state.bounds.width - width) > 1 || Math.abs(state.bounds.height - height) > 1))
      await win.setBounds({ width, height });
  }

  function paintWidget(value) {
    pinned = value;
    change++;
    document.documentElement.classList.toggle("widget", value);
    document.body.classList.toggle("widget", value);
    // Settings use ordinary page layout. Only a pinned rail fits its native window to its tiles.
    if (value) shelfSize.observe($("shelf"));
    else {
      shelfSize.disconnect();
      cancelAnimationFrame(pendingFit);
      pendingFit = 0;
      dirtyFit = false;
    }
  }

  async function edit() {
    if (rail) { await manager.show("main"); return; }
    if (!pinned || busy) return;
    busy = true;
    try {
      paintWidget(false);
      await win.reset();
      resumePinned = false;
      save();
      $("pin").focus();
    } finally {
      busy = false;
    }
  }

  const panelOptions = edge => ({
    kind: "panel", page: "#shelf", titleBar: "borderless", transparent: true,
    clickThrough: "transparent", level: "floating", anchor: edge, inset: 3,
    allSpaces: true, missionControl: "stationary"
  });
  // Reconcile named panels instead of moving one web view between mirrored pictures.
  // Keep absent selected monitors assigned. The runtime waits for a confident match.
  function reconcile(explicit = false) {
    const work = async () => {
      const active = (await manager.list()).filter(w => w.id.startsWith("rail-"));
      if (applied?.scope === "all" && !screens.length) return active; // No usable topology yet.
      const ids = !applied ? [] : applied.scope === "all" ? screens.map(s => s.persistentId) : applied.ids;
      const wanted = new Set(ids.filter(Boolean));
      if (wanted.size > 32) throw new Error("Choose at most 32 displays.");
      for (const w of active) if (!wanted.has(w.persistentId)) await manager.close(w.id);
      const results = [];
      for (const id of wanted) {
        const live = screens.find(s => s.persistentId === id), old = active.find(w => w.persistentId === id);
        if (old && !explicit) { results.push(old); continue; }
        let edge = applied.edge;
        try {
          const anchorKey = "edge-shelf.anchor." + id;
          if (explicit) localStorage.removeItem(anchorKey);
          else {
            const savedEdge = localStorage.getItem(anchorKey);
            if (["top","right","bottom","left"].includes(savedEdge)) edge = savedEdge;
          }
        } catch { /* Storage is optional. Placement still works for this session. */ }
        const horizontal = ["top", "bottom"].includes(edge);
        // Start near the final size. Each live page then measures its own zoom and tiles.
        const length = 80 + 43 * favorites.length;
        const opts = { ...panelOptions(edge), id: "rail-" + id,
          ...(explicit && live ? { displayId: live.id } : { persistentId: id }) };
        if (!old) Object.assign(opts, { width: horizontal ? length : 60, height: horizontal ? 60 : length });
        results.push(await manager.open(opts));
      }
      return results;
    };
    const next = syncQueue.then(work); syncQueue = next.catch(() => {}); return next;
  }

  async function applyShelves(explicit) {
    if (busy || rail) return;
    busy = true; pinEnabled();
    try {
      if (explicit || !applied) {
        const scope = $("scope").value, ids = scope === "selected" ? [...selected.keys()] : scope === "one" ? [single] : [];
        if (scope !== "all" && !ids.some(Boolean)) throw new Error("Choose a display for your shelf.");
        applied = { scope, ids, edge: $("edge").value };
      }
      resumePinned = true; save(); installShelfMenu();
      const result = await reconcile(explicit);
      const waiting = result.filter(w => w.waitingForDisplay).length;
      say(waiting ? "Some shelves are waiting for their display. For an uncertain match, select the physical display and apply again."
        : "Shelves are pinned. Use the settings icon on any shelf to manage them.");
      if (result.some(w => !w.waitingForDisplay) && !result.some(w => w.needsConfirmation)) await manager.hide("main");
    } finally { busy = false; drawPlacement(); }
  }

  async function unpinAll() {
    if (busy) return;
    busy = true;
    try {
      applied = null; resumePinned = false; save(); await reconcile(); say("All shelves are unpinned.");
    } finally { busy = false; drawPlacement(); }
  }

  function installShelfMenu() {
    if (menuInstalled || !api.menuBar?.configure) return;
    menuInstalled = true;
    api.menuBar.configure({ visible: true, title: "Edge Shelf", tooltip: "Manage Edge Shelf", openMenuOn: "any",
      menu: [{id: "manage-shelves", title: "Manage Shelves…"}] });
    api.menuBar.onItemClick(run(async item => { if (item.id === "manage-shelves") await manager.show("main"); }));
  }
  // Route feedback to the visible settings page rather than an output hidden on a rail.
  addEventListener("htmltoapp-windowmessage", ({detail}) => {
    if (!rail && detail.from.startsWith("rail-") && typeof detail.data?.notice === "string") say(detail.data.notice);
  });

  // CSS lays out the tiles. The bridge anchors their window to a physical edge and lets
  // clicks pass through the transparent margin without disabling the buttons.
  async function pin() {
    if (busy || pinned || !win) return;
    busy = true;
    try {
      const state = await win.getState(),
        target = $("display").value;
      zoom = Math.min(4, Math.max(0.25, state.bounds.width / Math.max(1, innerWidth)));
      if (target && target !== state.displayId) await win.moveToDisplay(target);
      current = target || state.displayId;
      axis($("edge").value);
      $("picker").hidden = true;
      $("list").setAttribute("aria-expanded", "false");
      paintWidget(true);
      await win.configure({
        titleBar: "borderless",
        transparent: true,
        clickThrough: "transparent",
        level: "floating",
        anchor: $("edge").value,
        inset: 3,
        allSpaces: true,
        missionControl: "stationary",
        displayMode: "single",
        mirrorInteraction: "activateHere"
      });
      // Measure and resize the interactive rail before any display receives its first copy.
      await fit();
      if (!pinned) return;
      if ($("mirror").checked) await win.configure({ displayMode: "mirror" });
      resumePinned = true;
      preferredDisplay = current;
      save();
      $("restore").focus({ preventScroll: true });
    } catch (e) {
      paintWidget(false);
      resumePinned = false;
      save();
      await win.reset().catch(() => {});
      throw e;
    } finally {
      busy = false;
      requestFit();
    }
  }
  $("pin").onclick = run(() => manager ? applyShelves(true) : pin());
  $("unpin").onclick = run(unpinAll);
  $("scope").onchange = drawPlacement;
  $("restore").onclick = run(edit);
  $("edge").onchange = () => save();
  $("mirror").onchange = () => save();
  $("display").onchange = run(async () => {
    const id = $("display").value;
    if (manager) {
      single = id; singleName = screens.find(s => s.persistentId === id)?.name || singleName;
      return;
    }
    if (!pinned && id && id !== current) {
      const s = await win.moveToDisplay(id);
      current = s.displayId;
      selectDisplay(current);
    }
  });
  addEventListener(
    "htmltoapp-mirroractivate",
    run(async (e) => {
      if (!pinned) return;
      const button = document.elementFromPoint(e.detail.x, e.detail.y)?.closest("button");
      if (!button) return;
      if (button === $("restore")) await edit();
      else {
        const app = favorites.find((a) => a.id === button.dataset.appId);
        if (app) await launch(app);
      }
    })
  );
  addEventListener("htmltoapp-displayschange", run(async () => {
    await displays();
    if (manager && !rail && applied) await reconcile();
  }));
  addEventListener("htmltoapp-windowchange", (e) => {
    const s = e.detail;
    if (!s) return;
    current = s.displayId;
    selectDisplay(current);
    if (rail) {
      if (s.userRestored) { run(edit)(); return; }
      if (["left", "right", "top", "bottom"].includes(s.anchor)) {
        axis(s.anchor);
        if (draggingRail && railKey) {
          draggingRail = false;
          try { localStorage.setItem("edge-shelf.anchor." + railKey, s.anchor); } catch { /* Session only. */ }
        }
      }
      requestFit(); return;
    }
    if (s.userRestored && pinned) {
      paintWidget(false);
      resumePinned = false;
      save();
      say("Standard window restored.");
    } else if (pinned) {
      if (["left", "right", "top", "bottom"].includes(s.anchor)) {
        axis(s.anchor);
        const moved = $("edge").value !== s.anchor || preferredDisplay !== s.displayId;
        $("edge").value = s.anchor;
        preferredDisplay = s.displayId;
        if (moved && !busy) save();
      }
      requestFit();
    }
  });
  const shelfSize = new ResizeObserver(requestFit);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  $("art").onclick = run(async () => {
    if (animation) {
      clearInterval(animation);
      animation = 0;
      await api.dock.resetIcon();
      $("art").textContent = "Animate Dock icon";
      return;
    }
    const c = canvas.getContext("2d");
    const draw = async () => {
      if (drawing) return;
      drawing = true;
      try {
        c.clearRect(0, 0, 96, 96);
        c.fillStyle = "#273653";
        c.fillRect(4, 4, 88, 88);
        c.fillStyle = "#bbd6ff";
        for (let i = 0; i < 3; i++) {
          const h = 18 + Math.round(20 * (1 + Math.sin(frame + i)));
          c.fillRect(21 + i * 20, 72 - h, 12, h);
        }
        frame += 0.35;
        await api.dock.setIcon(canvas);
      } catch (e) {
        clearInterval(animation);
        animation = 0;
        $("art").textContent = "Animate Dock icon";
        say(e.message);
      } finally {
        drawing = false;
      }
    };
    animation = setInterval(draw, 200);
    $("art").textContent = "Stop Dock animation";
    await draw();
  });
  let clicks = 0;
  addEventListener("htmltoapp-dockclick", () => say("Dock clicks received: " + ++clicks));
  addEventListener("pagehide", () => clearInterval(animation));
  if (rail) {
    // Only the controller owns the menu and creates panels. A rail never spawns another rail.
    axis(applied?.edge || "right"); paintWidget(true);
    document.querySelector(".railGrip").addEventListener("pointerdown", e => { draggingRail = e.isTrusted; });
    addEventListener("storage", event => {
      if (event.key !== key || !event.newValue) return;
      try {
        const updated = JSON.parse(event.newValue);
        if (!Array.isArray(updated.apps)) return;
        const next = updated.apps.filter(a => a && safeId(a.id) && typeof a.name === "string").slice(0, 12);
        if (next.map(a => a.id).join() === favorites.map(a => a.id).join()) return;
        favorites = next; renderFavorites();
      } catch { /* Keep the last usable shelf. */ }
    });
  }
  renderFavorites();
  const reveal = !rail && resumePinned ? win?.deferInitialPresentation?.() : null;
  run(async () => {
    if (!win?.getDisplays) {
      $("list").disabled = false;
      $("display").disabled = true;
      $("guide").textContent = api
        ? "Update HTML to App to pin this shelf. Choose Export App to build your launcher."
        : "Open this example in HTML to App to pin it, then choose Export App to make your launcher.";
      return;
    }
    $("guide").textContent = "Reading displays and shortcut permissions...";
    await displays();
    try { permissions = await api.apps.permissions(); }
    finally { $("list").disabled = false; }
    renderFavorites();
    if (rail) {
      railKey = (await manager.current()).persistentId;
      const state = await win.getState();
      zoom = state.pageZoom || 1;
      if (state.anchor !== "none") axis(state.anchor);
      // An offscreen or inactive panel may not receive an animation frame yet. Measure
      // once synchronously after layout instead of waiting for the first user click.
      await fit();
      requestFit(); return;
    }
    $("art").hidden = !permissions.dockArtwork;
    $("guide").textContent = permissions.open
      ? "Choose a shortcut to open it. You will be asked before an app opens."
      : "Enable Open Installed Apps in the project's permissions to launch shortcuts. You can still pin and arrange this shelf.";
    if (manager) {
      drawPlacement();
      if (!screens.length) say("Waiting for an active display. Wake or reconnect it to choose placement.");
    } else $("pin").disabled = false;
    if (!api.isPreview && resumePinned) {
      if (manager) await applyShelves(false);
      else { selectDisplay(preferredDisplay); await pin(); }
    }
  })().finally(() => reveal?.());
})();
