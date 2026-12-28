import { z } from "zod";
import { maxGalleryItems, youtubeUrl } from "../shared/media.js";
import {
  emptyAgreementMetadata,
  isLicensePriced,
} from "../shared/licensing.js";
import {
  currencies,
  lineKey,
  prices,
  published,
  statuses,
  transitions,
} from "../shared/store.js";
export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function ensure(condition, message = "Invalid request.", status = 400) {
  if (!condition) throw new RequestError(status, message);
}
const text = (max = 120, min = 0) =>
  z
    .string()
    .trim()
    .max(max)
    .min(min)
    .regex(/^[^\x00-\x08\x0b\x0c\x0e-\x1f\x7f]*$/);
const title = text(120, 1);
const amount = z.number().int().min(0).max(1_000_000_000_000);
export const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/);
const ids = z
  .array(id)
  .max(150)
  .refine((a) => new Set(a).size === a.length, "Duplicate selection");
const tags = z.array(text(80, 1)).max(40);
const image = z.string().regex(/^\/media\/[a-f0-9-]{36}\.webp$/);
const optionalImage = z.union([image, z.literal("")]);
const medium = z.discriminatedUnion("type", [
  z.object({ type: z.literal("image"), url: image }),
  z.object({
    type: z.literal("youtube"),
    url: z
      .string()
      .max(2048)
      .refine((value) => Boolean(youtubeUrl(value)), {
        message: "Enter a valid YouTube video URL.",
      })
      .transform(youtubeUrl),
  }),
  z.object({
    type: z.literal("video"),
    url: z.string().regex(/^\/media\/[a-f0-9-]{36}\.(mp4|webm)$/),
  }),
  z.object({
    type: z.literal("model"),
    url: z.string().regex(/^\/media\/[a-f0-9-]{36}\.(glb|gltf)$/),
  }),
]);
const license = z.object({
  id,
  name: title,
  extraPrice: amount,
  pricingConfigured: z.boolean().default(true),
  tier: z.enum(["custom", "personal", "commercial"]).default("custom"),
  restrictions: text(3000),
});
const edition = z.object({
  id,
  name: title,
  price: amount,
  available: z.boolean(),
  compatibility: tags,
  files: tags,
  licenseIds: ids,
});
export const product = z
  .object({
    title,
    slug: z
      .string()
      .max(140)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    shortDescription: text(260),
    description: text(16000),
    categoryId: id.or(z.literal("")),
    tags,
    thumbnail: optionalImage,
    mediaGallery: z.array(medium).max(maxGalleryItems),
    featured: z.boolean(),
    available: z.boolean(),
    status: z.enum(["draft", "published", "archived"]),
    currency: z.enum(currencies),
    editions: z.array(edition).max(24),
    licenses: z.array(license).max(20),
    version: text(60),
    platforms: tags,
    software: tags,
    compatibility: tags,
    fileFormats: tags,
    technicalSpecifications: z
      .array(z.object({ name: title, value: text(500, 1) }))
      .max(50),
    installationGuide: text(12000),
    changelog: text(12000),
    relatedIds: ids,
  })
  .transform((p) => {
    for (const list of [p.editions, p.licenses])
      for (const key of ["id", "name"])
        ensure(
          new Set(list.map((i) => i[key])).size === list.length,
          "Edition and license names must be unique.",
        );
    for (const e of p.editions)
      ensure(
        e.licenseIds.every((key) => p.licenses.some((l) => l.id === key)),
        "Remove references to deleted licenses.",
      );
    if (p.status === "published") {
      ensure(
        p.categoryId && p.description && p.shortDescription,
        "Add a category, summary and description before publishing.",
      );
      ensure(
        p.thumbnail &&
          p.mediaGallery.some(
            (m) => m.type === "image" && m.url === p.thumbnail,
          ),
        "Choose a gallery image as the thumbnail.",
      );
      ensure(
        p.editions.length && p.editions.every((e) => e.licenseIds.length),
        "Each asset needs an edition with a license.",
      );
    }
    const values = prices(p);
    return { ...p, basePrice: values.length ? Math.min(...values) : 0 };
  });
