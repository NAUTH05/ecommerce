import { readFileSync } from "node:fs";
import express from "express";
import helmet from "helmet";
import compression from "compression";
import { adminApp, adminAuth, adminDb } from "../scripts/lib/firebaseAdmin.js";
import { catalogService } from "./catalog.js";
import { media } from "./media.js";
import { api, errors } from "./api.js";
import { renderPage, sitemap } from "./seo.js";
const dev = process.argv.includes("--dev"),
  local = process.env.VITE_FIREBASE_PROJECT_ID === "demo-nauth";
const port = Number(process.env.PORT || 7000),
  host = dev || local ? "127.0.0.1" : process.env.HOST || "127.0.0.1";
const origin = new URL(process.env.SITE_URL || "http://127.0.0.1:" + port)
  .origin;
if (
  process.env.NODE_ENV === "production" &&
  !local &&
  !origin.startsWith("https://")
)
  throw Error("Set SITE_URL to the public HTTPS origin.");
const root = local ? "tests/.dist" : "dist";
const app = express(),
  catalog = catalogService(adminDb);
app.set("trust proxy", "loopback");
app.use(
  helmet({
    strictTransportSecurity: origin.startsWith("https://"),
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    contentSecurityPolicy: dev
      ? false
      : {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: [
              "'self'",
              "'wasm-unsafe-eval'",
              "https://apis.google.com",
            ],
            imgSrc: [
              "'self'",
              "blob:",
              "data:",
              "https://firebasestorage.googleapis.com",
              ...(local ? ["http://127.0.0.1:9292"] : []),
            ],
            mediaSrc: [
              "'self'",
              "https://firebasestorage.googleapis.com",
              ...(local ? ["http://127.0.0.1:9292"] : []),
            ],
            frameSrc: [
              "'self'",
              "https://" + process.env.VITE_FIREBASE_AUTH_DOMAIN,
              "https://www.youtube-nocookie.com",
            ],
            connectSrc: [
              "'self'",
              "blob:",
              "data:",
              "https://*.googleapis.com",
              "https://*.firebaseapp.com",
              ...(local
                ? ["http://127.0.0.1:9192", "http://127.0.0.1:9292"]
                : []),
            ],
            workerSrc: ["'self'", "blob:"],
            upgradeInsecureRequests: origin.startsWith("https://") ? [] : null,
          },
        },
  }),
);
app.use(compression());
app.get("/healthz", (req, res) => res.json({ ok: true }));
app.use("/api", api({ db: adminDb, auth: adminAuth, app: adminApp, catalog }));
app.get("/media/:name", media);
app.get("/robots.txt", (req, res) =>
  res
    .type("txt")
    .send(
      "User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /orders\nSitemap: " +
        origin +
        "/sitemap.xml\n",
    ),
);
app.get("/sitemap.xml", async (req, res) =>
  res.type("xml").send(sitemap(origin, await catalog.get())),
);
if (dev) {
  const vite = await (
    await import("vite")
  ).createServer({ server: { middlewareMode: true }, appType: "spa" });
  app.use(vite.middlewares);
} else {
  const template = readFileSync(root + "/index.html", "utf8");
  app.get("/index.html", (req, res) => res.redirect(301, "/"));
  app.use(
    "/assets",
    express.static(root + "/assets", { immutable: true, maxAge: "1y" }),
  );
  app.use(
    express.static(root, { index: false, maxAge: "1h", redirect: false }),
  );
  app.get(/.*/, async (req, res) => {
    if (!req.accepts("html") || req.path.startsWith("/assets/"))
      return res.sendStatus(404);
    res.set("Cache-Control", "no-store");
    let data;
    try {
      data = await catalog.get();
    } catch {
      return res.status(503).send(template);
    }
    const page = renderPage(
      template,
      origin,
      req.path.replace(/\/$/, "") || "/",
      data,
    );
    res.status(page.status).send(page.html);
  });
}
app.use(errors);
export const server = app.listen(port, host, () =>
  console.log("NAUTH listening on port " + port),
);
