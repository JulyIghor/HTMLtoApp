const $ = id => document.getElementById(id);
const api = window.HTMLtoApp;
const widget = api?.widget;
const canLoad = typeof api?.calendar?.events === "function";
$("browser-guide").hidden = !!api;
$("widget").hidden = typeof widget?.getState !== "function" || typeof widget?.setState !== "function";
$("load").hidden = !canLoad;
if (canLoad) $("status").textContent = "Choose a day. Calendar access is optional and read-only.";

// All date comparisons use local civil days, not 24-hour offsets.
const months = new Intl.DateTimeFormat(undefined, {calendar: "gregory", month: "long"});
const shortMonth = new Intl.DateTimeFormat(undefined, {calendar: "gregory", month: "short"});
const dayLabel = new Intl.DateTimeFormat(undefined, {calendar: "gregory", dateStyle: "full"});
const time = new Intl.DateTimeFormat(undefined, {timeStyle: "short"});
const dayKey = date => date.getMonth() * 32 + date.getDate();
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && dayKey(a) === dayKey(b);
let selected = new Date();
let year = selected.getFullYear();
let entries = [];
let loaded = false;
let pending = false;
let publishing = false;
let marked = new Map();

function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
}

// Fit whole weeks. When a month needs six rows, its neighbors keep the
// same header position. Resizing changes only CSS, never the date buttons.
function fit() {
    const grid = $("months");
    const width = grid.clientWidth, height = grid.clientHeight;
    if (width && height) {
        const gap = Math.min(width, height) < 370 ? 4 : 7;
        let columns = 3, size = 0;
        for (const n of [3, 4, 6, 2]) {
            const w = (width + gap) / n - gap;
            const h = (height + gap) * n / 12 - gap;
            const candidate = Math.min(w / 11.6, h / 11.7);
            if (candidate > size) { size = candidate; columns = n; }
        }
        const day = Math.min(20, Math.floor(size * 10) / 10);
        grid.style.setProperty("--columns", columns);
        grid.style.setProperty("--gutter", gap + "px");
        grid.style.setProperty("--day", day + "px");
        grid.style.setProperty("--heading", day * 1.16 + "px");
    }
    const panel = $("detail");
    const title = (innerWidth < 420 ? shortMonth : months).format(selected) + " " + year;
    if ($("month-name").textContent !== title) $("month-name").textContent = title;
    if (panel.clientHeight) {
        const focus = $("focus");
        const weeks = Number(focus.style.getPropertyValue("--weeks")) || 6;
        const height = Math.min(focus.clientWidth * (weeks + 0.82) / 7, panel.clientHeight * 0.62);
        focus.style.setProperty("--grid-height", height + "px");
        focus.style.setProperty("--day", Math.min(24, focus.clientWidth / 14, focus.clientHeight / (weeks + 1) * 0.59) + "px");
    }
}

function show(view) {
    document.body.dataset.view = view;
    fit();
}

// Build the marks once per data load. An all-day event's end is exclusive.
// Keep titles on the page. The widget only receives optional monthly totals.
function indexEvents() {
    marked = new Map();
    const start = +new Date(year, 0, 1);
    for (const event of entries) {
        const date = new Date(Math.max(event.start, start));
        date.setHours(0, 0, 0, 0);
        const end = Math.max(event.start + 1, event.end);
        const band = event.allDay || end > +new Date(year, date.getMonth(), date.getDate() + 1);
        while (date.getFullYear() === year && +date < end) {
            const key = dayKey(date);
            const kind = event.allDay ? "band all-day" : band ? "band" : "dot";
            if (!marked.has(key) || band) marked.set(key, kind);
            date.setDate(date.getDate() + 1);
        }
    }
}

function agenda() {
    const start = new Date(year, selected.getMonth(), selected.getDate());
    const tomorrow = new Date(year, start.getMonth(), start.getDate() + 1);
    const events = entries.filter(event => event.start < tomorrow && Math.max(event.start + 1, event.end) > start);
    $("selected").textContent = dayLabel.format(start);
    // Use UTC for the day number only, so daylight saving has no effect.
    const ordinal = 1 + (Date.UTC(year, start.getMonth(), start.getDate()) - Date.UTC(year, 0, 1)) / 86400000;
    $("ordinal").textContent = "Day " + ordinal + (loaded ? " / " + events.length + (events.length === 1 ? " event" : " events") : "");
    const list = $("events");
    list.replaceChildren();
    list.scrollTop = 0;
    for (const event of events.slice(0, 100)) {
        const row = element("li");
        const prefix = event.allDay ? "All day" : event.start < start ? "Continues" : time.format(event.start);
        row.classList.toggle("all-day", !!event.allDay);
        // Calendar titles can contain HTML. Treat them as plain text only.
        row.append(element("time", prefix), element("span", event.title || "Untitled"));
        list.append(row);
    }
    if (events.length > 100 || !events.length) {
        const note = element("li", events.length ? "Showing the first 100 events." :
            pending ? "Loading events..." : loaded ? "No events on this day." :
            canLoad ? "Load events or try sample dates." : "Try Sample dates to see events.");
        note.className = "empty";
        list.append(note);
    }
}

