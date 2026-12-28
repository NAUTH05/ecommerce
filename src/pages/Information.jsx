import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useStore } from "../contexts/StoreContext";
import { byIds, policies } from "../../shared/store";
import { Art, Grid, Missing } from "../components/UI";
import PolicyContent from "../components/PolicyContent";
export default function Information() {
  const { pathname } = useLocation(),
    { id, policy } = useParams(),
    { settings: s, collections, products } = useStore();
  if (policy) {
    if (!policies[policy]) return <Missing />;
    return (
      <section className="wrap section prose">
        <p className="eyebrow">STORE INFORMATION</p>
        <h1>{policies[policy]}</h1>
        <PolicyContent
          text={
            s.policies[policy] ||
            "This policy is being prepared by the creator. Please contact the studio before placing an order."
          }
          skipTitle={policy === "license"}
        />
        <Link to="/support" className="text-link">
          Contact the studio <ArrowUpRight size={16} />
        </Link>
      </section>
    );
  }
  if (pathname.startsWith("/collections")) {
    const group = id ? collections.find((c) => c.id === id) : null;
    if (id && !group) return <Missing title="Collection not found" />;
    return (
      <section className="wrap section">
        <p className="eyebrow">CURATED BY NAUTH</p>
        <h1>{group?.name || "Worlds of their own."}</h1>
        <p className="lead">
          {group?.description || "Considered assets. A shared creative vision."}
        </p>
        {group ? (
          <>
            <Art
              className="collection-banner"
              src={group.cover}
              alt={group.name}
            />
            <Grid items={byIds(products, group.productIds)} />
          </>
        ) : collections.length ? (
          <div className="collection-grid">
            {collections.map((c) => (
              <Link
                className="collection-card"
                key={c.id}
                to={"/collections/" + c.id}
              >
                <Art src={c.cover} alt={c.name} />
                <div>
                  <h2>{c.name}</h2>
                  <ArrowUpRight />
                </div>
                <p>{c.description}</p>
              </Link>
            ))}
          </div>
        ) : (
          <p className="quiet">New collections are in the making.</p>
        )}
      </section>
    );
  }
  return (
    <section className="wrap section prose">
      <p className="eyebrow">
        {pathname === "/about" ? "THE INDEPENDENT STUDIO" : "HERE TO HELP"}
      </p>
      <h1>
        {pathname === "/about"
          ? "Imagination, made tangible."
          : "Let’s build something."}
      </h1>
      {pathname === "/about" ? (
        <>
          <Art
            className="about-art"
            src="/studio.webp"
            alt="NAUTH metallic ribbon exploration"
          />
          <h2>
            One creator.
            <br />
            An open world of ideas.
          </h2>
          <p className="preserve lead">
            {s.about ||
              "NAUTH is an independent digital studio exploring the space between imagination and virtual identity. From expressive 3D forms and avatar accessories to materials and digital tools, each release starts with a simple idea — to help you make a world of your own."}
          </p>
        </>
      ) : (
        <>
          <p className="preserve lead">
            {s.support ||
              "For questions about an asset, edition, compatibility or existing order, contact the creator. If you have an order reference, include it with your message."}
          </p>
          {s.contactEmail ? (
            <a className="button" href={"mailto:" + s.contactEmail}>
              {s.contactEmail} <ArrowUpRight size={17} />
            </a>
          ) : (
            <p>
              Contact details are being prepared. Please check back before
              placing an order.
            </p>
          )}
          <h2>Before you order</h2>
          <p>
            Check the selected edition, included formats, required dependencies
            and license restrictions. Requests are reviewed and fulfilled
            personally by the creator.
          </p>
          <Link className="text-link" to="/orders">
            View your order history <ArrowUpRight size={16} />
          </Link>
        </>
      )}{" "}
      {s.socials.length > 0 && (
        <div className="socials">
          {s.socials.map((l) => (
            <a
              key={l.url}
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {l.name} <ArrowUpRight size={16} />
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
