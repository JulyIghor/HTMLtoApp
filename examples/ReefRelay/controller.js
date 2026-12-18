const $ = id => document.getElementById(id);
const api = window.HTMLtoApp;
$("browser-guide").hidden = !!api;
const display = api?.presentation;
const path = "ReefRelay/screen.html";
let session = null, practice = null, ready = false, busy = false;
let mode, supported = false, generation = 0;
let handshake, revision = -1;

function lock(value) {
  busy = value;
  $("play").disabled = value || !supported;
  $("practice").disabled = value;
  $("exit").disabled = value;
}

function notice(message) {
  $("help").textContent = message;
}

function board(show) {
  $("lobby").hidden = show;
  $("stage").hidden = $("controls").hidden = !show;
  $("readout").hidden = !!practice;
}

function controls(next, message) {
  mode = next;
  $("action").textContent = {playing: "Pause", paused: "Resume", ready: "Start", retry: "Retry",
    finished: "Play Again", lost: "Try Again"}[mode] || "Waiting";
  $("action").disabled = !ready || !mode;
  $("left").disabled = $("right").disabled = !ready || mode !== "playing";
  $("message").textContent = message;
}

function scoreboard(text) {
  let score;
  try { score = JSON.parse(text); } catch { return; }
  if (!ready || !["ready", "playing", "paused", "lost", "finished"].includes(score?.mode)) return;
  clearTimeout(handshake);
  $("points").textContent = "Pearls  " + score.pearls;
  $("lives").textContent = "Lives " + score.lives + " / Wave " + score.wave + " of 12";
  controls(score.mode, {
    ready: "Steer for pearls. Avoid the jellyfish.",
    playing: "Tap an arrow to change lanes.",
    paused: "Dive paused.",
    finished: "Dive complete! " + score.pearls + " of 12 pearls.",
    lost: "Out of air! " + score.pearls + " of 12 pearls."
  }[score.mode]);
}

// Buttons send discrete commands. Preserve a fast double tap without
// flooding the bridge. Each session gets its own short, ordered queue.
function sender(id) {
  const queue = [];
  async function drain() {
    while (session === id && queue.length && ready) {
      try {
        await display.postMessage(id, queue[0]);
      } catch {
        if (session === id && ready) controls("retry", "Command missed. Check the display.");
      }
      await new Promise(resolve => setTimeout(resolve, 65));
      queue.shift();
    }
    queue.length = 0;
  }
  return input => {
    if (queue.length >= 4) return;
    queue.push(input);
    if (queue.length === 1) drain();
  };
}
let send;

// Never replay a missed move. Ask for the current state and let the user
// retry if the page was not ready to reply. No continuous polling.
function checkGame() {
  clearTimeout(handshake);
  controls(null, "Connecting to the game...");
  handshake = setTimeout(() => controls("retry", "No reply yet. Check the display."), 2000);
  send("status");
}

function reset(message) {
  generation++;
  clearTimeout(handshake);
  revision = -1;
  practice?.remove();
  session = practice = send = null;
  ready = false;
  lock(false);
  board(false);
  notice(message);
}

function apply(state) {
  if (practice) return;
  if (!state?.session || state.mode !== "html") {
    if (session) reset("Display session ended. Reconnect or practice here.");
    return;
  }
  // The ready event can arrive before the initial pending reply.
  if (session === state.session && state.revision < revision) return;
  revision = state.revision;
  const newPage = session !== state.session || !ready;
  if (session !== state.session) {
    session = state.session;
    send = sender(session);
    $("points").textContent = "Reef Relay";
    $("lives").textContent = "";
    board(true);
  }
  ready = state.presenting;
  if (!ready) {
    clearTimeout(handshake);
    controls(null, "Connect a display. You can end the session at any time.");
  } else if (newPage) checkGame();
  else send("status");
}

async function refresh() {
  if (practice || busy) return;
  const ticket = generation;
  try {
    const caps = await api?.device?.getCapabilities?.();
    if (ticket !== generation) return;
    supported = caps?.htmlPresentation && ["getState", "startHTML", "postMessage", "stop"]
      .every(name => typeof display?.[name] === "function");
    lock(false);
    if (!supported) {
      if (api) notice("Save a copy on iPhone or iPad to use an external display, or practice here.");
      return;
    }
    const state = await display.getState();
    if (ticket === generation) apply(state);
  } catch {
    if (ticket === generation) notice("Could not check the display. Try again or practice here.");
  }
}

$("play").onclick = async () => {
  if (busy || !supported || session || practice) return;
  const ticket = ++generation;
  lock(true);
  notice("Approve the external display in HTML to App.");
  try {
    const state = await display.startHTML({path});
    if (ticket === generation) apply(state);
  } catch (error) {
    if (ticket === generation) notice(error.message || "Presentation cancelled.");
  } finally {
    if (ticket === generation) lock(false);
  }
};

$("practice").onclick = () => {
  if (busy || session || practice) return;
  generation++;
  // Use the same page and commands locally. Only this frame can reply.
  practice = document.createElement("iframe");
  practice.title = "Reef Relay practice";
  practice.sandbox = "allow-scripts";
  practice.src = path;
  practice.tabIndex = -1;
  board(true);
  controls(null, "Preparing practice...");
  ready = true;
  send = command => practice.contentWindow.postMessage(command, "*");
  $("stage").prepend(practice);
};

$("exit").onclick = async () => {
  if (busy) return;
  if (practice) {
    reset("Practice ended. Ready for the big screen?");
    refresh();
    return;
  }
  lock(true);
  const ticket = ++generation;
  try {
    await display.stop();
    if (ticket === generation) reset("Session ended.");
  } catch {
    if (ticket === generation) $("message").textContent = "Could not stop. Try again.";
  } finally {
    if (ticket === generation) lock(false);
  }
};

$("action").onclick = () => {
  if (mode === "retry") checkGame();
  else send(mode === "playing" ? "pause" : mode === "paused" ? "resume" : "start");
};
for (const key of ["left", "right"]) $(key).onclick = () => send(key);
addEventListener("keydown", event => {
  if (!ready || event.repeat) return;
  const id = {ArrowLeft:"left", ArrowRight:"right", " ":"action", Escape:"exit"}[event.key];
  if (id) {
    event.preventDefault();
    $(id).click();
  }
});

addEventListener("message", e => {
  if (practice && e.source === practice.contentWindow) scoreboard(e.data);
});
addEventListener("htmltoapp-displaymessage", ({detail}) => {
  if (session && detail?.session === session) scoreboard(detail.message);
});
addEventListener("htmltoapp-displaychange", ({detail}) => apply(detail));
addEventListener("htmltoapp-suspend", () => reset("Session ended. Connect a display or practice here."));
addEventListener("htmltoapp-resume", refresh);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && mode === "playing" && ready) send("pause");
  else if (!document.hidden) refresh();
});
refresh();