// Both views start on Monday. Dim adjacent dates, just as in widget.js.
function fillMonth(grid, month, detail) {
    const first = new Date(year, month, 1);
    const offset = (first.getDay() + 6) % 7;
    const count = new Date(year, month + 1, 0).getDate();
    const weeks = Math.ceil((offset + count) / 7);
    const today = new Date();
    const cells = document.createDocumentFragment();
    if (detail) grid.style.setProperty("--weeks", weeks);
    for (const name of ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]) {
        const label = element("span", detail ? name : name[0]);
        label.className = "weekday";
        cells.append(label);
    }
    for (let i = 0; i < weeks * 7; i++) {
        const day = i - offset + 1;
        const date = new Date(year, month, day);
        if (day < 1 || day > count) {
            const outside = element("span", date.getDate());
            outside.className = "outside";
            outside.setAttribute("aria-hidden", "true");
            cells.append(outside);
            continue;
        }
        const button = element("button");
        const kind = marked.get(dayKey(date));
        if (kind) button.className = (detail ? "marked " : "busy ") + kind;
        button.append(element("b", day));
        button.dataset.day = dayKey(date);
        button.setAttribute("aria-label", dayLabel.format(date) + (kind ? ", events" : ""));
        if (sameDay(date, today)) button.setAttribute("aria-current", "date");
        button.setAttribute("aria-pressed", String(sameDay(date, selected)));
        button.tabIndex = sameDay(date, selected) ? 0 : -1;
        button.onclick = () => select(date, !detail);
        cells.append(button);
    }
    grid.replaceChildren(cells);
}

function renderYear() {
    $("year").textContent = year;
    const panels = document.createDocumentFragment();
    const now = new Date();
    for (let month = 0; month < 12; month++) {
        const date = new Date(year, month, 1);
        const section = element("section");
        const heading = element("h3");
        const name = months.format(date);
        const open = element("button", name.length > 10 ? shortMonth.format(date) : name);
        open.setAttribute("aria-label", "Show " + name + " " + year);
        open.onclick = () => select(inMonth(year, month), true);
        if (now.getFullYear() === year && now.getMonth() === month) heading.className = "current-month";
        heading.append(open);
        const grid = element("div");
        grid.className = "week";
        fillMonth(grid, month, false);
        section.append(heading, grid);
        panels.append(section);
    }
    $("months").replaceChildren(panels);
}

// Moving from January 31 to February selects its last day, not March.
function inMonth(y, m) {
    const last = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(last, selected.getDate()));
}

function controls() {
    $("prev").disabled = pending || year <= 1900;
    $("next").disabled = pending || year >= 2100;
    $("previous-month").disabled = pending || (year === 1900 && selected.getMonth() === 0);
    $("next-month").disabled = pending || (year === 2100 && selected.getMonth() === 11);
    for (const id of ["today", "this-month", "load", "demo", "clear"]) $(id).disabled = pending;
    $("share").disabled = publishing || pending || !loaded || year !== new Date().getFullYear();
    $("remove").disabled = publishing || pending;
}

function renderMonth() {
    fillMonth($("focus"), selected.getMonth(), true);
    controls();
    agenda();
    fit();
}

function render() {
    indexEvents();
    renderYear();
    renderMonth();
}

function select(date, openMonth = false) {
    if (date.getFullYear() < 1900 || date.getFullYear() > 2100) return;
    if (year !== date.getFullYear()) {
        if (pending) return;
        clearYear(date);
    } else {
        const changed = date.getMonth() !== selected.getMonth();
        selected = date;
        // Move the selection without replacing the whole year or its focus.
        for (const node of document.querySelectorAll('.week [aria-pressed="true"], .week [data-day="' + dayKey(date) + '"]')) {
            const active = Number(node.dataset.day) === dayKey(date);
            node.setAttribute("aria-pressed", String(active));
            node.tabIndex = active ? 0 : -1;
        }
        if (changed) renderMonth();
        else agenda();
    }
    if (openMonth) show("month");
}

$("show-month").onclick = () => show("month");
$("show-year").onclick = () => show("year");
$("previous-month").onclick = () => select(inMonth(year, selected.getMonth() - 1));
$("next-month").onclick = () => select(inMonth(year, selected.getMonth() + 1));
$("prev").onclick = () => select(inMonth(year - 1, selected.getMonth()));
$("next").onclick = () => select(inMonth(year + 1, selected.getMonth()));
$("today").onclick = $("this-month").onclick = () => select(new Date());
$("clear").onclick = () => clearYear(selected);

