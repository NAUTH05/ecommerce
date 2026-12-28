import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);
dotenv.config({ path: path.resolve(repoRoot, ".env"), quiet: true });

function getCredentialsPath() {
  const configuredPath = process.env.FIREBASE_ADMIN_CREDENTIALS?.trim();
  if (!configuredPath) {
    throw new Error(
      "FIREBASE_ADMIN_CREDENTIALS is missing. Set it to the Firebase service-account JSON path before running a trusted script.",
    );
  }
  return path.isAbsolute(configuredPath)
    ? configuredPath
    : path.resolve(repoRoot, configuredPath);
}

function readServiceAccount() {
  const credentialsPath = getCredentialsPath();
  if (!fs.existsSync(credentialsPath)) {
    throw new Error(
      `Firebase Admin credentials were not found at ${credentialsPath}. Check FIREBASE_ADMIN_CREDENTIALS.`,
    );
  }

  let serviceAccount;
  try {
    serviceAccount = JSON.parse(fs.readFileSync(credentialsPath, "utf8"));
  } catch (error) {
    throw new Error("Invalid Firebase Admin credentials file.");
  }

  if (
    !serviceAccount.project_id ||
    !serviceAccount.client_email ||
    !serviceAccount.private_key
  ) {
    throw new Error(
      `Firebase Admin credentials at ${credentialsPath} are missing required service-account fields.`,
    );
  }
  return serviceAccount;
}

export function initializeFirebaseAdmin() {
  const existingApp = getApps()[0];
  if (existingApp) return existingApp;
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID;
  const storageBucket = process.env.VITE_FIREBASE_STORAGE_BUCKET;
  if (
    process.env.FIRESTORE_EMULATOR_HOST ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST ||
    process.env.FIREBASE_STORAGE_EMULATOR_HOST ||
    projectId?.startsWith("demo-")
  ) {
    if (
      projectId !== "demo-nauth" ||
      storageBucket !== "demo-nauth.appspot.com" ||
      process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8182" ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST !== "127.0.0.1:9192" ||
      process.env.FIREBASE_STORAGE_EMULATOR_HOST !== "127.0.0.1:9292"
    )
      throw new Error("Invalid emulator isolation.");
    return initializeApp({ projectId, storageBucket });
  }
  const account = readServiceAccount();
  if (account.project_id !== projectId)
    throw new Error("Firebase projects must match.");
  return initializeApp({ credential: cert(account), projectId, storageBucket });
}

export const adminApp = initializeFirebaseAdmin();
export const adminAuth = getAuth(adminApp);
export const adminDb = getFirestore(adminApp);
