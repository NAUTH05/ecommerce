import { createContext, useState, useEffect, useContext } from "react";
import { api } from "../services/firestore";
import { useStore } from "./StoreContext";
import { useAuth } from "./AuthContext";
import { lineKey } from "../../shared/store";
import { isLicensePriced } from "../../shared/licensing";
const Context = createContext(null),
  guestKey = "nauth.guest.v2";
function guest() {
  try {
    const list = JSON.parse(localStorage.getItem(guestKey));
    return Array.isArray(list)
      ? list.filter((i) => i?.productId && i.editionId && i.licenseId)
      : [];
  } catch {
    return [];
  }
}
function select({ productId, editionId, licenseId }) {
  return { productId, editionId, licenseId };
}
export function CartProvider({ children }) {
  const { user, loading, items: remote, error: authError } = useAuth(),
    { products } = useStore();
  const [list, set] = useState([]),
    [busy, working] = useState(true),
    [error, fail] = useState("");
  useEffect(() => {
    if (loading) return;
    let active = true;
    const local = guest();
    set([]);
    fail("");
    if (user && local.length && !authError) {
      working(true);
      api("/cart", "PATCH", { add: local })
        .then((items) => {
          if (active) {
            set(items);
            localStorage.removeItem(guestKey);
          }
        })
        .catch((e) => {
          if (active) {
            fail(e.message);
            set(remote || []);
          }
        })
        .finally(() => {
          if (active) working(false);
        });
    } else {
      set(user ? remote || [] : local);
      working(false);
    }
    return () => {
      active = false;
    };
  }, [user, loading, remote, authError]);
  const items = list.map((i) => {
    const p = products.find((p) => p.id === i.productId),
      e = p?.editions.find((e) => e.id === i.editionId),
      l = p?.licenses.find((l) => l.id === i.licenseId);
    return {
      ...i,
      p,
      e,
      l,
      valid:
        p?.available &&
        e?.available &&
        isLicensePriced(l) &&
        e.licenseIds.includes(l.id),
      price: e && isLicensePriced(l) ? e.price + l.extraPrice : 0,
    };
  });
  const currency = items[0]?.p?.currency,
    mixed = items.some((i) => i.p?.currency !== currency);
  async function change(add = [], remove = []) {
    if (busy || loading || authError)
      throw Error("Wait for your account to load or reload this page.");
    working(true);
    fail("");
    try {
      if (user)
        set(await api("/cart", "PATCH", { add, remove: remove.map(select) }));
      else {
        const map = new Map([...list, ...add].map((i) => [lineKey(i), i]));
        remove.forEach((i) => map.delete(lineKey(i)));
        const next = [...map.values()];
        if (next.length > 20)
          throw Error("Your bag holds up to 20 selections.");
        localStorage.setItem(guestKey, JSON.stringify(next));
        set(next);
      }
    } finally {
      working(false);
    }
  }
  async function addItem(p, e, l) {
    if (!isLicensePriced(l)) throw Error("License pricing is not set yet.");
    if (currency && p.currency !== currency)
      throw Error("Please submit separate requests for each currency.");
    await change([{ productId: p.id, editionId: e.id, licenseId: l.id }]);
  }
  return (
    <Context.Provider
      value={{
        items,
        busy: loading || busy,
        error,
        mixed,
        currency,
        valid: !mixed && items.every((i) => i.valid) && !authError && !busy,
        addItem,
        remove: (values) => change([], values).catch((e) => fail(e.message)),
        submitted: () => set([]),
        subtotal: items.reduce((sum, i) => sum + i.price, 0),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useCart = () => useContext(Context);
