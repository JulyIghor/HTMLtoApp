const draft = byId("draft");
const review = byId("review");
const speech = api?.speech;
const ai = api?.ai;
let canGenerate = false;
let canSpeak = false;

// Count bytes, not characters. Non-English input can use several bytes per letter.
function updateReadButton() {
    const bytes = new TextEncoder().encode((review.textContent || draft.value).trim()).length;
    byId("read").disabled = !canSpeak || !bytes || bytes > 8192;
}

function edit() {
    const bytes = new TextEncoder().encode(draft.value.trim()).length;
    byId("count").textContent = bytes + " of 6000 bytes for writing tools";
    byId("generate").disabled = !canGenerate || !bytes || bytes > 6000;
    review.textContent = "";
    updateReadButton();
    byId("read").textContent = "Read original";
}
draft.oninput = byId("task").onchange = edit;
edit();

// Generating is opt-in. Never replace the original or render an answer as HTML.
byId("generate").onclick = () => runTask("Working on this device...", async () => {
    const task = byId("task").value;
    const text = draft.value.trim();
    let result;
    if (task === "extract") {
        const notes = await ai.extract(text);
        result = [notes.title, notes.keywords.join(", "), ...notes.actionItems.map(item => "- " + item)].join("\n");
    } else if (task === "summarize") {
        result = await ai.summarize(text);
    } else {
        result = await ai.rewrite(text, task);
    }
    review.textContent = result;
    byId("read").textContent = "Read result";
    updateReadButton();
    say("Review the result against the original before using it.");
});

// The speak promise resolves when accepted, not when playback finishes.
// Check only during playback and on return, never poll an idle synthesizer.
let timer;
let revision = 0;
async function refreshVoice() {
    const check = ++revision;
    clearTimeout(timer);
    const state = await speech.state();
    if (check !== revision) return;
    byId("stop").disabled = byId("pause").disabled = state === "idle";
    byId("pause").textContent = state === "paused" ? "Resume" : "Pause";
    byId("playback").textContent = { idle: "Ready to read.", paused: "Paused.", speaking: "Reading aloud..." }[state];
    if (state === "speaking" && !document.hidden) {
        timer = setTimeout(() => refreshVoice().catch(error => say(error.message)), 600);
    }
}

byId("read").onclick = () => runTask("Starting voice...", async () => {
    const options = { rate: Number(byId("speed").value) };
    if (byId("voice").value) options.voice = byId("voice").value;
    await speech.speak(review.textContent || draft.value.trim(), options);
    await refreshVoice();
    say("Change the voice or speed and press Read to try again.");
});
byId("pause").onclick = () => runTask("Checking playback...", async () => {
    if (await speech.state() === "paused") await speech.resume();
    else await speech.pause();
    await refreshVoice();
    say("Playback updated.");
});
byId("stop").onclick = () => runTask("Stopping...", async () => {
    await speech.stop();
    await refreshVoice();
    say("Playback stopped.");
});
addEventListener("htmltoapp-focuschange", event => {
    if (event.detail?.focused && canSpeak) refreshVoice().catch(error => say(error.message));
});

// Voice discovery is independent of writing. Keep the notes and writing
// tools usable while the system looks for voices, even if it times out.
async function loadVoices() {
    try {
        for (const voice of await speech.voices()) {
            byId("voice").add(new Option(voice.name + " (" + voice.language + ")", voice.id));
        }
        canSpeak = true;
        byId("voice").disabled = false;
        byId("playback").textContent = "Ready to read.";
        updateReadButton();
    } catch (error) {
        byId("playback").textContent = error.message || "Speech is unavailable. Try again later.";
    }
}

byId("voice").disabled = true;
runTask("Checking writing tools...", async () => {
    const caps = await capabilities();
    // Even if the model cannot report its status, the voice controls still work.
    let state;
    try { state = await ai?.status?.(); }
    catch { state = "unavailable"; }
    canGenerate = state === "available" && caps.appleIntelligence !== false;
    byId("availability").textContent = canGenerate ? "Apple Intelligence is ready." : ({
        unsupportedOS: "Writing tools require iOS or macOS 26 or later.",
        unsupportedDevice: "This device does not support Apple Intelligence.",
        disabled: "Apple Intelligence is turned off in Settings.",
        modelNotReady: "The on-device model is not ready. Try again later."
    }[state] || "Apple Intelligence is unavailable here.");
    edit();
    if (caps.speech && speech) void loadVoices();
    else byId("playback").textContent = "Native speech is unavailable here.";
    say(canGenerate ? "Try the sample notes or paste your own." : "You can still edit the original and check its length.");
});
