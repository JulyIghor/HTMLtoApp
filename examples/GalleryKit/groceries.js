// Each pane owns just one file. Only Send publishes changes. Opening an
// example must never replace the other project's work with the sample data.
const list = document.body.dataset.role === "list";
const mine = list ? "basket" : "limit";
const theirs = list ? "limit" : "basket";
const filename = part => "groceries/" + part + ".json";
const api = window.HTMLtoApp;
const $ = id => document.getElementById(id);
const sample = {
    basket: [{name: "Oats", cents: 350}, {name: "Apples", cents: 275}, {name: "Milk", cents: 425}],
    limit: 2000
};
const model = {...sample};
const dollars = new Intl.NumberFormat("en-US", {style: "currency", currency: "USD"});
const money = cents => dollars.format(cents / 100);
const validPrice = n => Number.isSafeInteger(n) && n > 0 && n < 10000000;

// Treat files and messages as untrusted input, even from a connected project.
function valid(part, value) {
    if (part === "limit") return validPrice(value);
    return Array.isArray(value) && value.length <= 100 && value.every(item =>
        item && typeof item.name === "string" && item.name.trim() && item.name.length <= 40 && validPrice(item.cents));
}

function draw() {
    const sum = model.basket.reduce((total, row) => total + row.cents, 0);
    const balance = model.limit - sum;
    $("total").textContent = money(sum);
    $("balance").textContent = money(Math.abs(balance)) + (balance < 0 ? " over" : " left");
    document.querySelector("section").classList.toggle("over", balance < 0);
    const meter = document.querySelector("progress");
    meter.max = model.limit;
    meter.value = sum;

    const rows = document.querySelector("ul");
    rows.replaceChildren();
    model.basket.forEach(({name, cents}, index) => {
        const row = document.createElement("li");
        for (const text of [name, money(cents)]) {
            const span = document.createElement("span");
            span.textContent = text;
            row.append(span);
        }
        if (list) {
            const remove = document.createElement("button");
            remove.textContent = "×";
            remove.setAttribute("aria-label", "Remove " + name);
            remove.onclick = () => {
                model.basket = model.basket.filter((_, i) => i !== index);
                saveDraft();
            };
            row.append(remove);
        }
        rows.append(row);
    });
}

// A draft is private to this project. Do not put the partner's data in it.
const draftKey = "groceries." + mine;
function saveDraft() {
    draw();
    try {
        localStorage.setItem(draftKey, JSON.stringify(model[mine]));
        $("status").textContent = connected ? "Ready to send" : "Saved locally";
    } catch {
        $("status").textContent = "Changes kept in memory only";
    }
}

document.querySelector("form").onsubmit = event => {
    event.preventDefault();
    const amount = $("amount").value.trim().replace(",", ".");
    const cents = Math.round(Number(amount) * 100);
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || !validPrice(cents)) {
        $("status").textContent = "Enter a price from $0.01 to $99,999.99";
        return;
    }
    if (list) {
        const name = $("item").value.trim();
        if (!name) return $("item").focus();
        if (model.basket.length >= 100) {
            $("status").textContent = "Up to 100 items per basket";
            return;
        }
        model.basket = [...model.basket, {name, cents}];
        event.target.reset();
        $("item").focus();
    } else {
        model.limit = cents;
    }
    saveDraft();
};

// A shared file persists when a workspace closes. A message is a one-time
// signal. Listen for both, so a missed message never loses the basket.
let connected = false;
let sending = false;
let generation = 0;
let revision = 0;

async function readPartner() {
    const ticket = ++revision;
    const key = filename(theirs);
    try {
        const keys = await api.shared.list(key);
        let value = sample[theirs];
        if (keys.includes(key)) {
            const file = await api.shared.read(key);
            if (file.size > 32768) throw Error("Unexpected file size");
            value = JSON.parse(await file.text());
            if (!valid(theirs, value)) throw Error("Invalid file");
        }
        // A later edit, disconnect or switch to a different pair wins.
        if (ticket !== revision) return;
        model[theirs] = value;
        draw();
    } catch {
        if (ticket === revision) $("status").textContent = "Cannot read the shared " + theirs;
    }
}

