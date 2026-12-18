const $ = id => document.getElementById(id);
const api = window.HTMLtoApp;
$("browser-guide").hidden = !!api;
const pen = $("chart").getContext("2d");
const trailLimit = 256;
let points = [], sample = false, trail = null;
let busy = false, canRead = false, canTrack = false;
let canMap = false, canWalk = false;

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
    const start = points[0], end = points.length > 1 ? points[points.length - 1] : null;
    const {meters, angle} = end ? route(start, end) : {meters: 0, angle: 0};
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
        // Project each fix from A, keeping north up even across the date line.
        // Center on the midpoint of A and B and fit the bends and accuracy ring.
        const path = points.map(point => {
            const leg = route(start, point);
            return {
                x: leg.meters * Math.sin(leg.angle) - meters * Math.sin(angle) / 2,
                y: meters * Math.cos(angle) / 2 - leg.meters * Math.cos(leg.angle)
            };
        });
        const accuracy = (end || start).accuracy;
        const radius = Math.max(1, meters / 2 + accuracy, ...path.map(p => Math.hypot(p.x, p.y)));
        const scale = 132 / radius;
        const pixels = path.map(p => ({x: 320 + p.x * scale, y: 180 + p.y * scale}));
        const first = pixels[0], last = pixels[pixels.length - 1];
        pen.lineWidth = 5;
        pen.lineJoin = "round";
        pen.beginPath();
        pen.moveTo(first.x, first.y);
        for (const point of pixels) pen.lineTo(point.x, point.y);
        pen.strokeStyle = "#82efe6";
        pen.stroke();
        dot(first.x, first.y, 10, "#ffc287", "#fff1db");
        pen.lineWidth = 2;
        dot(last.x, last.y, accuracy * scale, "#66ece52a", "#82efe6");
        if (end) dot(last.x, last.y, 10, "#82efe6", "white");
    }
    $("distance").textContent = end ? lengthText(meters) : "-";
    $("bearing").textContent = meters > 0 ? Math.round(360 + angle * 180 / Math.PI) % 360 + "°" : "-";
    $("accuracy").textContent = start ? "±" + lengthText((end || start).accuracy) : "-";
    $("points").textContent = [start, end].filter(Boolean).map((p, i) =>
        (i ? "B" : "A") + "   " + p.latitude.toFixed(5) + ", " + p.longitude.toFixed(5)).join("\n");
    $("read").textContent = sample || trail || !start ? "Set origin" : "Measure again";
    $("summary").hidden = !trail || !start;
    if (trail && start) {
        // Distance above is the direct A to B measurement. Sum the visible legs separately.
        let length = 0;
        for (let i = 1; i < points.length; i++) length += route(points[i - 1], points[i]).meters;
        const seconds = end ? Math.round((end.timestamp - start.timestamp) / 1000) : 0;
        const count = trail.clipped ? "Last " + trailLimit + " points" : points.length + (end ? " points" : " point");
        $("summary").textContent = count + ", " + lengthText(length) + " over " +
            Math.floor(seconds / 60) + " min " + seconds % 60 + " s.";
    }
    controls();
}

function controls() {
    const active = !!trail?.active;
    const showMap = canMap && points.length > 0;
    const showWalk = canWalk && points.length > 1;
    document.body.classList.toggle("tracking", active);
    $("measure").hidden = active;
    $("read").disabled = busy || active || !canRead;
    $("demo").disabled = $("clear").disabled = busy || active;
    $("tracking").hidden = !canTrack;
    $("track").disabled = busy || !canTrack;
    $("track").textContent = active ? "Stop trail" : "Start trail";
    $("track-note").hidden = active;
    // Wait until tracking ends so the map sheet never covers the native stop control.
    $("maps").hidden = active || !(showMap || showWalk);
    $("map").hidden = !showMap;
    $("walk").hidden = !showWalk;
    $("map").disabled = busy || active || !showMap;
    $("walk").disabled = busy || active || !showWalk;
    $("map-note").textContent = showWalk
        ? "Apple may see the map area. Walking routes send A and B to Apple."
        : "Apple may see the map area you view.";
}

// Start the native request in the tap handler, before awaiting anything else.
async function request(action, failure) {
    if (busy) return;
    busy = true;
    controls();
    try {
        await action();
    } catch {
        $("status").textContent = failure;
    } finally {
        busy = false;
        controls();
    }
}

$("read").onclick = () => request(async () => {
    $("status").textContent = "Requesting one location reading...";
    const point = await api.location.current();
    points = sample || trail || !points.length ? [point] : [points[0], point];
    trail = null;
    sample = false;
    draw();
    const [start, end] = points;
    $("status").textContent = !end ? "Origin set. Move and take a second reading."
        : route(start, end).meters <= start.accuracy + end.accuracy
            ? "The accuracy circles overlap. The distance may be unreliable."
            : "North is up. The ring shows the latest accuracy.";
}, "No reading. Check Location Services and project access, or try a sample.");

