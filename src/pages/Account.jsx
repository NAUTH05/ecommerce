import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { Field, Notice } from "../components/UI";
import { authErrorMessage } from "../services/authErrors";
export function Verification() {
  const { user, verified, action } = useAuth(),
    [message, setMessage] = useState(""),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false);
  if (user?.emailVerified || verified) return null;
  async function run(mode) {
    setBusy(true);
    fail("");
    try {
      const verified = await action(mode);
      setMessage(
        mode === "verify"
          ? "Verification email sent."
          : verified
            ? "Email verified."
            : "Still waiting for verification. Open the email link and try again.",
      );
    } catch (error) {
      fail(authErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="panel">
      <h2>Verify your email</h2>
      <p>
        Open the link in your verification email before submitting a request.
      </p>
      <div className="row">
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => run("verify")}
        >
          Send verification
        </button>
        <button
          className="text-link"
          disabled={busy}
          onClick={() => run("refresh")}
        >
          I’ve verified my email
        </button>
      </div>
      <Notice>{message}</Notice>
      <Notice error>{error}</Notice>
    </div>
  );
}
export default function Account({ mode }) {
  const { user, profile, action, updateProfileData } = useAuth(),
    location = useLocation(),
    navigate = useNavigate();
  const [form, set] = useState({
      fullName: profile?.fullName || "",
      discord: profile?.discord || "",
      email: "",
      password: "",
      confirm: "",
    }),
    [error, fail] = useState(""),
    [message, success] = useState(""),
    [busy, working] = useState(false);
  const field = (name, label, props = {}) => (
    <Field
      label={label}
      value={form[name]}
      onChange={(v) => set((f) => ({ ...f, [name]: v }))}
      {...props}
    />
  );
  async function submit(e) {
    e.preventDefault();
    fail("");
    success("");
    working(true);
    try {
      if (mode === "profile") {
        await updateProfileData({
          fullName: form.fullName,
          discord: form.discord,
        });
        success("Profile saved.");
      } else {
        if (mode === "register" && form.password !== form.confirm)
          throw Error("Passwords do not match.");
        await action(mode, form);
        if (mode === "reset")
          success(
            "If this account exists, a password reset email has been sent.",
          );
        else
          navigate(
            location.state?.from?.startsWith("/") &&
              !location.state.from.startsWith("//")
              ? location.state.from
              : mode === "register"
                ? "/profile"
                : "/products",
            { replace: true },
          );
      }
    } catch (error) {
      fail(authErrorMessage(error));
    } finally {
      working(false);
    }
  }
  return (
    <section className="wrap section account">
      <div className="account-intro">
        <p className="eyebrow">YOUR CORNER OF THE STUDIO</p>
        <h1>
          {mode === "register"
            ? "A world of possibilities."
            : mode === "reset"
              ? "Find your way back."
              : mode === "profile"
                ? "Make yourself at home."
                : "Welcome back."}
        </h1>
        <ArtPanel />
      </div>
      <div className="account-form">
        <h2>
          {mode === "register"
            ? "Create account"
            : mode === "reset"
              ? "Reset password"
              : mode === "profile"
                ? "Your profile"
                : "Sign in"}
        </h2>
        <form className="stack" onSubmit={submit}>
          {(mode === "register" || mode === "profile") &&
            field("fullName", "Full name", {
              required: true,
              maxLength: 100,
              autoComplete: "name",
            })}
          {mode === "profile" ? (
            <>
              <label>
                Email
                <input disabled value={user.email} />
              </label>
              {field("discord", "Discord username (optional)", {
                maxLength: 60,
              })}
            </>
          ) : (
            <>
              {field("email", "Email address", {
                required: true,
                type: "email",
                maxLength: 254,
                autoComplete: "email",
              })}
              {mode !== "reset" &&
                field("password", "Password", {
                  required: true,
                  type: "password",
                  minLength: mode === "register" ? 8 : undefined,
                  maxLength: 128,
                  autoComplete:
                    mode === "register" ? "new-password" : "current-password",
                })}
              {mode === "register" &&
                field("confirm", "Confirm password", {
                  required: true,
                  type: "password",
                  minLength: 8,
                  autoComplete: "new-password",
                })}
            </>
          )}
          <Notice error>{error}</Notice>
          <Notice>{message}</Notice>
          <button disabled={busy} className="button">
            {busy
              ? "Please wait…"
              : mode === "register"
                ? "Create account"
                : mode === "profile"
                  ? "Save changes"
                  : mode === "reset"
                    ? "Send reset email"
                    : "Sign in"}
          </button>
        </form>
        <div className="stack account-links">
          {mode === "login" ? (
            <>
              <Link to="/register">Create an account</Link>
              <Link to="/reset">Forgot password?</Link>
            </>
          ) : mode === "profile" ? (
            <>
              <Verification />
              <Link to="/orders">View order history</Link>
            </>
          ) : (
            <Link to="/login">Back to sign in</Link>
          )}
        </div>
      </div>
    </section>
  );
}
function ArtPanel() {
  return <img className="account-art" src="/discipline-3.webp" alt="" />;
}
