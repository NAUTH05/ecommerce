import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { command, animatedGif } from "./helpers.js";
import sharp from "sharp";
import {
  agreementMetadata,
  agreementText,
} from "../shared/licenseAgreement.js";
const env = {
  VITE_FIREBASE_API_KEY: "demo-key",
  VITE_FIREBASE_AUTH_DOMAIN: "demo-nauth.firebaseapp.com",
  VITE_FIREBASE_PROJECT_ID: "demo-nauth",
  VITE_FIREBASE_STORAGE_BUCKET: "demo-nauth.appspot.com",
  VITE_FIREBASE_MESSAGING_SENDER_ID: "123",
  VITE_FIREBASE_APP_ID: "1:123:web:demo",
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8182",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9192",
  FIREBASE_STORAGE_EMULATOR_HOST: "127.0.0.1:9292",
  PORT: "7099",
  SITE_URL: "http://127.0.0.1:7099",
  NODE_ENV: "production",
  MEDIA_STORAGE: "firebase",
};
assert.equal(
  process.env.FIRESTORE_EMULATOR_HOST,
  env.FIRESTORE_EMULATOR_HOST,
  "Run through npm run test:integration.",
);
Object.assign(process.env, env);
const { build } = await import("vite");
await build({
  mode: "test",
  build: { outDir: "tests/.dist", emptyOutDir: true },
});
const {
  adminApp: app,
  adminDb: db,
  adminAuth: auth,
} = await import("../scripts/lib/firebaseAdmin.js");
const { getStorage } = await import("firebase-admin/storage");
const server = spawn(process.execPath, ["server/index.js"], {
  env: { ...process.env, ...env },
  stdio: ["ignore", "pipe", "pipe"],
});
server.stdout.on("data", (data) => process.stdout.write(data));
server.stderr.on("data", (data) => process.stderr.write(data));
const base = env.SITE_URL,
  results = [],
  output = "output/playwright";
