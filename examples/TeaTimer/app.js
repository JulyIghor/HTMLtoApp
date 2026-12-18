const alerts = api?.notifications;
const activity = api?.liveActivity;
const brew = byId("brew");
const key = "tea.v1";
let end = 0, tick;
let canNotify = false, canShow = false;
let pending = false, showing = false;
let updating = false, refreshNeeded = false;

// A permission prompt can return focus before its request finishes. Read
// back the system state once afterwards, never halfway through a change.
async function timerTask(message, work) {
    if (updating) {
        refreshNeeded = true;
        return;
    }
    updating = true;
    try {
        await runTask(message, work);
    } finally {
        updating = false;
        if (refreshNeeded) {
            refreshNeeded = false;
            reconcile();
        }
    }
}

function saveTimer() {
    try {
        if (end) localStorage.setItem(key, JSON.stringify({ end, seconds: brew.value }));
        else localStorage.removeItem(key);
    } catch { say("The timer works, but cannot be saved on this device."); }
}

// Always calculate from a real deadline. The page can be suspended for minutes.
function render() {
    clearTimeout(tick);
    const total = Number(brew.value);
    const left = end ? Math.max(0, Math.ceil((end - Date.now()) / 1000)) : total;
    byId("time").textContent = left ? Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") : "Tea is ready";
    byId("steep").value = 1 - left / total;
    brew.disabled = byId("start").disabled = !!end;
    byId("reset").disabled = !end && !pending && !showing;
    byId("remind-info").hidden = byId("remind").hidden = !canNotify && !pending;
    byId("remind").disabled = !pending && !(canNotify && end && left > 1);
    byId("remind").textContent = pending ? "Cancel reminder" : "Remind me";
    byId("live-info").hidden = byId("live").hidden = !canShow && !showing;
    byId("reminders").hidden = byId("remind").hidden && byId("live").hidden;
    byId("live").disabled = !showing && !(end && left > 1);
    byId("live").textContent = showing ? "End Live Activity" : "Show Live Activity";
    if (end && left && !document.hidden) {
        // Refresh the Lock Screen once at the deadline, not every second.
        tick = setTimeout(() => Date.now() >= end ? reconcile() : render(), 1000);
    }
}

function timerHint() {
    if (end && end <= Date.now()) return "Tea is ready.";
    if (pending) return "Reminder scheduled.";
    if (showing) return "Countdown on the Lock Screen. End it here when finished.";
    if (canNotify) return end ? "Steeping. The timer alone will not send a notification." :
        "Reminders are optional. Start the timer, then choose Remind me.";
    if (canShow) return "Choose Show Live Activity to see the countdown on your Lock Screen.";
    return "Keep this page open to see when your tea is ready." +
        (!end && api ? " Save a copy in Projects to use reminders where supported." : "");
}

brew.onchange = render;
byId("start").onclick = () => {
    end = Date.now() + Number(brew.value) * 1000;
    byId("events").textContent = "";
    say(timerHint());
    saveTimer();
    render();
};

byId("remind").onclick = () => timerTask("Updating reminder...", async () => {
    if (pending) {
        await alerts.cancel("tea");
        pending = false;
    } else {
        await alerts.schedule({
            id: "tea", title: "Tea is ready", body: "Time to take out the tea leaves.",
            at: end, data: { page: "timer" }
        });
        pending = true;
    }
    render();
    say(pending ? "Reminder scheduled." : "Reminder cancelled.");
});

byId("live").onclick = () => timerTask("Updating Lock Screen...", async () => {
    if (showing) {
        await activity.end();
        showing = false;
    } else {
        await activity.start({ title: "Brewing tea", detail: brew.selectedOptions[0].text, deadline: end });
        showing = true;
    }
    render();
    say(showing ? "Countdown on the Lock Screen. End it here when finished." : "Live Activity ended.");
});

byId("reset").onclick = () => timerTask("Resetting timer...", async () => {
    try {
        if (pending) {
            await alerts.cancel("tea");
            pending = false;
        }
        if (showing) {
            await activity.end();
            showing = false;
        }
        end = 0;
        byId("events").textContent = "";
        say("Ready for another cup.");
        saveTimer();
    } finally {
        render();
    }
});

// A notification event is only a signal. Drain this copy's queue and accept
// just the action we scheduled, including a tap that launched a closed project.
async function restore() {
    const caps = await capabilities();
    canNotify = !!caps.notifications && !!alerts;
    canShow = !!caps.liveActivities && !!activity;
    byId("options-title").textContent = canShow || showing ? "Lock Screen" : "Reminders";
    if (canNotify) {
        const taps = await alerts.takeEvents();
        if (taps.some(tap => tap.id === "tea" && tap.data?.page === "timer")) {
            byId("events").textContent = "You opened the tea reminder.";
        }
        const reminder = (await alerts.pending()).find(item => item.id === "tea");
        pending = !!reminder;
        if (!end && reminder?.next) end = reminder.next;
    }
    if (canShow) {
        const current = await activity.current();
        showing = !!current;
        if (!end && current?.deadline) end = current.deadline;
        // iOS marks an expired activity stale. The app must still update or end it.
        if (showing && current.deadline && current.deadline <= Date.now()) {
            await activity.update({ title: "Tea is ready", detail: "Enjoy your cup", progress: 1 });
        }
    }
    render();
}

function reconcile() {
    render();
    if (!document.hidden) timerTask(end && end <= Date.now() ? timerHint() : byId("status").textContent, restore);
}
addEventListener("htmltoapp-notification", reconcile);
addEventListener("htmltoapp-focuschange", event => { if (event.detail?.focused) reconcile(); });
document.addEventListener("visibilitychange", reconcile);
try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Number.isFinite(saved.end) && Array.from(brew.options).some(o => o.value === saved.seconds)) {
        brew.value = saved.seconds;
        end = saved.end;
    }
} catch { /* The foreground timer also works without browser storage. */ }
render();
timerTask("Checking the timer...", async () => {
    await restore();
    say(timerHint());
});
