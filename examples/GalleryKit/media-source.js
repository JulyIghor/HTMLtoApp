// Finder supplies a readable URL. A picker or drop supplies a File. Keep only
// one object URL alive, even when the playlist contains hundreds of local files.
function galleryMediaSource(element) {
  let objectURL;
  return function select(item) {
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = null;
    if (item) {
      if (item.file) objectURL = URL.createObjectURL(item.file);
      element.src = objectURL || item.url;
    } else if (element.hasAttribute("src")) {
      element.pause();
      element.removeAttribute("src");
      element.load();
    }
  };
}
