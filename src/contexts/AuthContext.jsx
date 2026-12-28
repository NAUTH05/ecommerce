import { createContext, useState, useEffect, useContext } from "react";
import { api } from "../services/firestore";
const AuthContext = createContext(null);
const getAuth = async () =>
  import("../config/firebase").then((module) => [module, module.sdk]);
export function AuthProvider({ children }) {
  const [state, set] = useState({ loading: true });
  useEffect(() => {
    let active = true,
      unsubscribe,
      seq = 0;
    getAuth()
      .then(([{ auth }, sdk]) => {
        if (!active) return;
        unsubscribe = sdk.onAuthStateChanged(auth, async (user) => {
          const key = ++seq;
          if (!user) return set({ loading: false, user: null });
          set({ loading: true });
          try {
            const data = await api("/me");
            if (active && key === seq) set({ ...data, user, loading: false });
          } catch {
            if (active && key === seq)
              set({
                user,
                error: "Unable to load your account. Please reload.",
                loading: false,
              });
          }
        });
      })
      .catch(() =>
        set({ error: "Account services unavailable.", loading: false }),
      );
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);
  async function action(mode, { email, password, fullName } = {}) {
    const [{ auth }, sdk] = await getAuth();
    switch (mode) {
      case "register": {
        const { user } = await sdk.createUserWithEmailAndPassword(
          auth,
          email,
          password,
        );
        await sdk.updateProfile(user, { displayName: fullName });
        await updateProfileData({ fullName, discord: "" });
        await sdk.sendEmailVerification(user);
        break;
      }
      case "login":
        await sdk.signInWithEmailAndPassword(auth, email, password);
        break;
      case "logout":
        await sdk.signOut(auth);
        break;
      case "verify":
        await sdk.sendEmailVerification(auth.currentUser);
        break;
      case "refresh":
        await auth.currentUser.reload();
        await auth.currentUser.getIdToken(true);
        set((prev) => ({ ...prev, verified: auth.currentUser.emailVerified }));
        return auth.currentUser.emailVerified;
      case "reset":
        await sdk.sendPasswordResetEmail(auth, email);
        break;
    }
  }
  async function updateProfileData(data) {
    const profile = await api("/me", "PUT", data);
    set((s) => ({ ...s, profile: { ...s.profile, ...profile } }));
  }
  return (
    <AuthContext.Provider value={{ ...state, action, updateProfileData }}>
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);
