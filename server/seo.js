import { pageInfo, pages } from "../shared/pages.js";
import { major, orderable, assetPath, policies } from "../shared/store.js";
import { heroSizes, imageSources, previewUrl } from "../shared/media.js";
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const json = (data) => JSON.stringify(data).replaceAll("<", "\\u003c");
export function urls(data) {
  return [
    "/",
    "/products",
    "/collections",
    "/support",
    "/about",
    ...Object.keys(policies)
      .filter((k) => data.settings.policies[k])
      .map((k) => "/policies/" + k),
    ...data.products.map(assetPath),
    ...data.collections.map((g) => "/collections/" + g.id),
  ];
}
export function sitemap(origin, data) {
  return (
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    urls(data)
      .map((path) => "<url><loc>" + escape(origin + path) + "</loc></url>")
      .join("") +
    "</urlset>"
  );
}
export function renderPage(html, origin, path, catalog) {
  const mediaConfig = {
    bucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    emulator: process.env.FIREBASE_STORAGE_EMULATOR_HOST,
  };
  const { title, description, image, product, group } = pageInfo(path, catalog);
  const canonical = origin + path,
    visible = urls(catalog).includes(path);
  const preload =
    path === "/" || product
      ? `<link rel="preload" as="image" href="${escape(previewUrl(image, mediaConfig))}" imagesrcset="${escape(imageSources(image, mediaConfig) || "")}" imagesizes="${escape(product ? "(max-width: 750px) 100vw, 60vw" : heroSizes)}" fetchpriority="high">`
      : "";
  const meta = `<title>${escape(title)}</title>
 ${preload}
 <meta name="description" content="${escape(description)}"><link rel="canonical" href="${escape(canonical)}">
 <meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:type" content="${product ? "product" : "website"}">
 <meta property="og:image" content="${escape(origin + image)}"><meta property="og:url" content="${escape(canonical)}"><meta name="twitter:card" content="summary_large_image">
 ${visible ? "" : '<meta name="robots" content="noindex">'}
 ${product ? '<script type="application/ld+json">' + json({ "@context": "https://schema.org", "@type": "Product", name: product.title, description, image: origin + image, url: canonical, brand: { "@type": "Brand", name: catalog.settings.name }, offers: { "@type": "Offer", price: major(product.basePrice, product.currency), priceCurrency: product.currency, url: canonical, availability: "https://schema.org/" + (orderable(product) ? "InStock" : "OutOfStock") } }) + "</script>" : ""}
 <script id="catalog" type="application/json">${json(catalog)}</script>`;
  const known =
    product ||
    group ||
    Object.hasOwn(pages, path) ||
    /^\/(admin(\/.*)?|orders\/[\w-]+)$/.test(path);
  return {
    html: html.replace("<title>NAUTH</title>", () => meta),
    status: known ? 200 : 404,
  };
}
