// A mint-tea clock for the kitchen. The watch draws the hands and advances
// the elapsed time itself. This script never needs to schedule another frame.
function render({state, width, height, fullscreen, capabilities}) {
    const brewing = Number.isFinite(state.started) && state.started > 0;
    const mint = "#ABF1CF", cream = "#FFF0CF";
    const clock = capabilities?.clock ? {
        type: "clock",
        style: brewing ? "digital" : "analog",
        size: brewing ? 24 : Math.round(Math.min(width * 0.66, height * 0.48)),
        color: cream,
        accent: mint,
        seconds: !brewing
    } : {type: "text", text: "Kitchen clock", color: cream};

    const items = [
        {type: "text", text: brewing ? "MINT TEA  /  STEEPING" : "MINT TEA", size: 12, bold: true, color: mint}
    ];
    // With controls visible, watchOS already shows the time above the timer.
    if (!brewing || fullscreen) items.push(clock);
    if (brewing) {
        // Count up from the saved start so returning to the app never loses time.
        items.push({type: "timer", value: state.started, size: 30, bold: true, color: mint});
    }
    items.push({type: "button", action: brewing ? "finish" : "start",
        text: brewing ? "Finish steeping" : "Start steeping"});
    return {
        padding: 10,
        background: {color: "#0B201F", end: "#153832"},
        body: {type: "column", align: "center", spacing: 4, children: items}
    };
}

function interact({state, action, now}) {
    if (action === "start") return {state: {...state, started: now}};
    if (action === "finish") return {state: {...state, started: null}};
    throw new Error("Unknown kitchen clock action");
}
