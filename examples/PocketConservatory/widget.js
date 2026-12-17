// WidgetKit calls render with the current size, date and this installation's state.
// This file does not run in a browser. Return native view descriptions, not HTML.
function render(ctx) {
    const water = Math.max(0, Number(ctx.state.water) || 0);
    const names = ["Seed", "Sprout", "Seedling", "Fern", "Flowering fern"];
    const stage = names[Math.min(names.length - 1, Math.floor(water / 2))];
    const progress = Math.min(water, 8) / 8;
    const useWidgetBackdrop = ctx.state.light === "system";
    const ink = useWidgetBackdrop ? {} : {color: "#FBF9DF"};
    const text = (value, size, bold = false) => ({type: "text", text: value, size, bold, ...ink});
    const note = water === 1 ? "1 watering" : water + " waterings";
    const mist = ctx.state.light === "dusk" ? "dusk" : "dawn";
    const background = {color: "#123D39", image: "widget-" + mist + ".png", drawing: []};
    // Draw a new dew bead on the glass for each stage. Coordinates are fractions
    // of the whole widget, so the same drawing scales with every desktop size.
    for (let i = 0; i < Math.min(8, water); i++) {
        background.drawing.push({shape: "ellipse", color: "#D8F5D4", opacity: 0.8,
            points: [0.68 + (i % 4) * 0.06, 0.72 + Math.floor(i / 4) * 0.07,
                4 / ctx.width, 4 / ctx.height]});
    }

    // A Lock Screen line should read like one sentence, not a tiny dashboard.
    if (ctx.family === "inline") {
        return {body: text(stage + " · " + note, 13), open: "journal"};
    }
    if (ctx.family === "circular" || ctx.family === "rectangular") {
        return {body: {type: "column", align: "center", spacing: 2, children: [
            {type: "symbol", name: "leaf.fill", text: stage, size: 16}, text(ctx.family === "circular" ? String(water) : stage + " · " + note, 13)
        ]}, open: "journal"};
    }

    const roomy = ctx.width >= 270;
    const tall = ctx.height >= 230;
    const children = [text("GLASSHOUSE  /  01", 10, true), text(stage, roomy ? 28 : 20, true)];
    if (roomy) children.push(text(note + (progress === 1 ? " · In bloom" : " · Growing"), 13));
    if (tall) {
        children.push({type: "progress", text: "Growth to flowering", value: progress});
        children.push(text("A small ritual for your day.", 14));
    }
    const controls = [{type: "button", action: "water", text: "Water", size: 14, bold: true, ...ink}];
    if (roomy) controls.push({type: "link", action: "journal", text: "Journal", size: 14, ...ink});
    children.push({type: "row", spacing: 8, children: controls});
    // Omitting the whole background (including dew) lets the user's setting show through.
    return {...(useWidgetBackdrop ? {} : {background}), body: {type: "column", spacing: tall ? 8 : 4, children},
        open: "garden", padding: roomy ? 16 : 11, refreshAfter: 3600};
}

// An explicit widget button can advance the garden without opening the full app.
// Both the new value and the event are committed in one transaction by the host.
function interact(ctx) {
    if (ctx.action !== "water") throw new Error("Unknown garden action");
    const water = Math.min(99999, Math.max(0, Number(ctx.state.water) || 0) + 1);
    return {state: {...ctx.state, water, lastWater: ctx.now},
        message: {water, light: ctx.state.light === "dusk" ? "dusk" : "dawn"}};
}
