import { createContext, useContext, useState, useEffect } from "react";
import { api } from "../services/firestore";
import { defaults } from "../../shared/store";
const Context = createContext(null);
const initial = JSON.parse(
  document.getElementById("catalog")?.textContent || "null",
);
let pending;
export function StoreProvider({ children }) {
  const [store, set] = useState(initial),
    [error, fail] = useState("");
  async function refresh() {
    fail("");
    try {
      pending ??= api("/catalog");
      set(await pending);
    } catch (e) {
      fail(e.message);
    } finally {
      pending = null;
    }
  }
  useEffect(() => {
    if (!initial) refresh();
  }, []);
  return (
    <Context.Provider
      value={{
        products: [],
        categories: [],
        collections: [],
        settings: defaults,
        ...store,
        error,
        loading: !store && !error,
        refresh,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useStore = () => useContext(Context);