async function receive() {
    const ticket = generation;
    try {
        for (const {data} of await api.projects.takeMessages()) {
            if (!connected && data?.part === theirs && valid(theirs, data.value)) {
                // A one-time snapshot changes only the partner view, never our draft.
                model[theirs] = data.value;
                draw();
                $("status").textContent = list ? "Limit received" : "List received";
            } else if (connected && ticket === generation && data?.published === theirs) {
                $("status").textContent = list ? "Limit received" : "List received";
            }
        }
    } catch {
        if (ticket === generation) $("status").textContent = "Inbox unavailable";
    }
}

async function checkConnection() {
    const ticket = ++generation;
    const wasConnected = connected;
    revision++;
    $("send").disabled = true;
    let state;
    try {
        state = await api?.projects?.getState();
    } catch { /* A project may be leaving a workspace. */ }
    if (ticket !== generation) return;
    connected = Boolean(state?.connected && api.shared);
    $("connection").textContent = connected ? "Connected" : "Solo";
    $("send").disabled = !connected || sending;
    $("help").hidden = connected;
    $("once").hidden = connected || !state || typeof api?.projects?.open !== "function";
    if (connected || wasConnected) model[theirs] = sample[theirs];
    draw();
    if (connected) {
        $("status").textContent = "Ready to send";
        await Promise.all([readPartner(), receive()]);
    } else {
        if (model[theirs] === sample[theirs]) $("status").textContent = list ? "Sample limit" : "Sample basket";
        if (state) await receive();
    }
}

$("once").onclick = async () => {
    $("once").disabled = true;
    try {
        const sent = await api.projects.open({data: {part: mine, value: model[mine]}});
        $("status").textContent = sent ? "Snapshot sent" : "Send cancelled";
    } catch (error) {
        $("status").textContent = error.message || "Could not send";
    } finally {
        $("once").disabled = false;
    }
};

$("send").onclick = async () => {
    if (!connected || sending) return;
    const ticket = generation;
    const snapshot = JSON.stringify(model[mine]);
    sending = true;
    $("send").disabled = true;
    let written = false;
    try {
        await api.shared.write(filename(mine), snapshot);
        if (ticket !== generation) return;
        written = true;
        await api.projects.send({published: mine});
        if (ticket === generation && snapshot === JSON.stringify(model[mine])) {
            $("status").textContent = list ? "List sent" : "Limit sent";
        }
    } catch {
        if (ticket === generation) $("status").textContent = written ? "Saved, but message not sent" : "Could not share. Try again.";
    } finally {
        sending = false;
        $("send").disabled = !connected;
    }
};

// Register before reading the inbox. A covered pane may receive just one
// refresh notification for a whole batch of edits when it becomes visible.
addEventListener("htmltoapp-workspacechange", checkConnection);
addEventListener("htmltoapp-projectmessage", receive);
addEventListener("htmltoapp-sharedchange", ({detail}) => {
    if (connected && (detail.operation === "refresh" || detail.key === filename(theirs))) readPartner();
});
try {
    const draft = JSON.parse(localStorage.getItem(draftKey));
    if (valid(mine, draft)) model[mine] = draft;
} catch { /* The sample still works without local storage. */ }
if (!list) $("amount").value = (model.limit / 100).toFixed(2);
$("browser-guide").hidden = Boolean(api);

// The split workspace uses its own divider. Only a solo mobile player has
// a floating Close button, on the trailing side of the phone's interface.
async function updateHeader() {
    try {
        const info = await api.device.getInfo();
        const solo = ["iphone", "ipad"].includes(info.platform) && info.capabilities?.customCloseButton;
        document.body.classList.toggle("rtl", info.layoutDirection === "rtl");
        document.body.classList.toggle("fullscreen", Boolean(solo && info.fullscreen));
    } catch { /* This pane may be parked. Recheck on resume. */ }
}
if (api?.device?.getInfo) {
    for (const event of ["fullscreenchange", "workspacechange", "resume"]) {
        addEventListener("htmltoapp-" + event, updateHeader);
    }
    updateHeader();
}
draw();
checkConnection();
