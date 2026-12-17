// Shorten the inbox title, never the link that will go into the note.
function share(item) {
  if (!item || item.kind !== "url" || typeof item.url !== "string") return {};
  const url = item.url;
  if (!url.startsWith("https://") && !url.startsWith("http://")) return {};

  // Keep credentials, query strings and fragments out of the title.
  if (url.includes("@") || url.includes("?") || url.includes("#")) return {title: "Web link"};
  let title = url.slice(url.startsWith("https://") ? 8 : 7);
  if (title.startsWith("www.")) title = title.slice(4);
  if (title.endsWith("/")) title = title.slice(0, -1);
  return {title: title.slice(0, 60) || "Web link"};
}
