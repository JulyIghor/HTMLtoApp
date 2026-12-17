// A pocket field notebook, without a web view. The host supplies a fresh context
// on every render and saves only the JSON state returned after a deliberate tap.
const birds = [
    ["American Robin", "Orange breast and a pale eye ring."],
    ["Great Blue Heron", "Long legs and a folded neck in shallow water."],
    ["Belted Kingfisher", "Shaggy crest and a broad white collar."],
    ["Barn Owl", "Pale, heart-shaped face over grassland."]
];

function position(state) {
    return Number.isInteger(state.bird) && state.bird >= 0 && state.bird < birds.length ? state.bird : 0;
}

function render({state}) {
    const bird = position(state);
    const sightings = Math.max(0, Number(state["seen" + bird]) || 0);
    return {
        body: {type: "column", spacing: 5, children: [
            {type: "text", text: "FIELD NOTE  " + (bird + 1) + " / " + birds.length, color: "#99D9AF", size: 12},
            {type: "text", text: birds[bird][0], size: 20, bold: true},
            {type: "text", text: birds[bird][1], size: 15},
            {type: "button", action: "spot", text: "Spotted  ·  " + sightings},
            {type: "button", action: "next", text: "Next bird"}
        ]}
    };
}

function interact({state, action}) {
    const bird = position(state);
    if (action === "next") return {state: {...state, bird: (bird + 1) % birds.length}};
    if (action === "spot") {
        const key = "seen" + bird;
        return {state: {...state, [key]: Math.min(9999, Math.max(0, Number(state[key]) || 0) + 1)}};
    }
    throw new Error("Unknown field note action");
}
