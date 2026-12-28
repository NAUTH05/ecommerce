import { randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { defaults } from "../shared/store.js";
import { publicationIssues } from "../shared/productEditor.js";
import {
  ensure,
  product,
  category,
  collection,
  settings,
  id,
} from "./domain.js";
const schemas = {
  products: product,
  categories: category,
  collections: collection,
  storeSettings: settings,
};
const now = FieldValue.serverTimestamp;
export function row(doc) {
  const data = doc.data();
  for (const [key, v] of Object.entries(data))
    if (v?.toDate) data[key] = v.toDate().toISOString();
  return { ...data, id: doc.id };
}
export async function rows(query) {
  return (await query.get()).docs.map(row);
}
export const newestFirst = (field) => (a, b) =>
  (b[field] || "").localeCompare(a[field] || "") || a.id.localeCompare(b.id);
export function catalogService(db) {
  let cached,
    expires = 0;
  const digital = (table) =>
    db.collection(table).where("kind", "==", "digital");
  async function read(admin) {
    const [items, categories, collections, config] = await Promise.all([
      rows(
        admin
          ? digital("products")
          : digital("products").where("status", "==", "published"),
      ),
      rows(digital("categories")),
      rows(digital("collections")),
      db.doc("storeSettings/public").get(),
    ]);
    // These complete lists use automatic equality indexes. Sorting here avoids
    // requiring a composite-index deployment before the store can be opened.
    items.sort(newestFirst("publishedAt"));
    categories.sort(
      (a, b) => a.position - b.position || a.id.localeCompare(b.id),
    );
    const project = (schema, r) => ({
      ...schema.parse(r),
      id: r.id,
      kind: "digital",
      revision: r.revision || "",
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      publishedAt: r.publishedAt,
    });
    const all = new Set(items.map((p) => p.id));
    const groups = collections.map((c) => ({
      ...project(collection, c),
      productIds: c.productIds.filter((k) => all.has(k)),
    }));
    const products = items.map((r) => ({
      ...project(product, r),
      collectionIds: groups
        .filter((g) => g.productIds.includes(r.id))
        .map((g) => g.id),
      relatedIds: r.relatedIds.filter((k) => all.has(k)),
    }));
    const store = config.exists ? project(settings, row(config)) : defaults;
    if (!admin) {
      store.featuredIds = store.featuredIds.filter((k) => all.has(k));
      if (!all.has(store.heroId)) {
        store.heroId = "";
        store.heroCopy = "";
      }
    }
    return {
      products,
      categories: categories.map((c) => project(category, c)),
      collections: groups,
      settings: store,
    };
  }
  async function save(table, key, body) {
    ensure(Object.hasOwn(schemas, table));
    if (table === "storeSettings") ensure(key === "public");
    const data = schemas[table].parse(body),
      ref = db.doc(table + "/" + id.parse(key));
    if (table === "products" && data.status === "published") {
      const issues = publicationIssues(data);
      ensure(!issues.length, issues.map((issue) => issue.message).join(" "));
    }
    await db.runTransaction(async (tx) => {
      const old = await tx.get(ref);
      ensure(
        !old.exists || old.get("kind") === "digital",
        "This ID is reserved.",
        409,
      );
      ensure(
        (old.get("revision") || "") === (body.revision || ""),
        "This record changed. Reload before saving.",
        409,
      );
      if (table === "products") {
        if (data.categoryId)
          ensure(
            (await tx.get(db.doc("categories/" + data.categoryId))).get(
              "kind",
            ) === "digital",
            "Unknown category.",
          );
        const sameSlug = await tx.get(
          db.collection(table).where("slug", "==", data.slug),
        );
        ensure(
          sameSlug.docs.every((d) => d.id === key),
          "That URL is already in use.",
          409,
        );
        data.publishedAt =
          old.get("publishedAt") ||
          (data.status === "published" ? now() : null);
      }
      if (table === "categories") {
        const list = await tx.get(digital(table));
        ensure(
          !list.docs.some(
            (d) =>
              d.id !== key &&
              d.get("name").toLowerCase() === data.name.toLowerCase(),
          ),
          "Category already exists.",
          409,
        );
      }
      const revision = randomUUID();
      if (table === "storeSettings")
        tx.create(db.doc("policyVersions/" + revision), {
          ...data.policies,
          licenseAgreement: data.licenseAgreement,
          createdAt: now(),
        });
      tx.set(ref, {
        ...data,
        kind: "digital",
        revision,
        createdAt: old.get("createdAt") || now(),
        updatedAt: now(),
      });
    });
    cached = null;
  }
  return {
    save,
    managed: () => read(true),
    get() {
      if (!cached || Date.now() > expires) {
        expires = Date.now() + 30000;
        cached = read(false).catch((e) => {
          cached = null;
          throw e;
        });
      }
      return cached;
    },
  };
}
