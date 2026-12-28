import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ArrowRight,
  Box,
  Headphones,
  Feather,
  Layers,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useStore } from "../contexts/StoreContext";
import { heroProduct } from "../../shared/pages";
import { assetPath, byIds } from "../../shared/store";
import { heroSizes } from "../../shared/media";
import { Art, Heading, Grid, StartingPrice } from "../components/UI";
import Showcase from "../components/Showcase";
import Reveal from "../components/Reveal";
const icons = { Box, Headphones, Feather, Layers, Sparkles, Wrench };
export const guide = [
  "Discover an asset",
  "Choose your edition & license",
  "Submit an order request",
  "Receive creator confirmation",
  "Receive your fulfilled asset",
];
export default function Home() {
  const store = useStore(),
    { products, categories, collections, settings: s } = store;
  const hero = heroProduct(store),
    featured = byIds(products, s.featuredIds).length
      ? byIds(products, s.featuredIds)
      : products.filter((p) => p.featured);
  const groups = s.collectionIds.length
    ? byIds(collections, s.collectionIds)
    : collections.filter((c) => c.featured);
  return (
    <Reveal>
      <section className={"hero " + (hero ? "has-product" : "")}>
        <div className="hero-art">
          <Art
            src={hero?.thumbnail || "/studio.webp"}
            alt={hero?.title || "Sculptural metallic ribbons with cyan light"}
            eager
            sizes={heroSizes}
          />
        </div>
        <div className="hero-shade" />
        <div className="wrap hero-content">
          <p className="eyebrow">
            <span className="dot" />
            {hero ? "FROM THE STUDIO" : "INDEPENDENT DIGITAL ASSET STUDIO"}
          </p>
          <h1>
            {hero ? (
              hero.title
            ) : (
              <>
                Beyond the
                <br />
                ordinary.
                <br />
                <span>Into your world.</span>
              </>
            )}
          </h1>
          <p className="hero-copy">
            {hero
              ? s.heroCopy || hero.shortDescription
              : "Digital craft. Limitless expression. Explore a world of 3D assets, wearables and tools, created by NAUTH."}
          </p>
          <div className="row">
            <Link className="button" to="/products">
              Explore Assets <ArrowUpRight size={18} />
            </Link>
            <Link
              className="button secondary"
              to={
                hero?.collectionIds?.[0]
                  ? "/collections/" + hero.collectionIds[0]
                  : "/collections"
              }
            >
              View Collection <ArrowRight size={17} />
            </Link>
          </div>
        </div>
        <div className="wrap hero-bottom">
          <span>MADE FOR VIRTUAL WORLDS. BUILT FOR YOURS.</span>
          {hero ? (
            <Link to={assetPath(hero)}>
              {hero.title} <StartingPrice p={hero} /> <ArrowUpRight size={16} />
            </Link>
          ) : (
            <span>NAUTH / STUDIO EXPLORATION 001</span>
          )}
        </div>
      </section>
      <section className="wrap section" data-reveal>
        <Heading
          tag="THE STUDIO SELECTION"
          action={
            <Link className="text-link" to="/products">
              Explore all assets <ArrowUpRight size={16} />
            </Link>
          }
        >
          A little beyond ordinary.
        </Heading>
        {featured.length ? (
          <Showcase products={featured} />
        ) : (
          <div className="studio-note">
            <Art
              src="/discipline-3.webp"
              alt="Abstract cyan metallic ribbon study"
            />
            <div>
              <span className="eyebrow">THE NEXT CHAPTER</span>
              <h3>
                Something worth making
                <br />
                your own.
              </h3>
              <p>
                New releases will appear here. In the meantime, get to know the
                studio behind the assets.
              </p>
              <Link className="text-link" to="/about">
                Meet NAUTH <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
        )}
      </section>
      <section className="wrap section category-section" data-reveal>
        <Heading tag="FIND YOUR NEXT IDEA">Explore by category.</Heading>
        {categories.length ? (
          <div className="category-grid">
            {categories.map((c) => {
              const Icon = icons[c.icon] || Box;
              return (
                <Link
                  key={c.id}
                  className="category-card"
                  to={"/products?category=" + c.id}
                >
                  {c.artwork ? (
                    <Art src={c.artwork} alt="" />
                  ) : (
                    <Icon size={30} />
                  )}
                  <span>{c.name}</span>
                  <ArrowUpRight size={17} />
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="quiet">
            Categories will appear as the catalog takes shape.
          </p>
        )}
      </section>
      <section className="wrap section" data-reveal>
        <Heading
          tag="FRESH FROM THE WORKSPACE"
          action={
            <Link className="text-link" to="/products?sort=newest">
              View all <ArrowUpRight size={16} />
            </Link>
          }
        >
          Latest releases.
        </Heading>
        <Grid items={products.slice(0, 8)} />
      </section>
      {groups.length > 0 && (
        <section className="wrap section" data-reveal>
          <Heading
            tag="BETTER TOGETHER"
            action={
              <Link to="/collections" className="text-link">
                All collections <ArrowUpRight size={16} />
              </Link>
            }
          >
            Worlds of their own.
          </Heading>
          <div className="collection-grid">
            {groups.map((c) => (
              <Link
                className="collection-card"
                key={c.id}
                to={"/collections/" + c.id}
              >
                <Art src={c.cover} alt={c.name} />
                <div>
                  <h3>{c.name}</h3>
                  <ArrowUpRight />
                </div>
                <p>{c.description}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="wrap section about-strip" data-reveal>
        <div className="about-symbol">
          <img src="/mark.svg" alt="" />
        </div>
        <div>
          <p className="eyebrow">ONE CREATOR. MANY POSSIBILITIES.</p>
          <h2>
            Crafted with intent.
            <br />
            Made to be yours.
          </h2>
          <p>
            {s.about ||
              "NAUTH is an independent digital studio exploring the space between imagination and virtual identity. A place for thoughtful details, expressive forms and new possibilities."}
          </p>
          <Link className="text-link" to="/about">
            Inside the studio <ArrowUpRight size={16} />
          </Link>
        </div>
      </section>
      <section className="wrap section" data-reveal>
        <Heading tag="FROM DISCOVERY TO YOUR WORLD">
          Your next creation starts here.
        </Heading>
        <ol className="guide">
          {guide.map((g, i) => (
            <li key={g}>
              <span>0{i + 1}</span>
              <h3>{g}</h3>
            </li>
          ))}
        </ol>
        <p className="muted">
          Every request is confirmed and fulfilled personally by the creator.
          Online payment is not collected on this website.
        </p>
      </section>
      <section className="wrap section faq" data-reveal>
        <Heading
          tag="A FEW THINGS TO KNOW"
          action={
            <Link className="text-link" to="/support">
              Get in touch <ArrowUpRight size={16} />
            </Link>
          }
        >
          Questions? Start here.
        </Heading>
        {(s.faq.length
          ? s.faq
          : [
              {
                question: "How do I place an order?",
                answer:
                  "Choose an available edition and license, add it to your bag, then sign in and submit an order request. The creator will review your request and confirm the next steps.",
              },
              {
                question: "Which file formats and platforms are supported?",
                answer:
                  "Check the formats, technical details and compatibility listed for each product and edition before ordering.",
              },
              {
                question: "How will I receive my digital product?",
                answer:
                  "The creator arranges delivery after confirming and fulfilling the request. Submitting a request does not grant immediate access to files.",
              },
              {
                question:
                  "Where can I find license terms, updates and support?",
                answer:
                  "Review the license on the product page and the store License Policy. Product pages include available installation notes and changelogs. Visit Support for questions.",
              },
            ]
        ).map((f) => (
          <details key={f.question}>
            <summary>{f.question}</summary>
            <p>{f.answer}</p>
          </details>
        ))}
      </section>
    </Reveal>
  );
}
