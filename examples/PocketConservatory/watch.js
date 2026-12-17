// The widget tends the virtual garden. This independent wrist checklist is for
// looking after a real plant. It works without the phone after the first sync.
const chores = ["Check the soil", "Turn the pot", "Check the leaves"];

function render({state, controls}) {
    const mask = (Number(state.done) || 0) & 7;
    const done = chores.filter((_, i) => mask & (1 << i)).length;
    // The phone publishes this summary. The checklist stays local to the Watch.
    const heading = controls ? "GARDEN · " + controls.water + (controls.dusk ? " · DUSK" : " · DAY") : "PLANT CARE";
    return {
        background: {color: "#102B23", end: "#162D35"},
        body: {type: "column", spacing: 5, children: [
            {type: "text", text: heading, size: 12, bold: true, color: "#99D9AF"},
            {type: "text", text: done === 3 ? "All checked" : done + " of 3 checked", size: 19, bold: true},
            {type: "progress", text: "Care checklist", value: done / chores.length},
            ...chores.map((chore, i) => ({
                type: "button", action: "step-" + i, text: (mask & (1 << i) ? "✓ " : "") + chore
            }))
        ]}
    };
}

function interact({state, action}) {
    const i = chores.findIndex((_, index) => action === "step-" + index);
    if (i < 0) throw new Error("Unknown checklist action");
    return {state: {done: ((Number(state.done) || 0) & 7) ^ (1 << i)}};
}
