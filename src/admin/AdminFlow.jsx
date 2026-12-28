import { useState } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useParams,
} from "react-router-dom";
import { Plus, ArrowUp, ArrowDown, Trash2 } from "lucide-react";
import { api, useResource } from "../services/firestore";
import { uploadPreviewFiles } from "../services/mediaUpload";
import { maxGalleryItems } from "../../shared/media";
import {
  createLicensePreset,
  hasLicensePreset,
  isLicensePriced,
  licensePresets,
} from "../../shared/licensing";
import { Art, Check, Field, Notice, Wait, dateText } from "../components/UI";
import { ProductView } from "../pages/Detail";
import { OrderBody } from "../pages/Orders";
import {
  commonCategories,
  currencies,
  defaults,
  statuses,
  transitions,
  slugify,
  money,
  prices,
} from "../../shared/store";
const empty = {
  title: "",
  slug: "",
  shortDescription: "",
  description: "",
  categoryId: "",
  tags: [],
  thumbnail: "",
  mediaGallery: [],
  featured: false,
  available: true,
  status: "draft",
  currency: "USD",
  editions: [],
  licenses: [],
  version: "",
  platforms: [],
  software: [],
  compatibility: [],
  fileFormats: [],
  technicalSpecifications: [],
  installationGuide: "",
  changelog: "",
  relatedIds: [],
};
const uid = () => crypto.randomUUID();
function Heading({ title, children }) {
  return (
    <div className="heading">
      <div>
        <p className="eyebrow">STUDIO ADMIN</p>
        <h1>{title}</h1>
      </div>
      {children}
    </div>
  );
}
function Upload({
  onUpload,
  images = false,
  multiple = false,
  maxFiles = 1,
  onBusyChange,
  disabled = false,
}) {
  const [busy, set] = useState(false),
    [error, fail] = useState(""),
    [progress, setProgress] = useState(""),
    [result, setResult] = useState(null);
  async function send(files) {
    if (!files.length) return;
    fail("");
    setResult(null);
    if (files.length > maxFiles) {
      fail(
        `Choose up to ${maxFiles} more preview${maxFiles === 1 ? "" : "s"}. Remove an existing preview to make room.`,
      );
      return;
    }
    set(true);
    onBusyChange?.(true);
    try {
      setResult(
        await uploadPreviewFiles(files, {
          upload: (file) => api("/admin/media", "POST", file),
          onUpload,
          onProgress: (current, total) =>
            setProgress(`Uploading ${current} of ${total}…`),
        }),
      );
    } finally {
      set(false);
      onBusyChange?.(false);
      setProgress("");
    }
  }
  return (
    <div>
      <label className="upload">
        {busy
          ? progress || "Uploading…"
          : multiple
            ? "Upload public previews"
            : "Upload public preview"}
        <input
          disabled={busy || disabled || maxFiles < 1}
          type="file"
          multiple={multiple}
          aria-label={
            multiple ? "Upload public previews" : "Upload public preview"
          }
          accept={
            images
              ? "image/png,image/jpeg,image/webp,image/avif"
              : "image/png,image/jpeg,image/webp,image/avif,video/mp4,video/webm,.glb,.gltf"
          }
          onChange={async (e) => {
            const files = Array.from(e.currentTarget.files);
            e.currentTarget.value = "";
            await send(files);
          }}
        />
      </label>
      <Notice error>{error}</Notice>
      <div aria-live="polite" aria-atomic="true">
        {busy && <p>{progress}</p>}
        {result?.uploaded > 0 && (
          <p>
            Uploaded {result.uploaded} preview{result.uploaded === 1 ? "" : "s"}
            . Save your changes to keep these previews.
          </p>
        )}
      </div>
      {result?.failed.length > 0 && (
        <>
          <Notice error>
            <ul>
              {result.failed.map(({ file, message }, index) => (
                <li key={index}>
                  {file.name} — {message}
                </li>
              ))}
            </ul>
          </Notice>
          <button
            className="button secondary"
            type="button"
            disabled={busy || disabled || maxFiles < 1}
            onClick={() => send(result.failed.map(({ file }) => file))}
          >
            Retry failed uploads
          </button>
        </>
      )}
    </div>
  );
}
function TagField({ label, value, onChange }) {
  const [input, set] = useState(value.join(", "));
  return (
    <Field
      label={label + " (comma separated)"}
      value={input}
      onChange={(v) => {
        set(v);
        onChange([
          ...new Set(
            v
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          ),
        ]);
      }}
    />
  );
}
function Repeater({ title, value, onChange, blank, render }) {
  return (
    <section className="subform">
      <h2>{title}</h2>
      {value.map((row, i) => (
        <div className="repeat-row" key={row.id || i}>
          {render(
            row,
            (next) =>
              onChange(value.map((v, k) => (k === i ? { ...v, ...next } : v))),
            i,
          )}
          <button
            aria-label={"Remove " + title + " " + (i + 1)}
            className="text-link danger"
            type="button"
            onClick={() => onChange(value.filter((_, k) => k !== i))}
          >
            <Trash2 size={15} /> Remove
          </button>
        </div>
      ))}
      <button
        className="button secondary"
        type="button"
        onClick={() =>
          onChange([
            ...value,
            typeof blank === "function" ? blank() : { ...blank },
          ])
        }
      >
        <Plus size={16} /> Add {title.toLowerCase()}
      </button>
    </section>
  );
}
function OrderedProducts({ value, onChange, products }) {
  const move = (i, d) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <div className="stack">
      {value.map((id, i) => (
        <div className="between" key={id}>
          <span>{products.find((p) => p.id === id)?.title || id}</span>
          <div className="row">
            <button
              type="button"
              aria-label="Move product up"
              disabled={!i}
              onClick={() => move(i, -1)}
            >
              <ArrowUp size={15} />
            </button>
            <button
              type="button"
              aria-label="Move product down"
              disabled={i === value.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown size={15} />
            </button>
            <button
              type="button"
              aria-label="Remove product"
              onClick={() => onChange(value.filter((k) => k !== id))}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      ))}
      <Field
        label="Add product"
        value=""
        onChange={(id) => id && onChange([...value, id])}
        choices={[
          ["", "Select a product"],
          ...products
            .filter((p) => !value.includes(p.id))
            .map((p) => [p.id, p.title]),
        ]}
      />
    </div>
  );
}
function Dashboard() {
  const cat = useResource("/admin/catalog"),
    orders = useResource("/admin/orders");
  return (
    <>
      <Heading title="Studio overview." />
      <Wait resource={cat}>
        {(data) => (
          <Wait resource={orders}>
            {(list) => (
              <>
                <div className="stats">
                  {[
                    [
                      "Published products",
                      data.products.filter((p) => p.status === "published")
                        .length,
                    ],
                    [
                      "Draft products",
                      data.products.filter((p) => p.status === "draft").length,
                    ],
                    ...["Pending", "Confirmed", "Fulfilled"].map((s) => [
                      s + " orders",
                      list.filter((o) => o.status === s).length,
                    ]),
                  ].map(([name, value]) => (
                    <div className="panel" key={name}>
                      <span>{name}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>
                <section className="panel">
                  <h2>Recent order requests</h2>
                  {list.slice(0, 6).map((o) => (
                    <Link
                      className="order-row"
                      key={o.id}
                      to={"/admin/orders/" + o.id}
                    >
                      <strong>{o.id}</strong>
                      <span>{o.customerName}</span>
                      <span className="status">{o.status}</span>
                    </Link>
                  ))}
                  {!list.length && <p>No order requests yet.</p>}
                </section>
                <Link className="button" to="/admin/products/new">
                  Create an asset <Plus size={17} />
                </Link>
              </>
            )}
          </Wait>
        )}
      </Wait>
    </>
  );
}
function Products() {
  const resource = useResource("/admin/catalog"),
    [search, set] = useState("");
  return (
    <>
      <Heading title="Your assets.">
        <Link className="button" to="/admin/products/new">
          <Plus size={17} /> New asset
        </Link>
      </Heading>
      <Field label="Search products" value={search} onChange={set} />
      <Wait resource={resource}>
        {(data) => (
          <div className="admin-list">
            {data.products
              .filter((p) =>
                p.title.toLowerCase().includes(search.toLowerCase()),
              )
              .map((p) => (
                <Link
                  className="admin-product"
                  key={p.id}
                  to={"/admin/products/" + p.id + "/edit"}
                >
                  <Art src={p.thumbnail} alt="" sizes="100px" />
                  <div>
                    <h3>{p.title}</h3>
                    <small>{p.slug}</small>
                  </div>
                  <span className="status">{p.status}</span>
                  <strong>
                    {prices(p).length
                      ? money(p.basePrice, p.currency)
                      : "Pricing not set"}
                  </strong>
                  <span>Edit →</span>
                </Link>
              ))}
            {!data.products.length && (
              <p className="quiet">Create your first digital asset.</p>
            )}
          </div>
        )}
      </Wait>
    </>
  );
}
function ProductForm({ data }) {
  const { id } = useParams(),
    navigate = useNavigate(),
    old = data.products.find((p) => p.id === id),
    [form, set] = useState(
      old || { ...empty, currency: data.settings.currency },
    ),
    [error, fail] = useState(""),
    [busy, working] = useState(false),
    [uploading, setUploading] = useState(false),
    [preview, showPreview] = useState(false);
  if (id && !old) return <p>Asset not found.</p>;
  const change = (key, value) => set((f) => ({ ...f, [key]: value })),
    field = (key, label, props = {}) => (
      <Field
        label={label}
        value={form[key]}
        onChange={(v) => change(key, v)}
        {...props}
      />
    ),
    tags = (key, label) => (
      <TagField
        label={label}
        value={form[key]}
        onChange={(v) => change(key, v)}
      />
    );
  async function submit(e) {
    e.preventDefault();
    if (uploading || busy) return;
    fail("");
    working(true);
    try {
      await api("/admin/products/" + (id || uid()), "PUT", form);
      navigate("/admin/products");
    } catch (error) {
      fail(error.message);
    } finally {
      working(false);
    }
  }
  return (
    <>
      <Heading title={old ? "Edit asset." : "Create an asset."}>
        <button
          className="button secondary"
          disabled={uploading || busy}
          onClick={() => showPreview(!preview)}
        >
          {preview ? "Back to editor" : "Preview draft"}
        </button>
      </Heading>
      {preview ? (
        <ProductView product={form} preview />
      ) : (
        <form className="stack admin-form" onSubmit={submit}>
          <section className="panel stack">
            <h2>Product details</h2>
            {field("title", "Title", { required: true, maxLength: 120 })}
            <div className="row">
              {field("slug", "URL slug", {
                required: true,
                pattern: "[a-z0-9]+(-[a-z0-9]+)*",
              })}
              <button
                type="button"
                className="text-link"
                onClick={() => change("slug", slugify(form.title))}
              >
                Generate from title
              </button>
            </div>
            {field("shortDescription", "Short description", {
              area: true,
              maxLength: 260,
            })}
            {field("description", "Description", {
              area: true,
              maxLength: 16000,
            })}
            <div className="two">
              {field("categoryId", "Category", {
                choices: [
                  ["", "Select category"],
                  ...data.categories.map((c) => [c.id, c.name]),
                ],
              })}
              {field("currency", "Currency", { choices: currencies })}
              {field("version", "Version")}
              {field("status", "Publication status", {
                choices: ["draft", "published", "archived"],
              })}
            </div>
            <Check
              value={form.available}
              onChange={(v) => change("available", v)}
            >
              Available for ordering
            </Check>
            <Check
              value={form.featured}
              onChange={(v) => change("featured", v)}
            >
              Featured in the landing page showcase
            </Check>
            {tags("tags", "Search tags")}
          </section>
          <section className="panel stack">
            <h2>Public preview gallery</h2>
            <p>
              Upload artwork, videos or self-contained GLB/GLTF previews. These
              files are publicly accessible. Keep deliverable asset files
              outside this gallery.
            </p>
            <Upload
              multiple
              maxFiles={maxGalleryItems - form.mediaGallery.length}
              onBusyChange={setUploading}
              disabled={busy}
              onUpload={(m) =>
                set((f) => ({
                  ...f,
                  mediaGallery: [...f.mediaGallery, m],
                  thumbnail: f.thumbnail || (m.type === "image" ? m.url : ""),
                }))
              }
            />
            <p className="quiet">
              {form.mediaGallery.length} / {maxGalleryItems} previews. Select
              multiple files at once. Each file can be up to 50 MB.
            </p>
            <div className="media-manager">
              {form.mediaGallery.map((m, i) => (
                <div className="panel" key={m.url}>
                  {m.type === "image" ? (
                    <Art src={m.url} alt={"Preview " + (i + 1)} sizes="200px" />
                  ) : (
                    <p>{m.type} preview</p>
                  )}
                  <div className="row">
                    {m.type === "image" && (
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => change("thumbnail", m.url)}
                      >
                        {form.thumbnail === m.url
                          ? "✓ Thumbnail"
                          : "Use thumbnail"}
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Remove media"
                      onClick={() =>
                        set((f) => ({
                          ...f,
                          mediaGallery: f.mediaGallery.filter(
                            (x) => x.url !== m.url,
                          ),
                          thumbnail: f.thumbnail === m.url ? "" : f.thumbnail,
                        }))
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
          <section className="panel stack">
            <p>
              Prices are integer minor units. For USD, 1200 means $12.00. JPY
              and VND use whole units.
            </p>
            <div className="row">
              {licensePresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="button secondary"
                  disabled={hasLicensePreset(form.licenses, preset)}
                  onClick={() =>
                    change("licenses", [
                      ...form.licenses,
                      createLicensePreset(preset.id),
                    ])
                  }
                >
                  Add {preset.name}
                </button>
              ))}
            </div>
            <p className="muted">
              Presets leave pricing unset. Enter the additional price, including
              0 when no surcharge applies, then enable the license for each
              edition. Studio licenses require a separate written agreement.
            </p>
            <Repeater
              title="Licenses"
              value={form.licenses}
              onChange={(v) => change("licenses", v)}
              blank={() => ({
                id: uid(),
                name: "",
                extraPrice: 0,
                pricingConfigured: false,
                tier: "custom",
                restrictions: "",
              })}
              render={(l, update) => (
                <>
                  <Field
                    label="License name"
                    required
                    value={l.name}
                    onChange={(name) => update({ name })}
                  />
                  <Field
                    label="Additional price in minor units"
                    type="number"
                    min="0"
                    step="1"
                    value={isLicensePriced(l) ? l.extraPrice : ""}
                    placeholder="Pricing not set"
                    onChange={(v) =>
                      update({
                        extraPrice: v === "" ? 0 : Number(v),
                        pricingConfigured: v !== "",
                      })
                    }
                  />
                  <Field
                    label="License restrictions"
                    area
                    value={l.restrictions}
                    onChange={(restrictions) => update({ restrictions })}
                  />
                </>
              )}
            />
            <Repeater
              title="Editions"
              value={form.editions}
              onChange={(v) => change("editions", v)}
              blank={() => ({
                id: uid(),
                name: "",
                price: 0,
                available: true,
                compatibility: [],
                files: [],
                licenseIds: [],
              })}
              render={(e, update) => (
                <>
                  <div className="two">
                    <Field
                      label="Edition name"
                      required
                      value={e.name}
                      onChange={(name) => update({ name })}
                    />
                    <Field
                      label="Price in minor units"
                      required
                      type="number"
                      min="0"
                      step="1"
                      value={e.price}
                      onChange={(v) => update({ price: Number(v) })}
                    />
                  </div>
                  <Check
                    value={e.available}
                    onChange={(available) => update({ available })}
                  >
                    Edition available
                  </Check>
                  <TagField
                    label="Edition compatibility"
                    value={e.compatibility}
                    onChange={(compatibility) => update({ compatibility })}
                  />
                  <TagField
                    label="Included file names or formats"
                    value={e.files}
                    onChange={(files) => update({ files })}
                  />
                  <fieldset>
                    <legend>Allowed licenses</legend>
                    {form.licenses.map((l) => (
                      <Check
                        key={l.id}
                        value={e.licenseIds.includes(l.id)}
                        onChange={(checked) =>
                          update({
                            licenseIds: checked
                              ? [...e.licenseIds, l.id]
                              : e.licenseIds.filter((k) => k !== l.id),
                          })
                        }
                      >
                        {l.name || "Unnamed license"}
                      </Check>
                    ))}
                  </fieldset>
                </>
              )}
            />
          </section>
          <section className="panel stack">
            <h2>Compatibility & specifications</h2>
            {tags("platforms", "Platforms")}
            {tags("software", "Supported software")}
            {tags("compatibility", "Compatibility")}
            {tags("fileFormats", "File formats")}
            <Repeater
              title="Specifications"
              value={form.technicalSpecifications}
              onChange={(v) => change("technicalSpecifications", v)}
              blank={{ name: "", value: "" }}
              render={(s, update) => (
                <div className="two">
                  <Field
                    label="Attribute"
                    required
                    value={s.name}
                    onChange={(name) => update({ name })}
                  />
                  <Field
                    label="Value"
                    required
                    value={s.value}
                    onChange={(value) => update({ value })}
                  />
                </div>
              )}
            />
            {field("installationGuide", "Installation instructions", {
              area: true,
            })}
            {field("changelog", "Changelog", { area: true })}
            <h2>Related products</h2>
            <OrderedProducts
              products={data.products.filter((p) => p.id !== id)}
              value={form.relatedIds}
              onChange={(v) => change("relatedIds", v)}
            />
          </section>
          <Notice error>{error}</Notice>
          <div className="row">
            <button className="button" disabled={busy || uploading}>
              {busy ? "Saving…" : uploading ? "Uploading…" : "Save asset"}
            </button>
            <Link to="/admin/products">Cancel</Link>
          </div>
        </form>
      )}
    </>
  );
}
function Taxonomy({ data, table, reload }) {
  const groups = table === "collections",
    blank = groups
      ? {
          name: "",
          description: "",
          cover: "",
          featured: false,
          productIds: [],
        }
      : { name: "", icon: "Box", artwork: "", position: 0 };
  const [form, set] = useState(blank),
    [key, select] = useState(""),
    [error, fail] = useState(""),
    [message, success] = useState(""),
    [busy, working] = useState(false);
  const change = (k, v) => set((f) => ({ ...f, [k]: v }));
  async function submit(e) {
    e.preventDefault();
    fail("");
    working(true);
    try {
      await api("/admin/" + table + "/" + (key || uid()), "PUT", form);
      set(blank);
      select("");
      success("Saved.");
      reload();
    } catch (e) {
      fail(e.message);
    } finally {
      working(false);
    }
  }
  return (
    <>
      <Heading title={groups ? "Collections." : "Categories."} />
      <div className="admin-columns">
        <div className="panel">
          {data[table].map((c) => (
            <button
              className="admin-row"
              key={c.id}
              onClick={() => {
                set(c);
                select(c.id);
                success("");
              }}
            >
              {c.name}
              <span>Edit →</span>
            </button>
          ))}
          {!groups && (
            <>
              <p>Start with a category</p>
              <div className="stack">
                {commonCategories.map(([id, name, icon]) => (
                  <button
                    className="text-link"
                    key={id}
                    onClick={() => {
                      set({ ...blank, name, icon });
                      select("");
                    }}
                  >
                    {name} +
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <form className="panel stack" onSubmit={submit}>
          <h2>
            {key ? "Edit" : "Create"} {groups ? "collection" : "category"}
          </h2>
          <Field
            label="Name"
            required
            value={form.name}
            onChange={(v) => change("name", v)}
          />
          {groups ? (
            <>
              <Field
                label="Description"
                area
                value={form.description}
                onChange={(v) => change("description", v)}
              />
              <Check
                value={form.featured}
                onChange={(v) => change("featured", v)}
              >
                Featured collection
              </Check>
              <OrderedProducts
                products={data.products}
                value={form.productIds}
                onChange={(v) => change("productIds", v)}
              />
            </>
          ) : (
            <>
              <Field
                label="Icon"
                choices={commonCategories.map((c) => c[2])}
                value={form.icon}
                onChange={(v) => change("icon", v)}
              />
              <Field
                label="Display order"
                type="number"
                min="0"
                max="9999"
                value={form.position}
                onChange={(v) => change("position", Number(v))}
              />
            </>
          )}
          <Upload
            images
            onUpload={(m) => change(groups ? "cover" : "artwork", m.url)}
          />
          {(form.cover || form.artwork) && (
            <Art
              src={form.cover || form.artwork}
              alt="Current artwork"
              sizes="400px"
            />
          )}
          <Notice error>{error}</Notice>
          <Notice>{message}</Notice>
          <button disabled={busy} className="button">
            Save {groups ? "collection" : "category"}
          </button>
          <button
            type="button"
            className="text-link"
            onClick={() => {
              set(blank);
              select("");
            }}
          >
            Create another
          </button>
        </form>
      </div>
    </>
  );
}
function Settings({ data, reload }) {
  const [form, set] = useState({ ...defaults, ...data.settings }),
    [error, fail] = useState(""),
    [message, success] = useState(""),
    [busy, working] = useState(false);
  const change = (k, v) => set((f) => ({ ...f, [k]: v })),
    field = (k, label, props = {}) => (
      <Field
        label={label}
        value={form[k]}
        onChange={(v) => change(k, v)}
        {...props}
      />
    );
  return (
    <>
      <Heading title="Store settings." />
      <form
        className="admin-form stack"
        onSubmit={async (e) => {
          e.preventDefault();
          working(true);
          fail("");
          success("");
          try {
            await api("/admin/storeSettings/public", "PUT", form);
            success("Store settings saved.");
            reload();
          } catch (e) {
            fail(e.message);
          } finally {
            working(false);
          }
        }}
      >
        <section className="panel stack">
          <h2>Brand & contact</h2>
          {field("name", "Store name", { required: true })}
          {field("currency", "Default currency", { choices: currencies })}
          <Upload images onUpload={(m) => change("logo", m.url)} />
          {form.logo && (
            <>
              <Art src={form.logo} alt="Logo" sizes="100px" />
              <button type="button" onClick={() => change("logo", "")}>
                Use NAUTH mark
              </button>
            </>
          )}
          {field("contactEmail", "Contact email", { type: "email" })}
          {field("support", "Support information", { area: true })}
          {field("about", "About the creator", { area: true })}
          <Repeater
            title="Social links"
            value={form.socials}
            onChange={(v) => change("socials", v)}
            blank={{ name: "", url: "" }}
            render={(l, update) => (
              <>
                <Field
                  label="Platform name"
                  required
                  value={l.name}
                  onChange={(name) => update({ name })}
                />
                <Field
                  label="HTTPS URL"
                  type="url"
                  required
                  value={l.url}
                  onChange={(url) => update({ url })}
                />
              </>
            )}
          />
        </section>
        <section className="panel stack">
          <h2>Landing page</h2>
          {field("heroId", "Hero product", {
            choices: [
              ["", "Automatic selection"],
              ...data.products
                .filter((p) => p.status === "published")
                .map((p) => [p.id, p.title]),
            ],
          })}
          {field("heroCopy", "Hero description override", {
            area: true,
            maxLength: 260,
          })}
          <h3>Featured products</h3>
          <OrderedProducts
            products={data.products}
            value={form.featuredIds}
            onChange={(v) => change("featuredIds", v)}
          />
          <fieldset>
            <legend>Featured collections</legend>
            {data.collections.map((c) => (
              <Check
                key={c.id}
                value={form.collectionIds.includes(c.id)}
                onChange={(checked) =>
                  change(
                    "collectionIds",
                    checked
                      ? [...form.collectionIds, c.id]
                      : form.collectionIds.filter((k) => k !== c.id),
                  )
                }
              >
                {c.name}
              </Check>
            ))}
          </fieldset>
        </section>
        <section className="panel stack">
          <Repeater
            title="FAQ"
            value={form.faq}
            onChange={(v) => change("faq", v)}
            blank={{ question: "", answer: "" }}
            render={(q, update) => (
              <>
                <Field
                  label="Question"
                  required
                  value={q.question}
                  onChange={(question) => update({ question })}
                />
                <Field
                  label="Answer"
                  area
                  required
                  value={q.answer}
                  onChange={(answer) => update({ answer })}
                />
              </>
            )}
          />
        </section>
        <section className="panel stack">
          <h2>Commercial policies</h2>
          <p>
            Publish your own reviewed policies. Ordering requires contact
            details, terms and a license policy.
          </p>
          <button
            type="button"
            className="button secondary"
            onClick={async () => {
              const { agreementText, agreementMetadata } =
                await import("../../shared/licenseAgreement");
              set((current) => ({
                ...current,
                licenseAgreement: { ...agreementMetadata },
                policies: { ...current.policies, license: agreementText },
              }));
            }}
          >
            Load supplied NAUTH agreement v1.0
          </button>
          <p className="muted">
            Loads the supplied text into this form. Save store settings to
            publish it. Existing orders keep their accepted terms.
          </p>
          <div className="two">
            {[
              ["version", "License agreement version", "text"],
              ["effectiveDate", "License effective date", "date"],
              ["licensor", "Licensor legal name", "text"],
            ].map(([key, label, type]) => (
              <Field
                key={key}
                label={label}
                type={type}
                value={form.licenseAgreement?.[key] || ""}
                onChange={(value) =>
                  change("licenseAgreement", {
                    ...defaults.licenseAgreement,
                    ...form.licenseAgreement,
                    [key]: value,
                  })
                }
              />
            ))}
          </div>
          {Object.entries({
            terms: "Terms of Service",
            privacy: "Privacy Policy",
            license: "License Policy",
            refund: "Refund Policy",
          }).map(([key, label]) => (
            <Field
              key={key}
              label={label}
              area
              value={form.policies[key]}
              onChange={(v) =>
                change("policies", { ...form.policies, [key]: v })
              }
            />
          ))}
        </section>
        <Notice error>{error}</Notice>
        <Notice>{message}</Notice>
        <button className="button" disabled={busy}>
          Save store settings
        </button>
      </form>
    </>
  );
}
function Orders() {
  const resource = useResource("/admin/orders"),
    [q, set] = useState(""),
    [status, filter] = useState("");
  return (
    <>
      <Heading title="Order requests." />
      <div className="two">
        <Field label="Search orders" value={q} onChange={set} />
        <Field
          label="Status"
          value={status}
          onChange={filter}
          choices={[["", "All statuses"], ...statuses.map((s) => [s, s])]}
        />
      </div>
      <Wait resource={resource}>
        {(list) => (
          <>
            {list
              .filter(
                (o) =>
                  (!status || o.status === status) &&
                  [o.id, o.customerName, o.email]
                    .join(" ")
                    .toLowerCase()
                    .includes(q.toLowerCase()),
              )
              .map((o) => (
                <Link
                  className="order-row"
                  key={o.id}
                  to={"/admin/orders/" + o.id}
                >
                  <strong>{o.id}</strong>
                  <span>
                    {o.customerName}
                    <small>{o.email}</small>
                  </span>
                  <span className="status">{o.status}</span>
                  <strong>{money(o.total, o.currency)}</strong>
                </Link>
              ))}
            {!list.length && <p className="quiet">No requests yet.</p>}
          </>
        )}
      </Wait>
    </>
  );
}
function OrderEdit({ o, reload }) {
  const [form, set] = useState({
      status: o.status,
      customerNote: o.customerNote || "",
      internalNote: o.internalNote || "",
    }),
    [error, fail] = useState(""),
    [message, success] = useState(""),
    [busy, working] = useState(false);
  return (
    <>
      <OrderBody o={o} />
      <div className="panel">
        <h2>Customer contact</h2>
        <p>
          {o.customerName} / {o.email}
          {o.discord ? " / " + o.discord : ""}
        </p>
        <p className="preserve">{o.notes}</p>
      </div>
      <form
        className="panel stack"
        onSubmit={async (e) => {
          e.preventDefault();
          working(true);
          fail("");
          try {
            await api("/admin/orders/" + o.id, "PUT", form);
            success("Order updated.");
            reload();
          } catch (e) {
            fail(e.message);
          } finally {
            working(false);
          }
        }}
      >
        <Field
          label="Order status"
          value={form.status}
          choices={[o.status, ...transitions[o.status]]}
          onChange={(status) => set((f) => ({ ...f, status }))}
        />
        <Field
          label="Customer-visible fulfillment note"
          area
          maxLength={4000}
          value={form.customerNote}
          onChange={(customerNote) => set((f) => ({ ...f, customerNote }))}
        />
        <Field
          label="Internal note — only administrators can view"
          area
          maxLength={8000}
          value={form.internalNote}
          onChange={(internalNote) => set((f) => ({ ...f, internalNote }))}
        />
        <Notice error>{error}</Notice>
        <Notice>{message}</Notice>
        <button disabled={busy} className="button">
          Update order
        </button>
      </form>
    </>
  );
}
function OrderRoute() {
  const { id } = useParams(),
    resource = useResource("/admin/orders/" + id);
  return (
    <Wait resource={resource}>
      {(o) => <OrderEdit o={o} reload={resource.retry} />}
    </Wait>
  );
}
function Users() {
  const resource = useResource("/admin/users"),
    [q, set] = useState("");
  return (
    <>
      <Heading title="Customers." />
      <Field label="Search customers" value={q} onChange={set} />
      <Wait resource={resource}>
        {(list) => (
          <>
            {list
              .filter((u) =>
                [u.fullName, u.email]
                  .join(" ")
                  .toLowerCase()
                  .includes(q.toLowerCase()),
              )
              .map((u) => (
                <div className="order-row" key={u.id}>
                  <strong>{u.fullName}</strong>
                  <span>{u.email}</span>
                  <span>{u.role}</span>
                  <small>{dateText(u.createdAt)}</small>
                </div>
              ))}
          </>
        )}
      </Wait>
    </>
  );
}
function Managed({ page }) {
  const resource = useResource("/admin/catalog");
  return (
    <Wait resource={resource}>
      {(data) =>
        page === "product" ? (
          <ProductForm
            key={data.products.map((p) => p.revision).join("")}
            data={data}
          />
        ) : page === "settings" ? (
          <Settings data={data} reload={resource.retry} />
        ) : (
          <Taxonomy
            key={page}
            table={page}
            data={data}
            reload={resource.retry}
          />
        )
      }
    </Wait>
  );
}
export default function AdminFlow() {
  return (
    <div className="wrap admin-shell">
      <aside className="admin-sidebar">
        <p className="eyebrow">NAUTH / STUDIO</p>
        <nav aria-label="Administration">
          {[
            ["", "Overview"],
            ["products", "Assets"],
            ["categories", "Categories"],
            ["collections", "Collections"],
            ["orders", "Orders"],
            ["users", "Customers"],
            ["settings", "Settings"],
          ].map(([p, label]) => (
            <NavLink end to={"/admin" + (p ? "/" + p : "")} key={p}>
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="admin-content">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="products" element={<Products />} />
          <Route path="products/new" element={<Managed page="product" />} />
          <Route
            path="products/:id/edit"
            element={<Managed page="product" />}
          />
          {["categories", "collections", "settings"].map((page) => (
            <Route path={page} key={page} element={<Managed page={page} />} />
          ))}
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:id" element={<OrderRoute />} />
          <Route path="users" element={<Users />} />
          <Route path="*" element={<p>Admin page not found.</p>} />
        </Routes>
      </div>
    </div>
  );
}
