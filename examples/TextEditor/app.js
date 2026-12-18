import { bindFilePicker, saveCopy } from "../GalleryKit/files.js";

const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "markdown",
  "html",
  "htm",
  "css",
  "js",
  "json",
  "xml",
  "csv",
  "log",
  "yml",
  "yaml"
]);
let droppedItemCounter = 0;

const state = {
  runtime: defaultRuntime(),
  roots: [],
  rootKey: "",
  entries: [],
  currentFolderPath: "",
  currentDocument: null,
  savedText: "",
  dirty: false,
  busy: false,
  status: "Ready",
  statusTone: "muted",
  selectedRelativePath: "",
  selectedIsDirectory: false
};

const rootList = document.getElementById("rootList");
const entryList = document.getElementById("entryList");
const browserTitle = document.getElementById("browserTitle");
const browserPath = document.getElementById("browserPath");
const upButton = document.getElementById("upButton");
const refreshButton = document.getElementById("refreshButton");
const newFileButton = document.getElementById("newFileButton");
const newFolderButton = document.getElementById("newFolderButton");
const deleteButton = document.getElementById("deleteButton");
const editorTitle = document.getElementById("editorTitle");
const editorMeta = document.getElementById("editorMeta");
const roleBadge = document.getElementById("roleBadge");
const writeBadge = document.getElementById("writeBadge");
const saveButton = document.getElementById("saveButton");
const copyButton = document.getElementById("copyButton");
const openButton = document.getElementById("openFile");
const reloadButton = document.getElementById("reloadButton");
const editor = document.getElementById("editor");
const emptyEditor = document.getElementById("emptyEditor");
const statusLine = document.getElementById("statusLine");
const statusText = document.getElementById("statusText");
const footMeta = document.getElementById("footMeta");
const dropOverlay = document.getElementById("dropOverlay");
let dropDepth = 0;

function defaultRuntime() {
  return {
    enabled: false,
    role: "viewer",
    allowFiles: false,
    allowFolders: false,
    canWriteBack: false
  };
}

function bridge() {
  return window.HTMLtoApp && window.HTMLtoApp.fs ? window.HTMLtoApp.fs : null;
}

function currentRoot() {
  return state.roots.find((item) => makeRootKey(item) === state.rootKey) || null;
}

function itemIdOf(item) {
  return (item && (item.id || item.itemId)) || "";
}

function makeRootKey(item) {
  return `${itemIdOf(item)}::${item && item.path ? item.path : ""}`;
}

function basename(path) {
  if (!path) return "";
  const pieces = String(path).split("/").filter(Boolean);
  return pieces.length ? pieces[pieces.length - 1] : "";
}

function dirname(path) {
  if (!path) return "";
  const pieces = String(path).split("/").filter(Boolean);
  if (pieces.length <= 1) return "";
  return pieces.slice(0, -1).join("/");
}

function joinRelativePath(base, leaf) {
  const cleanBase = String(base || "").replace(/^\/+|\/+$/g, "");
  const cleanLeaf = String(leaf || "").replace(/^\/+|\/+$/g, "");
  if (!cleanBase) return cleanLeaf;
  if (!cleanLeaf) return cleanBase;
  return `${cleanBase}/${cleanLeaf}`;
}

function extensionOf(name) {
  const dot = String(name || "").lastIndexOf(".");
  return dot === -1
    ? ""
    : String(name)
        .slice(dot + 1)
        .toLowerCase();
}

function isProbablyText(name) {
  return TEXT_EXTENSIONS.has(extensionOf(name));
}

function compareEntries(a, b) {
  if (!!a.isDirectory !== !!b.isDirectory) return a.isDirectory ? -1 : 1;
  return String(a.name || "").localeCompare(String(b.name || ""), undefined, {
    numeric: true,
    sensitivity: "base"
  });
}

function setStatus(message, tone = "muted") {
  state.status = message || "Ready";
  state.statusTone = tone;
  statusLine.className = `status ${tone === "muted" ? "" : tone}`.trim();
  statusText.textContent = state.status;
}

