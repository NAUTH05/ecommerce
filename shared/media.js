export const heroSizes = "(max-width: 700px) 100vw, 72vw";
export const maxGalleryItems = 24;
export const maxPreviewBytes = 50 * 1024 * 1024;
export function youtubeVideoId(input) {
  if (typeof input !== "string" || input.length > 2048) return null;
  try {
    const value = input.trim();
    const url = new URL(
      /^(?:www\.|m\.)?youtube\.com\/|^youtu\.be\//i.test(value)
        ? "https://" + value
        : value,
    );
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.port
    )
      return null;
    let id;
    if (["youtu.be", "www.youtu.be"].includes(url.hostname))
      id = url.pathname.match(/^\/([\w-]{11})\/?$/)?.[1];
    else if (
      ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)
    )
      id =
        url.pathname === "/watch"
          ? url.searchParams.get("v")
          : url.pathname.match(
              /^\/(?:embed|shorts|live)\/([\w-]{11})\/?$/,
            )?.[1];
    else if (
      ["youtube-nocookie.com", "www.youtube-nocookie.com"].includes(
        url.hostname,
      )
    )
      id = url.pathname.match(/^\/embed\/([\w-]{11})\/?$/)?.[1];
    return /^[\w-]{11}$/.test(id || "") ? id : null;
  } catch {
    return null;
  }
}
export function youtubeUrl(input) {
  const id = youtubeVideoId(input);
  return id ? "https://www.youtube.com/watch?v=" + id : null;
}
export function youtubeEmbedUrl(input) {
  const id = youtubeVideoId(input);
  return id ? "https://www.youtube-nocookie.com/embed/" + id : null;
}
export function previewUrl(src, { bucket, emulator } = {}) {
  if (!bucket || !src?.startsWith("/media/")) return src;
  const host = emulator
    ? "http://" + emulator
    : "https://firebasestorage.googleapis.com";
  return (
    host +
    "/v0/b/" +
    encodeURIComponent(bucket) +
    "/o/" +
    encodeURIComponent("previews/" + src.slice(7)) +
    "?alt=media"
  );
}
export function imageSources(src, config) {
  if (src?.startsWith("/media/"))
    return (
      [640, 1280]
        .map(
          (w) =>
            previewUrl(src.replace(".webp", "-" + w + ".webp"), config) +
            " " +
            w +
            "w",
        )
        .join(", ") +
      ", " +
      previewUrl(src, config) +
      " 2240w"
    );
  if (src === "/studio.webp")
    return "/studio-sm.webp 1000w, /studio.webp 2200w";
}
