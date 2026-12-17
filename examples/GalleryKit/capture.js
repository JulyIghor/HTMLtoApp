// One owner for the hardware, animation and stop controls. A sample session
// draws generated input and never calls getUserMedia.
function capture(kind, createInstrument) {
    const start = document.getElementById("start");
    const demo = document.getElementById("demo");
    const stop = document.getElementById("stop");
    const record = document.getElementById("record");
    const status = document.getElementById("status");
    document.getElementById("browser-guide").hidden = !!window.HTMLtoApp;

    let active;
    function end(message) {
        const session = active;
        active = null;
        if (session) {
            cancelAnimationFrame(session.frame);
            session.stream?.getTracks().forEach(track => track.stop());
            session.instrument?.dispose();
        }
        start.disabled = demo.disabled = false;
        stop.disabled = true;
        if (record) record.disabled = false;
        status.textContent = message;
    }

    async function begin(sample) {
        if (active) return;
        const session = active = {};
        start.disabled = demo.disabled = true;
        stop.disabled = false;
        if (record) record.disabled = true;
        status.textContent = "Starting...";
        try {
            // Create Web Audio during the button tap, before any permission sheet.
            session.instrument = createInstrument(sample);
            if (!sample) {
                if (!navigator.mediaDevices?.getUserMedia) throw new Error("No capture support");
                const stream = await navigator.mediaDevices.getUserMedia({[kind]: true});
                // The user may have pressed Stop while the permission sheet was up.
                if (active !== session) {
                    stream.getTracks().forEach(track => track.stop());
                    return;
                }
                session.stream = stream;
                stream.getTracks().forEach(track => track.onended = () => {
                    if (active === session) end("Input disconnected.");
                });
                await session.instrument.connect(stream);
            }
            if (active !== session) return;
            status.textContent = sample ? "Simulated input. No hardware in use." : "Live input. Nothing is recorded.";
            let last = -Infinity;
            function tick(time) {
                if (active !== session) return;
                if (time - last >= 80) {
                    last = time;
                    try { session.instrument.draw(time); }
                    catch { end("Input unavailable. Try the sample."); return; }
                }
                session.frame = requestAnimationFrame(tick);
            }
            session.frame = requestAnimationFrame(tick);
        } catch {
            if (session === active) end("Input unavailable. Check device permissions or try the sample.");
        }
    }

    // Recording uses the native camera instead of the live analysis stream.
    const api = window.HTMLtoApp;
    if (record && api?.capture) {
        api.device.getCapabilities().then(caps => {
            record.hidden = !caps.videoRecording;
        }).catch(() => {});
        record.onclick = async () => {
            start.disabled = demo.disabled = record.disabled = true;
            try {
                const movie = await api.capture.record({kind: "video", maxSeconds: 30});
                const target = movie.destination === "project" ? movie.key : "Files";
                status.textContent = "Saved " + movie.duration.toFixed(1) + " seconds to " + target;
            } catch (error) {
                status.textContent = error.message || "Recording cancelled.";
            } finally {
                start.disabled = demo.disabled = record.disabled = false;
            }
        };
    }
    start.onclick = () => begin(false);
    demo.onclick = () => begin(true);
    stop.onclick = () => end("Stopped.");
    function leave() {
        if (active) end("Paused. Start again when ready.");
    }
    document.addEventListener("visibilitychange", () => { if (document.hidden) leave(); });
    window.addEventListener("pagehide", leave);

    // A single still frame makes the idle screen useful without a running loop.
    const preview = createInstrument(true);
    preview.draw(0);
    preview.dispose();
}
