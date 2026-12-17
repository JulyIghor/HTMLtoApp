const source = byId("source");
const method = byId("method");
const ml = api?.ml;

function resetResults() {
    byId("marked").hidden = byId("cutout").hidden = true;
    byId("cutout").removeAttribute("src");
    byId("findings").textContent = "Choose an analysis and tap Analyze.";
}

function ticket() {
    source.width = 960;
    source.height = 540;
    source.setAttribute("aria-label", "Sample ferry ticket");
    const ctx = source.getContext("2d");
    ctx.fillStyle = "#fff8df";
    ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = "#0b514e";
    ctx.fillRect(0, 0, 960, 125);
    ctx.font = "bold 54px Helvetica";
    ctx.fillStyle = "white";
    ctx.fillText("NORTH BAY FERRY", 48, 84);
    ctx.fillStyle = "#103b40";
    ctx.font = "bold 82px Helvetica";
    ctx.fillText("Pier 12", 48, 258);
    ctx.font = "54px Helvetica";
    ctx.fillText("Gate B    10:45", 48, 346);
    ctx.fillText("Seat 24", 48, 440);

    // Each row encodes 27 black or white squares. This QR contains plain text.
    const rows = [
        0, 0x3f9f4fe, 0x2091c82, 0x2ea36ba, 0x2eb8eba, 0x2eb42ba, 0x20b2682,
        0x3faaafe, 0x34800, 0x2f9a6f8, 0x56fa50, 0x19dbfce, 0x330f6a4, 0x28dedbc,
        0x3170250, 0x26e65a6, 0x2e24f02, 0x28cc7fc, 0x33a28, 0x3f99ab6, 0x20ab236,
        0x2ea2ffa, 0x2eb81ee, 0x2ea6242, 0x2094fa2, 0x3fb459e, 0
    ];
    rows.forEach((row, y) => {
        for (let x = 0; x < 27; x++) {
            if (row & (1 << (26 - x))) ctx.fillRect(600 + x * 10, 195 + y * 10, 10, 10);
        }
    });
}

// Keep the original clean so running a second method never scans the overlays.
function annotate(matches) {
    const canvas = byId("marked");
    const w = canvas.width = source.width;
    const h = canvas.height = source.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(source, 0, 0);
    ctx.lineWidth = Math.max(w, h) / 240;
    ctx.strokeStyle = "#fa494a";
    ctx.fillStyle = "#20e1da";
    for (const item of matches) {
        if (item.bounds) {
            const { x, y, width, height } = item.bounds;
            ctx.strokeRect(x * w, y * h, width * w, height * h);
        }
        // Vision returns top-left normalized coordinates, not display pixels.
        const points = Object.values(item.joints ?? item.landmarks ?? {}).flat();
        for (const point of points) {
            ctx.beginPath();
            ctx.arc(point.x * w, point.y * h, ctx.lineWidth, 0, 2 * Math.PI);
            ctx.fill();
        }
    }
    canvas.hidden = false;
}

byId("scan").onclick = () => runTask("Analyzing on this device...", async () => {
    const action = method.value;
    resetResults();
    const result = action === "detectDocument"
        ? await ml.detectDocument(source, { correct: true })
        : await ml[action](source);

    // Cutouts return a PNG, while document correction includes one in the first result.
    const png = typeof result === "string" ? result : result[0]?.image;
    if (png) {
        const image = byId("cutout");
        image.src = png;
        await image.decode();
        image.hidden = false;
        byId("findings").textContent = "";
        say("Processed locally. The original is unchanged.");
        return;
    }
    if (result.some(item => item.bounds || item.joints)) annotate(result);
    byId("findings").textContent = result.map((item, i) => {
        const label = item.text || item.label || "Match " + (i + 1);
        return label + "  ·  " + Math.round(item.confidence * 100) + "%";
    }).join("\n");
    say(result.length ? "Analysis complete." : "No matches. Try another image or method.");
});

chooseFile("choose", file => runTask("Opening image...", async () => {
    if (file.size > 8 * 1024 * 1024) throw Error("Choose an image up to 8 MiB.");
    const image = new Image();
    image.src = URL.createObjectURL(file);
    try {
        await image.decode();
        const scale = Math.min(1, 1440 / Math.max(image.width, image.height));
        source.width = Math.max(1, Math.round(image.width * scale));
        source.height = Math.max(1, Math.round(image.height * scale));
        source.getContext("2d").drawImage(image, 0, 0, source.width, source.height);
        source.setAttribute("aria-label", file.name);
        resetResults();
        say("Ready to analyze " + file.name);
    } finally {
        URL.revokeObjectURL(image.src);
    }
}));

chooseFile("compare", file => runTask("Comparing images...", async () => {
    const distance = await ml.compareImages(source, file);
    resetResults();
    byId("findings").textContent = "Distance to " + file.name + " is " + distance.toFixed(3)
        + ". A smaller distance means a closer match. This is not a percentage.";
    say("Comparison complete.");
}));

byId("sample").onclick = () => {
    ticket();
    resetResults();
    if (!method.querySelector('[value="recognizeText"]').disabled) method.value = "recognizeText";
    say("Sample restored.");
};
ticket();
runTask("Checking Vision tools...", async () => {
    const caps = await capabilities();
    const tools = caps.ml && await ml?.getCapabilities();
    for (const option of method.options) option.disabled = !tools?.[option.value];
    method.selectedIndex = Array.from(method.options).findIndex(option => !option.disabled);
    method.disabled = byId("scan").disabled = method.selectedIndex < 0;
    byId("compare").disabled = !tools?.compareImages;
    say(method.disabled ? "Vision needs a compatible HTML to App player." : "Start with the sample or choose a photo.");
});