function setEditorContent(text) {
  const value = text == null ? "" : String(text);
  if (editor.value !== value) editor.value = value;
}

function resetEditor(message) {
  state.currentDocument = null;
  state.savedText = "";
  state.dirty = false;
  setEditorContent("");
  editor.disabled = true;
  editor.hidden = true;
  emptyEditor.hidden = false;
  editorTitle.textContent = "No file opened";
  editorMeta.textContent = message;
  footMeta.textContent = "Cmd/Ctrl+S saves the current document.";
  renderButtons();
}

// A browser drop supplies a readable File, not permission to overwrite the original.
// For Finder items, ask the runtime whether this export can write changes back.
function canMutate() {
  const root = currentRoot();
  return !!(root && !root.droppedFile && root.writable && state.runtime.canWriteBack);
}

function canSave() {
  const doc = state.currentDocument;
  return !!(doc?.writable && doc.itemId === currentRoot()?.id && canMutate() &&
    typeof bridge()?.writeText === "function");
}

function canCreateInsideCurrentFolder() {
  const root = currentRoot();
  return !!(root && root.isDirectory && canMutate());
}

function canDeleteSelection() {
  const root = currentRoot();
  return !!(root && root.isDirectory && canMutate() && state.selectedRelativePath);
}

// Check before navigation, not just on Save. Opening another document would replace this buffer.
function confirmDiscardIfNeeded(reason) {
  if (!state.dirty) return true;
  return window.confirm(`Discard unsaved changes before ${reason}?`);
}

function normalizeRoots(items) {
  return (Array.isArray(items) ? items : [])
    .filter(Boolean)
    .map((item) => ({
      ...item,
      id: item.id || item.itemId || "",
      itemId: item.itemId || item.id || ""
    }))
    .filter((item) => item.id);
}

function dedupeRoots(items) {
  const byKey = new Map();
  for (const item of items) byKey.set(makeRootKey(item), item);
  return Array.from(byKey.values());
}

function makeDroppedRoot(file, explicitPath = "") {
  const rawPath = explicitPath || file.webkitRelativePath || file.name;
  const path = String(rawPath || file.name || "Dropped file").replace(/^\/+/, "");
  const id = `drop-${Date.now()}-${++droppedItemCounter}`;
  return {
    id,
    itemId: id,
    name: file.name || basename(path) || "Dropped file",
    path,
    isDirectory: false,
    droppedFile: file
  };
}

function collectDroppedFiles(dataTransfer) {
  return GalleryActivity.dropped(dataTransfer, makeDroppedRoot, isProbablyText);
}

function dragHasFiles(event) {
  return !!(
    event.dataTransfer && Array.from(event.dataTransfer.types || []).includes("Files")
  );
}

function showDropOverlay() {
  dropOverlay.hidden = false;
}

function hideDropOverlay() {
  dropDepth = 0;
  dropOverlay.hidden = true;
}

function updateRuntime(runtime) {
  state.runtime = Object.assign(defaultRuntime(), runtime || {});
  const folders = state.runtime.allowFolders && typeof bridge()?.list === "function";
  document.querySelector(".app").classList.toggle("files-only", !folders);
  document.querySelector(".lead").textContent = folders
    ? "Choose text files or drop a folder. Choose Export App for Finder support on Mac."
    : "Choose text files to edit and save as copies.";
  renderButtons();
}

