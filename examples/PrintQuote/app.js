// A 50-byte Core ML linear regressor, embedded so the lesson works offline.
// Its named input x and output y are doubles. The learned rule is y = 2x + 1.
const encoded = "CAESFQoHCgF4GgISAFIHCgF5GgISAFoBeeISFgoKCggAAAAAAAAAQBIIAAAAAAAA8D8=";
const model = Uint8Array.from(atob(encoded), letter => letter.charCodeAt(0));
const count = byId("count");
const ml = api?.ml;

function preview() {
    byId("quantity").textContent = count.value;
    byId("price").textContent = "-";
    byId("result").textContent = "Get a quote, then change the quantity to discover the rate per card.";
    const ctx = byId("prints").getContext("2d");
    ctx.clearRect(0, 0, 720, 300);
    for (let i = 0; i < 30; i++) {
        const x = (i % 6) * 120;
        const y = Math.floor(i / 6) * 60;
        ctx.fillStyle = i < count.valueAsNumber ? "#ffb99c" : "#384052";
        ctx.fillRect(x, y, 108, 48);
        ctx.fillStyle = "#202938";
        ctx.fillRect(x + 82, y + 6, 18, 12);
    }
}

count.oninput = preview;
preview();
byId("quote").onclick = () => runTask("Loading the local model...", async () => {
    // Load for one quote and always release, including on failure. This also
    // works after a memory warning drops the player's current model.
    const fields = await ml.loadModel(model);
    try {
        const x = count.valueAsNumber;
        const { y } = await ml.predict({ x });
        byId("price").textContent = "$" + y.toFixed(2);
        byId("result").textContent = "Input x (" + fields.inputs.x.type + ") = " + x
            + ". Output y = " + y + ". Includes $1 setup per order.";
        say("Quote ready. No order was placed.");
    } finally {
        await ml.unloadModel();
    }
});

runTask("Checking Core ML...", async () => {
    const caps = await capabilities();
    const tools = caps.ml && ml && await ml.getCapabilities();
    byId("quote").disabled = !tools?.customModels;
    if (!tools?.customModels) return say("Open this in a player with custom model support.");
    if (tools.neuralEngine != null) {
        byId("hardware").textContent = "Neural Engine " + (tools.neuralEngine ? "available" : "not detected")
            + ". Core ML chooses which hardware runs each prediction.";
    }
    say("Change the quantity or quote four postcards.");
});
