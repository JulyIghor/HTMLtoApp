// Helpers shared by the workshop lessons. No network or special browser origin is needed.
export const $ = id => document.getElementById(id);

// A normal download opens the player's save dialog on desktop and mobile.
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