function renderRoots() {
  GalleryActivity.cancelRows(rootList);
  rootList.innerHTML = "";

  if (!state.roots.length) {
    const empty = document.createElement("div");
    empty.className = "empty-panel";
    empty.textContent = "Opened files appear here.";
    rootList.appendChild(empty);
    return;
  }

  return GalleryActivity.rows(rootList, state.roots, "Listing opened files", item => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `list-button${makeRootKey(item) === state.rootKey ? " active" : ""}`;
    button.addEventListener("click", async () => {
      await selectRoot(item);
    });

    const title = document.createElement("div");
    title.className = "list-title";
    title.textContent = `${item.isDirectory ? "Folder" : "File"}  ${item.name || "Untitled"}`;

    const meta = document.createElement("div");
    meta.className = "list-meta";
    meta.textContent = item.path || "";

    button.appendChild(title);
    button.appendChild(meta);
    rootList.appendChild(button);
  });
}

function renderBrowser() {
  GalleryActivity.cancelRows(entryList);
  const root = currentRoot();

  if (!root) {
    browserTitle.textContent = "No item selected";
    browserPath.textContent = "Waiting for launch items";
    entryList.innerHTML = "";
    const empty = document.createElement("div");
    empty.className = "empty-panel";
    empty.textContent = "Drop a folder here to browse its files.";
    entryList.appendChild(empty);
    renderButtons();
    return;
  }

  browserTitle.textContent = root.name || "Untitled";

  if (!root.isDirectory) {
    browserPath.textContent = "Direct file mode";
    entryList.innerHTML = "";
    const empty = document.createElement("div");
    empty.className = "empty-panel";
    empty.textContent = canSave() && !state.runtime.saveAsOnly
      ? "Save replaces the original file."
      : "Save a separate copy to keep your changes.";
    entryList.appendChild(empty);
    renderButtons();
    return;
  }

  browserPath.textContent = state.currentFolderPath ? `/${state.currentFolderPath}` : "/";
  entryList.innerHTML = "";

  if (!state.entries.length) {
    const empty = document.createElement("div");
    empty.className = "empty-panel";
    empty.textContent =
      "This folder is empty. Create a file or folder with the controls above.";
    entryList.appendChild(empty);
    renderButtons();
    return;
  }

  GalleryActivity.rows(entryList, state.entries, "Listing folder contents", entry => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `entry-button${entry.relativePath === state.selectedRelativePath ? " active" : ""}`;
    button.addEventListener("click", async () => {
      if (entry.isDirectory) {
        state.selectedRelativePath = entry.relativePath || "";
        state.selectedIsDirectory = true;
        renderButtons();
        await loadFolder(entry.relativePath || "");
        return;
      }
      await openDocument(
        root,
        entry.relativePath || "",
        entry.name || basename(entry.relativePath || "")
      );
    });

    const title = document.createElement("div");
    title.className = "entry-title";
    title.textContent = entry.name || "Untitled";

    const type = document.createElement("span");
    type.className = `entry-type${entry.isDirectory ? " folder" : ""}`;
    type.textContent = entry.isDirectory ? "Folder" : "File";
    title.appendChild(type);

    const meta = document.createElement("div");
    meta.className = "entry-meta";
    meta.textContent = entry.relativePath || entry.path || "";

    button.appendChild(title);
    button.appendChild(meta);
    entryList.appendChild(button);
  });

  renderButtons();
}

