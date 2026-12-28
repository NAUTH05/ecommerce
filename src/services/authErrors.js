const messages = {
  "auth/email-already-in-use":
    "An account already uses this email address. Sign in or use Forgot password to recover it.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/weak-password":
    "Choose a stronger password with at least 8 characters.",
  "auth/password-does-not-meet-requirements":
    "Your password does not meet this store's Firebase password policy. Choose a longer password with uppercase and lowercase letters, a number and a symbol.",
  "auth/operation-not-allowed":
    "Email and password accounts are disabled in Firebase Authentication. The store owner needs to enable this sign-in method.",
  "auth/admin-restricted-operation":
    "New account registration is restricted by this Firebase project's settings. Contact the store owner.",
  "auth/invalid-api-key":
    "The store's Firebase API key is invalid. The store owner needs to check the environment configuration.",
  "auth/app-not-authorized":
    "This website is blocked by the Firebase API key's application restrictions. The store owner needs to review the allowed origins.",
  "auth/unauthorized-domain":
    "This website's domain is not authorized in Firebase Authentication. Contact the store owner.",
  "auth/too-many-requests":
    "Too many authentication attempts. Wait a few minutes before trying again.",
  "auth/quota-exceeded":
    "The authentication service has reached its request limit. Please try again later.",
  "auth/network-request-failed":
    "Unable to reach Firebase Authentication. Check your connection and try again.",
  "auth/user-disabled":
    "This account has been disabled. Contact the store owner.",
};

export function authErrorMessage(error) {
  const code = error?.code;
  if (Object.hasOwn(messages, code)) return messages[code];
  if (
    [
      "auth/invalid-credential",
      "auth/user-not-found",
      "auth/wrong-password",
    ].includes(code)
  )
    return "Unable to sign in with those details. Check your email and password, or use Forgot password.";
  // Expose only the SDK's structured code, never raw provider response details.
  if (typeof code === "string" && /^auth\/[a-z0-9-]+$/.test(code))
    return (
      "Authentication could not complete. Please try again. (" + code + ")"
    );
  return error?.message || "Unable to complete this request. Please try again.";
}
