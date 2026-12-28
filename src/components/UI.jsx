import { Link } from "react-router-dom";
import { useId } from "react";
import { ArrowUpRight, Box } from "lucide-react";
import { categoryName, prices, money, assetPath } from "../../shared/store";
import { useStore } from "../contexts/StoreContext";
import { imageSources, previewUrl } from "../../shared/media";
const previewConfig = {
  bucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  emulator:
    import.meta.env.VITE_FIREBASE_PROJECT_ID === "demo-nauth"
      ? "127.0.0.1:9292"
      : "",
};
export function Art({
  src,
  alt = "",
  sizes = "(max-width: 750px) 90vw, 32vw",
  eager = false,
  ...props
}) {
  if (!src)
    return (
      <div className="no-image">
        <Box />
      </div>
    );
  const srcSet = imageSources(src, previewConfig);
  return (
    <img
      draggable="false"
      alt={alt}
      src={previewUrl(src, previewConfig)}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      fetchpriority={eager ? "high" : undefined}
      {...props}
    />
  );
}
export function Notice({ children, error = false }) {
  return children ? (
    <div
      role={error ? "alert" : "status"}
      className={"notice " + (error ? "error" : "")}
    >
      {children}
    </div>
  ) : null;
}
export function Loading() {
  return (
    <div className="wrap skeleton" role="status" aria-label="Loading">
      <i />
      <i />
      <i />
    </div>
  );
}
export function Wait({ resource, children }) {
  return resource.error ? (
    <div className="empty">
      <Notice error>{resource.error}</Notice>
      <button className="button" onClick={resource.retry}>
        Try again
      </button>
    </div>
  ) : resource.data ? (
    children(resource.data)
  ) : (
    <Loading />
  );
}
export function Missing({ title = "Page not found" }) {
  return (
    <section className="empty">
      <h1>{title}</h1>
      <Link className="button" to="/products">
        Explore Assets
      </Link>
    </section>
  );
}
export function Heading({ children, action, tag }) {
  return (
    <div className="heading">
      <div>
        {tag && <div className="eyebrow">{tag}</div>}
        <h2>{children}</h2>
      </div>
      {action}
    </div>
  );
}
export function StartingPrice({ p }) {
  return (
    <strong>
      {new Set(prices(p)).size > 1 ? "From " : ""}
      {p.basePrice ? money(p.basePrice, p.currency) : "Free"}
    </strong>
  );
}
export function Card({ p, sizes = "(max-width: 1000px) 44vw, 24vw" }) {
  const { categories } = useStore();
  const compat = [
    ...new Set([
      ...p.platforms,
      ...p.software,
      ...p.compatibility,
      ...p.editions.flatMap((e) => e.compatibility),
    ]),
  ].slice(0, 3);
  return (
    <Link draggable="false" to={assetPath(p)} className="card">
      <div className="frame">
        <Art src={p.thumbnail} alt={p.title} sizes={sizes} />
        <span className="go">
          <ArrowUpRight size={18} />
        </span>
      </div>
      <div className="card-body">
        <small>{categoryName(categories, p.categoryId)}</small>
        <div className="between">
          <h3>{p.title}</h3>
          <StartingPrice p={p} />
        </div>
        {compat.length > 0 && <p>{compat.join(" · ")}</p>}
      </div>
    </Link>
  );
}
export function Grid({ items, empty = "No assets have been released yet." }) {
  return items.length ? (
    <div className="grid">
      {items.map((p) => (
        <Card key={p.id} p={p} />
      ))}
    </div>
  ) : (
    <p className="quiet">{empty}</p>
  );
}
export const dateText = (value) =>
  value
    ? new Date(value).toLocaleDateString("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";
export function Field({ label, value, onChange, area, choices, ...props }) {
  const inputId = useId(),
    Tag = choices ? "select" : area ? "textarea" : "input";
  return (
    <div className="field">
      <label htmlFor={inputId}>{label}</label>
      <Tag
        id={inputId}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      >
        {choices?.map((c) =>
          Array.isArray(c) ? (
            <option key={c[0]} value={c[0]}>
              {c[1]}
            </option>
          ) : (
            <option key={c}>{c}</option>
          ),
        )}
      </Tag>
    </div>
  );
}
export function Check({ children, value, onChange, ...props }) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={!!value}
        onChange={(e) => onChange(e.target.checked)}
        {...props}
      />
      <span>{children}</span>
    </label>
  );
}
