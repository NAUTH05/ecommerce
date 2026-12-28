import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Check as CheckIcon,
  CircleAlert,
  Eye,
} from "lucide-react";
import { api } from "../services/firestore";
import { maxGalleryItems } from "../../shared/media";
import {
  createLicensePreset,
  hasLicensePreset,
  isLicensePriced,
  licensePresets,
} from "../../shared/licensing";
import { currencies, slugify, money, prices } from "../../shared/store";
import { productSteps, publicationIssues } from "../../shared/productEditor";
import { Art, Check, Field, Notice } from "../components/UI";
import { ProductView } from "../pages/Detail";
import {
  Upload,
  TagField,
  Repeater,
  OrderedProducts,
  MediaManager,
  MoneyField,
  YouTubeInput,
} from "./EditorFields";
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

export default function ProductEditor({ data }) {
  const { id } = useParams(),
    navigate = useNavigate(),
    old = data.products.find((p) => p.id === id),
    [form, setForm] = useState(
      old || { ...empty, currency: data.settings.currency },
    ),
    [error, fail] = useState(""),
    [busy, working] = useState(false),
    [uploading, setUploading] = useState(false),
    [preview, showPreview] = useState(false),
    [step, setStep] = useState("details"),
    editor = useRef(),
    saving = useRef(false);
  if (id && !old) return <p>Asset not found.</p>;
  const set = (next) => {
    fail("");
    setForm(next);
  };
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
  const issues = publicationIssues(form),
    stepIndex = productSteps.findIndex((item) => item.id === step),
    values = prices(form);
  function goTo(next, focus = false) {
    if (uploading || busy) return;
    setStep(next);
    if (focus)
      requestAnimationFrame(() =>
        editor.current?.querySelector("#editor-" + next)?.focus(),
      );
  }
  async function submit(e) {
    e.preventDefault();
    if (uploading || saving.current) return;
    fail("");
    const invalid = [
      ...editor.current.querySelectorAll("input, select, textarea"),
    ].find((input) => !input.validity.valid);
    if (invalid) {
      const panel = invalid.closest("[role=tabpanel]");
      setStep(panel.id.replace("editor-", ""));
      requestAnimationFrame(() => {
        invalid.focus();
        invalid.reportValidity();
      });
      fail("Check the highlighted field before saving.");
      return;
    }
    if (form.status === "published" && issues.length) {
      setStep("publish");
      fail(
        "Complete the publication checklist before saving a published listing. You can save it as a draft while preparing the remaining details.",
      );
      return;
    }
    saving.current = true;
    working(true);
    try {
      await api("/admin/products/" + (id || uid()), "PUT", form);
      navigate("/admin/products");
    } catch (error) {
      fail(error.message);
    } finally {
      saving.current = false;
      working(false);
    }
  }
  return (
    <>
      <div className="heading editor-heading">
        <div>
          <p className="eyebrow">STUDIO ADMIN / PRODUCT EDITOR</p>
          <h1>{old ? "Edit asset." : "Create an asset."}</h1>
          <p className="muted">
            {form.title || "Untitled asset"}{" "}
            <span className="status">{form.status}</span>
          </p>
        </div>
        <button
          className="button secondary"
          disabled={uploading || busy}
          onClick={() => showPreview(!preview)}
        >
          <Eye size={17} /> {preview ? "Back to editor" : "Preview draft"}
        </button>
      </div>
      {preview ? (
        <ProductView product={form} preview />
      ) : (
        <form
          className="stack admin-form product-editor"
          ref={editor}
          noValidate
          onSubmit={submit}
        >
          <div
            className="editor-tabs"
            role="tablist"
            aria-label="Product setup steps"
          >
            {productSteps.map((item, i) => (
              <button
                type="button"
                role="tab"
                key={item.id}
                id={"tab-" + item.id}
                aria-controls={"editor-" + item.id}
                aria-selected={step === item.id}
                tabIndex={step === item.id ? 0 : -1}
                disabled={busy || uploading}
                onClick={() => goTo(item.id)}
                onKeyDown={(event) => {
                  const keys = {
                    ArrowRight: (i + 1) % productSteps.length,
                    ArrowLeft:
                      (i + productSteps.length - 1) % productSteps.length,
                    Home: 0,
                    End: productSteps.length - 1,
                  };
                  if (keys[event.key] === undefined) return;
                  event.preventDefault();
                  const next = productSteps[keys[event.key]].id;
                  goTo(next);
                  document.getElementById("tab-" + next)?.focus();
                }}
              >
                <span className="step-number">{i + 1}</span>
                <span>{item.name}</span>
              </button>
            ))}
          </div>
          <div className="editor-progress">
            <span>
              STEP {stepIndex + 1} OF {productSteps.length}
            </span>
            <p>{productSteps[stepIndex].description}</p>
          </div>
          <fieldset className="editor-fields" disabled={busy}>
            <section
              className="panel stack editor-panel"
              role="tabpanel"
              id="editor-details"
              aria-labelledby="tab-details"
              hidden={step !== "details"}
              tabIndex={-1}
            >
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
                {field("version", "Version")}
              </div>
              {tags("tags", "Search tags")}
            </section>
            <section
              className="panel stack editor-panel"
              role="tabpanel"
              id="editor-media"
              aria-labelledby="tab-media"
              hidden={step !== "media"}
              tabIndex={-1}
            >
              <h2>Public preview gallery</h2>
              <p>
                Upload artwork, animated GIFs, videos or self-contained GLB/GLTF
                previews. These files are publicly accessible. Keep deliverable
                asset files outside this gallery.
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
              <p className="muted">
                JPEG, PNG, WebP, AVIF and GIF images, MP4/WebM videos and
                GLB/GLTF models are supported. GIFs are optimized as animated
                WebP previews.
              </p>
              <YouTubeInput
                value={form.mediaGallery}
                disabled={
                  busy ||
                  uploading ||
                  form.mediaGallery.length >= maxGalleryItems
                }
                onAdd={(media) =>
                  set((current) => ({
                    ...current,
                    mediaGallery: [...current.mediaGallery, media],
                  }))
                }
              />
              <p className="muted">
                Drag previews to rearrange them, or use the move buttons. The
                cover is chosen separately from gallery order.
              </p>
              <MediaManager
                value={form.mediaGallery}
                thumbnail={form.thumbnail}
                disabled={busy || uploading}
                onChange={(mediaGallery, thumbnail) =>
                  set((f) => ({ ...f, mediaGallery, thumbnail }))
                }
              />
            </section>
            <section
              className="panel stack editor-panel"
              role="tabpanel"
              id="editor-pricing"
              aria-labelledby="tab-pricing"
              hidden={step !== "pricing"}
              tabIndex={-1}
            >
              <h2>Pricing & licenses</h2>
              {field("currency", "Currency", { choices: currencies })}
              <small className="muted">
                Changing currency does not apply an exchange rate. Review every
                price after changing it.
              </small>
              <div className="pricing-explainer">
                <h3>Edition price + license surcharge = customer price</h3>
                <p>
                  Enter prices in the displayed currency. For a $12 USD asset,
                  enter 12 as the edition price and choose No surcharge for its
                  Personal License. Values are converted to minor units when
                  saved.
                </p>
              </div>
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
                Choose No surcharge or set an extra charge for each license you
                want to sell. Then select it under Allowed licenses for an
                edition. Unused licenses can remain unpriced. Studio licenses
                require a separate written agreement.
              </p>
              <Repeater
                title="Licenses"
                value={form.licenses}
                onChange={(licenses) =>
                  set((current) => ({
                    ...current,
                    licenses,
                    editions: current.editions.map((edition) => ({
                      ...edition,
                      licenseIds: edition.licenseIds.filter((id) =>
                        licenses.some((license) => license.id === id),
                      ),
                    })),
                  }))
                }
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
                    <MoneyField
                      label="License surcharge"
                      value={isLicensePriced(l) ? l.extraPrice : null}
                      currency={form.currency}
                      onChange={(amount) =>
                        update({
                          extraPrice: amount ?? 0,
                          pricingConfigured: amount !== null,
                        })
                      }
                    />
                    <div className="row license-price-actions">
                      <button
                        type="button"
                        className="button secondary"
                        onClick={() =>
                          update({ extraPrice: 0, pricingConfigured: true })
                        }
                      >
                        No surcharge
                      </button>
                      <span
                        className={
                          isLicensePriced(l) ? "price-ready" : "price-warning"
                        }
                      >
                        {isLicensePriced(l)
                          ? l.extraPrice === 0
                            ? "Included in edition price"
                            : "Adds " + money(l.extraPrice, form.currency)
                          : "Action needed — choose a surcharge"}
                      </span>
                    </div>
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
                  price: null,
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
                      <MoneyField
                        required
                        label="Edition price"
                        value={e.price}
                        currency={form.currency}
                        onChange={(price) => update({ price })}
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
                          {l.name || "Unnamed license"}{" "}
                          {isLicensePriced(l)
                            ? l.extraPrice
                              ? "(+" + money(l.extraPrice, form.currency) + ")"
                              : "(no surcharge)"
                            : "— surcharge not set"}
                        </Check>
                      ))}
                    </fieldset>
                    <div className="edition-total" aria-live="polite">
                      <h3>Customer prices</h3>
                      {!e.licenseIds.length && (
                        <p className="price-warning">
                          Select an allowed license to calculate the final
                          price.
                        </p>
                      )}
                      {form.licenses
                        .filter((l) => e.licenseIds.includes(l.id))
                        .map((l) => (
                          <div className="between" key={l.id}>
                            <span>{l.name}</span>
                            <strong
                              className={
                                isLicensePriced(l) &&
                                Number.isSafeInteger(e.price)
                                  ? "price-ready"
                                  : "price-warning"
                              }
                            >
                              {isLicensePriced(l) &&
                              Number.isSafeInteger(e.price)
                                ? money(e.price + l.extraPrice, form.currency)
                                : "Set edition price and license surcharge"}
                            </strong>
                          </div>
                        ))}
                    </div>
                  </>
                )}
              />
            </section>
            <section
              className="panel stack editor-panel"
              role="tabpanel"
              id="editor-specifications"
              aria-labelledby="tab-specifications"
              hidden={step !== "specifications"}
              tabIndex={-1}
            >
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
            <section
              className="panel stack editor-panel"
              role="tabpanel"
              id="editor-publish"
              aria-labelledby="tab-publish"
              hidden={step !== "publish"}
              tabIndex={-1}
            >
              <h2>Review & publish</h2>
              <div className="editor-review-card">
                <Art src={form.thumbnail} alt="Product cover" sizes="160px" />
                <div>
                  <h3>{form.title || "Untitled asset"}</h3>
                  <p>{form.shortDescription || "Add a short description"}</p>
                  <strong>
                    {values.length
                      ? money(Math.min(...values), form.currency)
                      : "Pricing not set"}
                  </strong>
                  <small>
                    {form.mediaGallery.length} previews · {form.editions.length}{" "}
                    editions · {form.licenses.length} licenses
                  </small>
                </div>
              </div>
              <div className="publication-checklist">
                <h3>
                  {issues.length ? "Before publishing" : "Ready to publish"}
                </h3>
                {issues.length ? (
                  <ul>
                    {issues.map((issue) => (
                      <li key={issue.id}>
                        <CircleAlert size={17} aria-hidden="true" />
                        <span>{issue.message}</span>
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => goTo(issue.step, true)}
                        >
                          Fix
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="price-ready">
                    <CheckIcon size={17} aria-hidden="true" /> Product details,
                    cover and pricing are complete.
                  </p>
                )}
              </div>
              {field("status", "Publication status", {
                choices: ["draft", "published", "archived"],
              })}
              <p className="muted">
                Drafts are only visible to administrators. Published listings
                appear in the storefront. Changes go live when you save.
              </p>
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
              {(!data.settings.contactEmail ||
                !data.settings.policies.terms ||
                !data.settings.policies.license) && (
                <Notice>
                  Store ordering also needs a contact email, Terms of Service
                  and License Policy. Complete these in{" "}
                  <Link to="/admin/settings">Store settings</Link>.
                </Notice>
              )}
            </section>
          </fieldset>
          <Notice error>{error}</Notice>
          <div className="editor-footer">
            <div className="row">
              <button
                type="button"
                className="button secondary"
                disabled={!stepIndex || busy || uploading}
                onClick={() => goTo(productSteps[stepIndex - 1].id, true)}
              >
                <ChevronLeft size={17} /> Back
              </button>
              {stepIndex < productSteps.length - 1 && (
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy || uploading}
                  onClick={() => goTo(productSteps[stepIndex + 1].id, true)}
                >
                  Next <ChevronRight size={17} />
                </button>
              )}
            </div>
            <div className="row">
              <button className="button" disabled={busy || uploading}>
                {busy ? "Saving…" : uploading ? "Uploading…" : "Save asset"}
              </button>
              <Link to="/admin/products">Cancel</Link>
            </div>
          </div>
        </form>
      )}
    </>
  );
}
