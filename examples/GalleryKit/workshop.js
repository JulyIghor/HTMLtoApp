// Small helpers shared by the mobile lessons. No network or special browser origin is needed.
export const $ = id => document.getElementById(id);
const native = window.HTMLtoApp;
const guide = $("browser-guide");
if (guide) guide.hidden = Boolean(native?.device?.getInfo || native?.consumeLaunchItems);

// Save through a normal download so the mobile player can offer the Files picker.
export function savePNG(canvas, filename) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (!blob) return reject(new Error("The image could not be created."));
    const link = document.createElement("a");
    link.download = filename;
    link.href = URL.createObjectURL(blob);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    resolve();
  }, "image/png"));
}
