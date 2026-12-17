// Shared by the studio lessons. The bridge is absent in a regular browser.
const api = window.HTMLtoApp;
const byId = id => document.getElementById(id);
const say = message => { byId("status").textContent = message; };
byId("browser-guide").hidden = !!api;

async function capabilities() {
    return await api?.device?.getCapabilities?.() ?? {};
}

// A single request owns the controls. Always restore them, even after denial.
// Individual controls keep their own disabled state inside the fieldsets.
async function runTask(message, work) {
    const main = document.querySelector("main");
    if (main.hasAttribute("aria-busy")) return;
    const fields = main.querySelectorAll("fieldset");
    main.setAttribute("aria-busy", "true");
    fields.forEach(field => field.disabled = true);
    say(message);
    try {
        await work();
    } catch (error) {
        say(error.message || String(error));
    } finally {
        fields.forEach(field => field.disabled = false);
        main.removeAttribute("aria-busy");
    }
}

// Opening the native picker must be a direct response to a tap.
function chooseFile(button, onPick) {
    const trigger = byId(button);
    const picker = byId(trigger.getAttribute("aria-controls"));
    trigger.onclick = () => picker.click();
    picker.onchange = () => {
        const file = picker.files[0];
        picker.value = ""; // Allow selecting the same file again.
        if (file) onPick(file);
    };
}
