const canvas = document.getElementById("spectrum");
const pen = canvas.getContext("2d");

capture("audio", simulated => {
    const audio = simulated ? null : new AudioContext();
    // Resume during the tap. Do not wait for a system alert to finish first.
    const ready = audio?.resume().then(() => true, () => false);
    const analyser = audio?.createAnalyser();
    if (analyser) {
        analyser.fftSize = 4096;
        analyser.smoothingTimeConstant = .65;
    }
    const step = analyser ? audio.sampleRate / analyser.fftSize : 48000 / 4096;
    const levels = new Float32Array(analyser?.frequencyBinCount ?? 2048);
    let source;
    return {
        async connect(stream) {
            // Input only. Connecting this graph to speakers would cause feedback.
            source = audio.createMediaStreamSource(stream);
            source.connect(analyser);
            if (!await ready) throw new Error("Audio unavailable");
        },
        draw(time) {
            if (simulated) {
                // A silent test signal. Its second harmonic is twice the frequency.
                const note = [220, 330, 440, 660][Math.floor(time / 1600) % 4];
                for (let i = 0; i < levels.length; i++) {
                    const hz = i * step;
                    levels[i] = Math.max(-88 + 6 * Math.sin(i + time / 160),
                        -19 - Math.abs(hz - note) * .6, -38 - Math.abs(hz - note * 2) * .4);
                }
            } else analyser.getFloatFrequencyData(levels);

            // Each vertical bar collects a logarithmic band. Ignore the DC bin.
            pen.clearRect(0, 0, canvas.width, canvas.height);
            pen.font = "25px system-ui";
            const x = hz => 44 + 870 * Math.log(hz / 32) / Math.log(16000 / 32);
            for (const hz of [50, 100, 250, 500, 1000, 2000, 4000, 8000]) {
                pen.fillStyle = "#253344";
                pen.fillRect(x(hz), 14, 2, 326);
                pen.fillStyle = "#cbbada";
                pen.textAlign = "center";
                pen.fillText(hz < 1000 ? hz : hz / 1000 + "k", x(hz), 377);
            }
            let peak = -Infinity, frequency = 0;
            const bands = new Float32Array(72).fill(-100);
            for (let i = 1; i < levels.length; i++) {
                const hz = i * step;
                if (hz < 32 || hz >= 16000) continue;
                const band = Math.floor(72 * (x(hz) - 44) / 870);
                bands[band] = Math.max(bands[band], levels[i]);
                if (levels[i] > peak) {
                    peak = levels[i];
                    frequency = hz;
                }
            }
            bands.forEach((db, index) => {
                const height = Math.max(3, Math.min(320, (db + 100) * 3.2));
                pen.fillStyle = db === peak ? "#fff2af" : "#c69bf1";
                pen.fillRect(44 + index * 870 / bands.length, 340 - height, 9, height);
            });
            const audible = peak > -85;
            document.getElementById("pitch").textContent = audible ? Math.round(frequency) + " Hz" : "-";
            document.getElementById("level").textContent = audible ? Math.round(peak) + " dBFS" : "Quiet";
            document.getElementById("bin").textContent = step.toFixed(1) + " Hz";
        },
        dispose() {
            source?.disconnect();
            audio?.close().catch(() => {});
        }
    };
});
