import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, ShoppingBag, ArrowUpRight } from "lucide-react";
import { useStore } from "../contexts/StoreContext";
import { useCart } from "../contexts/CartContext";
import {
  byIds,
  categoryName,
  money,
  options,
  orderable,
} from "../../shared/store";
import { isLicensePriced } from "../../shared/licensing";
import { Field, Notice, Missing, Grid, dateText } from "../components/UI";
import Gallery from "../components/Gallery";
export function ProductView({ product: p, preview = false }) {
  const { products, categories } = useStore(),
    { addItem, busy } = useCart(),
    navigate = useNavigate();
  const [editionId, setEdition] = useState(
      p.editions.find((e) => e.available)?.id || p.editions[0]?.id || "",
    ),
    [licenseId, setLicense] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const e = p.editions.find((e) => e.id === editionId),
    licenses = preview
      ? e
        ? p.licenses.filter((l) => e.licenseIds.includes(l.id))
        : p.licenses
      : e
        ? options(p, e)
        : [],
    l = licenses.find((l) => l.id === licenseId) || licenses[0];
  const specs = [
    ...(e?.compatibility.length
      ? [{ name: "Edition compatibility", value: e.compatibility.join(", ") }]
      : []),
    ...p.technicalSpecifications,
    ...[
      ["Platforms", p.platforms],
      ["Software", p.software],
      ["Compatibility", p.compatibility],
      ["File formats", p.fileFormats],
      ["Included files", e?.files || []],
    ]
      .filter(([, v]) => v.length)
      .map(([name, v]) => ({ name, value: v.join(", ") })),
  ];
  async function add(now) {
    setError("");
    setMessage("");
    try {
      await addItem(p, e, l);
      if (now) navigate("/checkout");
      else setMessage("Added to your bag.");
    } catch (error) {
      setError(error.message);
    }
  }
  return (
    <section className="wrap section">
      <div className="breadcrumbs">
        <Link to="/products">Explore Assets</Link>
        <span>/</span>
        <span>{categoryName(categories, p.categoryId) || "Asset"}</span>
      </div>
      {preview && <Notice>Draft preview. Ordering is disabled.</Notice>}
      <div className="detail">
        <Gallery product={p} />
        <div className="detail-panel">
          <p className="eyebrow">{categoryName(categories, p.categoryId)}</p>
          <h1>{p.title}</h1>
          <p className="lead">{p.shortDescription}</p>
          <p className="price">
            {e && Number.isSafeInteger(e.price) && isLicensePriced(l)
              ? money(e.price + l.extraPrice, p.currency)
              : "Pricing not set"}
          </p>
          {e && (
            <Field
              label="Edition"
              value={editionId}
              onChange={(v) => {
                setEdition(v);
                setLicense("");
              }}
              choices={p.editions.map((e) => [
                e.id,
                e.name + (e.available ? "" : " — unavailable"),
              ])}
            />
          )}{" "}
          {licenses.length > 0 && (
            <Field
              label="License"
              value={l?.id}
              onChange={setLicense}
              choices={licenses.map((l) => [
                l.id,
                l.name + (isLicensePriced(l) ? "" : " — pricing not set"),
              ])}
            />
          )}
          {l?.restrictions && <p className="license-copy">{l.restrictions}</p>}
          <Notice error>{error}</Notice>
          <Notice>
            {message}{" "}
            {message && (
              <Link to="/cart">
                View bag <ArrowUpRight size={14} />
              </Link>
            )}
          </Notice>
          <div className="stack">
            <button
              className="button"
              disabled={
                preview ||
                busy ||
                !orderable(p) ||
                !e?.available ||
                !isLicensePriced(l)
              }
              onClick={() => add(false)}
            >
              <ShoppingBag size={17} /> Add to Bag
            </button>
            <button
              className="button secondary"
              disabled={
                preview ||
                busy ||
                !orderable(p) ||
                !e?.available ||
                !isLicensePriced(l)
              }
              onClick={() => add(true)}
            >
              Order Now <ArrowRight size={17} />
            </button>
          </div>
          {!p.available && <p>Currently unavailable for ordering.</p>}
          <p className="muted">
            Orders are confirmed manually by the creator. Online payment is not
            collected on this website.
          </p>
          <div className="detail-facts">
            {p.version && (
              <span>
                Version <b>{p.version}</b>
              </span>
            )}
            {p.updatedAt && (
              <span>
                Updated <b>{dateText(p.updatedAt)}</b>
              </span>
            )}
            <Link to="/policies/license">
              License Policy <ArrowUpRight size={14} />
            </Link>
          </div>
          <p className="license-copy">
            Studio licensing requires a separate written agreement for team
            access and distribution rights.{" "}
            <Link to="/support">Contact NAUTH about a Studio License</Link>.
          </p>
        </div>
      </div>
      <div className="product-description">
        <article>
          <h2>About this asset</h2>
          <p className="preserve">
            {p.description || "Description is being prepared."}
          </p>
          {p.installationGuide && (
            <>
              <h2>Installation</h2>
              <p className="preserve">{p.installationGuide}</p>
            </>
          )}
          {p.changelog && (
            <>
              <h2>Changelog</h2>
              <p className="preserve">{p.changelog}</p>
            </>
          )}
        </article>
        {specs.length > 0 && (
          <aside className="panel">
            <h2>Technical details</h2>
            <dl>
              {specs.map((s, i) => (
                <div key={i}>
                  <dt>{s.name}</dt>
                  <dd>{s.value}</dd>
                </div>
              ))}
            </dl>
          </aside>
        )}
      </div>
      {p.relatedIds.length > 0 && (
        <div className="section">
          <h2>You may also like</h2>
          <Grid items={byIds(products, p.relatedIds)} />
        </div>
      )}
    </section>
  );
}
export default function Detail() {
  const { slug } = useParams(),
    { products } = useStore(),
    p = products.find((p) => p.slug === slug);
  return p ? (
    <ProductView key={p.id} product={p} />
  ) : (
    <Missing title="Asset not found" />
  );
}
