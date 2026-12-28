import { lazy, Suspense, useState, useEffect, useRef } from "react";
import {
  Link,
  NavLink,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Search, ShoppingBag, UserRound, Menu, X } from "lucide-react";
import { useStore } from "./contexts/StoreContext";
import { useAuth } from "./contexts/AuthContext";
import { useCart } from "./contexts/CartContext";
import { pageInfo } from "../shared/pages";
import { policies } from "../shared/store";
import { Notice, Missing, Loading } from "./components/UI";
import Home from "./pages/Home";
const Catalog = lazy(() => import("./pages/Catalog")),
  Detail = lazy(() => import("./pages/Detail")),
  Account = lazy(() => import("./pages/Account")),
  Orders = lazy(() => import("./pages/Orders")),
  AdminFlow = lazy(() => import("./admin/AdminFlow")),
  Information = lazy(() => import("./pages/Information"));
const links = [
  ["/", "Home"],
  ["/products", "Explore Assets"],
  ["/collections", "Collections"],
  ["/about", "About"],
  ["/support", "Support"],
];
function Logo() {
  const { settings } = useStore();
  return (
    <Link className="brand" to="/">
      <img src={settings.logo || "/mark.svg"} alt="" />
      {settings.name}
    </Link>
  );
}
function Header() {
  const { user, profile, action } = useAuth(),
    { items } = useCart(),
    location = useLocation(),
    nav = useNavigate(),
    header = useRef();
  const [menu, set] = useState(""),
    [scrolled, scroll] = useState(false);
  useEffect(() => {
    set("");
  }, [location]);
  useEffect(() => {
    const close = (e) => {
        if (
          e.key === "Escape" ||
          (e.type === "pointerdown" && !header.current.contains(e.target))
        )
          set("");
      },
      update = () => scroll(window.scrollY > 15);
    update();
    window.addEventListener("scroll", update, { passive: true });
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      window.removeEventListener("scroll", update);
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, []);
  const toggle = (name) => () => set((cur) => (cur === name ? "" : name));
  return (
    <header ref={header} className={scrolled ? "scrolled" : ""}>
      <div className="wrap bar">
        <Logo />
        <nav aria-label="Main" className={menu === "Menu" ? "open" : ""}>
          {links.map(([path, name]) => (
            <NavLink to={path} key={path}>
              {name}
            </NavLink>
          ))}
        </nav>
        <div className="actions">
          <button
            aria-label="Search"
            aria-expanded={menu === "Search"}
            onClick={toggle("Search")}
          >
            <Search />
          </button>
          <Link
            aria-label={"Shopping bag, " + items.length + " items"}
            to="/cart"
          >
            <ShoppingBag />
            {items.length > 0 && <b>{items.length}</b>}
          </Link>
          <i />
          <button
            aria-label="Account"
            aria-expanded={menu === "Account"}
            onClick={toggle("Account")}
          >
            <UserRound />
          </button>
          <button
            className="mobile"
            aria-label="Menu"
            aria-expanded={menu === "Menu"}
            onClick={toggle("Menu")}
          >
            {menu === "Menu" ? <X /> : <Menu />}
          </button>
        </div>
        {menu === "Account" && (
          <div className="popup stack">
            {user ? (
              <>
                <Link to="/profile">Your profile</Link>
                <Link to="/orders">Order history</Link>
                {profile?.role === "admin" && (
                  <Link to="/admin">Studio admin</Link>
                )}
                <button
                  onClick={async () => {
                    await action("logout");
                    nav("/");
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/login">Sign in</Link>
                <Link to="/register">Create account</Link>
              </>
            )}
          </div>
        )}
        {menu === "Search" && (
          <form
            className="popup row search"
            onSubmit={(e) => {
              e.preventDefault();
              nav("/products?q=" + encodeURIComponent(e.currentTarget.q.value));
            }}
          >
            <input
              name="q"
              aria-label="Search assets"
              placeholder="Search assets, tags…"
              type="search"
              autoFocus
            />
            <button aria-label="Submit search">
              <Search />
            </button>
          </form>
        )}
      </div>
    </header>
  );
}
function Footer() {
  const { settings: s } = useStore();
  return (
    <footer>
      <div className="wrap">
        <div>
          <Logo />
          <p>Assets beyond imagination.</p>
        </div>
        <div>
          {links.slice(1, 4).map(([path, name]) => (
            <Link to={path} key={path}>
              {name}
            </Link>
          ))}
          <Link to="/support">Contact</Link>
        </div>
        <div>
          {Object.entries(policies).map(([k, name]) => (
            <Link key={k} to={"/policies/" + k}>
              {name}
            </Link>
          ))}
        </div>
        <small>
          © {new Date().getFullYear()} {s.name}
        </small>
      </div>
    </footer>
  );
}
function Protected({ children, admin }) {
  const { user, profile, loading, error } = useAuth(),
    loc = useLocation();
  if (loading) return <Loading />;
  if (error)
    return (
      <div className="empty">
        <button onClick={() => location.reload()}>Reload account</button>
      </div>
    );
  if (!user)
    return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (admin && profile?.role !== "admin")
    return <Navigate to="/forbidden" replace />;
  return <div key={user.uid}>{children}</div>;
}
export default function App() {
  const store = useStore(),
    { pathname } = useLocation(),
    auth = useAuth();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    const info = pageInfo(pathname, store);
    document.title = info.title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", info.description);
    document
      .querySelector('link[rel="canonical"]')
      ?.setAttribute("href", location.origin + pathname);
  }, [pathname, store.products, store.settings]);
  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Notice error>{auth.error}</Notice>
        <Suspense fallback={<Loading />}>
          {store.error ? (
            <div className="empty">
              <Notice error>{store.error}</Notice>
              <button className="button" onClick={store.refresh}>
                Retry
              </button>
            </div>
          ) : store.loading ? (
            <Loading />
          ) : (
            <div
              key={pathname}
              className={
                pathname === "/" ? "page-content" : "page-content page-enter"
              }
            >
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/products" element={<Catalog />} />
                <Route
                  path="/products/:slug"
                  element={<Detail key={pathname} />}
                />
                {[
                  "collections",
                  "collections/:id",
                  "about",
                  "support",
                  "policies/:policy",
                ].map((p) => (
                  <Route key={p} path={p} element={<Information />} />
                ))}
                {["login", "register", "reset"].map((p) => (
                  <Route
                    key={p}
                    path={p}
                    element={<Account key={p} mode={p} />}
                  />
                ))}
                <Route
                  path="profile"
                  element={
                    <Protected>
                      <Account mode="profile" />
                    </Protected>
                  }
                />
                <Route path="cart" element={<Orders mode="cart" />} />
                {["orders", "checkout", "orders/:id"].map((p) => (
                  <Route
                    key={p}
                    path={p}
                    element={
                      <Protected>
                        <Orders mode={p} />
                      </Protected>
                    }
                  />
                ))}
                <Route
                  path="admin/*"
                  element={
                    <Protected admin>
                      <AdminFlow />
                    </Protected>
                  }
                />
                <Route
                  path="forbidden"
                  element={<Missing title="Permission denied" />}
                />
                <Route path="*" element={<Missing />} />
              </Routes>
            </div>
          )}
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