function renderButtons() {
  const root = currentRoot();
  const hasDocument = !!state.currentDocument;
  const canRefresh = !!root && !state.busy;
  const nativeSave = canSave();
  const copyOnly = !nativeSave || state.runtime.saveAsOnly;
  openButton.disabled = state.busy;
  saveButton.hidden = hasDocument && !nativeSave;
  saveButton.disabled = !nativeSave || state.busy;
  saveButton.textContent = state.runtime.saveAsOnly ? "Save As..." : "Save";
  copyButton.hidden = !hasDocument || nativeSave;
  copyButton.disabled = copyButton.hidden || state.busy;
  roleBadge.textContent = state.runtime.role === "editor" && !root?.droppedFile ? "Editor" : "Viewer";
  writeBadge.textContent = !hasDocument ? "No file" : copyOnly ? "Copy only" : "Write Back";
  writeBadge.className = `badge ${copyOnly ? "warning" : "success"}`;
  reloadButton.disabled = !hasDocument || !canRefresh;
  upButton.disabled = !(root && root.isDirectory && state.currentFolderPath) || state.busy;
  refreshButton.disabled = !(root && root.isDirectory) || state.busy;
  newFileButton.disabled = !canCreateInsideCurrentFolder() || state.busy;
  newFolderButton.disabled = !canCreateInsideCurrentFolder() || state.busy;
  deleteButton.disabled = !canDeleteSelection() || state.busy;

  if (hasDocument) {
    editor.hidden = false;
    editor.disabled = false;
    emptyEditor.hidden = true;
    editorTitle.textContent =
      state.currentDocument.name ||
      basename(state.currentDocument.relativePath || "") ||
      "Untitled";
    editorMeta.textContent = copyOnly
      ? "Save a separate UTF-8 copy. The original stays unchanged."
      : "Save replaces " + (state.currentDocument.path || state.currentDocument.name);
    footMeta.textContent = `Encoding: ${state.currentDocument.encoding || "utf-8"}${state.dirty ? "  •  Unsaved changes" : "  •  Saved"}`;
  } else {
    editor.hidden = true;
    editor.disabled = true;
    emptyEditor.hidden = false;
  }
}

async function handleLaunchItems(items, replaceExisting) {
  const normalized = normalizeRoots(items);
  if (!normalized.length && !replaceExisting) return;
  if (replaceExisting && !confirmDiscardIfNeeded("opening another selection")) return;

  const previousKey = state.rootKey;
  state.roots = replaceExisting ? normalized : dedupeRoots(state.roots.concat(normalized));
  renderRoots();

  if (!state.roots.length) {
    state.rootKey = "";
    state.entries = [];
    state.currentFolderPath = "";
    state.selectedRelativePath = "";
    state.selectedIsDirectory = false;
    resetEditor("Open a file or folder to begin.");
    renderBrowser();
    return;
  }

  const selected = state.roots.find((item) => makeRootKey(item) === previousKey);
  if (selected) {
    renderBrowser();
    return;
  }

  const nextRoot = state.roots[0];
  state.rootKey = makeRootKey(nextRoot);
  await hydrateSelectedRoot(false);
}

async function selectRoot(root) {
  const key = makeRootKey(root);
  if (key === state.rootKey) return;
  if (!confirmDiscardIfNeeded(`opening ${root.name || "another item"}`)) return;
  state.rootKey = key;
  await hydrateSelectedRoot(false);
}

async function hydrateSelectedRoot(autoOpenFirstTextFile) {
  const root = currentRoot();
  state.entries = [];
  state.currentFolderPath = "";
  state.selectedRelativePath = "";
  state.selectedIsDirectory = false;
  state.currentDocument = null;
  state.savedText = "";
  state.dirty = false;
  setEditorContent("");
  renderRoots();

  if (!root) {
    resetEditor("Open a file or folder to begin.");
    renderBrowser();
    return;
  }

  if (root.isDirectory) {
    resetEditor("Select a text file from the folder, or create a new one.");
    await loadFolder("", autoOpenFirstTextFile);
    return;
  }

  await openDocument(root, "", root.name || "Untitled", false);
}

// Address an entry by its root item ID and a path relative to that root, not by an absolute Mac path.
async function loadFolder(relativePath, autoOpenFirstTextFile = false) {
  const fs = bridge();
  const root = currentRoot();
  if (!fs || !root || !root.isDirectory) return;

  state.busy = true;
  renderButtons();
  setStatus(`Loading ${relativePath || "/"}...`);

  try {
    const listing = await GalleryActivity.run("Reading " + (relativePath || root.name) + "...", () => fs.list(root.id, relativePath || ""));
    state.currentFolderPath = listing.relativePath || relativePath || "";
    state.entries = Array.isArray(listing.entries)
      ? listing.entries.slice().sort(compareEntries)
      : [];
    renderBrowser();
    setStatus(`Loaded ${state.currentFolderPath || "/"}`, "success");

    if (autoOpenFirstTextFile && !state.currentDocument) {
      const firstTextFile = state.entries.find(
        (entry) => !entry.isDirectory && isProbablyText(entry.name)
      );
      if (firstTextFile)
        await openDocument(
          root,
          firstTextFile.relativePath || "",
          firstTextFile.name || "Untitled",
          false
        );
    }
  } catch (error) {
    setStatus(error && error.message ? error.message : "Failed to list folder.", "error");
  } finally {
    state.busy = false;
    renderButtons();
  }
}

