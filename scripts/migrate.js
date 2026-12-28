// Read-only by default. Explicit --apply required for writes.
import { FieldValue } from "firebase-admin/firestore";
import { isDeepStrictEqual } from "node:util";
const args = process.argv.slice(2),
  get = (key) => args[args.indexOf(key) + 1];
if (args.includes("--help")) {
  console.log(
    "npm run migrate -- [--apply] [--rollback] --project FIREBASE_PROJECT_ID",
  );
  process.exit(0);
}
const { adminDb: db } = await import("./lib/firebaseAdmin.js");
if (!args.includes("--project") || get("--project") !== db.projectId)
  throw Error("Provide --project matching the configured Firebase project.");
const apply = args.includes("--apply"),
  rollback = args.includes("--rollback"),
  tag = "digital-v2";
let counts = { planned: 0, applied: 0, skipped: 0 };
if (rollback) {
  const backups = await db
    .collection("_migrationBackups")
    .where("tag", "==", tag)
    .get();
  for (const backup of backups.docs) {
    if (backup.get("state") !== "applied") {
      counts.skipped++;
      continue;
    }
    counts.planned++;
    if (apply) {
      const outcome = await db.runTransaction(async (tx) => {
        const current = await tx.get(db.doc(backup.get("path"))),
          b = await tx.get(backup.ref);
        if (
          b.get("state") !== "applied" ||
          current.get("_migrationTag") !== tag ||
          !isDeepStrictEqual(current.data(), b.get("archived"))
        ) {
          return "skipped";
        }
        tx.set(current.ref, b.get("original"));
        tx.update(backup.ref, {
          state: "rolledBack",
          rolledBackAt: FieldValue.serverTimestamp(),
        });
        return "applied";
      });
      counts[outcome]++;
    }
  }
} else
  for (const table of ["products", "categories"]) {
    const records = await db.collection(table).get();
    for (const record of records.docs) {
      if (
        record.get("kind") === "digital" ||
        record.get("_migrationTag") === tag
      ) {
        counts.skipped++;
        continue;
      }
      counts.planned++;
      if (apply) {
        const backup = db.doc(
          "_migrationBackups/" + tag + "-" + table + "-" + record.id,
        );
        const outcome = await db.runTransaction(async (tx) => {
          const [fresh, previous] = await tx.getAll(record.ref, backup);
          if (
            !fresh.exists ||
            fresh.get("kind") === "digital" ||
            fresh.get("_migrationTag") === tag
          ) {
            return "skipped";
          }
          if (previous.exists && previous.get("state") === "applied")
            throw Error("Backup conflict. Review before retrying.");
          const archived = {
            ...fresh.data(),
            kind: "legacy",
            status: "archived",
            _migrationTag: tag,
            updatedAt: FieldValue.serverTimestamp(),
          };
          tx.set(backup, {
            tag,
            path: fresh.ref.path,
            original: fresh.data(),
            archived,
            state: "applied",
            appliedAt: FieldValue.serverTimestamp(),
          });
          tx.set(fresh.ref, archived);
          return "applied";
        });
        counts[outcome]++;
      }
    }
  }
console.log(
  JSON.stringify({
    mode: apply ? "apply" : "dry-run",
    direction: rollback ? "rollback" : "archive",
    ...counts,
  }),
);
