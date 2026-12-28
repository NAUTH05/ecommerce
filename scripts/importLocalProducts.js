import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { adminApp, adminDb } from "./lib/firebaseAdmin.js";
import { catalogService } from "../server/catalog.js";
import { category, product, id } from "../server/domain.js";
import { upload } from "../server/media.js";

// Create-only import of creator-supplied listings. Source deliverables are never uploaded.
const args = process.argv.slice(2);
const manifestArg = args.indexOf("--manifest");
if (manifestArg < 0 || !args[manifestArg + 1])
  throw Error(
    "Pass --manifest path/to/catalog.json. Add --apply to create drafts.",
  );
const filename = path.resolve(args[manifestArg + 1]);
const apply = args.includes("--apply");
const manifest = JSON.parse(await fs.readFile(filename, "utf8"));
const service = catalogService(adminDb);
const managed = await service.managed();
const categories = new Map();
const cachePath = path.join(path.dirname(filename), "media-cache.json");
let cache = {};
try {
  cache = JSON.parse(await fs.readFile(cachePath, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const pending = [];
for (const item of manifest.categories) {
  id.parse(item.id);
  category.parse(item.data);
  const existing = managed.categories.find(
    (c) => c.name.toLowerCase() === item.data.name.toLowerCase(),
  );
  const key = existing?.id || item.id;
  categories.set(item.id, key);
  if (!existing) {
    if ((await adminDb.doc("categories/" + key).get()).exists)
      throw Error("Category ID already exists. No records were changed.");
    pending.push({ key, data: item.data });
  }
}
const plans = [];
const mediaTypes = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};
for (const item of manifest.products) {
  id.parse(item.id);
  if (
    item.data.status !== "draft" ||
    item.data.available ||
    item.data.editions.length ||
    item.data.licenses.length
  )
    throw Error(
      "This importer requires unavailable drafts with pricing and licenses unset.",
    );
  if (!categories.has(item.data.categoryId))
    throw Error("Unknown manifest category.");
  const data = product.parse({
    ...item.data,
    categoryId: categories.get(item.data.categoryId),
    currency: managed.settings.currency,
  });
  const existing = managed.products.find(
    (p) => p.id === item.id || p.slug === data.slug,
  );
  if (existing) {
    plans.push({ item, existing });
    continue;
  }
  if ((await adminDb.doc("products/" + item.id).get()).exists)
    throw Error("Product ID already exists. No records were changed.");
  if (!item.previews.length || item.previews.length > 24)
    throw Error("Choose 1–24 previews.");
  for (const source of item.previews) {
    const type = mediaTypes[path.extname(source).toLowerCase()];
    if (!type)
      throw Error("Only public image and video previews are accepted.");
    const bytes = await fs.readFile(source);
    if (bytes.length > 50 * 1024 * 1024) throw Error("Preview exceeds 50 MB.");
    if (type.startsWith("image/"))
      await sharp(bytes, { limitInputPixels: 40000000 }).metadata();
  }
  plans.push({ item, data });
}
console.log(
  JSON.stringify(
    {
      apply,
      projectId: adminApp.options.projectId,
      storage: process.env.MEDIA_STORAGE || "firebase",
      categoriesToCreate: pending.map((c) => c.data.name),
      products: plans.map((p) => ({
        id: p.existing?.id || p.item.id,
        title: p.item.data.title,
        action: p.existing ? "preserve existing" : "create draft",
        previews: p.item.previews.length,
      })),
    },
    null,
    2,
  ),
);
if (apply) {
  for (const c of pending) await service.save("categories", c.key, c.data);
  for (const plan of plans) {
    if (plan.existing) continue;
    const gallery = [];
    for (const source of plan.item.previews) {
      const bytes = await fs.readFile(source);
      const hash = createHash("sha256").update(bytes).digest("hex");
      const scope = [
        adminApp.options.projectId,
        process.env.MEDIA_STORAGE || "firebase",
        process.env.MEDIA_DIRECTORY || "data/previews",
        hash,
      ].join("|");
      let preview = cache[scope];
      if (preview && process.env.MEDIA_STORAGE === "local") {
        try {
          await fs.access(
            path.resolve(
              process.env.MEDIA_DIRECTORY || "data/previews",
              path.basename(preview.url),
            ),
          );
        } catch {
          preview = null;
        }
      }
      if (!preview) {
        preview = await upload(adminApp, {
          body: bytes,
          get: () => mediaTypes[path.extname(source).toLowerCase()],
        });
        cache[scope] = preview;
        await fs.writeFile(cachePath, JSON.stringify(cache, null, 2) + "\n");
      }
      gallery.push(preview);
    }
    const thumbnail = gallery.find((m) => m.type === "image")?.url;
    if (!thumbnail) throw Error("A listing needs an image preview.");
    await service.save("products", plan.item.id, {
      ...plan.data,
      mediaGallery: gallery,
      thumbnail,
    });
    console.log("Created draft " + plan.data.title);
  }
  const verified = await service.managed();
  const report = {
    projectId: adminApp.options.projectId,
    storage: process.env.MEDIA_STORAGE || "firebase",
    products: plans.map((p) => {
      const saved = verified.products.find(
        (v) => v.id === (p.existing?.id || p.item.id),
      );
      if (
        !saved ||
        (!p.existing &&
          (saved.status !== "draft" ||
            saved.available ||
            saved.editions.length ||
            saved.licenses.length ||
            !saved.thumbnail))
      )
        throw Error("Draft verification failed.");
      return {
        id: saved.id,
        title: saved.title,
        status: saved.status,
        available: saved.available,
        previews: saved.mediaGallery.length,
        editPath: "/admin/products/" + saved.id + "/edit",
      };
    }),
  };
  await fs.writeFile(
    path.join(path.dirname(filename), "import-result.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log("Verified " + report.products.length + " saved listings.");
}