async function openDocument(root, relativePath, fallbackName, confirmDiscard = true) {
  if (!root) return;

  const targetPath = relativePath || "";
  const label = fallbackName || basename(targetPath) || root.name || "file";
  if (confirmDiscard && !confirmDiscardIfNeeded(`opening ${label}`)) return;

  if (root.droppedFile) {
    state.busy = true;
    renderButtons();
    setStatus(`Opening ${label}...`);

    try {
      if (root.droppedFile.size > 8 * 1024 * 1024) throw Error("Choose a text file up to 8 MiB.");
      const text = await GalleryActivity.run("Reading " + label + "...", () => root.droppedFile.text());
      if (currentRoot() !== root) return;
      state.currentDocument = {
        itemId: root.id,
        relativePath: "",
        name: root.name || label,
        path: root.path || root.name || "",
        encoding: "utf-8",
        droppedFile: true
      };
      state.savedText = text || "";
      state.dirty = false;
      state.selectedRelativePath = "";
      state.selectedIsDirectory = false;
      setEditorContent(state.savedText);
      emptyEditor.hidden = true;
      editor.disabled = false;
      setStatus(`Opened ${state.currentDocument.name}`, "success");
    } catch (error) {
      setStatus(
        error && error.message ? error.message : "Failed to open dropped file.",
        "error"
      );
    } finally {
      state.busy = false;
      renderBrowser();
      renderButtons();
    }
    return;
  }

  const fs = bridge();
  if (typeof fs?.readText !== "function") {
    setStatus("Use Open text files to choose a document.", "warning");
    return;
  }

  state.busy = true;
  renderButtons();
  setStatus(`Opening ${label}...`);

  try {
    const opened = await GalleryActivity.run("Reading " + label + "...", () => fs.readText(root.id, targetPath));
    if (currentRoot() !== root) return;
    state.currentDocument = {
      itemId: opened.itemId || root.id,
      writable: opened.writable ?? root.writable,
      relativePath: opened.relativePath || targetPath,
      name: opened.name || fallbackName || basename(targetPath) || root.name || "Untitled",
      path: opened.path || root.path || "",
      encoding: opened.encoding || "utf-8"
    };
    state.savedText = opened.text || "";
    state.dirty = false;
    state.selectedRelativePath = state.currentDocument.relativePath || "";
    state.selectedIsDirectory = false;
    setEditorContent(state.savedText);
    emptyEditor.hidden = true;
    editor.disabled = false;
    setStatus(`Opened ${state.currentDocument.name}`, "success");
  } catch (error) {
    setStatus(error && error.message ? error.message : "Failed to open file.", "error");
  } finally {
    state.busy = false;
    renderBrowser();
    renderButtons();
  }
}

// The host chooses between an authorized write-back and a confirmed Save As.
async function saveDocument() {
  const fs = bridge();
  if (state.busy || !canSave()) return;
  const doc = state.currentDocument, text = editor.value;

  state.busy = true;
  renderButtons();
  setStatus(`Saving ${state.currentDocument.name}...`);

  try {
    const result = await fs.writeText(
      doc.itemId,
      text,
      doc.relativePath || "",
      {
        encoding: state.runtime.saveAsOnly ? "utf-8" : doc.encoding || "utf-8",
        atomic: true,
        createIntermediates: true
      }
    );
    if (doc !== state.currentDocument) return;
    doc.encoding = result.encoding || doc.encoding || "utf-8";
    doc.path = result.path || doc.path;
    state.savedText = text;
    state.dirty = editor.value !== text;
    setStatus(`Saved ${doc.name}${result.savedCopy ? " as a copy" : ""}`, "success");
    if (currentRoot() && currentRoot().isDirectory)
      await loadFolder(state.currentFolderPath || "");
  } catch (error) {
    setStatus(error && error.message ? error.message : "Failed to save file.", "error");
  } finally {
    state.busy = false;
    renderButtons();
  }
}