$("workspace").addEventListener("keydown", event => {
    if (!event.target.matches("[data-day]")) return;
    const delta = {ArrowRight: 1, ArrowLeft: -1, ArrowUp: -7, ArrowDown: 7}[event.key];
    if (!delta) return;
    event.preventDefault();
    const panel = event.target.closest("#detail") ? $("detail") : $("overview");
    select(new Date(year, selected.getMonth(), selected.getDate() + delta));
    panel.querySelector('[aria-pressed="true"]')?.focus({preventScroll: true});
});

function clearYear(next) {
    entries = [];
    loaded = false;
    selected = next;
    year = selected.getFullYear();
    $("status").textContent = canLoad ? "No events loaded. Select a day or load this year." :
        "Select a day or try Sample dates.";
    render();
}
$("demo").onclick = () => {
    entries = Array.from({length: 12}, (_, month) => ({
        title: "First Saturday walk",
        start: +new Date(year, month, 7 - new Date(year, month, 1).getDay(), 10),
        end: +new Date(year, month, 7 - new Date(year, month, 1).getDay(), 12),
        allDay: false
    }));
    selected = new Date(entries[selected.getMonth()].start);
    // A single appointment gets a dot. A trip spans several cells, up to
    // but not including the end date when it ends at midnight.
    for (let month = 0; month < 12; month += 3) {
        entries.push({
            title: "Coastal trail",
            start: +new Date(year, month, 12),
            end: +new Date(year, month, 16),
            allDay: true
        }, {
            title: "Photography workshop",
            start: +new Date(year, month + 2, 18, 15),
            end: +new Date(year, month + 2, 21, 16),
            allDay: false
        });
    }
    loaded = true;
    $("status").textContent = "Sample dates. Circles mark walks. Color bars mark trips and workshops.";
    render();
};
$("load").onclick = async () => {
    if (!canLoad || pending) return;
    pending = true;
    loaded = false;
    entries = [];
    $("status").textContent = "Requesting events for " + year + "...";
    render();
    try {
        const result = await api.calendar.events(year);
        entries = result.events.sort((a, b) => a.start - b.start);
        loaded = true;
        $("status").textContent = result.truncated ? "Partial results. Showing up to 4,096 events." :
            entries.length + " events in " + year + ". Select a marked date to see details.";
    } catch {
        $("status").textContent = "Calendar unavailable. Check project access and system settings, or try the sample.";
    } finally {
        pending = false;
        render();
    }
};

// Widget state is separate from the calendar. Only an explicit tap writes it.
// A multi-day event counts once, in the first month it touches this year.
async function publish(clear) {
    if (publishing || pending) return;
    publishing = true;
    const totals = Array(12).fill(0);
    for (const event of entries) totals[new Date(Math.max(event.start, +new Date(year, 0, 1))).getMonth()]++;
    const snapshot = clear ? {} : {year, totals};
    controls();
    $("result").textContent = "Updating widget...";
    try {
        // Replacing counts should not move a widget out of its selected month.
        const {state, revision} = await widget.getState();
        const next = {...state, ...snapshot};
        if (clear) { delete next.year; delete next.totals; }
        await widget.setState(next, revision);
        $("result").textContent = clear ? "Widget counts removed." : "Monthly totals shared for " + snapshot.year + ".";
    } catch {
        $("result").textContent = "Save and pin this project, then try again.";
    } finally {
        publishing = false;
        controls();
    }
}
$("share").onclick = () => publish(false);
$("remove").onclick = () => publish(true);

$("widget").onclick = () => {
    $("result").textContent = !$("share").disabled ? "" : canLoad ?
        "Load this year's events or try sample dates to share counts." : "Try Sample dates for this year to share counts.";
    $("sharing").showModal();
};
$("done").onclick = () => $("sharing").close();

// A split workspace has a divider control, not a Close button in each pane.
if (api?.fullscreen?.getState) {
    const syncClose = async event => {
        try {
            const customClose = event?.detail?.capabilities?.customCloseButton ??
                api.fullscreen.supportsCustomCloseButton ?? (await api.device?.getInfo?.())?.capabilities?.customCloseButton;
            const active = customClose && (event?.detail?.fullscreen ?? await api.fullscreen.getState());
            document.body.classList.toggle("fullscreen", !!active);
        } catch { /* No native overlay in a regular browser. */ }
    };
    window.addEventListener("htmltoapp-fullscreenchange", syncClose);
    window.addEventListener("htmltoapp-devicechange", syncClose);
    syncClose();
}

render();
const observer = new ResizeObserver(fit);
observer.observe($("months"));
observer.observe($("detail"));
