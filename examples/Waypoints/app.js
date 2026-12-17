const $ = id => document.getElementById(id);
$("browser-guide").hidden = !!window.HTMLtoApp;
const pen = $("chart").getContext("2d");
let start, end, sample = false;

// The haversine formula measures a great-circle arc, not a walking route.
function route(a, b) {
    const radians = Math.PI / 180;
    const u = a.latitude * radians, v = b.latitude * radians;
    const longitude = (b.longitude - a.longitude) * radians;
    const h = Math.sin((u - v) / 2) ** 2 + Math.cos(u) * Math.cos(v) * Math.sin(longitude / 2) ** 2;
    const angle = Math.atan2(Math.sin(longitude) * Math.cos(v),
        Math.cos(u) * Math.sin(v) - Math.sin(u) * Math.cos(v) * Math.cos(longitude));
    return {meters: 12742000 * Math.asin(Math.sqrt(Math.min(1, h))), angle};
}

function lengthText(meters) {
    return meters < 1000 ? Math.round(meters) + " m" : (meters / 1000).toFixed(2) + " km";
}

function draw() {
    const {meters, angle} = end ? route(start, end) : {meters: 0, angle: 0};
    const scale = 216 / Math.max(1, meters, 2 * (end || start)?.accuracy || 0);
    const dx = scale * meters * Math.sin(angle) / 2;
    const dy = -scale * meters * Math.cos(angle) / 2;
    pen.clearRect(0, 0, 640, 360);
    function dot(x, y, r, fill, stroke) {
        pen.beginPath();
        pen.arc(x, y, r, 0, Math.PI * 2);
        pen.fillStyle = fill;
        pen.fill();
        pen.strokeStyle = stroke;
        pen.stroke();
    }
    pen.lineWidth = 2;
    for (const radius of [48, 96, 144]) dot(320, 180, radius, "transparent", "#294351");
    pen.fillStyle = "#c2d6e4";
    pen.textAlign = "center";
    pen.font = "bold 23px system-ui";
    pen.fillText("N", 320, 26);
    pen.fillText("E", 500, 188);
    pen.fillText("W", 140, 188);
    pen.fillText("S", 320, 352);
    if (start) {
        pen.lineWidth = 5;
        pen.beginPath();
        pen.moveTo(320 - dx, 180 - dy);
        pen.lineTo(320 + dx, 180 + dy);
        pen.strokeStyle = "#82efe6";
        pen.stroke();
        dot(320 - dx, 180 - dy, 10, "#ffc287", "#fff1db");
        const accuracy = (end || start).accuracy;
        pen.lineWidth = 2;
        dot(320 + dx, 180 + dy, accuracy * scale, "#66ece52a", "#82efe6");
        if (end) dot(320 + dx, 180 + dy, 10, "#82efe6", "white");
    }
    $("distance").textContent = end ? lengthText(meters) : "-";
    $("bearing").textContent = meters > 0 ? Math.round(360 + angle * 180 / Math.PI) % 360 + "°" : "-";
    $("accuracy").textContent = start ? "±" + lengthText((end || start).accuracy) : "-";
    $("points").textContent = [start, end].filter(Boolean).map((p, i) =>
        (i ? "B" : "A") + "   " + p.latitude.toFixed(5) + ", " + p.longitude.toFixed(5)).join("\n");
    $("read").textContent = sample || !start ? "Set origin" : "Measure again";
}

$("read").onclick = async () => {
    $("read").disabled = $("demo").disabled = $("clear").disabled = true;
    $("status").textContent = "Requesting one location reading...";
    try {
        const point = await window.HTMLtoApp.location.current();
        if (!start || sample) {
            start = point;
            end = null;
            sample = false;
        } else end = point;
        draw();
        $("status").textContent = !end ? "Origin set. Move and take a second reading."
            : route(start, end).meters <= start.accuracy + end.accuracy
                ? "The accuracy circles overlap. The distance may be unreliable."
                : "North is up. The ring shows the latest accuracy.";
    } catch {
        $("status").textContent = "No reading. Check Location Services and project access, or try a sample.";
    } finally {
        $("read").disabled = $("demo").disabled = $("clear").disabled = false;
    }
};
$("demo").onclick = () => {
    sample = true;
    start = {latitude: 37.807, longitude: -122.421, accuracy: 18};
    end = {latitude: 37.809, longitude: -122.418, accuracy: 37};
    $("status").textContent = "Sample route. North is up. The ring shows the latest accuracy.";
    draw();
};
$("clear").onclick = () => {
    start = end = null;
    sample = false;
    $("status").textContent = "Cleared. No location saved.";
    draw();
};
draw();
