import { policies, defaultDescription, assetPath, byIds } from "./store.js";
export const pages = {
  "/": "Digital Asset Studio",
  "/products": "Explore Assets",
  "/collections": "Collections",
  "/about": "About the creator",
  "/support": "Support",
  "/cart": "Shopping bag",
  "/checkout": "Order request",
  "/login": "Sign in",
  "/register": "Create account",
  "/reset": "Reset password",
  "/profile": "Account",
  "/orders": "Order history",
  "/forbidden": "Permission denied",
  ...Object.fromEntries(
    Object.entries(policies).map(([k, v]) => ["/policies/" + k, v]),
  ),
};
export function heroProduct({ products, settings }) {
  return (
    byIds(products, [settings.heroId, ...settings.featuredIds])[0] ||
    products.find((p) => p.featured) ||
    products[0]
  );
}
export function pageInfo(path, catalog) {
  const { settings: s, products, collections } = catalog;
  const product = products.find((p) => assetPath(p) === path),
    group = collections.find((g) => "/collections/" + g.id === path);
  const title =
    product?.title ||
    group?.name ||
    pages[path] ||
    (path.startsWith("/admin")
      ? "Studio admin"
      : path.startsWith("/orders/")
        ? "Order details"
        : "Page not found");
  const hero = path === "/" ? heroProduct(catalog) : null;
  return {
    title: title + " · " + s.name,
    description:
      product?.shortDescription ||
      group?.description ||
      hero?.shortDescription ||
      (path === "/"
        ? defaultDescription
        : title + " at " + s.name + ". " + defaultDescription),
    image:
      product?.thumbnail || group?.cover || hero?.thumbnail || "/studio.webp",
    product,
    group,
  };
}
