import {
  $,
  savePNG
} from "../GalleryKit/workshop.js";

const view = $("photo-canvas"),
  source = document.createElement("canvas");
const ctx = view.getContext("2d"),
  pixels = source.getContext("2d", {
    willReadFrequently: true
  });
const palette = [];
let cursor = [0.5, 0.5],
  caption = "Sample coast",
  ticket = 0,
  loading = false,
  saving = false;

function buttons() {
  $("pick").disabled = loading || palette.length >= 5;
  $("undo").disabled = !palette.length;
  $("library").disabled = $("paste").disabled = $("photo").disabled = $("choose").disabled = loading || saving;
  $("save").disabled = $("copy").disabled = loading || !palette.length || saving;
}

function paint() {
  view.width = source.width;
  view.height = source.height;
  ctx.drawImage(source, 0, 0);
  const x = cursor[0] * (view.width - 1),
    y = cursor[1] * (view.height - 1);
  const r = Math.max(4, Math.min(view.width, view.height) / 39);
  for (const [stroke, width] of [
      ["#172825", 4],
      ["white", 2]
    ]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function sampleCoast() {
  source.width = 720;
  source.height = 400;
  const sky = pixels.createLinearGradient(0, 0, 150, 300);
  sky.addColorStop(0, "#86b8c3");
  sky.addColorStop(.7, "#efbc91");
  sky.addColorStop(1, "#f0d99e");
  pixels.fillStyle = sky;
  pixels.fillRect(0, 0, 720, 400);
  pixels.fillStyle = "#f4d589";
  pixels.beginPath();
  pixels.arc(505, 105, 49, 0, Math.PI * 2);
  pixels.fill();

  function ridge(color, y, points) {
    pixels.fillStyle = color;
    pixels.beginPath();
    pixels.moveTo(0, y);
    for (const [x, h] of points) pixels.lineTo(x, h);
    pixels.lineTo(720, 400);
    pixels.lineTo(0, 400);
    pixels.fill();
  }
  ridge("#748c86", 220, [
    [130, 150],
    [180, 160],
    [265, 130],
    [365, 203],
    [450, 180],
    [590, 221],
    [720, 164]
  ]);
  ridge("#327579", 242, [
    [180, 222],
    [380, 226],
    [600, 213],
    [720, 226]
  ]);
  ridge("#dac394", 310, [
    [120, 290],
    [230, 302],
    [410, 275],
    [570, 254],
    [720, 270]
  ]);
  ridge("#905c4f", 337, [
    [105, 308],
    [178, 317],
    [267, 359],
    [404, 377],
    [590, 364],
    [720, 335]
  ]);
  for (let i = 0; i < 8; i++) {
    pixels.fillStyle = "#a5c9b5";
    pixels.fillRect(30 + i * 66, 240 + (i % 3) * 8, 23 + (i % 4) * 9, 2);
  }
  paint();
}
const api = window.HTMLtoApp;
if (api?.device?.getCapabilities) {
  api.device.getCapabilities().then(caps => {
    $("paste").hidden = !caps.clipboard || !api.clipboard?.readImage;
    $("copy").hidden = !caps.clipboard || !api.clipboard?.writeImage;
    $("library").hidden = !caps.photoPicker || !api.photos?.pick;
  }).catch(() => {});
}
$("choose").onclick = () => $("photo").click();
$("photo").onchange = () => openPicture($("photo").files[0]);
$("library").onclick = async () => {
  $("library").disabled = true;
  try {
    // Only the chosen image is returned. An empty selection keeps the current palette.
    const [photo] = await api.photos.pick({ kind: "image" });
    if (photo) await openPicture(photo);
  } catch (error) {
    $("status").textContent = error.message;
  } finally {
    buttons();
  }
};
$("paste").onclick = async () => {
  $("paste").disabled = true;
  try {
    const image = await api.clipboard.readImage();
    if (image) await openPicture(image);
    else $("status").textContent = "Paste cancelled.";
  } catch (error) {
    $("status").textContent = error.message;
  } finally {
    buttons();
  }
};

async function openPicture(file) {
  if (!file) return;
  const turn = ++ticket;
  loading = true;
  buttons();
  $("status").textContent = "Opening picture...";
  let url;
  try {
    if (file.size > 16 * 1024 * 1024) throw Error("Choose a picture smaller than 16 MB.");
    url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    await image.decode();
    if (turn !== ticket) return;
    if (!image.naturalWidth || !image.naturalHeight) throw Error();
    const k = Math.min(1, 840 / Math.max(image.naturalWidth, image.naturalHeight));
    // Stage the image first. An unreadable picture never clears the previous canvas.
    const stage = document.createElement("canvas");
    stage.width = Math.max(1, Math.round(k * image.naturalWidth));
    stage.height = Math.max(1, Math.round(k * image.naturalHeight));
    const c = stage.getContext("2d");
    c.fillStyle = "#fff";
    c.fillRect(0, 0, stage.width, stage.height);
    c.drawImage(image, 0, 0, stage.width, stage.height);
    c.getImageData(0, 0, 1, 1);
    source.width = stage.width;
    source.height = stage.height;
    pixels.drawImage(stage, 0, 0);
    caption = file.name || "Pasted image";
    cursor = [0.5, 0.5];
    paint();
    $("status").textContent = "Picture ready. Choose a point to collect a color.";
  } catch (error) {
    if (turn === ticket) $("status").textContent = file.size > 16 * 1024 * 1024 ? error.message :
      "This picture could not be sampled. Try a PNG or JPEG. Your previous picture was kept.";
  } finally {
    if (url) URL.revokeObjectURL(url);
    if (turn === ticket) {
      loading = false;
      $("photo").value = "";
      buttons();
    }
  }
}

function swatches() {
  $("swatches").replaceChildren(...palette.map(hex => {
    const item = document.createElement("li"),
      chip = document.createElement("i");
    chip.style.background = hex;
    chip.setAttribute("aria-hidden", "true");
    item.setAttribute("data-copyable", "");
    item.append(chip, hex);
    return item;
  }));
  buttons();
}

function pick() {
  if (loading) return;
  if (palette.length >= 5) {
    $("status").textContent = "Your palette is full. Undo a pick or save the card.";
    return;
  }
  const [x, y] = cursor, rgb = pixels.getImageData(Math.round(x * (source.width - 1)), Math.round(y * (source.height -
    1)), 1, 1).data;
  const hex = "#" + Array.from(rgb.slice(0, 3), n => n.toString(16).padStart(2, "0")).join("").toUpperCase();
  palette.push(hex);
  swatches();
  $("status").textContent = "Picked " + hex + ". " + palette.length + " of 5 colors.";
}
view.onclick = e => {
  if (loading) return;
  const b = view.getBoundingClientRect();
  cursor = [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height].map(v => Math.max(0, Math.min(1, v)));
  paint();
  pick();
};
view.onkeydown = e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const delta = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1]
  } [e.key];
  if (delta) {
    e.preventDefault();
    cursor = cursor.map((v, i) => Math.max(0, Math.min(1, v + delta[i] * 0.02)));
    paint();
  }
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    pick();
  }
};
$("pick").onclick = pick;
$("undo").onclick = () => {
  palette.pop();
  swatches();
  $("status").textContent = "Last pick removed.";
};
$("save").onclick = $("copy").onclick = async event => {
  const copy = event.currentTarget.id === "copy";
  saving = true;
  buttons();
  $("status").textContent = "Preparing your palette...";
  try {
    const card = document.createElement("canvas");
    card.width = 840;
    card.height = 340;
    const c = card.getContext("2d");
    c.fillStyle = "#faf2e2";
    c.fillRect(0, 0, 840, 340);
    c.fillStyle = "#243831";
    c.font = "bold 32px system-ui";
    c.fillText("Color Walk", 24, 50);
    c.font = "18px system-ui";
    c.fillText(caption, 24, 80, 792);
    const width = 792 / palette.length;
    palette.forEach((hex, i) => {
      c.fillStyle = hex;
      c.fillRect(24 + i * width, 103, width, 168);
      c.fillStyle = "#243831";
      c.font = "20px monospace";
      c.fillText(hex, 26 + i * width, 305);
    });
    if (copy) {
      const image = await new Promise(resolve => card.toBlob(resolve, "image/png"));
      if (!image) throw Error("Could not create the palette image.");
      const copied = await api.clipboard.writeImage(image);
      $("status").textContent = copied ? "Palette copied." : "Copy cancelled.";
    } else {
      await savePNG(card, "Color-Walk.png");
      $("status").textContent = "Choose where to save the palette.";
    }
  } catch (error) {
    $("status").textContent = error.message;
  } finally {
    saving = false;
    buttons();
  }
};
sampleCoast();
buttons();
