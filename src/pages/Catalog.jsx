import { useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal } from "lucide-react";
import { useStore } from "../contexts/StoreContext";
import { major, prices } from "../../shared/store";
import { Grid, Field } from "../components/UI";
export default function Catalog() {
  const { products, categories } = useStore(),
    [params, set] = useSearchParams();
  const value = (k) => params.get(k) || "",
    update = (k, v) => {
      const next = new URLSearchParams(params);
      v ? next.set(k, v) : next.delete(k);
      set(next, { replace: true });
    };
  const attr = (p, key) => [
    ...(p[key] || []),
    ...(key === "compatibility"
      ? p.editions.flatMap((e) => e.compatibility)
      : []),
  ];
  const choices = (key) =>
    [...new Set(products.flatMap((p) => attr(p, key)))].sort();
  const shown = products
    .filter((p) => {
      const text = [p.title, p.description, ...p.tags].join(" ").toLowerCase(),
        priced = prices(p).length > 0,
        v = major(p.basePrice, p.currency);
      return (
        text.includes(value("q").toLowerCase()) &&
        (!value("category") || p.categoryId === value("category")) &&
        (!value("platform") || p.platforms.includes(value("platform"))) &&
        (!value("compatibility") ||
          attr(p, "compatibility").includes(value("compatibility"))) &&
        (!value("format") || p.fileFormats.includes(value("format"))) &&
        (!value("currency") || p.currency === value("currency")) &&
        (!value("min") || (priced && v >= Number(value("min")))) &&
        (!value("max") || (priced && v <= Number(value("max")))) &&
        (!value("price") ||
          (priced &&
            (value("price") === "free" ? p.basePrice === 0 : p.basePrice > 0)))
      );
    })
    .sort((a, b) =>
      value("sort") === "name"
        ? a.title.localeCompare(b.title)
        : value("sort") === "price-asc"
          ? a.currency.localeCompare(b.currency) || a.basePrice - b.basePrice
          : value("sort") === "price-desc"
            ? a.currency.localeCompare(b.currency) || b.basePrice - a.basePrice
            : new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0),
    );
  return (
    <section className="wrap section catalog">
      <p className="eyebrow">THE ASSET LIBRARY</p>
      <h1>Make it your world.</h1>
      <p className="lead">The details that bring your next idea to life.</p>
      <div className="catalog-layout">
        <aside className="filters">
          <div className="between">
            <h2>
              <SlidersHorizontal size={16} /> Filters
            </h2>
            <button className="text-link" onClick={() => set({})}>
              Clear all
            </button>
          </div>
          <label>
            Search
            <div className="input-icon">
              <Search size={17} />
              <input
                type="search"
                value={value("q")}
                onChange={(e) => update("q", e.target.value)}
                placeholder="Name, tags, description…"
              />
            </div>
          </label>
          <Field
            label="Category"
            value={value("category")}
            onChange={(v) => update("category", v)}
            choices={[
              ["", "All categories"],
              ...categories.map((c) => [c.id, c.name]),
            ]}
          />
          {[
            ["platform", "Platform", "platforms"],
            ["compatibility", "Compatibility", "compatibility"],
            ["format", "File format", "fileFormats"],
          ].map(([key, label, source]) => (
            <Field
              key={key}
              label={label}
              value={value(key)}
              onChange={(v) => update(key, v)}
              choices={[["", "All"], ...choices(source).map((v) => [v, v])]}
            />
          ))}
          <Field
            label="Price"
            value={value("price")}
            onChange={(v) => update("price", v)}
            choices={[
              ["", "Free & paid"],
              ["free", "Free"],
              ["paid", "Paid"],
            ]}
          />
          <Field
            label="Currency"
            value={value("currency")}
            onChange={(v) => update("currency", v)}
            choices={[
              ["", "All currencies"],
              ...[...new Set(products.map((p) => p.currency))].map((c) => [
                c,
                c,
              ]),
            ]}
          />
          <div className="two">
            <Field
              label="Min price"
              type="number"
              min="0"
              value={value("min")}
              onChange={(v) => update("min", v)}
            />
            <Field
              label="Max price"
              type="number"
              min="0"
              value={value("max")}
              onChange={(v) => update("max", v)}
            />
          </div>
          <small>
            Prices use each listing’s currency. Price sorting groups currencies
            separately.
          </small>
        </aside>
        <div className="catalog-results">
          <div className="results-bar">
            <span>
              {shown.length} {shown.length === 1 ? "asset" : "assets"}
            </span>
            <Field
              label="Sort by"
              value={value("sort")}
              onChange={(v) => update("sort", v)}
              choices={[
                ["", "Newest first"],
                ["price-asc", "Price ascending"],
                ["price-desc", "Price descending"],
                ["name", "Name A–Z"],
              ]}
            />
          </div>
          <Grid
            items={shown}
            empty={
              products.length
                ? "No assets match these filters. Try a broader search."
                : "New assets are in the making. Published releases will appear here."
            }
          />
        </div>
      </div>
    </section>
  );
}