async function reloadDocument() {
  const root = currentRoot();
  if (!root || !state.currentDocument) return;
  if (!confirmDiscardIfNeeded("reloading the current file")) return;
  await openDocument(
    root,
    state.currentDocument.relativePath || "",
    state.currentDocument.name || "Untitled",
    false
  );
}

async function createFile() {
  const fs = bridge();
  const root = currentRoot();
  if (!fs || !root || !root.isDirectory || !canMutate()) return;

  const input = window.prompt("Create file relative to the current folder:", "untitled.txt");
  if (!input) return;

  const targetPath = joinRelativePath(state.currentFolderPath, input.trim());
  if (!targetPath) return;

  state.busy = true;
  renderButtons();
  setStatus(`Creating ${basename(targetPath)}...`);

  try {
    await fs.writeText(root.id, "", targetPath, { atomic: true, createIntermediates: true });
    await loadFolder(state.currentFolderPath || "");
    await openDocument(root, targetPath, basename(targetPath), false);
    setStatus(`Created ${basename(targetPath)}`, "success");
  } catch (error) {
    setStatus(error && error.message ? error.message : "Failed to create file.", "error");
  } finally {
    state.busy = false;
    renderButtons();
  }
}

async function createFolder() {
  const fs = bridge();
  const root = currentRoot();
  if (!fs || !root || !root.isDirectory || !canMutate()) return;

  const input = window.prompt("Create folder relative to the current folder:", "drafts");
  if (!input) return;

  const targetPath = joinRelativePath(state.currentFolderPath, input.trim());
  if (!targetPath) return;

  state.busy = true;
  renderButtons();
  setStatus(`Creating ${basename(targetPath)}...`);

  try {
    await fs.createDirectory(root.id, targetPath, { createIntermediates: true });
    await loadFolder(state.currentFolderPath || "");
    state.selectedRelativePath = targetPath;
    state.selectedIsDirectory = true;
    renderBrowser();
    setStatus(`Created ${basename(targetPath)}`, "success");
  } catch (error) {
    setStatus(error && error.message ? error.message : "Failed to create folder.", "error");
  } finally {
    state.busy = false;
    renderButtons();
  }
}

async function deleteSelection() {
  const fs = bridge();
  const root = currentRoot();
  if (!fs || !root || !root.isDirectory || !state.selectedRelativePath || !canMutate())
    return;

  const label = basename(state.selectedRelativePath) || state.selectedRelativePath;
  const removingFolder = state.selectedIsDirectory;
  const reloadPath =
    removingFolder &&
    (state.currentFolderPath === state.selectedRelativePath ||
      state.currentFolderPath.startsWith(`${state.selectedRelativePath}/`))
      ? dirname(state.selectedRelativePath)
      : state.currentFolderPath;
  const confirmed = window.confirm(`Delete ${label}? This cannot be undone.`);
  if (!confirmed) return;

  state.busy = true;
  renderButtons();
  setStatus(`Deleting ${label}...`);

  try {
    await fs.remove(root.id, state.selectedRelativePath, { recursive: true });

    if (
      state.currentDocument &&
      (state.currentDocument.relativePath === state.selectedRelativePath ||
        state.currentDocument.relativePath.startsWith(`${state.selectedRelativePath}/`))
    ) {
      resetEditor("The selected file was removed. Choose another file or create a new one.");
    }

    state.selectedRelativePath = "";
    state.selectedIsDirectory = false;
    await loadFolder(reloadPath || "");
    setStatus(`Deleted ${label}`, "success");
  } catch (error) {
    setStatus(
      error && error.message ? error.message : "Failed to delete selection.",
      "error"
    );
  } finally {
    state.busy = false;
    renderButtons();
  }
}

