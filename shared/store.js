import { emptyAgreementMetadata, isLicensePriced } from "./licensing.js";
export const statuses = [
  "Pending",
  "Confirmed",
  "Processing",
  "Fulfilled",
  "Cancelled",
];
export const transitions = {
  Pending: ["Confirmed", "Cancelled"],
  Confirmed: ["Processing", "Cancelled"],
  Processing: ["Fulfilled", "Cancelled"],
  Fulfilled: [],
  Cancelled: [],
};
export const policies = {
  terms: "Terms of Service",
  privacy: "Privacy Policy",
  license: "License Policy",
  refund: "Refund Policy",
};
export const currencies = [
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "VND",
  "CAD",
  "AUD",
  "SGD",
  "KRW",
  "TWD",
  "HKD",
  "BRL",
  "INR",
];
export const digits = (currency) =>
  new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
    .maximumFractionDigits;
export const major = (minor, currency) => minor / 10 ** digits(currency);
export function money(minor, currency) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    major(minor, currency),
  );
}
export const lineKey = (i) => [i.productId, i.editionId, i.licenseId].join("~");
export const options = (product, edition) =>
  product.licenses.filter(
    (l) => edition.licenseIds.includes(l.id) && isLicensePriced(l),
  );
export function prices(product) {
  const active = product.editions.filter((e) => e.available);
  return (active.length ? active : product.editions).flatMap((e) =>
    Number.isSafeInteger(e.price) && e.price >= 0
      ? options(product, e).map((l) => l.extraPrice + e.price)
      : [],
  );
}
export const orderable = (product) =>
  product.available &&
  product.editions.some((e) => e.available && options(product, e).length);
export const defaults = {
  name: "NAUTH",
  currency: "USD",
  heroId: "",
  heroCopy: "",
  logo: "",
  socials: [],
  featuredIds: [],
  collectionIds: [],
  contactEmail: "",
  support: "",
  about: "",
  faq: [],
  policies: { terms: "", privacy: "", license: "", refund: "" },
  licenseAgreement: emptyAgreementMetadata,
};
export const commonCategories = [
  ["models", "3D Models", "Box"],
  ["accessories", "Avatar Accessories", "Headphones"],
  ["wings", "Wings & Wearables", "Feather"],
  ["materials", "Materials & Textures", "Layers"],
  ["effects", "Shaders & VFX", "Sparkles"],
  ["tools", "Tools", "Wrench"],
];
export const slugify = (text) =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const published = (p) =>
  p?.kind === "digital" && p.status === "published";
export const byIds = (rows, ids) =>
  ids.map((id) => rows.find((row) => row.id === id)).filter(Boolean);
export const categoryName = (categories, id) =>
  categories.find((c) => c.id === id)?.name;
export const assetPath = (p) => "/products/" + p.slug;
export const defaultDescription =
  "Independent 3D models, avatar accessories and digital tools for VRChat and Unity.";
