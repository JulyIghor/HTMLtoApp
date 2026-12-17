// WebKit exposes paired controllers through the standard Web Gamepad API. The first
// button press can make a controller visible. Never depend on the controller name.
globalThis.galleryGamepad = function ({vector, direction, confirm, connected} = {}) {
    let padID = null, lastDirection = "", lastConfirm = false, frame = 0;
    const pressed = (pad, index) => !!pad.buttons[index]?.pressed;

    function reset() {
        if (padID === null) return;
        connected?.(false);
        padID = null;
        lastDirection = "";
        lastConfirm = false;
        vector?.(0, 0);
    }
    function sample() {
        if (document.hidden || !document.hasFocus()) return false;
        let pads;
        try { pads = Array.from(navigator.getGamepads?.() || []); }
        catch { pads = []; } // Some web contexts do not expose controllers.
        const pad = pads.find(p => p?.connected && p.mapping === "standard");
        if (!pad) { reset(); return false; }

        // Remove drift, then rescale the rest of the stick's travel to 0...1.
        const sx = pad.axes[0] || 0, sy = pad.axes[1] || 0, length = Math.hypot(sx, sy);
        const strength = Math.min(1, Math.max(0, (length - 0.20) / 0.80));
        const dx = Number(pressed(pad, 15)) - Number(pressed(pad, 14));
        const dy = Number(pressed(pad, 13)) - Number(pressed(pad, 12));
        const x = dx || dy ? dx / Math.hypot(dx, dy) : sx / (length || 1) * strength;
        const y = dx || dy ? dy / Math.hypot(dx, dy) : sy / (length || 1) * strength;
        const axis = Math.abs(x) >= Math.abs(y) ? x : y;
        // Hysteresis avoids repeat presses from tiny movements at the threshold.
        const arrow = Math.abs(axis) < (lastDirection ? 0.38 : 0.55) ? "" :
            Math.abs(x) >= Math.abs(y) ? (x < 0 ? "left" : "right") : (y < 0 ? "up" : "down");
        const primary = pressed(pad, 0);
        const id = pad.index + "/" + pad.id;
        const first = padID !== id;
        if (first) { padID = id; connected?.(true); }
        vector?.(x, y);
        // A held button must not place a mark when connecting or returning to the app.
        if (!first && arrow && arrow !== lastDirection) direction?.(arrow);
        if (!first && primary && !lastConfirm) confirm?.();
        lastDirection = arrow;
        lastConfirm = primary;
        return true;
    }
    function stop() {
        cancelAnimationFrame(frame);
        frame = 0;
        reset();
    }
    function poll() {
        frame = 0;
        if (document.hidden || !document.hasFocus()) return;
        if (sample()) frame = requestAnimationFrame(poll);
    }
    function start() {
        if (!navigator.getGamepads || frame || document.hidden) return;
        poll();
    }
    function changed() { stop(); start(); }
    window.addEventListener("gamepadconnected", changed);
    window.addEventListener("gamepaddisconnected", changed);
    window.addEventListener("focus", start);
    window.addEventListener("blur", stop);
    window.addEventListener("pagehide", stop);
    window.addEventListener("pageshow", start);
    // Some WebKit contexts expose a previously paired pad only after user input.
    // Recheck on interaction, not on a timer while the board is sitting untouched.
    document.addEventListener("pointerdown", start, {passive: true});
    document.addEventListener("keydown", start);
    document.addEventListener("visibilitychange", changed);
    start();
};