async function refreshWorkspace() {
  const root = currentRoot();
  if (!root) return;

  if (root.isDirectory) {
    await loadFolder(state.currentFolderPath || "");
    return;
  }

  await reloadDocument();
}

editor.addEventListener("input", () => {
  if (!state.currentDocument) return;
  state.dirty = editor.value !== state.savedText;
  footMeta.textContent = `Encoding: ${state.currentDocument.encoding || "utf-8"}${state.dirty ? "  •  Unsaved changes" : "  •  Saved"}`;
  renderButtons();
});

bindFilePicker(openButton, document.getElementById("files"), files => {
  const roots = files.filter(file => isProbablyText(file.name)).map(file => makeDroppedRoot(file));
  if (roots.length) handleLaunchItems(roots, true);
  else setStatus("Choose a supported text file.", "warning");
});

copyButton.addEventListener("click", () => {
  if (!state.currentDocument || copyButton.disabled) return;
  const name = state.currentDocument.name || "Document.txt";
  saveCopy(new Blob([editor.value], { type: "text/plain;charset=utf-8" }), name.replace(/(\.[^.]+)?$/, " copy$1"));
  // The native picker can be cancelled. A download request is not proof of a save.
  setStatus("Copy requested. Finish saving in the file picker.");
});

saveButton.addEventListener("click", async () => {
  await saveDocument();
});

reloadButton.addEventListener("click", async () => {
  await reloadDocument();
});

refreshButton.addEventListener("click", async () => {
  await refreshWorkspace();
});

upButton.addEventListener("click", async () => {
  await loadFolder(dirname(state.currentFolderPath));
});

newFileButton.addEventListener("click", async () => {
  await createFile();
});

newFolderButton.addEventListener("click", async () => {
  await createFolder();
});

deleteButton.addEventListener("click", async () => {
  await deleteSelection();
});

window.addEventListener("keydown", async (event) => {
  const pressedSave =
    (event.metaKey || event.ctrlKey) && !event.shiftKey && event.key.toLowerCase() === "s";
  if (!pressedSave) return;
  event.preventDefault();
  if (canSave()) await saveDocument();
  else copyButton.click();
});

window.addEventListener("dragenter", (event) => {
  if (!dragHasFiles(event)) return;
  event.preventDefault();
  dropDepth += 1;
  showDropOverlay();
});

window.addEventListener("dragover", (event) => {
  if (!dragHasFiles(event)) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "copy";
  showDropOverlay();
});

window.addEventListener("dragleave", (event) => {
  if (!dragHasFiles(event)) return;
  dropDepth = Math.max(0, dropDepth - 1);
  if (dropDepth === 0) hideDropOverlay();
});

window.addEventListener("drop", async (event) => {
  if (!dragHasFiles(event)) return;
  event.preventDefault();
  hideDropOverlay();
  const files = await collectDroppedFiles(event.dataTransfer);
  if (files.length) {
    await handleLaunchItems(files, true);
  } else {
    setStatus("Drop text files or folders containing supported text files.", "warning");
  }
});

window.addEventListener("htmltoapp-open", async (event) => {
  const detail = event.detail || {};
  await handleLaunchItems(detail.items || [], !!detail.replaceExisting);
});

window.addEventListener("htmltoapp-runtime", (event) => {
  updateRuntime(event.detail || defaultRuntime());
});

updateRuntime((window.HTMLtoApp && window.HTMLtoApp.runtime) || defaultRuntime());
renderRoots();
renderBrowser();
resetEditor("Open a file to begin.");
handleLaunchItems((window.HTMLtoApp && window.HTMLtoApp.launchItems) || [], true);