export const category = z.object({
  name: title,
  icon: title,
  artwork: optionalImage,
  position: z.number().int().min(0).max(9999),
});
export const collection = z.object({
  name: title,
  description: text(3000),
  cover: optionalImage,
  featured: z.boolean(),
  productIds: ids,
});
export const settings = z.object({
  name: title,
  currency: z.enum(currencies),
  logo: optionalImage,
  heroId: id.or(z.literal("")),
  heroCopy: text(260),
  featuredIds: ids,
  collectionIds: ids,
  socials: z
    .array(
      z.object({ name: title, url: z.url({ protocol: /^https$/ }).max(600) }),
    )
    .max(20),
  contactEmail: z.email().or(z.literal("")),
  support: text(4000),
  about: text(3000),
  faq: z
    .array(z.object({ question: text(300, 1), answer: text(3000, 1) }))
    .max(30),
  policies: z.object({
    terms: text(30000),
    license: text(30000),
    refund: text(30000),
    privacy: text(30000),
  }),
  licenseAgreement: z
    .object({
      version: text(60),
      effectiveDate: z.iso.date().or(z.literal("")),
      licensor: text(200),
    })
    .default(emptyAgreementMetadata),
});
export const profile = z.object({ fullName: text(100, 1), discord: text(60) });
export const line = z.object({ productId: id, editionId: id, licenseId: id });
export const cart = z.array(line).max(20);
export const orderInput = profile.extend({
  email: z.email().max(254),
  notes: text(1500),
  agreed: z.literal(true),
  requestId: z.uuid(),
  items: z
    .array(
      line.extend({
        expectedPrice: amount.max(2_000_000_000_000),
        currency: z.enum(currencies),
        revision: z.string().max(64),
      }),
    )
    .min(1)
    .max(20),
  termsRevision: z.string().max(64),
});
export const fulfillment = z.object({
  status: z.enum(statuses),
  customerNote: text(4000),
  internalNote: text(8000),
});
export const canManage = (profile) => profile?.role === "admin";
export const canView = (order, uid) =>
  order?.kind === "digital" && order.userId === uid;
export const canChange = (from, to) =>
  from === to || transitions[from]?.includes(to);
export function snapshot(items, products) {
  ensure(
    new Set(items.map(lineKey)).size === items.length,
    "Duplicate bag items.",
  );
  const lines = items.map((i) => {
    const p = products.get(i.productId);
    ensure(
      published(p) && p.available,
      "An asset is unavailable. Refresh your bag.",
      409,
    );
    const e = p.editions.find((e) => e.id === i.editionId),
      l = p.licenses.find((l) => l.id === i.licenseId);
    ensure(
      e?.available && isLicensePriced(l) && e.licenseIds.includes(l.id),
      "That edition or license is unavailable.",
      409,
    );
    const price = e.price + l.extraPrice;
    ensure(
      Number.isSafeInteger(price) &&
        price >= 0 &&
        price === i.expectedPrice &&
        p.currency === i.currency &&
        p.revision === i.revision,
      "The listing changed. Refresh and review your bag.",
      409,
    );
    return {
      productId: i.productId,
      editionId: e.id,
      licenseId: l.id,
      title: p.title,
      version: p.version,
      thumbnail: p.thumbnail,
      edition: e.name,
      license: l.name,
      restrictions: l.restrictions,
      price,
      currency: p.currency,
      revision: p.revision,
    };
  });
  const currency = lines[0].currency;
  ensure(
    lines.every((l) => l.currency === currency),
    "Submit different currencies separately.",
  );
  return {
    currency,
    items: lines,
    total: lines.reduce((sum, l) => sum + l.price, 0),
  };
}
