import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminApp, adminDb as db } from "./lib/firebaseAdmin.js";
import { creatorProductIds, licenseSetupPlan } from "./lib/licenseSetup.js";
const args = process.argv.slice(2);
const expectedProject = args[args.indexOf("--project") + 1];
if (
  !args.includes("--project") ||
  expectedProject !== adminApp.options.projectId
)
  throw Error("Pass --project with the configured Firebase project ID.");
const apply = args.includes("--apply");
const refs = [
  db.doc("storeSettings/public"),
  ...creatorProductIds.map((id) => db.doc("products/" + id)),
];
const documents = await db.getAll(...refs);
const plan = licenseSetupPlan(
  documents[0].data(),
  documents.slice(1).map((doc) => ({ id: doc.id, data: doc.data() })),
);
console.log(
  JSON.stringify(
    {
      projectId: expectedProject,
      apply,
      settings: plan.settingsChanged
        ? "install supplied agreement"
        : "preserve",
      licenseAgreement: plan.settings.licenseAgreement,
      products: plan.products.map(({ id, title, action }) => ({
        id,
        title,
        action,
      })),
    },
    null,
    2,
  ),
);
if (
  apply &&
  (plan.settingsChanged || plan.products.some((p) => p.action !== "preserve"))
) {
  const directory = path.resolve("output/license-setup");
  await fs.mkdir(directory, { recursive: true });
  const backup = path.join(directory, "before-" + randomUUID() + ".json");
  await fs.writeFile(
    backup,
    JSON.stringify(
      {
        projectId: expectedProject,
        documents: documents.map((doc) => ({
          path: doc.ref.path,
          data: doc.data() || null,
        })),
      },
      null,
      2,
    ) + "\n",
    { flag: "wx", mode: 0o600 },
  );
  await db.runTransaction(async (tx) => {
    const current = await tx.getAll(...refs);
    for (let index = 0; index < current.length; index++) {
      const old = documents[index],
        next = current[index];
      if (
        old.exists !== next.exists ||
        (old.exists && !old.updateTime.isEqual(next.updateTime))
      )
        throw Error(
          "A record changed. Run setup again to review the current data.",
        );
    }
    const stamp = FieldValue.serverTimestamp;
    if (plan.settingsChanged) {
      const revision = randomUUID();
      tx.set(
        refs[0],
        {
          ...(documents[0].exists ? {} : plan.settings),
          policies: plan.settings.policies,
          licenseAgreement: plan.settings.licenseAgreement,
          contactEmail: plan.settings.contactEmail,
          kind: "digital",
          revision,
          createdAt: documents[0].get("createdAt") || stamp(),
          updatedAt: stamp(),
        },
        { merge: true },
      );
      tx.create(db.doc("policyVersions/" + revision), {
        ...plan.settings.policies,
        licenseAgreement: plan.settings.licenseAgreement,
        createdAt: stamp(),
      });
    }
    plan.products.forEach((item, index) => {
      if (item.action === "preserve") return;
      tx.update(refs[index + 1], {
        licenses: item.licenses,
        revision: randomUUID(),
        updatedAt: stamp(),
      });
    });
  });
  console.log("Applied licensing setup. Backup saved in output/license-setup.");
} else if (apply) console.log("Already configured. No records changed.");
