import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, Trash2 } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useCart } from "../contexts/CartContext";
import { useStore } from "../contexts/StoreContext";
import { api, useResource } from "../services/firestore";
import { lineKey, money } from "../../shared/store";
import {
  Art,
  Field,
  Check,
  Notice,
  Wait,
  dateText,
  Missing,
} from "../components/UI";
import { Verification } from "./Account";
import PolicyContent from "../components/PolicyContent";
import { isLicensePriced } from "../../shared/licensing";
function Bag() {
  const bag = useCart();
  return (
    <>
      <Notice error>{bag.error}</Notice>
      {bag.items.map((i) => (
        <div className="bag-row" key={lineKey(i)}>
          <Art
            src={i.p?.thumbnail}
            alt={i.p?.title || "Unavailable asset"}
            sizes="100px"
          />
          <div>
            <h3>{i.p?.title || "Unavailable asset"}</h3>
            <p>
              {i.e?.name || i.editionId} / {i.l?.name || i.licenseId}
            </p>
            {!i.valid && (
              <small className="danger">
                Selection unavailable. Please remove it.
              </small>
            )}
          </div>
          {i.p && (
            <strong>
              {isLicensePriced(i.l)
                ? money(i.price, i.p.currency)
                : "Pricing not set"}
            </strong>
          )}
          <button
            className="icon-button"
            disabled={bag.busy}
            aria-label={"Remove " + (i.p?.title || "asset")}
            onClick={() => bag.remove([i])}
          >
            <Trash2 size={17} />
          </button>
        </div>
      ))}
      {bag.mixed && (
        <Notice error>Submit different currencies separately.</Notice>
      )}
    </>
  );
}
export function OrderBody({ o }) {
  return (
    <>
      <div className="order-heading">
        <div>
          <p className="eyebrow">ORDER REQUEST</p>
          <h1>{o.id}</h1>
          <span>{dateText(o.createdAt)}</span>
        </div>
        <span className="status">{o.status}</span>
      </div>
      <div className="panel">
        <h2>Your selections</h2>
        {o.items.map((i) => (
          <div className="bag-row" key={lineKey(i)}>
            <Art src={i.thumbnail} alt={i.title} sizes="100px" />
            <div>
              <h3>{i.title}</h3>
              <p>
                {i.edition} / {i.license}
              </p>
              <small className="preserve">{i.restrictions}</small>
            </div>
            <strong>{money(i.price, o.currency)}</strong>
          </div>
        ))}
        <div className="between total">
          <span>Request total</span>
          <strong>{money(o.total, o.currency)}</strong>
        </div>
      </div>
      {o.customerNote && (
        <div className="panel">
          <h2>From the creator</h2>
          <p className="preserve">{o.customerNote}</p>
        </div>
      )}
      {o.acceptedPolicies && (
        <div className="panel">
          <h2>Accepted terms</h2>
          {o.acceptedPolicies.licenseAgreement?.version && (
            <p>
              License agreement v{o.acceptedPolicies.licenseAgreement.version}
              {o.acceptedPolicies.licenseAgreement.effectiveDate &&
                " · Effective " +
                  o.acceptedPolicies.licenseAgreement.effectiveDate}
            </p>
          )}
          <details>
            <summary>License agreement accepted for this request</summary>
            <PolicyContent text={o.acceptedPolicies.license} />
          </details>
          <details>
            <summary>Order terms accepted for this request</summary>
            <PolicyContent text={o.acceptedPolicies.terms} />
          </details>
        </div>
      )}
      <p className="muted">
        This is an order request. Payment is not collected through this website.
        The creator confirms and arranges fulfillment personally.
      </p>
      <Link className="text-link" to="/support">
        Contact the creator
      </Link>
    </>
  );
}
function Request() {
  const bag = useCart(),
    { user, profile, verified } = useAuth(),
    { settings: s, refresh } = useStore(),
    navigate = useNavigate();
  const [form, set] = useState({
      fullName: profile?.fullName || user.displayName || "",
      email: user.email || "",
      discord: profile?.discord || "",
      notes: "",
      agreed: false,
    }),
    [error, fail] = useState(""),
    [busy, working] = useState(false),
    [request, setRequest] = useState(() => crypto.randomUUID());
  const ready = s.contactEmail && s.policies.terms && s.policies.license;
  useEffect(() => {
    set((current) => ({ ...current, agreed: false }));
    setRequest(crypto.randomUUID());
  }, [s.revision]);
  async function submit(e) {
    e.preventDefault();
    fail("");
    working(true);
    try {
      const payload = {
        ...form,
        items: bag.items.map((i) => ({
          productId: i.productId,
          editionId: i.editionId,
          licenseId: i.licenseId,
          expectedPrice: i.price,
          currency: i.p.currency,
          revision: i.p.revision,
        })),
        termsRevision: s.revision,
        requestId: request,
      };
      const o = await api("/orders", "POST", payload);
      bag.submitted();
      navigate("/orders/" + o.id, {
        replace: true,
        state: { submitted: true },
      });
    } catch (error) {
      fail(error.message);
    } finally {
      working(false);
    }
  }
  if (!bag.items.length) return <Missing title="Your bag is empty" />;
  return (
    <section className="wrap section">
      <p className="eyebrow">ONE STEP CLOSER</p>
      <h1>Order request.</h1>
      <div className="order-layout">
        <div>
          <Verification />
          <form
            className="stack panel"
            onSubmit={submit}
            onChange={() => setRequest(crypto.randomUUID())}
          >
            {[
              ["fullName", "Customer name", 100],
              ["email", "Email address", 254],
              ["discord", "Discord username (optional)", 60],
              ["notes", "Additional notes (optional)", 1500],
            ].map(([key, label, max]) => (
              <Field
                key={key}
                label={label}
                required={key === "fullName" || key === "email"}
                readOnly={key === "email"}
                type={key === "email" ? "email" : "text"}
                area={key === "notes"}
                maxLength={max}
                value={form[key]}
                onChange={(v) => set((f) => ({ ...f, [key]: v }))}
              />
            ))}
            <Check
              required
              value={form.agreed}
              onChange={(agreed) => set((f) => ({ ...f, agreed }))}
            >
              I agree to the{" "}
              <Link to="/policies/terms" target="_blank">
                order terms
              </Link>{" "}
              and{" "}
              <Link to="/policies/license" target="_blank">
                License Policy
              </Link>
              , including the selected product license restrictions.
            </Check>
            {s.licenseAgreement?.version && (
              <p className="muted">
                License agreement v{s.licenseAgreement.version}
                {s.licenseAgreement.effectiveDate &&
                  " · Effective " + s.licenseAgreement.effectiveDate}
              </p>
            )}
            <Notice error>{error}</Notice>
            {!ready && (
              <Notice>
                Ordering opens when the creator publishes contact details and
                license terms.
              </Notice>
            )}
            <button
              disabled={
                busy ||
                bag.busy ||
                !bag.valid ||
                !ready ||
                !form.agreed ||
                !(user.emailVerified || verified)
              }
              className="button"
            >
              {busy ? "Submitting…" : "Submit Order Request"}{" "}
              <ArrowRight size={17} />
            </button>
            <p className="muted">
              No online payment is collected. Your request will be reviewed by
              the creator.
            </p>
          </form>
        </div>
        <aside>
          <Bag />
          <div className="between total">
            <span>Subtotal</span>
            <strong>{money(bag.subtotal, bag.currency || s.currency)}</strong>
          </div>
          <button className="text-link" onClick={refresh}>
            Refresh current prices
          </button>
        </aside>
      </div>
    </section>
  );
}
function OrderDetail() {
  const { id } = useParams(),
    resource = useResource("/orders/" + id),
    { settings: s } = useStore();
  return (
    <section className="wrap section narrow">
      <Wait resource={resource}>
        {(o) => (
          <>
            <Notice>
              Your request has been received. Keep the reference below when
              contacting the creator.
            </Notice>
            <OrderBody o={o} />
            {s.contactEmail && (
              <p>
                <a
                  className="text-link"
                  href={
                    "mailto:" +
                    s.contactEmail +
                    "?subject=" +
                    encodeURIComponent("Order " + o.id)
                  }
                >
                  {s.contactEmail}
                </a>
              </p>
            )}
            <Link to="/orders">Back to order history</Link>
          </>
        )}
      </Wait>
    </section>
  );
}
function History() {
  const resource = useResource("/orders");
  return (
    <section className="wrap section narrow">
      <p className="eyebrow">YOUR ACCOUNT</p>
      <h1>Order history.</h1>
      <Wait resource={resource}>
        {(rows) =>
          rows.length ? (
            rows.map((o) => (
              <Link className="order-row" to={"/orders/" + o.id} key={o.id}>
                <span>
                  <strong>{o.id}</strong>
                  <small>{dateText(o.createdAt)}</small>
                </span>
                <span className="status">{o.status}</span>
                <strong>{money(o.total, o.currency)}</strong>
                <ArrowRight size={18} />
              </Link>
            ))
          ) : (
            <p className="quiet">Your order requests will appear here.</p>
          )
        }
      </Wait>
    </section>
  );
}
export default function Orders({ mode }) {
  const bag = useCart(),
    { settings: s } = useStore();
  if (mode === "checkout") return <Request />;
  if (mode === "orders/:id") return <OrderDetail />;
  if (mode === "orders") return <History />;
  return (
    <section className="wrap section narrow">
      <p className="eyebrow">YOUR SELECTIONS</p>
      <h1>The bag.</h1>
      {bag.items.length ? (
        <>
          <Bag />
          <div className="bag-summary">
            <div className="between total">
              <span>Subtotal</span>
              <strong>{money(bag.subtotal, bag.currency || s.currency)}</strong>
            </div>
            <p>
              Edition and license details are checked again when you submit.
            </p>
            <Link className="button" to="/checkout">
              Continue to order request <ArrowRight size={17} />
            </Link>
            <button
              disabled={bag.busy}
              className="text-link"
              onClick={() => bag.remove(bag.items)}
            >
              Clear bag
            </button>
          </div>
        </>
      ) : (
        <div className="quiet">
          <p>Your next idea belongs here.</p>
          <Link className="button" to="/products">
            Explore Assets <ArrowRight size={17} />
          </Link>
        </div>
      )}
    </section>
  );
}
