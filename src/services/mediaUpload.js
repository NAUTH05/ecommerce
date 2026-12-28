import { maxPreviewBytes } from "../../shared/media.js";

export async function uploadPreviewFiles(
  files,
  { upload, onUpload, onProgress = () => {} },
) {
  const failed = [];
  let uploaded = 0;
  for (const [index, file] of files.entries()) {
    onProgress(index + 1, files.length);
    try {
      if (file.size > maxPreviewBytes)
        throw Error("Each preview must be 50 MB or smaller.");
      const media = await upload(file);
      onUpload(media);
      uploaded++;
    } catch (error) {
      const message = error.message || "Upload failed. Please try again.";
      failed.push({ file, message });
      if ([401, 403, 429].includes(error.status) || error.status >= 500) {
        for (const remaining of files.slice(index + 1))
          failed.push({
            file: remaining,
            message: "Not uploaded. Resolve the previous error and retry.",
          });
        break;
      }
    }
  }
  return { uploaded, failed };
}
