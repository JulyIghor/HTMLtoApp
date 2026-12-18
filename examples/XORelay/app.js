"use strict";
(() => {
    const el = id => document.getElementById(id);
    const api = window.HTMLtoApp;
    const widget = api?.widget;
    const shared = typeof widget?.getState === "function" && typeof widget?.setState === "function";

    // A gallery trial can explain setup, but the match stays local until installed.
    async function showWidgetHelp() {
        if (!shared) {
            if (!api?.isPreview) return;
            try {
                const info = await api.device?.getInfo?.();
                if (!["iphone", "ipad", "macos"].includes(info?.platform)) return;
            } catch { return; }
        }
        el("instructions-title").textContent = "Play with a widget or controller";
        for (const hint of document.querySelectorAll(".widget-help")) hint.hidden = false;
    }
    showWidgetHelp();

    const key = "xo-relay.match.v1";
    const cells = [], palette = matchMedia("(prefers-color-scheme: dark)");
    let snapshot, game, selection = 0, saving = false, work = Promise.resolve();
    const notice = message => { el("notice").textContent = message; };

    // A widget change is a hint to reread, not a move to replay. The complete
    // history also survives relaunch with no event inbox or browser storage.
    async function read() {
        if (shared) return widget.getState();
        const raw = localStorage.getItem(key);
        return {state: raw === null ? {} : JSON.parse(raw), revision: 0};
    }
    function queue(job) {
        work = work.then(job).catch(() => {
            el("retry").hidden = false;
            notice("Could not read the match. Your previous moves were kept.");
        });
        return work;
    }
    function draw() {
        if (!game) return;
        const paper = el("paper"), c = paper.getContext("2d"), style = getComputedStyle(document.documentElement);
        // Draw at the actual backing resolution, including on large Retina displays.
        const pixels = Math.max(1, Math.min(4096, Math.round(paper.clientWidth * (window.devicePixelRatio || 1))));
        if (paper.width !== pixels) paper.width = paper.height = pixels;
        c.setTransform(pixels / 600, 0, 0, pixels / 600, 0, 0);
        const color = name => style.getPropertyValue("--" + name).trim();
        const unit = 200;
        c.fillStyle = color("paper");
        c.fillRect(0, 0, 600, 600);
        c.lineCap = "round";
        game.board.forEach((mark, i) => {
            const x = i % 3 * unit, y = Math.floor(i / 3) * unit;
            if (game.win?.includes(i)) {
                c.fillStyle = color("win");
                c.fillRect(x + 5, y + 5, unit - 10, unit - 10);
            }
            if (!mark) {
                c.fillStyle = color("mute"); c.font = "32px Georgia"; c.textAlign = "center";
                c.fillText(String(i + 1), x + 100, y + 111);
            } else {
                c.strokeStyle = color(mark === "X" ? "cross" : "ring");
                c.lineWidth = 15; c.beginPath();
                if (mark === "X") {
                    c.moveTo(x + 57, y + 54); c.lineTo(x + 144, y + 146);
                    c.moveTo(x + 145, y + 53); c.lineTo(x + 56, y + 146);
                } else c.ellipse(x + 100, y + 100, 50, 56, .16, 0, 2 * Math.PI);
                c.stroke();
            }
        });
        c.strokeStyle = color("line"); c.lineWidth = 3;
        for (const n of [200, 400]) {
            c.beginPath(); c.moveTo(n, 8); c.lineTo(n, 592); c.moveTo(8, n); c.lineTo(592, n); c.stroke();
        }
    }
    function display(value) {
        const next = Relay.match(value.state);
        snapshot = value;
        el("retry").hidden = true;
        // A widget notification can echo a move we already painted. Keep the
        // newest revision for the next move without redrawing the same match.
        if (game && next.round === game.round && next.moves === game.moves) return;
        game = next;
        el("turn").textContent = game.title;
        el("round").textContent = "Round " + game.round;
        el("last").textContent = game.over ? (game.winner ? "Three in a row." : "Every square is filled.") :
            game.moves ? "Last move on square " + (Number(game.moves.slice(-1)) + 1) + "." : "Choose an empty square.";
        el("next").hidden = !game.over;
        cells.forEach((button, i) => {
            button.setAttribute("aria-label", "Square " + (i + 1) + ", " + (game.board[i] || "empty"));
            button.setAttribute("aria-disabled", String(game.over || !!game.board[i]));
        });
        draw();
    }
    const refresh = () => queue(async () => display(await read()));
    // Observe the CSS-sized board, not the canvas whose bitmap draw() changes.
    // Nothing animates or measures the layout while the board is still.
    new ResizeObserver(draw).observe(document.querySelector(".board"));
    if (!CSS.supports("width", "1cqh")) {
        const arena = document.querySelector(".play-area");
        new ResizeObserver(([entry]) => {
            const {width, height} = entry.contentRect;
            const side = Math.floor(Math.min(width, height)) + "px";
            if (arena.style.getPropertyValue("--fallback-side") !== side) arena.style.setProperty("--fallback-side", side);
        }).observe(arena);
    }
    function act(action) {
        if (saving || !game) return;
        if (action !== "next" && (game.over || game.board[Number(action.slice(5)) - 1])) return;
        // Capture the board the player actually saw, not a newer state that may
        // already belong to the opponent. The native revision is checked atomically.
        const seen = snapshot;
        saving = true;
        queue(async () => {
            try {
                const state = Relay.play(seen.state, action);
                if (shared) await widget.setState(state, seen.revision);
                else localStorage.setItem(key, JSON.stringify(state));
                display(await read());
                notice(shared ? "Saved to this project's widget state." : "Saved on this device.");
            } catch {
                display(await read());
                notice("Move not saved. Check the current board and try again.");
            } finally { saving = false; }
        });
    }
    function select(index, pad = false) {
        selection = index;
        cells.forEach((b, i) => {
            b.tabIndex = i === index ? 0 : -1;
            b.classList.toggle("pad-focus", pad && i === index);
        });
    }
    function move(direction, pad = false) {
        const col = selection % 3, row = Math.floor(selection / 3);
        const x = Math.max(0, Math.min(2, col + (direction === "right") - (direction === "left")));
        const y = Math.max(0, Math.min(2, row + (direction === "down") - (direction === "up")));
        select(y * 3 + x, pad);
        cells[selection].focus({preventScroll: true});
    }
    for (let i = 0; i < 9; i++) {
        const b = document.createElement("button");
        b.className = "square"; b.type = "button"; b.tabIndex = i ? -1 : 0;
        b.setAttribute("aria-label", "Square " + (i + 1));
        b.onclick = () => { select(i); act("cell-" + (i + 1)); };
        cells.push(b); el("squares").append(b);
    }
    el("squares").onkeydown = e => {
        if (e.key.startsWith("Arrow") && !e.metaKey && !e.ctrlKey && !e.altKey) {
            e.preventDefault(); move(e.key.slice(5).toLowerCase());
        }
    };
    el("next").onclick = () => act("next");
    const help = el("help"), instructions = el("instructions");
    if (typeof instructions.showModal === "function") {
        help.onclick = () => instructions.showModal();
    } else {
        // Older system WebKit has no native dialog. Keep the lesson readable there too.
        instructions.classList.add("fallback");
        const close = () => { instructions.removeAttribute("open"); help.focus(); };
        help.onclick = () => { instructions.setAttribute("open", ""); instructions.querySelector("button").focus(); };
        instructions.querySelector("form").onsubmit = event => { event.preventDefault(); close(); };
        instructions.onkeydown = event => { if (event.key === "Escape") { event.preventDefault(); close(); } };
    }
    el("retry").onclick = () => queue(async () => { display(await read()); notice("Match reloaded."); });
    galleryGamepad({
        direction: d => move(d, true),
        confirm: () => { if (game) act(game.over ? "next" : "cell-" + (selection + 1)); },
        connected: on => { if (!on) select(selection); }
    });
    window.addEventListener("htmltoappwidgetchange", refresh);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
    window.addEventListener("storage", e => { if (!shared && e.key === key) refresh(); });
    palette.addEventListener("change", draw);
    window.render_game_to_text = () => JSON.stringify(game ? {
        round: game.round, mode: game.title, board: game.board, moves: game.moves,
        selected: selection + 1, origin: "Squares 1 to 9, left to right from the top"
    } : {mode: "loading"});
    window.advanceTime = () => work; // No clock or animation. One input is one turn.
    notice(shared ? "App and widget share this match." : "");
    refresh();
})();