$("demo").onclick = () => {
    trail = null;
    sample = true;
    points = [
        {latitude: 37.807, longitude: -122.421, accuracy: 18},
        {latitude: 37.809, longitude: -122.418, accuracy: 37}
    ];
    $("status").textContent = "Sample route. North is up. The ring shows the latest accuracy.";
    draw();
};
$("clear").onclick = () => {
    points = [];
    trail = null;
    sample = false;
    $("summary").textContent = "";
    $("status").textContent = "Cleared. No location saved.";
    draw();
};

// MapKit accepts only coordinates on a path. Do not send timestamps or accuracy.
function coordinate({latitude, longitude}) {
    return {latitude, longitude};
}

function openMap(walking) {
    return request(async () => {
        const pins = [{...coordinate(points[0]), title: "A"}];
        if (points.length > 1) pins.push({...coordinate(points[points.length - 1]), title: "B"});
        const result = walking
            ? await api.maps.route({from: pins[0], to: pins[1], transport: "walking"})
            : await api.maps.show({pins, route: points.length > 1 ? points.map(coordinate) : []});
        if (!result) {
            $("status").textContent = "Map closed.";
        } else if (walking) {
            const minutes = Math.ceil(result.expectedTravelTime / 60);
            $("status").textContent = "Walking from A to B takes about " + minutes + " min (" +
                lengthText(result.distance) + ").";
        } else {
            const pin = pins[result.selectedIndex];
            $("status").textContent = pin ? "Selected point " + pin.title + "." : "Map closed.";
        }
    }, "Map or route unavailable. Check project network access or try the sample.");
}
$("map").onclick = () => openMap(false);
$("walk").onclick = () => openMap(true);

const endings = {
    paused: "The device paused location updates.",
    timeout: "The trail reached its time limit.",
    unavailable: "Location updates became unavailable.",
    revoked: "Location access was withdrawn.",
    suspended: "Tracking stopped when you left the app."
};

function finishTrail(reason) {
    if (!trail?.active) return;
    trail.active = false;
    $("status").textContent = endings[reason] || "Tracking stopped.";
    controls();
}

// The player can stop tracking while the page is away. Check without restarting.
async function refreshTrail(state) {
    const current = trail;
    if (!current?.active) return;
    try {
        const info = state || await api.location.getState();
        if (current === trail && !info.active && !info.pending) finishTrail(info.reason);
    } catch {
        if (current === trail && current.active) {
            $("status").textContent = "Could not check the trail. Use Stop Tracking in the player to end it.";
        }
    }
}

async function stopTrail() {
    await api.location.stop();
    finishTrail("stopped");
}

async function startTrail() {
    const state = await api.location.start({distanceFilter: 10});
    if (!state.active) throw new Error("Inactive trail");
    trail = {active: true, clipped: false};
    points = [];
    sample = false;
    $("status").textContent = "Tracking on screen. Walk about 10 m for another point.";
    draw();
}

$("track").onclick = () => trail?.active
    ? request(stopTrail, "Could not confirm the stop. Try Stop Tracking in the player.")
    : request(startTrail, "Trail not started. Check Location Services or try a sample.");

window.addEventListener("htmltoapp-location", event => {
    if (!trail?.active) return;
    // Live fixes arrive in time order. Ignore repeats and keep only the latest stretch.
    const point = event.detail;
    const last = points[points.length - 1];
    if (!Number.isFinite(point?.timestamp) || (last && point.timestamp <= last.timestamp)) return;
    points.push(point);
    if (points.length > trailLimit) {
        points.shift();
        trail.clipped = true;
    }
    draw();
});
window.addEventListener("htmltoapp-locationchange", event => refreshTrail(event.detail));
window.addEventListener("htmltoapp-resume", () => refreshTrail());
window.addEventListener("htmltoapp-focuschange", event => {
    if (event.detail?.focused) refreshTrail();
});
document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshTrail();
});

async function setup() {
    let caps = {};
    try {
        caps = await api?.device?.getCapabilities?.() ?? (await api?.device?.getInfo?.())?.capabilities ?? {};
    } catch { /* The sample and older one-shot bridge need no capability query. */ }
    canRead = caps.location !== false && typeof api?.location?.current === "function";
    canMap = caps.maps === true && typeof api?.maps?.show === "function";
    canWalk = caps.mapRoutes === true && typeof api?.maps?.route === "function";
    canTrack = caps.locationTracking === true && ["start", "stop", "getState"]
        .every(method => typeof api?.location?.[method] === "function");
    if (canTrack) $("intro").textContent = "Measure a straight line or trace a short walk.";
    if (!canRead && !canTrack && !points.length) $("status").textContent = "Try the sample without location access.";
    controls();
}

draw();
setup();
