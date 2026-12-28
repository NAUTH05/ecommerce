import { createHash, randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { lineKey } from "../shared/store.js";
import {
  ensure,
  canChange,
  orderInput,
  snapshot,
  fulfillment,
} from "./domain.js";
const stamp = FieldValue.serverTimestamp;
const digest = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export async function submitOrder(db, user, body) {
  const data = orderInput.parse(body);
  ensure(
    user.email_verified && user.email === data.email,
    "Verify your account email before ordering.",
    403,
  );
  const { uid } = user;
  const retry = db.doc("orderRequests/" + digest([uid, data.requestId]));
  const rate = db.doc("orderLimits/" + uid),
    bag = db.doc("carts/" + uid);
  const ref = db.doc(
    "orders/N-" + randomUUID().replaceAll("-", "").slice(0, 20).toUpperCase(),
  );
  return db.runTransaction(async (tx) => {
    const previous = await tx.get(retry);
    if (previous.exists) {
      ensure(
        previous.get("digest") === digest(data),
        "This request has already been submitted.",
        409,
      );
      return previous.get("orderId");
    }
    const [limit, settings, cart] = await tx.getAll(
      rate,
      db.doc("storeSettings/public"),
      bag,
    );
    const now = Date.now(),
      times = (limit.get("times") || []).filter((t) => t > now - 600000);
    ensure(
      times.length < 5,
      "Too many requests. Please wait ten minutes.",
      429,
    );
    const store = settings.data();
    ensure(
      store?.contactEmail && store.policies?.terms && store.policies?.license,
      "Ordering opens when contact and license terms are published.",
      409,
    );
    ensure(
      store.revision === data.termsRevision,
      "Review the updated store terms before submitting.",
      409,
    );
    const unique = [...new Set(data.items.map((i) => i.productId))];
    const docs = await tx.getAll(
      ...unique.map((key) => db.doc("products/" + key)),
    );
    const quote = snapshot(
      data.items,
      new Map(docs.map((doc) => [doc.id, doc.data()])),
    );
    const ordered = new Set(data.items.map(lineKey));
    const current = cart.get("items") || [];
    ensure(
      [...ordered].every((key) => current.some((i) => lineKey(i) === key)),
      "Your bag changed. Refresh and try again.",
      409,
    );
    tx.create(ref, {
      kind: "digital",
      userId: uid,
      customerName: data.fullName,
      email: user.email,
      discord: data.discord,
      notes: data.notes,
      termsRevision: store.revision,
      acceptedPolicies: {
        terms: store.policies.terms,
        license: store.policies.license,
        licenseAgreement: store.licenseAgreement || {
          version: "",
          effectiveDate: "",
          licensor: "",
        },
      },
      agreedAt: stamp(),
      status: "Pending",
      customerNote: "",
      createdAt: stamp(),
      updatedAt: stamp(),
      ...quote,
    });
    tx.create(retry, {
      digest: digest(data),
      orderId: ref.id,
      createdAt: stamp(),
    });
    tx.set(rate, { times: [...times, now] });
    tx.update(bag, {
      items: current.filter((i) => !ordered.has(lineKey(i))),
      updatedAt: stamp(),
    });
    return ref.id;
  });
}
export async function updateOrder(db, key, body) {
  const { status, customerNote, internalNote } = fulfillment.parse(body);
  const ref = db.doc("orders/" + key);
  await db.runTransaction(async (tx) => {
    const order = (await tx.get(ref)).data();
    ensure(order?.kind === "digital", "Order not found.", 404);
    ensure(
      canChange(order.status, status),
      "Invalid status transition. Reload the order.",
      409,
    );
    tx.update(ref, { status, customerNote, updatedAt: stamp() });
    tx.set(db.doc("orderNotes/" + key), { internalNote, updatedAt: stamp() });
  });
}
