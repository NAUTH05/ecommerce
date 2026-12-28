import express from "express";
import { rateLimit } from "express-rate-limit";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { lineKey } from "../shared/store.js";
import { maxPreviewBytes } from "../shared/media.js";
import {
  canView,
  canManage,
  ensure,
  id,
  profile,
  cart,
  RequestError,
} from "./domain.js";
import { submitOrder, updateOrder } from "./orders.js";
import { row, rows, newestFirst } from "./catalog.js";
import { upload } from "./media.js";
const stamp = FieldValue.serverTimestamp;
export function api({ db, auth, app, catalog }) {
  const router = express.Router();
  router.use((req, res, next) => {
    res.set("Cache-Control", "private,no-store");
    next();
  });
  router.get("/catalog", async (req, res) => res.json(await catalog.get()));
  const limit = (n) =>
    rateLimit({
      limit: n,
      windowMs: 60000,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: "Please slow down and try again in a minute." },
    });
  router.use(limit(180), express.json({ limit: "256kb" }));
  router.use(async (req, res, next) => {
    const token = req.get("Authorization")?.match(/^Bearer (.+)$/)?.[1];
    ensure(token, "Sign in to continue.", 401);
    req.user = await auth.verifyIdToken(token, true).catch(() => null);
    ensure(req.user, "Sign in again to continue.", 401);
    req.profile = db.doc("users/" + req.user.uid);
    req.cart = db.doc("carts/" + req.user.uid);
    next();
  });
  router.get("/me", async (req, res) => {
    const [p, c] = await db.getAll(req.profile, req.cart);
    res.json({
      profile: {
        role: canManage(p.data()) ? "admin" : "customer",
        email: req.user.email,
        fullName: p.get("fullName") || req.user.name || "",
        discord: p.get("discord") || "",
      },
      items: c.get("items") || [],
    });
  });
  router.put("/me", async (req, res) => {
    const info = profile.parse(req.body);
    await db.runTransaction(async (tx) => {
      const p = await tx.get(req.profile);
      tx.set(
        req.profile,
        {
          ...info,
          email: req.user.email,
          uid: req.user.uid,
          updatedAt: stamp(),
          ...(p.exists ? {} : { createdAt: stamp(), role: "customer" }),
        },
        { merge: true },
      );
    });
    res.json(info);
  });
  router.patch("/cart", async (req, res) => {
    const { add = [], remove = [] } = z
      .object({ add: cart.optional(), remove: cart.optional() })
      .parse(req.body);
    const result = await db.runTransaction(async (tx) => {
      const existing = (await tx.get(req.cart)).get("items") || [];
      const map = new Map([...existing, ...add].map((i) => [lineKey(i), i]));
      remove.forEach((i) => map.delete(lineKey(i)));
      ensure(map.size <= 20, "Your bag holds up to 20 selections.");
      const items = Array.from(map.values());
      tx.set(req.cart, { items, updatedAt: stamp() });
      return items;
    });
    res.json(result);
  });
  const orders = db.collection("orders").where("kind", "==", "digital");
  router.post("/orders", limit(15), async (req, res) =>
    res.json({ id: await submitOrder(db, req.user, req.body) }),
  );
  router.get("/orders", async (req, res) =>
    res.json(
      (await rows(orders.where("userId", "==", req.user.uid))).sort(
        newestFirst("createdAt"),
      ),
    ),
  );
  router.get("/orders/:id", async (req, res) => {
    const order = await db.doc("orders/" + id.parse(req.params.id)).get();
    ensure(canView(order.data(), req.user.uid), "Order not found.", 404);
    res.json(row(order));
  });
  router.use("/admin", async (req, res, next) => {
    ensure(
      canManage((await req.profile.get()).data()),
      "Administrator access required.",
      403,
    );
    next();
  });
  router.get("/admin/catalog", async (req, res) =>
    res.json(await catalog.managed()),
  );
  router.get("/admin/users", async (req, res) =>
    res.json(
      await rows(
        db.collection("users").select("fullName", "email", "role", "createdAt"),
      ),
    ),
  );
  router.post(
    "/admin/media",
    limit(30),
    express.raw({ type: "*/*", limit: maxPreviewBytes }),
    async (req, res) => res.json(await upload(app, req)),
  );
  router.get("/admin/orders", async (req, res) =>
    res.json(
      (
        await rows(
          orders.select(
            "customerName",
            "email",
            "status",
            "createdAt",
            "total",
            "currency",
          ),
        )
      ).sort(newestFirst("createdAt")),
    ),
  );
  router.get("/admin/orders/:id", async (req, res) => {
    const key = id.parse(req.params.id),
      [o, n] = await db.getAll(
        db.doc("orders/" + key),
        db.doc("orderNotes/" + key),
      );
    ensure(o.get("kind") === "digital", "Order not found.", 404);
    res.json({ ...row(o), internalNote: n.get("internalNote") || "" });
  });
  router.put("/admin/orders/:id", async (req, res) => {
    await updateOrder(db, id.parse(req.params.id), req.body);
    res.json({ ok: true });
  });
  router.put("/admin/:table/:id", async (req, res) => {
    await catalog.save(req.params.table, req.params.id, req.body);
    res.json({ ok: true });
  });
  router.use((req, res) =>
    res.status(404).json({ error: "Unknown endpoint." }),
  );
  return router;
}
export function errors(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof RequestError)
    return res.status(error.status).json({ error: error.message });
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    return res.status(400).json({
      error:
        "Check " +
        (issue.path.join(".") || "your selections") +
        ". " +
        issue.message,
    });
  }
  if (error instanceof SyntaxError || error.type === "entity.too.large")
    return res
      .status(400)
      .json({ error: "Invalid or oversized upload or request." });
  const missingIndex =
    (error.code === 9 || error.code === "failed-precondition") &&
    /requires an index|no matching index/i.test(error.message || "");
  // Only static diagnostics reach the log. SDK messages can include private data.
  console.error(
    "Store operation failed",
    error.name,
    typeof error.code === "number" ? error.code : "",
    missingIndex
      ? "A required Firestore index is missing or still building. Review the query and firestore.indexes.json before deploying indexes."
      : "Check Firebase availability and the server configuration.",
  );
  res.status(503).json({
    error: "The store is temporarily unavailable. Please retry.",
    ...(missingIndex ? { code: "FIRESTORE_INDEX_REQUIRED" } : {}),
  });
}
