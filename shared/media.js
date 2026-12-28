export const heroSizes = "(max-width: 700px) 100vw, 72vw";
export const maxGalleryItems = 24;
export const maxPreviewBytes = 50 * 1024 * 1024;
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
