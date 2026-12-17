const storage = api?.storage;
const editor = byId("text");
const files = byId("files");
const prefix = "notes/";
let available = false;
let current = "";
let saved = editor.value;

function refreshButtons() {
    const dirty = editor.value !== saved;
    byId("save").disabled = !available || !editor.value.trim();
    byId("new").disabled = !available || dirty;
    byId("discard").hidden = !dirty;
    byId("import").disabled = dirty;
    files.disabled = !available || !files.value || dirty;
    byId("open").disabled = byId("delete").disabled = files.disabled;
    byId("confirm").hidden = true;
}

function display(key, value) {
    current = key;
    saved = editor.value = value;
    byId("path").textContent = key || "Unsaved draft";
    refreshButtons();
}

// Keys are names inside this project's store. A prefix lets one project
// keep notes separate from other data without requiring real directories.
async function refreshList() {
    const keys = (await storage.list(prefix)).filter(key => /^notes\/\d+\.txt$/.test(key)).reverse();
    files.replaceChildren();
    for (const key of keys) {
        const time = Number(key.slice(prefix.length, -4));
        files.add(new Option(new Date(time).toLocaleString(), key));
    }
    if (!keys.length) files.add(new Option("No notes yet", ""));
    if (keys.includes(current)) files.value = current;
    refreshButtons();
    const usage = await storage.usage();
    byId("usage").textContent = usage.bytes.toLocaleString() + " bytes used across "
        + usage.count + " files. Quota " + (usage.quota / 1024 ** 2) + " MiB.";
}

editor.oninput = files.onchange = refreshButtons;
byId("discard").onclick = () => { editor.value = saved; refreshButtons(); };
byId("new").onclick = () => {
    display("", "");
    editor.focus();
    say("Type a new note.");
};
byId("save").onclick = () => runTask("Saving note...", async () => {
    const key = current || prefix + Date.now() + ".txt";
    await storage.write(key, editor.value);
    display(key, editor.value);
    await refreshList();
    say("Saved. Open it again to read the stored file.");
});

byId("open").onclick = () => runTask("Reading note...", async () => {
    const file = await storage.read(files.value);
    display(files.value, await file.text());
    say("Loaded from private storage.");
});

byId("delete").onclick = () => { byId("confirm").hidden = false; };
byId("cancel").onclick = refreshButtons;
byId("remove").onclick = () => runTask("Deleting note...", async () => {
    await storage.remove(files.value);
    if (files.value === current) display("", "");
    await refreshList();
    say("Note removed.");
});

runTask("Checking private storage...", async () => {
    // The revision is diagnostic only. Gate the feature on its actual flag.
    byId("version").textContent = api?.bridgeVersion ? "Bridge " + api.bridgeVersion : "";
    const caps = await capabilities();
    available = !!caps.storage && !!storage;
    if (!available) return say("Save an editable copy to use private storage.");
    refreshButtons();
    await refreshList();
    await setupImports(caps);
    say("Try saving the sample or type your own note.");
});

// Choose the document before reading it. One open ZIP owns one native handle.
async function setupImports(caps) {
    const documents = byId("documents");
    const isText = name => /\.(txt|md)$/i.test(name);
    const maxBytes = 16384;
    let archive, readDocument;
    function showDocuments(names, read) {
        documents.replaceChildren();
        for (const name of names) documents.add(new Option(name, name));
        readDocument = read;
        byId("source-row").hidden = byId("import-row").hidden = !names.length;
        say(names.length ? "Choose a document. Save or discard any edits first." : "No TXT or Markdown files found.");
    }
    async function closeList() {
        const book = archive;
        archive = readDocument = null;
        byId("source-row").hidden = byId("import-row").hidden = true;
        documents.replaceChildren();
        await book?.close();
    }
    function decode(bytes) {
        if (bytes.byteLength > maxBytes) throw Error("Choose a file up to 16 KiB.");
        return new TextDecoder("utf-8", {fatal: true}).decode(bytes);
    }

    byId("zip").hidden = !caps.archive;
    byId("zip").onclick = () => runTask("Choosing a ZIP...", async () => {
        await closeList();
        archive = await api.archive.open();
        const names = archive.list().filter(isText);
        showDocuments(names, async name => decode(await (await archive.read(name)).arrayBuffer()));
        if (!names.length) await closeList();
    });

    // Opening a file in Files or Finder provides only that selection, not its folder.
    function accept(items) {
        const item = items?.find(file => isText(file.name) && file.size <= maxBytes);
        byId("incoming").hidden = !item;
        byId("incoming").onclick = item && (() => runTask("Opening selection...", async () => {
            await closeList();
            showDocuments([item.name], async () => (await api.fs.readText(item)).text);
        }));
        byId("sources").hidden = !(item || caps.archive || caps.folders);
    }
    addEventListener("htmltoapp-open", e => accept(e.detail.items));
    accept(api.launchItems);

    if (caps.folders) {
        const folder = byId("folder"), disconnect = byId("disconnect");
        folder.hidden = false;
        let ready = false;
        async function sync() {
            const state = await api.folders.status();
            disconnect.hidden = !state.connected && !state.needsReconnect;
            folder.textContent = state.needsReconnect ? "Reconnect folder" :
                state.connected ? "List folder" : "Connect folder";
            ready = state.connected && !state.needsReconnect;
        }
        folder.onclick = () => runTask("Listing documents...", async () => {
            if (!ready) {
                await api.folders.connect("read");
                await sync();
                if (!ready) return say("Choose a folder to connect.");
            }
            await closeList();
            const page = await api.folders.list("", 0, 200).finally(sync);
            const names = page.entries.filter(f => f.kind === "file" && isText(f.name)).map(f => f.name);
            showDocuments(names, async name => {
                const file = await api.folders.read(name, 0, maxBytes);
                if (!file.eof) throw Error("Choose a file up to 16 KiB.");
                return decode(Uint8Array.from(atob(file.base64), c => c.charCodeAt(0)));
            });
            if (page.truncated || page.nextOffset != null) say("Showing matches from the first 200 entries. Choose a smaller folder for more.");
        });
        disconnect.onclick = () => runTask("Disconnecting...", async () => {
            await api.folders.disconnect();
            await closeList();
            await sync();
            say("Disconnected. The original files are unchanged.");
        });
        await sync();
        addEventListener("htmltoapp-resume", () => sync().catch(() => { ready = false; }));
    }
    byId("import").onclick = () => runTask("Reading draft...", async () => {
        const text = await readDocument(documents.value);
        if (!text.trim() || text.length > editor.maxLength) throw Error("Choose a note with 1 to 4,096 characters.");
        await closeList();
        display("", "");
        editor.value = text;
        refreshButtons();
        say("Draft ready. Save the note to keep a private copy.");
    });
    byId("close-source").onclick = () => runTask("List closed.", closeList);
    addEventListener("pagehide", () => closeList().catch(() => {}));
}
