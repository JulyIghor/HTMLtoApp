const maxGuests = 3;
const maxBytes = 4096;
const sendInterval = 100; // 10 Hz per peer, below Nearby's 12 sends per second.
const encoder = new TextEncoder();
const events = [
  "htmltoapp-nearbypaired",
  "htmltoapp-nearbymessage",
  "htmltoapp-nearbypeerdisconnect",
  "htmltoapp-nearbydisconnect",
];

function fits(text) {
  return typeof text === "string" && text.length <= maxBytes &&
    encoder.encode(text).length <= maxBytes;
}

function isPacket(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function createNetwork(api, caps, onChange, onPacket) {
  const nearby = api?.nearby;
  const target = globalThis.window ?? globalThis;
  let current = null;
  let attempt = 0;

  async function disconnect(session) {
    try {
      await nearby.disconnect(session);
    } catch {
      // Suspension or a remote disconnect can already have ended the grant.
    }
  }

  function hidden() {
    if (target.document.hidden && current?.session) leave();
  }

  function finish(local) {
    const link = current;
    if (!link) return;
    current = null;
    for (const name of events) target.removeEventListener(name, receive);
    target.removeEventListener("htmltoapp-suspend", leave);
    target.removeEventListener("pagehide", leave);
    target.document?.removeEventListener("visibilitychange", hidden);
    for (const peer of link.peers.values()) clearTimeout(peer.timer);
    link.peers.clear();
    link.early.length = 0;
    if (link.session) {
      if (local) void disconnect(link.session);
      onChange("closed");
    }
  }

  function leave() {
    finish(true);
  }

  async function start(method) {
    if (current) throw new Error("A Nearby request or session is already active.");
    if (!caps?.nearby || ![method, "send", "disconnect"].every(key => typeof nearby?.[key] === "function")) {
      throw new Error("Nearby is unavailable on this device.");
    }

    const multi = method === "host" && !!caps.nearbyMultiPeer;
    const link = {
      role: method === "host" ? "host" : "guest",
      multi,
      // Older single-peer bridges omit peerId on both pairing and messages.
      fallbackId: multi ? undefined : `single-${++attempt}`,
      session: null,
      early: [],
      peers: new Map(),
    };
    current = link;
    for (const name of events) target.addEventListener(name, receive);
    target.addEventListener("htmltoapp-suspend", leave);
    target.addEventListener("pagehide", leave);
    target.document?.addEventListener("visibilitychange", hidden);

    try {
      // The first native call must run in the original tap handler.
      const result = await (multi ? nearby.host({ maxPeers: maxGuests }) : nearby[method]());
      const session = result?.session;
      if (typeof session !== "string" || !session) throw new Error("No Nearby session returned.");
      if (current !== link) {
        void disconnect(session);
        return false;
      }
      link.session = session;
    } catch (error) {
      if (current !== link) return false;
      finish(false);
      throw error;
    }

    // Native events can precede the promise result. Replay only this attempt.
    for (const event of link.early.splice(0)) {
      if (current !== link) break;
      receive(event);
    }
    return current === link;
  }

  function receive({ type, detail }) {
    const link = current;
    if (!link || !detail?.session) return;
    if (type === "htmltoapp-nearbymessage" && !fits(detail.text)) return;
    if (!link.session) {
      if (link.early.length < 32) link.early.push({ type, detail });
      return;
    }
    if (detail.session !== link.session) return;
    if (type === "htmltoapp-nearbydisconnect") {
      finish(false);
      return;
    }

    const id = detail.peerId === undefined ? link.fallbackId : detail.peerId;
    if (typeof id !== "string" || !id) return;
    const peer = link.peers.get(id);
    if (type === "htmltoapp-nearbypaired") {
      if (peer || link.peers.size >= (link.multi ? maxGuests : 1)) return;
      link.peers.set(id, { id, queued: null, busy: false, next: 0, timer: null });
      onChange("paired", id);
    } else if (peer && type === "htmltoapp-nearbypeerdisconnect" && link.multi) {
      clearTimeout(peer.timer);
      link.peers.delete(id);
      onChange("lost", id);
    } else if (peer && type === "htmltoapp-nearbymessage") {
      let packet;
      try {
        packet = JSON.parse(detail.text);
      } catch {
        return;
      }
      if (isPacket(packet)) onPacket(packet, id);
    }
  }

  // Each peer owns one native write and one replaceable, serialized snapshot.
  async function flush(link, peer) {
    if (current !== link || link.peers.get(peer.id) !== peer) return;
    if (peer.busy || peer.timer !== null || !peer.queued) return;
    const now = performance.now();
    if (now < peer.next) {
      peer.timer = setTimeout(() => {
        peer.timer = null;
        void flush(link, peer);
      }, Math.ceil(peer.next - now));
      return;
    }

    const text = peer.queued;
    peer.queued = null;
    peer.busy = true;
    peer.next = now + sendInterval;
    try {
      if (link.multi) await nearby.send(link.session, text, peer.id);
      else await nearby.send(link.session, text);
    } catch {
      // Drop failed snapshots. Native disconnect events own peer lifetime.
    } finally {
      peer.busy = false;
      void flush(link, peer);
    }
  }

  function send(packet, peerId) {
    const link = current;
    if (!link?.peers.size || !isPacket(packet)) return;
    if (peerId != null && !link.peers.has(peerId)) return;
    let text;
    try {
      text = JSON.stringify(packet);
    } catch {
      return;
    }
    if (!fits(text) || text[0] !== "{") return;
    for (const peer of link.peers.values()) {
      if (peerId != null && peer.id !== peerId) continue;
      peer.queued = text;
      void flush(link, peer);
    }
  }

  return {
    host: () => start("host"),
    join: () => start("join"),
    leave,
    send,
    get role() { return current?.session ? current.role : ""; },
    get peers() { return current ? [...current.peers.keys()] : []; },
  };
}
