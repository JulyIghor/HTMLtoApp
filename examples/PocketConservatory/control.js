// Each control has a stable ID. The title, symbol and detail are native labels.
// The phone shares only this small watch summary with the paired companion.
function render({state}) {
    const water = Math.max(0, Number(state.water) || 0);
    const dusk = state.light === "dusk";
    return {
        controls: [
            {id: "water", type: "button", title: "Water plant", symbol: "drop.fill",
                detail: water + (water === 1 ? " watering" : " waterings")},
            {id: "soak", type: "button", title: "Double watering", symbol: "drop.triangle.fill",
                detail: "Add two"},
            {id: "evening", type: "toggle", title: "Evening glass", value: dusk,
                symbol: dusk ? "moon.fill" : "sun.max.fill", detail: dusk ? "Dusk" : "Day"}
        ],
        watch: {water, dusk}
    };
}

// No web page is running here. Return the next state, not a DOM update.
function interact({state, action, value, now}) {
    if (action === "evening") {
        return {state: {...state, light: value ? "dusk" : "dawn"}};
    }
    if (action !== "water" && action !== "soak") throw new Error("Unknown action");
    const added = action === "soak" ? 2 : 1;
    const water = Math.min(99999, Math.max(0, Number(state.water) || 0) + added);
    return {state: {...state, water, lastWater: now}, message: {water}};
}
