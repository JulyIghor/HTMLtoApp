// Compare small frames instead of reading every pixel from a full-size video.
const video = document.getElementById("live");
const sample = document.getElementById("sample");
const scene = sample.getContext("2d");
const tiny = document.createElement("canvas");
tiny.width = 64;
tiny.height = 36;
const meter = tiny.getContext("2d", {willReadFrequently: true});

function sunset(time) {
    const sky = scene.createLinearGradient(0, 0, 0, 320);
    sky.addColorStop(0, "#49365e");
    sky.addColorStop(1, "#fe9261");
    scene.fillStyle = sky;
    scene.fillRect(0, 0, 640, 320);
    scene.fillStyle = "#ffe5a1";
    scene.beginPath();
    scene.arc(320 + 195 * Math.sin(time / 980), 138, 76, 0, Math.PI * 2);
    scene.fill();
    for (let row = 0; row < 3; row++) {
        scene.fillStyle = ["#973f4b", "#59324c", "#26213b"][row];
        scene.beginPath();
        scene.moveTo(0, 320);
        for (let x = 0; x <= 640; x += 4) {
            scene.lineTo(x, 194 + row * 39 + 26 * Math.sin(x / 88 + row + time / 1000));
        }
        scene.lineTo(640, 320);
        scene.fill();
    }
}

capture("video", simulated => {
    const previous = new Uint8Array(tiny.width * tiny.height);
    let ready = false;
    return {
        async connect(stream) {
            video.srcObject = stream;
            await video.play();
            if (video.srcObject === stream) {
                sample.hidden = true;
                video.hidden = false;
            }
        },
        draw(time) {
            if (simulated) sunset(time);
            if (!simulated && video.readyState < 2) return;
            const n = previous.length;
            meter.drawImage(simulated ? sample : video, 0, 0, tiny.width, tiny.height);
            const pixels = meter.getImageData(0, 0, tiny.width, tiny.height).data;
            let red = 0, green = 0, blue = 0, sum = 0, moving = 0;
            for (let i = 0; i < n; i++) {
                const r = pixels[i * 4], g = pixels[i * 4 + 1], b = pixels[i * 4 + 2];
                const light = .2126 * r + .7152 * g + .0722 * b;
                // Small changes in brightness are usually sensor noise.
                if (ready && Math.abs(previous[i] - light) > 22) moving++;
                previous[i] = light;
                red += r;
                green += g;
                blue += b;
                sum += light;
            }
            ready = true;
            const hex = [red, green, blue].map(c => Math.round(c / n).toString(16).padStart(2, "0"));
            document.getElementById("light").textContent = Math.round(sum / n / 2.55) + "%";
            document.getElementById("motion").textContent = (100 * moving / n).toFixed(1) + "%";
            const swatch = document.getElementById("color");
            swatch.textContent = swatch.style.borderBottomColor = "#" + hex.join("");
        },
        dispose() {
            video.pause();
            video.srcObject = null;
            video.hidden = true;
            sample.hidden = false;
        }
    };
});