await mkdir(output, { recursive: true });
async function check(name, fn) {
  await fn();
  results.push(name);
  console.log("PASS " + name);
}
async function request(
  path,
  { token, method = "GET", data, raw, headers = {} } = {},
) {
  return fetch(base + path, {
    method,
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(data ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: raw || (data ? JSON.stringify(data) : undefined),
  });
}
async function json(path, options) {
  const res = await request("/api" + path, options),
    data = await res.json();
  assert.ok(res.ok, JSON.stringify(data));
  return data;
}
async function login(email) {
  const res = await fetch(
    "http://127.0.0.1:9192/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password: "Local-Fixture-48!",
        returnSecureToken: true,
      }),
    },
  );
  const data = await res.json();
  assert.ok(data.idToken);
  return data.idToken;
}
try {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await request("/healthz")).ok) break;
    } catch {}
    await delay(200);
  }
  const { chromium } = await import("playwright"),
    browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({
        viewport: { width: 1440, height: 1050 },
      }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base);
    await page.getByRole("heading", { name: /Beyond the ordinary/ }).waitFor();
    await page.screenshot({
      path: output + "/home-empty-desktop.png",
      animations: "disabled",
      fullPage: true,
    });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.screenshot({
      path: output + "/home-empty-mobile.png",
      animations: "disabled",
      fullPage: true,
    });
    await check(
      "restrained entrances run once, keep the hero immediate and preserve navigation and focus",
      async () => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(base);
        await page.locator(".home-page .faq").waitFor();
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            ),
        );
        assert.equal(
          await page
            .locator(".hero-content")
            .evaluate((el) => getComputedStyle(el).animationName),
          "none",
        );
        assert.ok(
          await page
            .locator("[data-reveal]")
            .evaluateAll((sections) =>
              sections.every((el) => getComputedStyle(el).opacity === "1"),
            ),
          "Offscreen content remains readable before its entrance",
        );
        await page.evaluate(() => {
          window.motionEvents = [];
          document.addEventListener("animationstart", (event) => {
            const style = getComputedStyle(event.target);
            window.motionEvents.push({
              name: event.animationName,
              faq: event.target.matches(".faq"),
              duration: parseFloat(style.animationDuration),
              iterations: style.animationIterationCount,
            });
          });
        });
        const faq = page.locator(".home-page .faq");
        await faq.scrollIntoViewIfNeeded();
        await page.waitForFunction(() =>
          window.motionEvents.some((e) => e.faq && e.name === "section-enter"),
        );
        await page.waitForFunction(
          () =>
            !document.querySelector(".faq").classList.contains("reveal-enter"),
        );
        const entrance = await page.evaluate(() =>
          window.motionEvents.find((e) => e.faq),
        );
        assert.ok(entrance.duration > 0 && entrance.duration <= 0.42);
        assert.equal(entrance.iterations, "1");
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(100);
        await faq.scrollIntoViewIfNeeded();
        await page.waitForTimeout(450);
        assert.equal(
          await page.evaluate(
            () => window.motionEvents.filter((e) => e.faq).length,
          ),
          1,
        );
        const contact = faq.getByRole("link", { name: "Get in touch" });
        await contact.focus();
        assert.ok(
          await contact.evaluate((el) => el === document.activeElement),
        );
        await page.keyboard.press("Enter");
        await page.waitForURL(base + "/support");
        await page.locator("main h1").waitFor();
        assert.equal(
          await page
            .locator(".page-enter")
            .evaluate((el) => getComputedStyle(el).animationDuration),
          "0.18s",
        );
        assert.equal(
          await page
            .locator(".page-enter")
            .evaluate((el) => getComputedStyle(el).transform),
          "none",
        );
        await page.getByRole("button", { name: "Search", exact: true }).click();
        assert.equal(
          await page
            .locator(".popup")
            .evaluate((el) => getComputedStyle(el).animationName),
          "panel-enter",
        );
        assert.ok(
          await page
            .getByRole("searchbox", { name: "Search assets" })
            .evaluate((el) => el === document.activeElement),
        );
        await page.keyboard.press("Escape");
        assert.equal(await page.locator(".popup").count(), 0);
        await page
          .getByRole("navigation", { name: "Main" })
          .getByRole("link", { name: "Explore Assets" })
          .click();
        const search = page.getByRole("searchbox", {
          name: "Search",
          exact: true,
        });
        await search.fill("motion check");
        assert.ok(await search.evaluate((el) => el === document.activeElement));
        assert.equal(await search.inputValue(), "motion check");
        await page.goto(base);
        await page.locator(".home-page").waitFor();
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.locator(".faq").scrollIntoViewIfNeeded();
        assert.equal(await page.locator(".reveal-enter").count(), 0);
        assert.equal(
          await page.evaluate(() => document.getAnimations().length),
          0,
        );
        await page.emulateMedia({ reducedMotion: "no-preference" });
      },
    );
    await check(
      "reduced motion removes entrances, hover movement and pseudo-element transitions on desktop and touch screens",
      async () => {
        for (const mobile of [false, true]) {
          const context = await browser.newContext({
            viewport: { width: mobile ? 375 : 1440, height: 900 },
            reducedMotion: "reduce",
            isMobile: mobile,
            hasTouch: mobile,
          });
          const reduced = await context.newPage();
          reduced.on("pageerror", (error) => errors.push(error.message));
          try {
            await reduced.goto(base);
            await reduced.locator(".home-page").waitFor();
            const button = reduced.locator(".hero .button").first();
            await button.hover();
            assert.deepEqual(
              await button.evaluate((el) => {
                const style = getComputedStyle(el);
                return [
                  style.animationName,
                  style.transitionDuration,
                  style.transform,
                ];
              }),
              ["none", "0s", "none"],
            );
            await reduced.locator(".faq").scrollIntoViewIfNeeded();
            await reduced.locator(".faq summary").first().click();
            assert.equal(
              await reduced
                .locator(".faq details[open] > p")
                .evaluate((el) => getComputedStyle(el).animationName),
              "none",
            );
            await reduced
              .getByRole("button", { name: "Search", exact: true })
              .click();
            assert.equal(
              await reduced
                .locator(".popup")
                .evaluate((el) => getComputedStyle(el).animationName),
              "none",
            );
            await reduced.keyboard.press("Escape");
            if (mobile) {
              await reduced
                .getByRole("button", { name: "Menu", exact: true })
                .click();
              assert.equal(
                await reduced
                  .locator(".bar > nav")
                  .evaluate((el) => getComputedStyle(el).animationName),
                "none",
              );
            }
            const nav = reduced.getByRole("navigation", { name: "Main" });
            assert.equal(
              await nav
                .getByRole("link", { name: "Home", exact: true })
                .evaluate(
                  (el) => getComputedStyle(el, "::after").transitionDuration,
                ),
              "0s",
            );
            await nav.getByRole("link", { name: "Explore Assets" }).click();
            await reduced.locator(".catalog").waitFor();
            assert.equal(
              await reduced
                .locator(".page-content")
                .evaluate((el) => getComputedStyle(el).animationName),
              "none",
            );
            assert.equal(
              await reduced.evaluate(() => document.getAnimations().length),
              0,
            );
            assert.ok(
              await reduced.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth + 1,
              ),
            );
            await reduced.screenshot({
              path:
                output +
                (mobile
                  ? "/motion-reduced-mobile.png"
                  : "/motion-reduced-desktop.png"),
              fullPage: true,
              animations: "disabled",
            });
          } finally {
            await context.close();
          }
        }
      },
    );
    await check(
      "storefront content and links remain usable without IntersectionObserver",
      async () => {
        const context = await browser.newContext();
        await context.addInitScript(() => {
          delete window.IntersectionObserver;
        });
        const fallback = await context.newPage();
        fallback.on("pageerror", (error) => errors.push(error.message));
        try {
          await fallback.goto(base);
          await fallback.locator(".home-page").waitFor();
          assert.ok(
            await fallback.locator("[data-reveal]").evaluateAll((sections) =>
              sections.every((el) => {
                const style = getComputedStyle(el);
                return style.opacity === "1" && style.transform === "none";
              }),
            ),
          );
          await fallback.locator(".faq").scrollIntoViewIfNeeded();
          assert.equal(await fallback.locator(".reveal-enter").count(), 0);
          await fallback
            .locator(".faq")
            .getByRole("link", { name: "Get in touch" })
            .click();
          await fallback.waitForURL(base + "/support");
          await fallback.locator("main h1").waitFor();
        } finally {
          await context.close();
        }
      },
    );
    await check(
      "browser registration, duplicate-email feedback, password reset and missing-profile recovery",
      async () => {
        const email = "registration@example.test";
        await page.goto(base + "/register");
        await page
          .getByLabel("Full name", { exact: true })
          .fill("Registration check");
        await page.getByLabel("Email address").fill(email);
        await page
          .getByLabel("Password", { exact: true })
          .fill("Local-Fixture-48!");
        await page
          .getByLabel("Confirm password", { exact: true })
          .fill("Local-Fixture-48!");
        await page
          .getByRole("button", { name: "Create account", exact: true })
          .click();
        await page.waitForURL("**/profile");
        await page
          .getByRole("heading", { name: "Your profile", exact: true })
          .waitFor();
        const registered = await auth.getUserByEmail(email);
        assert.equal(
          (await db.doc("users/" + registered.uid).get()).get("role"),
          "customer",
        );
        assert.equal(registered.emailVerified, false);
        await page
          .getByRole("button", { name: "Account", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Sign out", exact: true })
          .click();
        await page.waitForURL(base + "/");
        await page.goto(base + "/register");
        await page
          .getByLabel("Full name", { exact: true })
          .fill("Registration check");
        await page.getByLabel("Email address").fill(email);
        await page
          .getByLabel("Password", { exact: true })
          .fill("Local-Fixture-48!");
        await page
          .getByLabel("Confirm password", { exact: true })
          .fill("Local-Fixture-48!");
        await page
          .getByRole("button", { name: "Create account", exact: true })
          .click();
        await page
          .getByText(
            "An account already uses this email address. Sign in or use Forgot password to recover it.",
            { exact: true },
          )
          .waitFor();
        await page.goto(base + "/reset");
        await page.getByLabel("Email address").fill(email);
        await page
          .getByRole("button", { name: "Send reset email", exact: true })
          .click();
        await page
          .getByText(
            "If this account exists, a password reset email has been sent.",
            { exact: true },
          )
          .waitFor();
        const messages = await fetch(
          "http://127.0.0.1:9192/emulator/v1/projects/demo-nauth/oobCodes",
        ).then((response) => response.json());
        for (const type of ["VERIFY_EMAIL", "PASSWORD_RESET"])
          assert.ok(
            messages.oobCodes.some(
              (message) =>
                message.email === email && message.requestType === type,
            ),
          );
        // Reproduce a removed Firestore profile with its Auth account intact.
        await db.doc("users/" + registered.uid).delete();
        assert.equal((await auth.getUserByEmail(email)).uid, registered.uid);
        await page.goto(base + "/login");
        await page.getByLabel("Email address").fill(email);
        await page
          .getByLabel("Password", { exact: true })
          .fill("Local-Fixture-48!");
        await page
          .getByRole("button", { name: "Sign in", exact: true })
          .click();
        await page.waitForURL("**/products");
        await page.goto(base + "/profile");
        await page
          .getByLabel("Full name", { exact: true })
          .fill("Recovered profile");
        await page
          .getByRole("button", { name: "Save changes", exact: true })
          .click();
        await page.getByText("Profile saved.", { exact: true }).waitFor();
        const recovered = await db.doc("users/" + registered.uid).get();
        assert.equal(recovered.get("role"), "customer");
        assert.equal(recovered.get("fullName"), "Recovered profile");
        await page
          .getByRole("button", { name: "Account", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Sign out", exact: true })
          .click();
        await page.waitForURL(base + "/");
      },
    );
    await check(
      "migration dry-run, repeated archival and guarded rollback",
      async () => {
        const legacy = db.doc("products/legacy-fixture");
        await legacy.set({ name: "Historical physical record", stock: 7 });
        const args = ["scripts/migrate.js", "--project", "demo-nauth"];
        await command(args);
        assert.equal((await legacy.get()).get("kind"), undefined);
        await command([...args, "--apply"]);
        assert.equal((await legacy.get()).get("status"), "archived");
        await command([...args, "--apply"]);
        assert.equal((await db.collection("_migrationBackups").get()).size, 1);
        await command([...args, "--rollback", "--apply"]);
        assert.deepEqual((await legacy.get()).data(), {
          name: "Historical physical record",
          stock: 7,
        });
        await command([...args, "--apply"]);
        await legacy.update({ name: "Changed after archival" });
        await command([...args, "--rollback", "--apply"]);
        assert.equal(
          (await legacy.get()).get("name"),
          "Changed after archival",
        );
      },
    );
    const { defaults, commonCategories } = await import("../shared/store.js");
    const { FieldValue } = await import("firebase-admin/firestore");
    for (const [id, name, icon] of commonCategories)
      await db.doc("categories/" + id).set({
        kind: "digital",
        name,
        icon,
        artwork: "",
        position: commonCategories.findIndex((c) => c[0] === id),
        revision: randomUUID(),
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    const people = await Promise.all(
      ["creator", "customer", "other", "unverified"].map(async (name) => {
        const user = await auth.createUser({
          email: name + "@example.test",
          password: "Local-Fixture-48!",
          emailVerified: name !== "unverified",
          displayName: name,
        });
        await db.doc("users/" + user.uid).set({
          uid: user.uid,
          fullName: name,
          email: user.email,
          role: name === "creator" ? "admin" : "customer",
          discord: "",
        });
        return { ...user, token: await login(user.email) };
      }),
    );
    const [admin, customer, other, unverified] = people;
    const managed = await json("/admin/catalog", { token: admin.token });
    const config = {
      ...defaults,
      contactEmail: "creator@example.test",
      revision: "",
      licenseAgreement: agreementMetadata,
      about:
        "An isolated local fixture catalog used to verify the NAUTH storefront.",
      policies: {
        terms: "Local test fixture. Requests are reviewed manually.",
        license: agreementText,
        privacy: "Local test privacy text.",
        refund: "Local test policy text.",
      },
    };
    await json("/admin/storeSettings/public", {
      method: "PUT",
      token: admin.token,
      data: config,
    });
    await check(
      "supplied license renders as accessible headings, lists and safe links",
      async () => {
        await page.goto(base + "/policies/license");
        await page
          .getByRole("heading", { name: "3. Personal License", exact: true })
          .waitFor();
        assert.equal(await page.locator(".policy-content h2").count(), 14);
        assert.ok((await page.locator(".policy-content li").count()) > 30);
        await page
          .getByText("NAUTH — Nguyễn Đoàn Gia Thuận", { exact: false })
          .waitFor();
        assert.ok(
          (await page.locator(".policy-content").innerText()).includes(
            "December 30, 2026",
          ),
        );
        await page.setViewportSize({ width: 375, height: 900 });
        await page.screenshot({
          path: output + "/license-mobile.png",
          fullPage: true,
          animations: "disabled",
        });
        await page.setViewportSize({ width: 1440, height: 1050 });
        await page.screenshot({
          path: output + "/license-desktop.png",
          fullPage: true,
          animations: "disabled",
        });
      },
    );
    const products = [];
    const names = [
      "Ribbon Study / 01",
      "Orbit Surface / 02",
      "Folded Form / 03",
      "Resonance / 04",
    ];
    for (let i = 0; i < 4; i++) {
      const bytes = await readFile("public/discipline-" + (i + 2) + ".webp");
      const m = await json("/admin/media", {
        method: "POST",
        token: admin.token,
        raw: bytes,
        headers: { "Content-Type": "image/webp" },
      });
      const p = {
        title: names[i],
        slug: "fixture-" + i,
        shortDescription:
          "Local verification asset. This listing exists only in the emulator.",
        description:
          "This fixture exercises the digital order workflow. No deliverable asset is sold.",
        categoryId: commonCategories[i][0],
        tags: ["fixture", "digital"],
        thumbnail: m.url,
        mediaGallery: [m],
        featured: true,
        available: true,
        status: "published",
        currency: "USD",
        editions: [
          {
            id: "original",
            name: "Original Edition",
            price: 1200 + i * 500,
            available: true,
            compatibility: ["PC"],
            files: ["GLB"],
            licenseIds: ["personal", "commercial"],
          },
          {
            id: "lite",
            name: "Lite Edition",
            price: 900,
            available: true,
            compatibility: ["PC"],
            files: ["GLB"],
            licenseIds: ["personal"],
          },
        ],
        licenses: [
          {
            id: "personal",
            name: "Personal",
            extraPrice: 0,
            restrictions: "Fixture personal license.",
          },
          {
            id: "commercial",
            name: "Commercial",
            extraPrice: 800,
            restrictions: "Fixture commercial license.",
          },
        ],
        version: "1.0",
        platforms: ["VRChat"],
        software: ["Unity"],
        compatibility: ["PC"],
        fileFormats: ["GLB"],
        technicalSpecifications: [
          { name: "Purpose", value: "Local test fixture" },
        ],
        installationGuide: "Fixture installation guide.",
        changelog: "1.0 — Local fixture.",
        relatedIds: [],
      };
      await json("/admin/products/fixture-" + i, {
        method: "PUT",
        token: admin.token,
        data: p,
      });
      products.push(p);
    }
    let modelPreview;
    await check(
      "managed model uploads reject external resources and compressed previews",
      async () => {
        const positions = new Float32Array([-1, -1, 0, 1, -1, 0, 0, 1, 0]);
        const gltf = {
          asset: { version: "2.0" },
          scene: 0,
          scenes: [{ nodes: [0] }],
          nodes: [{ mesh: 0 }],
          meshes: [
            { primitives: [{ attributes: { POSITION: 0 }, material: 0 }] },
          ],
          materials: [
            {
              doubleSided: true,
              pbrMetallicRoughness: {
                baseColorFactor: [0.5, 0.9, 1, 1],
                metallicFactor: 0,
                roughnessFactor: 0.5,
              },
            },
          ],
          buffers: [
            {
              byteLength: positions.byteLength,
              uri:
                "data:application/octet-stream;base64," +
                Buffer.from(positions.buffer).toString("base64"),
            },
          ],
          bufferViews: [
            { buffer: 0, byteOffset: 0, byteLength: positions.byteLength },
          ],
          accessors: [
            {
              bufferView: 0,
              componentType: 5126,
              count: 3,
              type: "VEC3",
              min: [-1, -1, 0],
              max: [1, 1, 0],
            },
          ],
        };
        const options = (data) => ({
          method: "POST",
          token: admin.token,
          raw: Buffer.from(JSON.stringify(data)),
          headers: { "Content-Type": "model/gltf+json" },
        });
        modelPreview = await json("/admin/media", options(gltf));
        assert.equal(
          (
            await request(
              "/api/admin/media",
              options({
                ...gltf,
                buffers: [{ uri: "https://example.test/private.bin" }],
              }),
            )
          ).status,
          400,
        );
        assert.equal(
          (
            await request(
              "/api/admin/media",
              options({
                ...gltf,
                extensionsUsed: ["KHR_draco_mesh_compression"],
              }),
            )
          ).status,
          400,
        );
        const current = (
          await json("/admin/catalog", { token: admin.token })
        ).products.find((p) => p.id === "fixture-0");
        await json("/admin/products/fixture-0", {
          method: "PUT",
          token: admin.token,
          data: {
            ...current,
            mediaGallery: [
              ...current.mediaGallery,
              modelPreview,
              products[1].mediaGallery[0],
            ],
          },
        });
      },
    );
    await json("/admin/collections/studies", {
      method: "PUT",
      token: admin.token,
      data: {
        name: "Studio studies",
        description: "Isolated local fixtures.",
        cover: products[2].thumbnail,
        featured: true,
        productIds: ["fixture-2", "fixture-0"],
      },
    });
    const catalog = await json("/catalog"),
      product = catalog.products.find((p) => p.id === "fixture-0");
    await check("published catalog and variant prices", async () => {
      assert.equal(catalog.products.length, 4);
      assert.equal(product.basePrice, 900);
      assert.equal(product.collectionIds[0], "studies");
    });
    await check("anonymous and customer writes denied", async () => {
      assert.equal(
        (await request("/api/orders", { method: "POST", data: {} })).status,
        401,
      );
      assert.equal(
        (
          await request("/api/admin/products/x", {
            method: "PUT",
            token: customer.token,
            data: products[0],
          })
        ).status,
        403,
      );
    });
    await check("drafts excluded from public catalog", async () => {
      await json("/admin/products/draft", {
        method: "PUT",
        token: admin.token,
        data: {
          ...products[0],
          slug: "private-draft",
          title: "Private draft",
          status: "draft",
        },
      });
      assert.ok(
        !(await json("/catalog")).products.some((p) => p.id === "draft"),
      );
    });
    await check(
      "unconfigured license prices are rejected by the trusted order endpoint",
      async () => {
        const unpriced = {
          ...products[0],
          slug: "unpriced-fixture",
          title: "Unpriced licensed fixture",
          featured: false,
          licenses: [{ ...products[0].licenses[0], pricingConfigured: false }],
          editions: [{ ...products[0].editions[0], licenseIds: ["personal"] }],
        };
        const publication = await request("/api/admin/products/unpriced", {
          method: "PUT",
          token: admin.token,
          data: unpriced,
        });
        assert.equal(publication.status, 400);
        assert.match((await publication.json()).error, /no priced license/);
        await json("/admin/products/unpriced", {
          method: "PUT",
          token: admin.token,
          data: { ...unpriced, status: "draft" },
        });
        // Existing published records must stay readable until their prices are fixed.
        await db.doc("products/unpriced").update({ status: "published" });
        const listing = (await json("/catalog")).products.find(
          (item) => item.id === "unpriced",
        );
        const selected = {
          productId: "unpriced",
          editionId: "original",
          licenseId: "personal",
        };
        await json("/cart", {
          method: "PATCH",
          token: other.token,
          data: { add: [selected] },
        });
        const response = await request("/api/orders", {
          method: "POST",
          token: other.token,
          data: {
            fullName: "Other",
            email: other.email,
            discord: "",
            notes: "",
            agreed: true,
            requestId: randomUUID(),
            termsRevision: (await json("/catalog")).settings.revision,
            items: [
              {
                ...selected,
                expectedPrice: listing.editions[0].price,
                currency: listing.currency,
                revision: listing.revision,
              },
            ],
          },
        });
        assert.equal(response.status, 409);
        assert.match((await response.json()).error, /license is unavailable/);
        await page.goto(base + "/products/unpriced-fixture");
        await page
          .getByRole("heading", { name: listing.title, exact: true })
          .waitFor();
        assert.equal(
          await page.locator(".detail-panel .price").innerText(),
          "Pricing not set",
        );
        assert.ok(
          await page
            .getByRole("button", { name: "Add to Bag", exact: true })
            .isDisabled(),
        );
        await page.goto(base + "/products?q=Unpriced");
        await page
          .getByRole("heading", { name: "Make it your world.", exact: true })
          .waitFor();
        assert.equal(await page.locator(".catalog-results .card").count(), 1);
        for (const price of ["free", "paid"]) {
          await page.goto(base + "/products?q=Unpriced&price=" + price);
          await page
            .getByRole("heading", { name: "Make it your world.", exact: true })
            .waitFor();
          assert.equal(await page.locator(".catalog-results .card").count(), 0);
        }
        await json("/cart", {
          method: "PATCH",
          token: other.token,
          data: { remove: [selected] },
        });
        await json("/admin/products/unpriced", {
          method: "PUT",
          token: admin.token,
          data: { ...listing, status: "archived" },
        });
      },
    );
    await check(
      "license setup is explicit, idempotent and preserves draft contents",
      async () => {
        const id = "modular-tactical-backpack";
        await json("/admin/products/" + id, {
          method: "PUT",
          token: admin.token,
          data: {
            ...products[0],
            slug: "creator-import-fixture",
            status: "draft",
            available: false,
            editions: [],
            licenses: [],
          },
        });
        const before = (await db.doc("products/" + id).get()).data();
        const args = ["scripts/setupLicensing.js", "--project", "demo-nauth"];
        await command(args);
        assert.equal(
          (await db.doc("products/" + id).get()).get("revision"),
          before.revision,
        );
        await command([...args, "--apply"]);
        const after = (await db.doc("products/" + id).get()).data();
        assert.equal(after.status, "draft");
        assert.equal(after.available, false);
        assert.deepEqual(after.editions, before.editions);
        assert.deepEqual(after.mediaGallery, before.mediaGallery);
        assert.equal(after.thumbnail, before.thumbnail);
        assert.equal(after.licenses.length, 2);
        assert.ok(
          after.licenses.every(
            (license) => license.pricingConfigured === false,
          ),
        );
        await command([...args, "--apply"]);
        assert.equal(
          (await db.doc("products/" + id).get()).get("revision"),
          after.revision,
        );
      },
    );
    await check("HTTP metadata, cache and secret-file boundaries", async () => {
      const res = await request("/products/fixture-0"),
        html = await res.text();
      assert.ok(
        html.includes('property="og:title" content="Ribbon Study / 01'),
      );
      assert.ok(html.includes("application/ld+json"));
      assert.ok(html.includes(base + "/products/fixture-0"));
      assert.ok(!html.includes("private-draft"));
      assert.equal(res.headers.get("cache-control"), "no-store");
      assert.ok((await request("/sitemap.xml")).ok);
      assert.equal((await request("/missing")).status, 404);
      assert.ok(
        !(await (await request("/.env")).text()).includes(
          "FIREBASE_ADMIN_CREDENTIALS=",
        ),
      );
    });
    const item = {
        productId: "fixture-0",
        editionId: "original",
        licenseId: "personal",
      },
      item2 = { ...item, editionId: "lite" };
    await json("/cart", {
      method: "PATCH",
      token: customer.token,
      data: { add: [item, item2] },
    });
    const s = (await json("/catalog")).settings;
    const payload = {
      fullName: "Customer",
      email: customer.email,
      discord: "",
      notes: "Local test",
      agreed: true,
      requestId: randomUUID(),
      termsRevision: s.revision,
      items: [
        {
          ...item,
          expectedPrice: 1200,
          currency: "USD",
          revision: product.revision,
        },
      ],
    };
    await check(
      "price tampering, unverified accounts and empty agreements rejected",
      async () => {
        for (const [data, token, status] of [
          [
            { ...payload, items: [{ ...payload.items[0], expectedPrice: 1 }] },
            customer.token,
            409,
          ],
          [{ ...payload, email: unverified.email }, unverified.token, 403],
          [{ ...payload, agreed: false }, customer.token, 400],
        ])
          assert.equal(
            (await request("/api/orders", { method: "POST", token, data }))
              .status,
            status,
          );
      },
    );
    const created = await json("/orders", {
      method: "POST",
      token: customer.token,
      data: payload,
    });
    await check(
      "duplicate retries return one order and preserve other bag editions",
      async () => {
        const retry = await json("/orders", {
          method: "POST",
          token: customer.token,
          data: payload,
        });
        assert.equal(retry.id, created.id);
        const list = await json("/orders", { token: customer.token });
        assert.equal(list.length, 1);
        assert.equal(list[0].total, 1200);
        assert.equal(list[0].status, "Pending");
        assert.deepEqual((await json("/me", { token: customer.token })).items, [
          item2,
        ]);
        assert.equal(
          (
            await request("/api/orders", {
              method: "POST",
              token: customer.token,
              data: { ...payload, notes: "Changed" },
            })
          ).status,
          409,
        );
      },
    );
    await check(
      "ownership, status transitions and internal note isolation",
      async () => {
        assert.equal(
          (await request("/api/orders/" + created.id, { token: other.token }))
            .status,
          404,
        );
        assert.equal(
          (
            await request("/api/admin/orders/" + created.id, {
              method: "PUT",
              token: admin.token,
              data: { status: "Fulfilled", customerNote: "", internalNote: "" },
            })
          ).status,
          409,
        );
        for (const status of ["Confirmed", "Processing", "Fulfilled"])
          await json("/admin/orders/" + created.id, {
            method: "PUT",
            token: admin.token,
            data: {
              status,
              customerNote: "Creator confirmation.",
              internalNote: "Private creator note.",
            },
          });
        const own = await json("/orders/" + created.id, {
          token: customer.token,
        });
        assert.equal(own.status, "Fulfilled");
        assert.equal(own.internalNote, undefined);
        assert.equal(own.customerNote, "Creator confirmation.");
        assert.equal(
          (await json("/admin/orders/" + created.id, { token: admin.token }))
            .internalNote,
          "Private creator note.",
        );
      },
    );
    await check(
      "Firestore and Storage rules enforce direct-client boundaries",
      async () => {
        const { initializeTestEnvironment, assertFails, assertSucceeds } =
          await import("@firebase/rules-unit-testing");
        const { doc, getDoc, setDoc } = await import("firebase/firestore"),
          { ref, getBytes, uploadBytes } = await import("firebase/storage");
        const tests = await initializeTestEnvironment({
          projectId: "demo-nauth",
          firestore: {
            host: "127.0.0.1",
            port: 8182,
            rules: await readFile("firestore.rules", "utf8"),
          },
          storage: {
            host: "127.0.0.1",
            port: 9292,
            rules: await readFile("storage.rules", "utf8"),
          },
        });
        try {
          const own = tests.authenticatedContext(customer.uid),
            alien = tests.authenticatedContext(other.uid),
            guest = tests.unauthenticatedContext();
          await assertSucceeds(
            getDoc(doc(own.firestore(), "orders", created.id)),
          );
          await assertFails(
            getDoc(doc(alien.firestore(), "orders", created.id)),
          );
          await assertFails(
            getDoc(doc(guest.firestore(), "orders", created.id)),
          );
          await assertFails(
            setDoc(doc(own.firestore(), "orders", "forged"), {
              userId: customer.uid,
            }),
          );
          await assertFails(
            setDoc(doc(own.firestore(), "users", customer.uid), {
              role: "admin",
            }),
          );
          await assertFails(
            getDoc(doc(own.firestore(), "orderNotes", created.id)),
          );
          await assertFails(
            getDoc(doc(guest.firestore(), "products", "draft")),
          );
          await getStorage(app)
            .bucket()
            .file("private/test.bin")
            .save(Buffer.from("secret"));
          await assertFails(
            getBytes(
              ref(
                own.storage("gs://demo-nauth.appspot.com"),
                "private/test.bin",
              ),
            ),
          );
          await assertFails(
            uploadBytes(
              ref(
                own.storage("gs://demo-nauth.appspot.com"),
                "previews/forged.webp",
              ),
              new Uint8Array([1]),
            ),
          );
          const filename = product.thumbnail.split("/").pop();
          assert.ok(
            (
              await getBytes(
                ref(
                  guest.storage("gs://demo-nauth.appspot.com"),
                  "previews/" + filename,
                ),
              )
            ).byteLength > 100,
          );
        } finally {
          await tests.cleanup();
        }
      },
    );
    await check(
      "transactional order rate limit survives requests with new retry keys",
      async () => {
        for (let i = 0; i < 4; i++) {
          await json("/cart", {
            method: "PATCH",
            token: customer.token,
            data: { add: [item] },
          });
          await json("/orders", {
            method: "POST",
            token: customer.token,
            data: { ...payload, requestId: randomUUID() },
          });
        }
        await json("/cart", {
          method: "PATCH",
          token: customer.token,
          data: { add: [item] },
        });
        assert.equal(
          (
            await request("/api/orders", {
              method: "POST",
              token: customer.token,
              data: { ...payload, requestId: randomUUID() },
            })
          ).status,
          429,
        );
      },
    );
    await check(
      "accepted license text and version survive later policy changes",
      async () => {
        const current = (await json("/admin/catalog", { token: admin.token }))
          .settings;
        await json("/admin/storeSettings/public", {
          method: "PUT",
          token: admin.token,
          data: {
            ...current,
            policies: { ...current.policies, license: "Future purchase terms" },
            licenseAgreement: { ...agreementMetadata, version: "2.0" },
          },
        });
        const own = await json("/orders/" + created.id, {
          token: customer.token,
        });
        assert.equal(own.acceptedPolicies.license, agreementText);
        assert.deepEqual(
          own.acceptedPolicies.licenseAgreement,
          agreementMetadata,
        );
        const version = await db
          .doc("policyVersions/" + own.termsRevision)
          .get();
        assert.equal(version.get("license"), agreementText);
        assert.deepEqual(version.get("licenseAgreement"), agreementMetadata);
        const changed = (await json("/admin/catalog", { token: admin.token }))
          .settings;
        await json("/admin/storeSettings/public", {
          method: "PUT",
          token: admin.token,
          data: {
            ...changed,
            policies: current.policies,
            licenseAgreement: agreementMetadata,
          },
        });
      },
    );
    await page.setViewportSize({ width: 1440, height: 1050 });
    await page.goto(base);
    await page.getByRole("region", { name: "Featured assets" }).waitFor();
    await page.screenshot({
      path: output + "/home-desktop.png",
      animations: "disabled",
      fullPage: true,
    });
    await check(
      "product hover feedback stays subtle and touch menus retain immediate interaction",
      async () => {
        const card = page.locator(".showcase-track .card").first(),
          image = card.locator(".frame img");
        await card.hover();
        await page.waitForTimeout(450);
        const feedback = await image.evaluate((el) => {
          const style = getComputedStyle(el),
            matrix = new DOMMatrixReadOnly(style.transform);
          return {
            scale: matrix.a,
            duration: parseFloat(style.transitionDuration),
          };
        });
        assert.ok(feedback.scale > 1 && feedback.scale <= 1.026);
        assert.ok(feedback.duration <= 0.36);
        assert.equal(
          await card
            .locator(".go")
            .evaluate((el) => getComputedStyle(el).opacity),
          "1",
        );
        await page.screenshot({
          path: output + "/motion-feedback-desktop.png",
          animations: "disabled",
        });
        const context = await browser.newContext({
          viewport: { width: 375, height: 900 },
          isMobile: true,
          hasTouch: true,
        });
        const touch = await context.newPage();
        touch.on("pageerror", (error) => errors.push(error.message));
        try {
          await touch.goto(base);
          await touch.locator(".home-page").waitFor();
          const menu = touch.getByRole("button", { name: "Menu", exact: true });
          await menu.tap();
          assert.equal(await menu.getAttribute("aria-expanded"), "true");
          assert.equal(
            await touch
              .locator(".bar > nav")
              .evaluate((el) => getComputedStyle(el).animationName),
            "panel-enter",
          );
          await touch.screenshot({
            path: output + "/motion-menu-mobile.png",
            animations: "disabled",
          });
          await touch
            .getByRole("navigation", { name: "Main" })
            .getByRole("link", { name: "Explore Assets" })
            .tap();
          await touch.locator(".catalog").waitFor();
          assert.equal(await menu.getAttribute("aria-expanded"), "false");
          const image = touch.locator(".grid .card .frame img").first();
          await image.hover();
          assert.equal(
            await image.evaluate((el) => getComputedStyle(el).transform),
            "none",
          );
          assert.ok(
            await touch.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth + 1,
            ),
          );
        } finally {
          await context.close();
        }
        await page.goto(base);
        await page.getByRole("region", { name: "Featured assets" }).waitFor();
      },
    );
    await check(
      "featured controls animate intermediate frames, align cards and handle rapid reversal",
      async () => {
        await page.setViewportSize({ width: 768, height: 900 });
        const track = page.getByRole("region", { name: "Featured assets" });
        await track.scrollIntoViewIfNeeded();
        async function capture(event, action) {
          await track.evaluate((element, event) => {
            window.carouselFrames = [];
            window.carouselFinished = false;
            element.parentElement.addEventListener(
              event,
              () => {
                const started = performance.now();
                const sample = () => {
                  window.carouselFrames.push(element.scrollLeft);
                  if (performance.now() - started < 470)
                    requestAnimationFrame(sample);
                  else window.carouselFinished = true;
                };
                sample();
              },
              { capture: true, once: true },
            );
          }, event);
          await action();
          await page.waitForFunction(() => window.carouselFinished);
          const frames = await page.evaluate(() => window.carouselFrames),
            first = frames[0],
            last = frames.at(-1),
            low = Math.min(first, last),
            high = Math.max(first, last);
          assert.ok(
            new Set(frames.filter((x) => x > low + 2 && x < high - 2)).size >=
              4,
            "Scrolling must render multiple intermediate positions",
          );
          assert.ok(
            frames.every(
              (x, i) =>
                !i ||
                (last > first
                  ? x >= frames[i - 1] - 1
                  : x <= frames[i - 1] + 1),
            ),
            "An uninterrupted slide must move consistently toward its target",
          );
          assert.equal(await track.getAttribute("data-scrolling"), null);
          return last;
        }
        const next = page.getByRole("button", { name: "Next featured asset" }),
          previous = page.getByRole("button", {
            name: "Previous featured asset",
          }),
          step = await track.evaluate(
            (el) => el.children[1].offsetLeft - el.children[0].offsetLeft,
          );
        assert.ok(
          Math.abs((await capture("click", () => next.click())) - step) < 2,
        );
        await track.focus();
        assert.ok(
          (await capture("keydown", () => page.keyboard.press("ArrowLeft"))) <
            2,
        );
        // Repeated presses advance from the pending destination.
        await next.evaluate((button) => {
          button.click();
          button.click();
        });
        await page.waitForFunction(
          () =>
            !document
              .querySelector(".showcase-track")
              .hasAttribute("data-scrolling"),
        );
        assert.ok(
          Math.abs((await track.evaluate((el) => el.scrollLeft)) - step * 2) <
            2,
        );
        await next.click();
        await page.waitForTimeout(70);
        await previous.click();
        await page.waitForFunction(
          () =>
            !document
              .querySelector(".showcase-track")
              .hasAttribute("data-scrolling"),
        );
        assert.ok(
          Math.abs((await track.evaluate((el) => el.scrollLeft)) - step * 2) <
            2,
        );
        await track.focus();
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.press("ArrowLeft");
        await page.waitForFunction(
          () =>
            !document
              .querySelector(".showcase-track")
              .hasAttribute("data-scrolling"),
        );
        const box = await track.boundingBox();
        await page.mouse.move(box.x + box.width * 0.6, box.y + 60);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * 0.6 - 130, box.y + 60, {
          steps: 8,
        });
        const dragged = await track.evaluate((el) => el.scrollLeft);
        assert.ok(
          Math.abs(dragged - 130) < 3,
          "Mouse dragging must follow the pointer without snapping",
        );
        assert.ok((await capture("pointerup", () => page.mouse.up())) < 2);
        assert.equal(new URL(page.url()).pathname, "/");
        assert.equal(await track.getAttribute("data-dragging"), null);
        // A deliberate drag settles to the adjacent card and never opens it.
        await page.mouse.move(box.x + box.width * 0.8, box.y + 60);
        await page.mouse.down();
        await page.mouse.move(
          box.x + box.width * 0.8 - step * 0.7,
          box.y + 60,
          { steps: 12 },
        );
        assert.ok(
          Math.abs((await capture("pointerup", () => page.mouse.up())) - step) <
            2,
        );
        assert.equal(new URL(page.url()).pathname, "/");
      },
    );
    await check(
      "carousel motion can be interrupted and respects live reduced-motion preferences",
      async () => {
        const track = page.getByRole("region", { name: "Featured assets" }),
          next = page.getByRole("button", { name: "Next featured asset" });
        await page.getByRole("button", { name: "Next featured asset" }).click();
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.waitForFunction(
          () =>
            !document
              .querySelector(".showcase-track")
              .hasAttribute("data-scrolling"),
        );
        const before = await track.evaluate((el) => el.scrollLeft);
        await next.click();
        assert.ok((await track.evaluate((el) => el.scrollLeft)) > before);
        assert.equal(await track.getAttribute("data-scrolling"), null);
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await page
          .getByRole("button", { name: "Previous featured asset" })
          .click();
        await page.waitForTimeout(60);
        const box = await track.boundingBox();
        await page.mouse.move(box.x + box.width * 0.5, box.y + 60);
        await page.mouse.down();
        assert.equal(await track.getAttribute("data-scrolling"), null);
        await page.mouse.move(box.x + box.width * 0.5 - 60, box.y + 60, {
          steps: 6,
        });
        await track.dispatchEvent("pointercancel", {
          pointerId: 1,
          pointerType: "mouse",
        });
        await page.mouse.up();
        assert.equal(await track.getAttribute("data-dragging"), null);
        await page.waitForFunction(
          () =>
            !document
              .querySelector(".showcase-track")
              .hasAttribute("data-scrolling"),
        );
        assert.equal(
          await track.evaluate((el) => getComputedStyle(el).scrollSnapType),
          "x mandatory",
        );
        await page
          .getByRole("button", { name: "Previous featured asset" })
          .click();
        await track.dispatchEvent("wheel", { deltaX: 40 });
        assert.equal(await track.getAttribute("data-scrolling"), null);
        await track.focus();
        await page.keyboard.press("ArrowLeft");
        await page.setViewportSize({ width: 750, height: 900 });
        await page.waitForFunction(
          () =>
            !document
              .querySelector(".showcase-track")
              .hasAttribute("data-scrolling"),
        );
        assert.equal(await track.getAttribute("data-dragging"), null);
        const element = await track.elementHandle();
        await track.focus();
        await page.keyboard.press("ArrowRight");
        await page
          .getByRole("link", { name: "Explore all assets", exact: true })
          .click();
        await page.waitForURL(base + "/products");
        await page
          .getByRole("heading", { name: "Make it your world." })
          .waitFor();
        await page.waitForFunction(
          (el) => !el.hasAttribute("data-scrolling"),
          element,
        );
        assert.equal(
          await element.evaluate((el) => el.hasAttribute("data-scrolling")),
          false,
        );
        await element.dispose();
      },
    );
    await check(
      "mobile carousel keeps native swiping and animated arrow controls",
      async () => {
        const context = await browser.newContext({
          viewport: { width: 375, height: 812 },
          isMobile: true,
          hasTouch: true,
          reducedMotion: "no-preference",
        });
        try {
          const mobile = await context.newPage();
          await mobile.goto(base);
          const track = mobile.getByRole("region", { name: "Featured assets" });
          await track.scrollIntoViewIfNeeded();
          await mobile
            .getByRole("button", { name: "Next featured asset" })
            .tap();
          assert.equal(await track.getAttribute("data-scrolling"), "");
          await mobile.waitForFunction(
            () =>
              !document
                .querySelector(".showcase-track")
                .hasAttribute("data-scrolling"),
          );
          const before = await track.evaluate((el) => el.scrollLeft),
            box = await track.boundingBox(),
            client = await context.newCDPSession(mobile),
            y = box.y + 60,
            x = box.x + box.width * 0.85;
          await client.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [{ x, y }],
          });
          for (let i = 1; i <= 12; i++) {
            await client.send("Input.dispatchTouchEvent", {
              type: "touchMove",
              touchPoints: [{ x: x - i * 19, y }],
            });
            await mobile.waitForTimeout(16);
          }
          await client.send("Input.dispatchTouchEvent", {
            type: "touchEnd",
            touchPoints: [],
          });
          await mobile.waitForTimeout(750);
          assert.ok(
            (await track.evaluate((el) => el.scrollLeft)) > before + 50,
          );
          assert.equal(await track.getAttribute("data-dragging"), null);
          assert.equal(
            await track.evaluate((el) => getComputedStyle(el).touchAction),
            "pan-x pan-y",
          );
          assert.ok(
            await mobile.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth + 1,
            ),
          );
          await mobile.screenshot({
            path: output + "/carousel-mobile.png",
            animations: "disabled",
          });
        } finally {
          await context.close();
        }
      },
    );
    for (const width of [375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(base);
      await page.locator(".hero h1").waitFor();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        "No horizontal overflow " + width,
      );
      if (width === 375)
        await page.screenshot({
          path: output + "/home-mobile.png",
          animations: "disabled",
          fullPage: true,
        });
    }
    await page.setViewportSize({ width: 1440, height: 1050 });
    await page.goto(base + "/products?q=Ribbon");
    await page.getByRole("heading", { name: "Make it your world." }).waitFor();
    assert.equal(await page.locator(".catalog-results .card").count(), 1);
    await page.screenshot({
      path: output + "/catalog-desktop.png",
      animations: "disabled",
      fullPage: true,
    });
    await page.goto(base + "/products/fixture-0");
    await page.getByRole("heading", { name: "Ribbon Study / 01" }).waitFor();
    await check(
      "product previews support arrows, keyboard, image dragging and lightbox navigation",
      async () => {
        const gallery = page.getByRole("region", { name: "Product previews" });
        const main = gallery.locator(".gallery-main");
        assert.ok(
          await gallery
            .getByRole("button", { name: "Previous preview", exact: true })
            .isDisabled(),
        );
        await gallery
          .getByRole("button", { name: "Next preview", exact: true })
          .click();
        assert.equal(
          await gallery.locator(".gallery-count").innerText(),
          "2 / 3",
        );
        assert.equal(await page.locator("model-viewer").count(), 0);
        await main.evaluate((element) => {
          window.previewFrames = [];
          element.addEventListener("animationstart", (event) => {
            if (event.animationName !== "preview-enter") return;
            const image = event.target,
              started = performance.now();
            const sample = () => {
              window.previewFrames.push(
                Number(getComputedStyle(image).opacity),
              );
              if (performance.now() - started < 320)
                requestAnimationFrame(sample);
            };
            sample();
          });
        });
        await gallery
          .getByRole("button", { name: "Next thumbnail", exact: true })
          .click();
        assert.equal(
          await gallery.locator(".gallery-count").innerText(),
          "3 / 3",
        );
        await page.waitForTimeout(350);
        assert.ok(
          await page.evaluate(
            () =>
              new Set(window.previewFrames.filter((x) => x > 0.65 && x < 0.99))
                .size >= 3,
          ),
        );
        await main.focus();
        await page.keyboard.press("ArrowLeft");
        await page.keyboard.press("ArrowLeft");
        assert.equal(
          await gallery.locator(".gallery-count").innerText(),
          "1 / 3",
        );
        const box = await main.boundingBox();
        await page.mouse.move(
          box.x + box.width * 0.7,
          box.y + box.height * 0.4,
        );
        await page.mouse.down();
        await page.mouse.move(
          box.x + box.width * 0.3,
          box.y + box.height * 0.4,
          { steps: 12 },
        );
        assert.ok(
          await main
            .locator("img")
            .evaluate(
              (image) =>
                new DOMMatrixReadOnly(getComputedStyle(image).transform).m41 <
                -10,
            ),
        );
        await page.mouse.up();
        assert.equal(
          await gallery.locator(".gallery-count").innerText(),
          "2 / 3",
        );
        await gallery
          .getByRole("button", { name: "Previous preview", exact: true })
          .click();
        await gallery
          .getByRole("button", { name: "Expand product image" })
          .click();
        await page
          .getByRole("button", { name: "Next image", exact: true })
          .click();
        assert.ok(
          (
            await page.locator(".lightbox-image img").getAttribute("alt")
          ).endsWith("preview 3"),
        );
        await page.keyboard.press("ArrowLeft");
        assert.ok(
          (
            await page.locator(".lightbox-image img").getAttribute("alt")
          ).endsWith("preview 1"),
        );
        await page.keyboard.press("Escape");
        assert.equal(
          await gallery
            .locator(".thumbnails")
            .evaluate((e) => getComputedStyle(e).scrollbarWidth),
          "none",
        );
      },
    );
    await check(
      "product image transitions respect reduced motion and regular card clicks still navigate",
      async () => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page
          .getByRole("button", { name: "Preview 3", exact: true })
          .click();
        assert.equal(
          await page
            .locator(".gallery-main > img")
            .evaluate((image) => getComputedStyle(image).animationName),
          "none",
        );
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await page.goto(base);
        await page.locator(".showcase-track .card").first().click();
        await page.waitForURL(/\/products\/fixture-/);
        await page.goto(base + "/products/fixture-0");
        await page
          .getByRole("heading", { name: "Ribbon Study / 01" })
          .waitFor();
      },
    );
    await check(
      "image expansion, zoom and explicitly loaded 3D preview",
      async () => {
        let modelRequests = 0;
        const trackModel = (request) => {
          if (request.url().includes(modelPreview.url)) modelRequests++;
        };
        page.on("request", trackModel);
        await page
          .getByRole("button", { name: "Expand product image" })
          .click();
        await page.getByRole("dialog").waitFor();
        await page.getByRole("button", { name: "Toggle image zoom" }).click();
        assert.equal(await page.locator(".lightbox-image.zoom").count(), 1);
        await page.keyboard.press("Escape");
        await page
          .getByRole("button", { name: "Preview 2 model", exact: true })
          .click();
        assert.equal(await page.locator("model-viewer").count(), 0);
        await page.waitForTimeout(100);
        assert.equal(modelRequests, 0);
        await page
          .getByRole("button", { name: "Load 3D preview", exact: true })
          .click();
        await page.waitForFunction(
          () => document.querySelector("model-viewer")?.loaded,
          {},
          { timeout: 30000 },
        );
        assert.ok(modelRequests > 0);
        page.off("request", trackModel);
        await page
          .getByRole("button", { name: "Preview 1", exact: true })
          .click();
        assert.equal(await page.locator("model-viewer").count(), 0);
      },
    );
    await page.getByLabel("Edition", { exact: true }).selectOption("lite");
    assert.equal(
      await page.getByLabel("License", { exact: true }).inputValue(),
      "personal",
    );
    await page.getByRole("button", { name: "Add to Bag", exact: true }).click();
    await page.getByText("Added to your bag.").waitFor();
    await page.screenshot({
      path: output + "/product-desktop.png",
      animations: "disabled",
      fullPage: true,
    });
    await page.setViewportSize({ width: 375, height: 900 });
    await page.screenshot({
      path: output + "/product-mobile.png",
      animations: "disabled",
      fullPage: true,
    });
    await page.goto(base + "/cart");
    await page.getByRole("heading", { name: "The bag." }).waitFor();
    await page.screenshot({
      path: output + "/bag-mobile.png",
      animations: "disabled",
      fullPage: true,
    });
    await page.goto(base + "/login");
    await page.getByLabel("Email address").fill(other.email);
    await page
      .getByLabel("Password", { exact: true })
      .fill("Local-Fixture-48!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL("**/products");
    await page.goto(base + "/orders");
    await page.getByRole("heading", { name: "Order history." }).waitFor();
    await page.screenshot({
      path: output + "/orders-mobile.png",
      animations: "disabled",
      fullPage: true,
    });
    await page.goto(base + "/checkout");
    await page.getByRole("heading", { name: "Order request." }).waitFor();
    await page.getByLabel("Customer name").waitFor();
    await page.screenshot({
      path: output + "/request-mobile.png",
      animations: "disabled",
      fullPage: true,
    });
    await page.getByLabel("Customer name").fill("Browser customer");
    await check(
      "checkout requests renewed agreement after a settings revision changes",
      async () => {
        await page.getByRole("checkbox").check();
        const current = (await json("/admin/catalog", { token: admin.token }))
          .settings;
        await json("/admin/storeSettings/public", {
          method: "PUT",
          token: admin.token,
          data: current,
        });
        await Promise.all([
          page.waitForResponse(
            (response) =>
              response.url() === base + "/api/catalog" && response.ok(),
          ),
          page
            .getByRole("button", {
              name: "Refresh current prices",
              exact: true,
            })
            .click(),
        ]);
        await page.waitForFunction(
          () =>
            document.querySelector('input[type="checkbox"]')?.checked === false,
        );
        assert.ok(
          await page
            .getByRole("button", { name: "Submit Order Request", exact: true })
            .isDisabled(),
        );
      },
    );
    await page.getByRole("checkbox").check();
    await page
      .getByRole("button", { name: "Submit Order Request", exact: true })
      .click();
    await page.waitForURL("**/orders/N-*");
    await page
      .getByText("Your request has been received.", { exact: false })
      .waitFor();
    await page.screenshot({
      path: output + "/confirmation-mobile.png",
      animations: "disabled",
      fullPage: true,
    });
    await page.getByRole("button", { name: "Account", exact: true }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL(base + "/");
    await page.goto(base + "/login");
    await page.getByLabel("Email address").fill(admin.email);
    await page
      .getByLabel("Password", { exact: true })
      .fill("Local-Fixture-48!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    // A saved protected destination can be restored after sign-in. Wait for
    // the authenticated admin menu instead of assuming a particular redirect.
    await page.getByRole("button", { name: "Account", exact: true }).click();
    await page
      .getByRole("link", { name: "Studio admin", exact: true })
      .waitFor();
    await page.goto(base + "/admin");
    await page.getByRole("heading", { name: "Studio overview." }).waitFor();
    await page.getByText("Published products", { exact: true }).waitFor();
    await page.setViewportSize({ width: 1440, height: 1050 });
    await page.screenshot({
      path: output + "/admin-desktop.png",
      animations: "disabled",
      fullPage: true,
    });
    await page.setViewportSize({ width: 375, height: 900 });
    await page.screenshot({
      path: output + "/admin-mobile.png",
      animations: "disabled",
      fullPage: true,
    });
    await check(
      "admin license presets keep prices unset and Studio licensing inquiry-only",
      async () => {
        await page.goto(base + "/admin/products/draft/edit");
        await page.getByLabel("Title", { exact: true }).waitFor();
        // The existing fixture names already cover both tiers. Clear only this
        // isolated draft's licenses through the API before testing the presets.
        const old = (
          await json("/admin/catalog", { token: admin.token })
        ).products.find((item) => item.id === "draft");
        await json("/admin/products/draft", {
          method: "PUT",
          token: admin.token,
          data: { ...old, licenses: [], editions: [] },
        });
        await page.reload();
        await page.getByRole("tab", { name: /Pricing & licenses/ }).click();
        await page
          .getByRole("button", { name: "Add Personal License", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Add Commercial License", exact: true })
          .click();
        assert.equal(
          await page.getByLabel("License name", { exact: true }).count(),
          2,
        );
        for (const input of await page
          .getByLabel("License surcharge (USD)", { exact: true })
          .all())
          assert.equal(await input.inputValue(), "");
        assert.equal(
          await page
            .getByRole("button", { name: "Add Studio License", exact: true })
            .count(),
          0,
        );
        await page
          .getByRole("button", { name: "Save asset", exact: true })
          .click();
        await page.waitForURL("**/admin/products");
        const saved = (
          await json("/admin/catalog", { token: admin.token })
        ).products.find((item) => item.id === "draft");
        assert.equal(saved.status, "draft");
        assert.ok(
          saved.licenses.every(
            (license) => license.pricingConfigured === false,
          ),
        );
        assert.equal(saved.editions.length, 0);
        await page.goto(base + "/admin/settings");
        await page
          .getByRole("button", {
            name: "Load supplied NAUTH agreement v1.0",
            exact: true,
          })
          .click();
        assert.equal(
          await page
            .getByLabel("Licensor legal name", { exact: true })
            .inputValue(),
          agreementMetadata.licensor,
        );
        assert.equal(
          await page
            .getByLabel("License effective date", { exact: true })
            .inputValue(),
          agreementMetadata.effectiveDate,
        );
        assert.equal(
          await page.getByLabel("License Policy", { exact: true }).inputValue(),
          agreementText,
        );
      },
    );
    await check(
      "five-step product editor preserves input, flags missing license pricing and publishes a USD 12 listing",
      async () => {
        await page.setViewportSize({ width: 1440, height: 1050 });
        await json("/admin/products/wizard", {
          method: "PUT",
          token: admin.token,
          data: {
            ...products[0],
            title: "Wizard price check",
            slug: "wizard-price-check",
            status: "draft",
            licenses: [
              {
                ...products[0].licenses[0],
                extraPrice: 0,
                pricingConfigured: false,
              },
            ],
            editions: [
              {
                ...products[0].editions[0],
                price: 1200,
                licenseIds: ["personal"],
              },
            ],
          },
        });
        await page.goto(base + "/admin/products/wizard/edit");
        await page.getByLabel("Title", { exact: true }).waitFor();
        assert.equal(await page.getByRole("tab").count(), 5);
        assert.equal(await page.getByRole("tabpanel").count(), 1);
        await page
          .getByLabel("Title", { exact: true })
          .fill("Twelve dollar asset");
        await page.getByRole("button", { name: "Next", exact: true }).click();
        await page
          .getByRole("heading", { name: "Public preview gallery" })
          .waitFor();
        await page.getByRole("tab", { name: /Pricing & licenses/ }).click();
        assert.equal(
          await page
            .getByLabel("Edition price (USD)", { exact: true })
            .inputValue(),
          "12.00",
        );
        await page
          .getByLabel("Edition price (USD)", { exact: true })
          .fill("12.34");
        await page.getByRole("tab", { name: /Details/ }).click();
        assert.equal(
          await page.getByLabel("Title", { exact: true }).inputValue(),
          "Twelve dollar asset",
        );
        await page.getByRole("tab", { name: /Pricing & licenses/ }).click();
        assert.equal(
          await page
            .getByLabel("Edition price (USD)", { exact: true })
            .inputValue(),
          "12.34",
        );
        await page
          .getByLabel("Edition price (USD)", { exact: true })
          .fill("12");
        await page.getByRole("tab", { name: /Review & publish/ }).click();
        await page.getByText(/has no priced license/).waitFor();
        await page.getByLabel("Publication status").selectOption("published");
        await page
          .getByRole("button", { name: "Save asset", exact: true })
          .click();
        await page
          .getByRole("alert")
          .filter({ hasText: "publication checklist" })
          .waitFor();
        assert.equal(
          (await db.doc("products/wizard").get()).get("status"),
          "draft",
        );
        await page.getByRole("button", { name: "Fix", exact: true }).click();
        await page
          .getByRole("button", { name: "No surcharge", exact: true })
          .click();
        assert.equal(
          await page.locator(".edition-total strong").innerText(),
          "$12.00",
        );
        assert.equal(
          await page.getByLabel("License surcharge (USD)").inputValue(),
          "0.00",
        );
        await page
          .getByRole("button", { name: "Add editions", exact: true })
          .click();
        await page.getByRole("tab", { name: /Media/ }).click();
        await page
          .getByRole("button", { name: "Save asset", exact: true })
          .click();
        assert.equal(
          await page
            .getByRole("tab", { name: /Pricing & licenses/ })
            .getAttribute("aria-selected"),
          "true",
        );
        assert.equal(
          await page
            .getByLabel("Edition name", { exact: true })
            .nth(1)
            .evaluate((e) => e === document.activeElement),
          true,
        );
        await page
          .getByRole("button", { name: "Remove Editions 2", exact: true })
          .click();
        await page
          .getByRole("button", { name: "Add Commercial License", exact: true })
          .click();
        await page.evaluate(() => {
          document.activeElement?.blur();
          window.scrollTo(0, 0);
        });
        await page.screenshot({
          path: output + "/product-editor-pricing-desktop.png",
          animations: "disabled",
          fullPage: true,
        });
        await page.getByRole("tab", { name: /Pricing & licenses/ }).focus();
        await page.keyboard.press("ArrowRight");
        assert.ok(
          (await page
            .getByRole("tab", { name: /Specifications/ })
            .getAttribute("aria-selected")) === "true",
        );
        await page.getByRole("tab", { name: /Review & publish/ }).click();
        await page
          .getByRole("heading", { name: "Ready to publish", exact: true })
          .waitFor();
        await page.setViewportSize({ width: 375, height: 900 });
        await page.evaluate(() => {
          document.activeElement?.blur();
          window.scrollTo(0, 0);
        });
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        );
        await page.screenshot({
          path: output + "/product-editor-review-mobile.png",
          animations: "disabled",
          fullPage: true,
        });
        await page
          .getByRole("button", { name: "Save asset", exact: true })
          .click();
        await page.waitForURL("**/admin/products");
        const saved = (await json("/catalog")).products.find(
          (p) => p.id === "wizard",
        );
        assert.equal(saved.basePrice, 1200);
        assert.equal(saved.licenses[0].pricingConfigured, true);
        assert.equal(saved.licenses[1].pricingConfigured, false);
        await page.goto(base + "/products/wizard-price-check");
        await page
          .getByRole("heading", { name: "Twelve dollar asset", exact: true })
          .waitFor();
        assert.equal(
          await page.locator(".detail-panel .price").innerText(),
          "$12.00",
        );
        await page
          .getByRole("button", { name: "Add to Bag", exact: true })
          .click({ trial: true });
        await page.goto(base + "/products?q=Twelve");
        await page.locator(".catalog-results .card").waitFor();
        assert.equal(
          await page.locator(".catalog-results .card strong").innerText(),
          "$12.00",
        );
        await json("/admin/products/wizard", {
          method: "PUT",
          token: admin.token,
          data: { ...saved, status: "archived" },
        });
        await page.setViewportSize({ width: 1440, height: 1050 });
      },
    );
    await page.goto(base + "/admin/products/fixture-0/edit");
    await page.getByLabel("Title", { exact: true }).waitFor();
    await page.getByRole("tab", { name: /Media/ }).click();
    const galleryBeforeUploads = (
      await json("/admin/catalog", { token: admin.token })
    ).products.find((product) => product.id === "fixture-0").mediaGallery
      .length;
    await check(
      "admin gallery accepts multiple previews, preserves successes and retries only failed files",
      async () => {
        const bytes = await readFile("public/discipline-2.webp");
        const files = ["first.webp", "retry.webp", "last.webp"].map((name) => ({
          name,
          mimeType: "image/webp",
          buffer: bytes,
        }));
        let attempts = 0;
        await page.route("**/api/admin/media", async (route) => {
          attempts++;
          if (attempts === 1) await delay(400);
          if (attempts === 2)
            return route.fulfill({
              status: 400,
              contentType: "application/json",
              body: JSON.stringify({ error: "Test image needs retry." }),
            });
          await route.continue();
        });
        const picker = page.getByLabel("Upload public previews", {
          exact: true,
        });
        assert.equal(await picker.getAttribute("multiple"), "");
        await picker.setInputFiles(files);
        assert.ok(
          await page
            .getByRole("button", { name: "Uploading…", exact: true })
            .isDisabled(),
        );
        await page
          .getByText("Uploaded 2 previews.", { exact: false })
          .waitFor();
        await page
          .getByRole("alert")
          .filter({ hasText: "retry.webp" })
          .waitFor();
        assert.equal(attempts, 3);
        assert.equal(
          await page.locator(".media-manager > .panel").count(),
          galleryBeforeUploads + 2,
        );
        await page
          .getByRole("button", { name: "Retry failed uploads", exact: true })
          .click();
        await page.getByText("Uploaded 1 preview.", { exact: false }).waitFor();
        assert.equal(attempts, 4);
        assert.equal(
          await page.locator(".media-manager > .panel").count(),
          galleryBeforeUploads + 3,
        );
        await page.unroute("**/api/admin/media");
        await page.waitForFunction(() =>
          [...document.querySelectorAll(".media-manager img")].every(
            (image) =>
              image.getAttribute("src").startsWith("/media/") &&
              image.complete &&
              image.naturalWidth > 0,
          ),
        );
        await page.evaluate(() => {
          document.activeElement?.blur();
          window.scrollTo(0, 0);
        });
        await page.screenshot({
          path: output + "/admin-multi-upload.png",
          animations: "disabled",
          fullPage: true,
        });
      },
    );
    await check(
      "admin gallery rejects excess selections and stops its queue on unavailable storage",
      async () => {
        const bytes = await readFile("public/discipline-2.webp");
        const file = (name) => ({
          name,
          mimeType: "image/webp",
          buffer: bytes,
        });
        const picker = page.getByLabel("Upload public previews", {
          exact: true,
        });
        let attempts = 0;
        await page.route("**/api/admin/media", async (route) => {
          attempts++;
          if (attempts === 1)
            return route.fulfill({
              status: 503,
              contentType: "application/json",
              body: JSON.stringify({
                error: "The Firebase preview bucket does not exist.",
              }),
            });
          await route.continue();
        });
        await picker.setInputFiles(
          Array.from({ length: 25 }, (_, i) => file(`excess-${i}.webp`)),
        );
        await page
          .getByRole("alert")
          .filter({ hasText: "Choose up to" })
          .waitFor();
        assert.equal(attempts, 0);
        await picker.setInputFiles([
          file("storage-first.webp"),
          file("storage-second.webp"),
        ]);
        await page
          .getByRole("alert")
          .filter({ hasText: "bucket does not exist" })
          .waitFor();
        await page
          .getByRole("alert")
          .filter({ hasText: "Not uploaded" })
          .waitFor();
        assert.equal(attempts, 1);
        await page
          .getByRole("button", { name: "Retry failed uploads", exact: true })
          .click();
        await page
          .getByText("Uploaded 2 previews.", { exact: false })
          .waitFor();
        assert.equal(attempts, 3);
        assert.equal(
          await page.locator(".media-manager > .panel").count(),
          galleryBeforeUploads + 5,
        );
        await page.unroute("**/api/admin/media");
      },
    );
    await check(
      "admin previews accept file drops and preserve cover selection while reordering",
      async () => {
        const before = await page.locator(".media-manager > .panel").count();
        const bytes = [...(await readFile("public/discipline-2.webp"))];
        const transfer = await page.evaluateHandle((bytes) => {
          const data = new DataTransfer();
          data.items.add(
            new File([Uint8Array.from(bytes)], "dropped.webp", {
              type: "image/webp",
            }),
          );
          return data;
        }, bytes);
        await page
          .locator(".upload-area")
          .dispatchEvent("drop", { dataTransfer: transfer });
        await transfer.dispose();
        await page.getByText("Uploaded 1 preview.", { exact: false }).waitFor();
        assert.equal(
          await page.locator(".media-manager > .panel").count(),
          before + 1,
        );
        const tiles = page.locator(".media-manager > .panel");
        const original = await tiles.evaluateAll((nodes) =>
          nodes.map(
            (node) =>
              node.querySelector("img")?.getAttribute("src") ||
              node.querySelector(".media-placeholder")?.textContent,
          ),
        );
        const coverBefore = await page
          .locator(".media-tile")
          .filter({ has: page.locator(".cover-badge") })
          .locator("img")
          .getAttribute("src");
        await tiles.nth(0).dragTo(tiles.nth(2));
        const after = await tiles.evaluateAll((nodes) =>
          nodes.map(
            (node) =>
              node.querySelector("img")?.getAttribute("src") ||
              node.querySelector(".media-placeholder")?.textContent,
          ),
        );
        assert.equal(after[2], original[0]);
        assert.equal(after[0], original[1]);
        assert.equal(
          await page
            .locator(".media-tile")
            .filter({ has: page.locator(".cover-badge") })
            .locator("img")
            .getAttribute("src"),
          coverBefore,
        );
        await page
          .getByRole("button", { name: "Move preview 3 earlier", exact: true })
          .click();
        assert.equal(
          await tiles.nth(1).locator("img").getAttribute("src"),
          original[0],
        );
        await page.evaluate(() => {
          document.activeElement?.blur();
          window.scrollTo(0, 0);
        });
        await page.screenshot({
          path: output + "/product-editor-media-desktop.png",
          animations: "disabled",
          fullPage: true,
        });
      },
    );
    await page.getByRole("tab", { name: /Details/ }).click();
    await page
      .getByLabel("Title", { exact: true })
      .fill("Ribbon Study revised");
    await page.getByRole("button", { name: "Save asset", exact: true }).click();
    await page.waitForURL("**/admin/products");
    assert.equal(
      (await json("/admin/catalog", { token: admin.token })).products.find(
        (p) => p.id === "fixture-0",
      ).title,
      "Ribbon Study revised",
    );
    assert.equal(
      (await json("/admin/catalog", { token: admin.token })).products.find(
        (product) => product.id === "fixture-0",
      ).mediaGallery.length,
      galleryBeforeUploads + 6,
    );
    let animatedPreview;
    await check(
      "admin uploads animated GIFs, adds validated YouTube links and preserves their gallery order",
      async () => {
        await page.goto(base + "/admin/products/fixture-0/edit");
        await page.getByLabel("Title", { exact: true }).waitFor();
        await page.getByRole("tab", { name: /Media/ }).click();
        const input = page.getByLabel("Upload public previews", {
          exact: true,
        });
        assert.ok((await input.getAttribute("accept")).includes("image/gif"));
        await input.setInputFiles({
          name: "animated-preview.gif",
          mimeType: "image/gif",
          buffer: await animatedGif(),
        });
        await page.getByText("Uploaded 1 preview.", { exact: false }).waitFor();
        const tiles = page.locator(".media-manager > .panel");
        const count = await tiles.count();
        animatedPreview = await tiles.last().locator("img").getAttribute("src");
        const cover = await page
          .locator(".media-tile")
          .filter({ has: page.locator(".cover-badge") })
          .locator("img")
          .getAttribute("src");
        const url = page.getByLabel("YouTube video URL", { exact: true });
        const add = page.getByRole("button", {
          name: "Add YouTube preview",
          exact: true,
        });
        await url.fill("https://youtube.com.evil.test/watch?v=nauthDemo01");
        await add.click();
        await page
          .getByText("Paste a valid YouTube video URL", { exact: false })
          .waitFor();
        assert.equal(await tiles.count(), count);
        await url.fill("https://youtu.be/nauthDemo01?si=discard");
        await add.click();
        assert.equal(await tiles.count(), count + 1);
        assert.equal(await url.inputValue(), "");
        assert.equal(
          await tiles
            .last()
            .getByRole("button", { name: "Use thumbnail", exact: true })
            .count(),
          0,
        );
        await url.fill("https://www.youtube.com/shorts/nauthDemo01");
        await url.press("Enter");
        await page
          .getByText("This YouTube video is already in the gallery.", {
            exact: true,
          })
          .waitFor();
        assert.equal(await tiles.count(), count + 1);
        await url.fill("");
        const source = tiles.last().locator(".media-tile-top");
        await source.scrollIntoViewIfNeeded();
        const start = await source.boundingBox();
        await page.mouse.move(start.x + 10, start.y + 8);
        await page.mouse.down();
        await page.mouse.move(start.x + 25, start.y + 8, { steps: 5 });
        await tiles.first().scrollIntoViewIfNeeded();
        const target = await tiles.first().boundingBox();
        await page.mouse.move(target.x + target.width / 2, target.y + 15, {
          steps: 15,
        });
        await page.mouse.move(target.x + target.width / 2, target.y + 18);
        await page.mouse.up();
        assert.ok((await tiles.first().innerText()).includes("YouTube video"));
        assert.equal(
          await page
            .locator(".media-tile")
            .filter({ has: page.locator(".cover-badge") })
            .locator("img")
            .getAttribute("src"),
          cover,
        );
        await page.evaluate(() => {
          document.activeElement?.blur();
          window.scrollTo(0, 0);
        });
        await page.screenshot({
          path: output + "/admin-youtube-media-desktop.png",
          fullPage: true,
          animations: "disabled",
        });
        await page
          .getByRole("button", { name: "Save asset", exact: true })
          .click();
        await page.waitForURL("**/admin/products");
        const saved = (
          await json("/admin/catalog", { token: admin.token })
        ).products.find((item) => item.id === "fixture-0");
        assert.equal(saved.thumbnail, cover);
        assert.deepEqual(saved.mediaGallery[0], {
          type: "youtube",
          url: "https://www.youtube.com/watch?v=nauthDemo01",
        });
        assert.equal(saved.mediaGallery.at(-1).url, animatedPreview);
        assert.equal(
          (
            await request("/api/admin/products/fixture-0", {
              method: "PUT",
              token: admin.token,
              data: {
                ...saved,
                mediaGallery: [{ type: "youtube", url: "javascript:alert(1)" }],
              },
            })
          ).status,
          400,
        );
      },
    );
    await check(
      "GIF previews retain multiple frames and timing through Firebase Storage and responsive delivery",
      async () => {
        for (const suffix of ["", "-640", "-1280"]) {
          const response = await request(
            animatedPreview.replace(".webp", suffix + ".webp"),
          );
          assert.ok(response.ok);
          assert.match(response.headers.get("content-type"), /image\/webp/);
          const meta = await sharp(Buffer.from(await response.arrayBuffer()), {
            animated: true,
          }).metadata();
          assert.equal(meta.pages, 2);
          assert.deepEqual(meta.delay, [1000, 1500]);
          assert.equal(meta.loop, 3);
        }
      },
    );
    await check(
      "YouTube previews load only on request, use the allowed iframe origin and unload when navigating away",
      async () => {
        const requests = [];
        await page.route(
          "https://www.youtube-nocookie.com/embed/**",
          async (route) => {
            requests.push(route.request());
            await route.fulfill({
              contentType: "text/html",
              body: '<!doctype html><html lang="en"><title>Local YouTube fixture</title><body>Local player fixture</body></html>',
            });
          },
        );
        const response = await page.goto(base + "/products/fixture-0");
        assert.ok(
          response
            .headers()
            ["content-security-policy"].includes(
              "https://www.youtube-nocookie.com",
            ),
        );
        const gallery = page.getByRole("region", { name: "Product previews" });
        const load = gallery.getByRole("button", {
          name: "Load YouTube preview",
          exact: true,
        });
        await load.waitFor();
        assert.equal(await gallery.locator("iframe").count(), 0);
        assert.equal(requests.length, 0);
        assert.equal(
          await gallery
            .getByRole("link", { name: "Watch on YouTube", exact: true })
            .getAttribute("href"),
          "https://www.youtube.com/watch?v=nauthDemo01",
        );
        await page.screenshot({
          path: output + "/product-youtube-desktop.png",
          fullPage: true,
          animations: "disabled",
        });
        await load.click();
        const iframe = gallery.locator("iframe");
        await page
          .frameLocator(".youtube-preview iframe")
          .getByText("Local player fixture", { exact: true })
          .waitFor();
        assert.equal(
          await iframe.getAttribute("src"),
          "https://www.youtube-nocookie.com/embed/nauthDemo01",
        );
        assert.equal(
          await iframe.getAttribute("referrerpolicy"),
          "strict-origin-when-cross-origin",
        );
        assert.ok(await iframe.getAttribute("title"));
        assert.equal(requests.length, 1);
        assert.equal((await requests[0].allHeaders()).referer, base + "/");
        await gallery
          .getByRole("button", { name: "Next preview", exact: true })
          .click();
        assert.equal(await iframe.count(), 0);
        await gallery
          .getByRole("button", { name: "Preview 1 youtube", exact: true })
          .click();
        await load.waitFor();
        assert.equal(await iframe.count(), 0);
        assert.equal(requests.length, 1);
        await page.setViewportSize({ width: 375, height: 900 });
        await page.evaluate(() => {
          document.activeElement?.blur();
          window.scrollTo(0, 0);
        });
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        );
        await page.screenshot({
          path: output + "/product-youtube-mobile.png",
          fullPage: true,
          animations: "disabled",
        });
        await page.unroute("https://www.youtube-nocookie.com/embed/**");
      },
    );
    await check(
      "browser routes, guest bag, account history and admin editing",
      async () => assert.deepEqual(errors, []),
    );
    await check(
      "primary routes fit 375, 768, 1024 and 1440 pixel screens",
      async () => {
        for (const width of [375, 768, 1024, 1440]) {
          await page.setViewportSize({ width, height: 1000 });
          for (const path of [
            "/products",
            "/products/fixture-0",
            "/collections",
            "/about",
            "/support",
            "/policies/license",
            "/profile",
            "/admin/products",
            "/admin/products/fixture-0/edit",
            "/admin/settings",
          ]) {
            await page.goto(base + path);
            await page.locator("main h1").first().waitFor();
            await page.waitForTimeout(75);
            assert.ok(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth + 1,
              ),
              path + " fits " + width,
            );
            if (width === 375 && path === "/products")
              await page.screenshot({
                path: output + "/catalog-mobile.png",
                animations: "disabled",
                fullPage: true,
              });
            if (width === 375 && path === "/profile")
              await page.screenshot({
                path: output + "/profile-mobile.png",
                animations: "disabled",
                fullPage: true,
              });
            if (width === 1440 && path === "/collections")
              await page.screenshot({
                path: output + "/collections-desktop.png",
                animations: "disabled",
                fullPage: true,
              });
            if (path === "/admin/products/fixture-0/edit") {
              await page.getByRole("tab", { name: /Media/ }).click();
              assert.ok(
                await page.evaluate(
                  () => document.documentElement.scrollWidth <= innerWidth + 1,
                ),
                "Media editor fits " + width,
              );
              if (width === 375) {
                await page.evaluate(() => {
                  document.activeElement?.blur();
                  window.scrollTo(0, 0);
                });
                await page.screenshot({
                  path: output + "/admin-youtube-media-mobile.png",
                  fullPage: true,
                  animations: "disabled",
                });
              }
            }
          }
        }
      },
    );
    await browser.close();
    await command(
      [
        "node_modules/lighthouse/cli/index.js",
        base + "/",
        "--quiet",
        "--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage",
        "--output=json",
        "--output-path=output/lighthouse-mobile.json",
        "--only-categories=performance,accessibility,best-practices,seo",
      ],
      {
        ...process.env,
        CHROME_PATH:
          process.env.CHROME_PATH ||
          (existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe")
            ? "C:/Program Files/Google/Chrome/Application/chrome.exe"
            : chromium.executablePath()),
      },
    );
    const lighthouse = JSON.parse(
      await readFile("output/lighthouse-mobile.json", "utf8"),
    );
    const { ReportGenerator } =
      await import("lighthouse/report/generator/report-generator.js");
    await writeFile(
      "output/lighthouse-mobile.html",
      ReportGenerator.generateReport(lighthouse, "html"),
    );
    console.log(
      "Lighthouse",
      Object.fromEntries(
        Object.entries(lighthouse.categories).map(([k, v]) => [
          k,
          v.score * 100,
        ]),
      ),
    );
    await writeFile(
      "output/verification.json",
      JSON.stringify(
        {
          date: new Date().toISOString(),
          project: "demo-nauth",
          checks: results,
          screenshots: output,
          lighthouse: Object.fromEntries(
            Object.entries(lighthouse.categories).map(([name, category]) => [
              name,
              category.score * 100,
            ]),
          ),
        },
        null,
        2,
      ),
    );
  } finally {
    await browser.close();
  }
} finally {
  server.kill();
}
