const clip = byId("clip");
const result = byId("result");
const language = byId("language");
let recording;

// Generate a short mono WAV locally. The player and classifier use the same bytes.
function chime() {
    const rate = 16000;
    const samples = rate * 2;
    const bytes = new Uint8Array(44 + samples * 2);
    const view = new DataView(bytes.buffer);
    const word = (offset, value) => view.setUint16(offset, value, true);
    const size = (offset, value) => view.setUint32(offset, value, true);
    const text = (offset, value) => bytes.set(new TextEncoder().encode(value), offset);
    text(0, "RIFF");
    size(4, bytes.length - 8);
    text(8, "WAVEfmt ");
    size(16, 16);
    word(20, 1); // PCM
    word(22, 1); // One channel
    size(24, rate);
    size(28, rate * 2);
    word(32, 2);
    word(34, 16);
    text(36, "data");
    size(40, samples * 2);

    for (let i = 0; i < samples; i++) {
        const t = (i % rate) / rate;
        const frequency = i < rate ? 523 : 784;
        const wave = Math.sin(2 * Math.PI * frequency * t);
        view.setInt16(44 + 2 * i, 9200 * wave * Math.exp(-5 * t), true);
    }
    return new Blob([bytes], { type: "audio/wav" });
}

function load(file) {
    if (!file.size || file.size > 8 * 1024 * 1024) return say("Choose a nonempty recording up to 8 MiB.");
    clip.pause();
    if (clip.src) URL.revokeObjectURL(clip.src);
    recording = file;
    clip.src = URL.createObjectURL(file);
    byId("filename").textContent = file.name || "Two-note chime";
    result.textContent = "Listen, then compare the predicted labels with what you hear.";
    say("Ready to play.");
}

chooseFile("choose", load);
byId("demo").onclick = () => load(chime());
clip.onerror = () => say("Unable to play this file. Try a WAV or M4A recording.");
load(chime());

byId("classify").onclick = () => runTask("Classifying short windows of sound...", async () => {
    const windows = await api.ml.classifyAudio(recording, { limit: 2 });
    result.textContent = windows.map(part => {
        const labels = part.labels.map(item => item.label + " " + Math.round(item.confidence * 100) + "%");
        return part.start.toFixed(1) + "s   " + labels.join(", ");
    }).join("\n");
    say(windows.length ? "Sound labels are estimates, not a transcript." : "No sound labels found.");
});

byId("transcribe").onclick = () => runTask("Transcribing on this device...", async () => {
    const transcript = await api.speech.transcribe(recording, language.value);
    result.textContent = transcript || "No words detected.";
    say("Check the words against the original recording.");
});

runTask("Checking audio tools...", async () => {
    const caps = await capabilities();
    byId("record").hidden = !caps.audioRecording;
    if (caps.backgroundAudio) setupPlayer();
    const tools = caps.ml && await api.ml.getCapabilities();
    byId("classify").disabled = !tools?.classifyAudio;
    // Asking for installed locales never starts the microphone or a download.
    const locales = caps.speechRecognition ? await api.speech.transcriptionLanguages() : [];
    for (const id of locales) language.add(new Option(id, id));
    byId("language-row").hidden = byId("transcribe").hidden = !locales.length;
    byId("availability").textContent = locales.length
        ? "Choose a recording with spoken words for transcription."
        : "Transcription needs a supported system and an installed speech language.";
    say(tools?.classifyAudio ? "Play the chime or analyze it directly." : "Sound classification is unavailable here.");
});

byId("record").onclick = () => runTask("Opening recorder...", async () => {
    clip.pause();
    const take = await api.capture.record({kind: "audio", maxSeconds: 30});
    if (take.destination !== "project") return say("Saved in Files. Use Choose audio to analyze it.");
    const audio = await api.storage.read(take.key);
    load(new File([audio], take.key, {type: "audio/mp4"}));
});

// The native queue can keep playing while WebKit is suspended. Read its
// state on return rather than running a JavaScript timer in the background.
function setupPlayer() {
    const audio = api.audio;
    const toggle = byId("toggle");
    let playing = false;
    function show({queue, index, playing: active}) {
        playing = active;
        toggle.textContent = playing ? "Pause" : "Resume";
        toggle.disabled = byId("stop").disabled = !queue.length;
        byId("next").disabled = index + 1 >= queue.length;
        byId("track").textContent = queue[index]?.title || "No tracks selected.";
    }
    const refresh = () => audio.getState().then(show).catch(() => say("Player unavailable."));
    function control(id, action) {
        byId(id).onclick = () => runTask("Updating playback...", async () => {
            clip.pause();
            await action();
            await refresh();
            say(playing ? "Playing in the native player." : "Playback paused or stopped.");
        });
    }
    control("pick", () => audio.pick({loop: "off"}));
    control("toggle", () => playing ? audio.pause() : audio.play());
    control("next", () => audio.next());
    control("stop", () => audio.stop());
    addEventListener("htmltoapp-audiochange", e => show(e.detail));
    addEventListener("htmltoapp-audioerror", e => say(e.detail.message));
    addEventListener("htmltoapp-resume", refresh);
    clip.onplay = () => { if (playing) audio.pause().catch(() => clip.pause()); };
    byId("player").hidden = false;
    refresh();
}
