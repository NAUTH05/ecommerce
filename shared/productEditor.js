import { digits } from "./store.js";
import { isLicensePriced } from "./licensing.js";

export const productSteps = [
  {
    id: "details",
    name: "Details",
    description: "Introduce your asset and help customers find it.",
  },
  {
    id: "media",
    name: "Media",
    description: "Build the public preview gallery and choose a cover.",
  },
  {
    id: "pricing",
    name: "Pricing & licenses",
    description:
      "Set edition prices, license surcharges and the final customer price.",
  },
  {
    id: "specifications",
    name: "Specifications",
    description:
      "List supported software, included formats and installation instructions.",
  },
  {
    id: "publish",
    name: "Review & publish",
    description:
      "Review the listing, resolve missing details and choose its visibility.",
  },
];

export function amountInput(minor, currency) {
  return Number.isSafeInteger(minor) && minor >= 0
    ? (minor / 10 ** digits(currency)).toFixed(digits(currency))
    : "";
}

export function parseAmount(input, currency) {
  const value = input.trim();
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const precision = digits(currency);
  if (fraction.length > precision) return null;
  const minor =
    Number(whole || "0") * 10 ** precision +
    Number(fraction.padEnd(precision, "0"));
  return Number.isSafeInteger(minor) && minor <= 1_000_000_000_000
    ? minor
    : null;
}

export function movePreview(items, from, to) {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= items.length ||
    to >= items.length
  )
    return items;
  const next = [...items];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}

export function publicationIssues(p) {
  const issues = [];
  const add = (id, step, message) => issues.push({ id, step, message });
  if (!p.title.trim()) add("title", "details", "Add a product title.");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug))
    add("slug", "details", "Set a valid product URL slug.");
  if (!p.categoryId || !p.shortDescription.trim() || !p.description.trim())
    add(
      "description",
      "details",
      "Add a category, short description and description.",
    );
  if (
    !p.thumbnail ||
    !p.mediaGallery.some((m) => m.type === "image" && m.url === p.thumbnail)
  )
    add("thumbnail", "media", "Choose a gallery image as the thumbnail.");
  if (!p.editions.length)
    add(
      "editions",
      "pricing",
      "Add at least one edition and select its allowed licenses.",
    );
  for (const e of p.editions) {
    const name = e.name || "Unnamed edition";
    if (!e.name.trim() || !Number.isSafeInteger(e.price) || e.price < 0)
      add(
        "edition-" + e.id,
        "pricing",
        `${name} needs a name and a base price. Enter 0 for a free edition.`,
      );
    if (!e.licenseIds.length)
      add(
        "selection-" + e.id,
        "pricing",
        `Select an allowed license for ${name}.`,
      );
    else if (
      !p.licenses.some((l) => e.licenseIds.includes(l.id) && isLicensePriced(l))
    )
      add(
        "license-" + e.id,
        "pricing",
        `${name} has no priced license. Set a license surcharge or choose No surcharge.`,
      );
  }
  return issues;
}
