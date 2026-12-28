import { useState } from "react";
import { Link, NavLink, Route, Routes, useParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { api, useResource } from "../services/firestore";
import { Art, Check, Field, Notice, Wait, dateText } from "../components/UI";
import ProductEditor from "./ProductEditor";
import { Upload, Repeater, OrderedProducts } from "./EditorFields";
import { OrderBody } from "../pages/Orders";
import {
  commonCategories,
  currencies,
  defaults,
  statuses,
  transitions,
  money,
  prices,
} from "../../shared/store";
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
          <ProductEditor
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
