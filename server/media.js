import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getStorage } from "firebase-admin/storage";
import sharp from "sharp";
import { ensure, RequestError } from "./domain.js";
const repoRoot = fileURLToPath(new URL("../", import.meta.url));
function localStorage() {
  const mode = process.env.MEDIA_STORAGE || "firebase";
  ensure(
    ["firebase", "local"].includes(mode),
    "Invalid preview storage configuration.",
    503,
  );
  return mode === "local";
}
function mediaDirectory() {
  return path.resolve(repoRoot, process.env.MEDIA_DIRECTORY || "data/previews");
}
export function previewStorageError(error, local) {
  let message = local
    ? "Local preview storage is unavailable. Check MEDIA_DIRECTORY and the server user's write permissions."
    : "Firebase preview storage is unavailable. Check the bucket configuration and service-account permissions.";
  if (!local && [404, "404", "storage/no-default-bucket"].includes(error.code))
    message =
      "The Firebase preview bucket does not exist. Configure Firebase Storage or set MEDIA_STORAGE=local on the server and restart it.";
  if (!local && [401, 403, "401", "403"].includes(error.code))
    message =
      "The server cannot access Firebase preview storage. Check the service account's Storage permissions.";
  if (local && error.code === "ENOSPC")
    message = "The preview storage disk is full. Free disk space and retry.";
  console.error(
    "Preview upload failed",
    local ? "local storage" : "Firebase Storage",
    message,
  );
  return new RequestError(503, message);
}
export async function upload(app, req) {
  const bytes = req.body,
    type = req.get("Content-Type");
  ensure(
    Buffer.isBuffer(bytes) && bytes.length > 16,
    "Choose a valid preview file.",
  );
  const key = randomUUID(),
    local = localStorage();
  let bucket;
  if (!local) {
    try {
      bucket = getStorage(app).bucket();
    } catch (error) {
      throw previewStorageError(error, false);
    }
  }
  async function put(file, buffer, contentType) {
    try {
      if (local) {
        const directory = mediaDirectory();
        await mkdir(directory, { recursive: true });
        await writeFile(path.join(directory, file), buffer, { flag: "wx" });
        return;
      }
      await bucket.file("previews/" + file).save(buffer, {
        resumable: false,
        metadata: {
          contentType,
          cacheControl: "public,max-age=31536000,immutable",
        },
      });
    } catch (error) {
      throw previewStorageError(error, local);
    }
  }
  if (
    [
      "image/png",
      "image/webp",
      "image/jpeg",
      "image/avif",
      "image/gif",
    ].includes(type)
  ) {
    const img = sharp(bytes, {
      animated: true,
      limitInputPixels: 40000000,
    }).rotate();
    const meta = await img.metadata().catch(() => null);
    ensure(
      ["png", "webp", "jpeg", "heif", "gif"].includes(meta?.format),
      "Use a valid JPEG, WebP, PNG, AVIF or GIF image. Resize large animations and retry.",
    );
    const variants = [];
    try {
      for (const width of [640, 1280, 2240])
        variants.push({
          name: key + (width === 2240 ? "" : "-" + width) + ".webp",
          buffer: await img
            .clone()
            .resize({ width, withoutEnlargement: true })
            .webp({ quality: 88, loop: meta.loop, delay: meta.delay })
            .toBuffer(),
        });
    } catch {
      ensure(
        false,
        "This image could not be processed. Resize or re-export it and retry.",
      );
    }
    await Promise.all(
      variants.map(({ name, buffer }) => put(name, buffer, "image/webp")),
    );
    return { type: "image", url: "/media/" + key + ".webp" };
  }
  let ext,
    kind = "video";
  if (type === "video/mp4" && bytes.toString("ascii", 4, 8) === "ftyp")
    ext = "mp4";
  if (type === "video/webm" && bytes.readUInt32BE(0) === 0x1a45dfa3)
    ext = "webm";
  if (type === "model/gltf-binary" || type === "model/gltf+json") {
    kind = "model";
    const binary = type === "model/gltf-binary";
    if (binary)
      ensure(
        bytes.toString("ascii", 0, 4) === "glTF" && bytes.readUInt32LE(4) === 2,
        "Invalid GLB.",
      );
    if (binary)
      ensure(
        bytes.length >= 20 &&
          bytes.readUInt32LE(8) === bytes.length &&
          bytes.readUInt32LE(16) === 0x4e4f534a &&
          bytes.readUInt32LE(12) <= bytes.length - 20,
        "Invalid GLB structure.",
      );
    let json;
    try {
      json = JSON.parse(
        binary
          ? bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12))
          : bytes.toString(),
      );
    } catch {
      ensure(false, "Invalid model JSON.");
    }
    ensure(
      json?.asset?.version === "2.0" &&
        Array.isArray(json.buffers || []) &&
        Array.isArray(json.images || []) &&
        [...(json.buffers || []), ...(json.images || [])].every(
          (m) =>
            m &&
            (!m.uri ||
              (typeof m.uri === "string" && m.uri.startsWith("data:"))),
        ),
      "Only self-contained GLB or GLTF 2 previews are supported.",
    );
    const extensions = [
      ...(Array.isArray(json.extensionsUsed) ? json.extensionsUsed : []),
      ...(Array.isArray(json.extensionsRequired)
        ? json.extensionsRequired
        : []),
    ];
    ensure(
      !extensions.some((name) =>
        [
          "KHR_draco_mesh_compression",
          "EXT_meshopt_compression",
          "KHR_texture_basisu",
        ].includes(name),
      ),
      "Export an uncompressed preview with embedded images and geometry.",
    );
    ext = binary ? "glb" : "gltf";
  }
  ensure(ext, "Unsupported preview format.");
  await put(key + "." + ext, bytes, type);
  return { type: kind, url: "/media/" + key + "." + ext };
}
export function media(req, res, next) {
  const { name } = req.params;
  ensure(
    /^[a-f0-9-]{36}(-(640|1280))?\.(webp|mp4|webm|glb|gltf)$/.test(name),
    "Unknown preview.",
    404,
  );
  if (localStorage())
    return res.sendFile(
      name,
      {
        root: mediaDirectory(),
        maxAge: "1y",
        immutable: true,
        dotfiles: "deny",
      },
      (error) => {
        if (error)
          next(
            error.status === 404
              ? new RequestError(404, "Unknown preview.")
              : error,
          );
      },
    );
  const host = process.env.FIREBASE_STORAGE_EMULATOR_HOST
    ? "http://" + process.env.FIREBASE_STORAGE_EMULATOR_HOST
    : "https://firebasestorage.googleapis.com";
  res
    .set("Cache-Control", "public,max-age=86400")
    .redirect(
      302,
      host +
        "/v0/b/" +
        process.env.VITE_FIREBASE_STORAGE_BUCKET +
        "/o/previews%2F" +
        name +
        "?alt=media",
    );
}
