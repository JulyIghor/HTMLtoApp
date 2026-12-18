"use strict";
// Only an installed workspace project can share state with a system widget.
// A browser, a gallery trial and a standalone Mac export have their own local garden.
const byID = id => document.getElementById(id);
const api = window.HTMLtoApp;
const widget = api?.widget;
const controls = api?.controls;
const linked = typeof widget?.getState === "function" && typeof widget?.setState === "function";
const storageKey = "pocket-conservatory.v1";
let serial = Promise.resolve();

byID("widget-intro").hidden = !linked;
if (!linked) byID("light").querySelector('[value="system"]').remove();

// A gallery trial can explain setup without offering live widget settings.
async function showWidgetGuide() {
    if (!linked) {
        if (!api?.isPreview) return;
        try {
            const info = await api.device?.getInfo?.();
            if (!["iphone", "ipad", "macos"].includes(info?.platform)) return;
        } catch { return; }
    }
    byID("widget-guide").hidden = false;
}
showWidgetGuide();

function queue(action) {
    serial = serial.then(action).catch(() => {
        byID("status").textContent = "The garden changed or could not be saved. Try again.";
    });
    return serial;
}
async function read() {
    if (linked) return widget.getState();
    const saved = localStorage.getItem(storageKey);
    return {state: saved ? JSON.parse(saved) : {}, revision: 0};
}
function paint(state) {
    const water = Math.max(0, Number(state.water) || 0);
    const stages = ["Seed", "Sprout", "Seedling", "Fern", "Flowering fern"];
    byID("stage").textContent = stages[Math.min(4, Math.floor(water / 2))] + " · " + water + (water === 1 ? " watering" : " waterings");
    const useWidgetBackground = linked && state.light === "system";
    byID("light").value = state.light === "dusk" || useWidgetBackground ? state.light : "dawn";
    byID("garden").dataset.light = byID("light").value;
    byID("last").textContent = state.lastWater ? "Last watered " + new Date(state.lastWater).toLocaleString() + "." : "The first watering is yours.";
}
async function refresh() {
    const {state} = await read();
    paint(state);
    if (!linked) return;
    // Controls and widgets share state but keep independent event queues.
    if (typeof controls?.list === "function") {
        byID("control-guide").hidden = false;
        try {
            const options = await controls.list();
            byID("control-status").textContent = options.length
                ? "Available here: " + options.map(item => item.title).join(", ") + "."
                : "Pin this project to make its controls available.";
            for (const event of await controls.takeEvents?.() ?? []) {
                byID("arrival").textContent = event.type === "toggle"
                    ? "Changed the lighting from Control Center."
                    : "Watered from Control Center.";
            }
        } catch {
            byID("control-status").textContent = "Controls require an unlocked pinned garden with a working control.js.";
        }
    }
    // Register the change listener before the initial read so cold and warm taps both arrive.
    for (const event of await widget.takeEvents?.() ?? []) {
        if (event.kind === "button") byID("arrival").textContent = "Watered from the " + event.family + " widget.";
        if (event.kind === "open") {
            byID("arrival").textContent = "Opened from your garden widget.";
            if (event.action === "journal") byID("journal").focus();
            if (event.action === "garden") byID("garden").scrollIntoView({block: "start"});
        }
    }
}
async function change(edit) {
    const {state, revision} = await read();
    const next = edit({...state});
    if (linked) await widget.setState(next, revision);
    else localStorage.setItem(storageKey, JSON.stringify(next));
    paint(next);
    byID("status").textContent = linked ? "Saved to your garden and widget." : "Saved on this device.";
}
byID("water").addEventListener("click", () => queue(() => change(s => ({
    ...s, water: Math.min(99999, (Number(s.water) || 0) + 1), lastWater: Date.now()
}))));
byID("light").addEventListener("change", event => {
    const light = event.target.value;
    queue(() => change(s => ({...s, light})));
});
window.addEventListener("htmltoappwidgetchange", () => queue(refresh));
window.addEventListener("htmltoapp-resume", () => queue(refresh));
document.addEventListener("visibilitychange", () => { if (!document.hidden) queue(refresh); });
byID("browser-guide").hidden = !!api;
queue(async () => {
    await refresh();
    byID("status").textContent = linked ? "Connected to this project's widget state." : "Local garden. Water twice to reach the next growth stage.";
});
