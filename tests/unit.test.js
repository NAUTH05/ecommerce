import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { upload, media, previewStorageError } from "../server/media.js";
import { uploadPreviewFiles } from "../src/services/mediaUpload.js";
import {
  snapshot,
  canView,
  canManage,
  canChange,
  product,
  orderInput,
} from "../server/domain.js";
import {
  lineKey,
  defaults,
  money,
  options,
  prices,
  orderable,
} from "../shared/store.js";
import {
  addLicensePresets,
  createLicensePreset,
  isLicensePriced,
} from "../shared/licensing.js";
import { policyBlocks, policyInline } from "../shared/policy.js";
import {
  agreementMetadata,
  agreementText,
} from "../shared/licenseAgreement.js";
import {
  creatorProductIds,
  licenseSetupPlan,
} from "../scripts/lib/licenseSetup.js";
import { renderPage } from "../server/seo.js";
import { previewUrl, imageSources, maxPreviewBytes } from "../shared/media.js";
import { catalogService } from "../server/catalog.js";
import {
  amountInput,
  parseAmount,
  movePreview,
  publicationIssues,
} from "../shared/productEditor.js";
import { api, errors } from "../server/api.js";
import { authErrorMessage } from "../src/services/authErrors.js";
import {
  youtubeVideoId,
  youtubeUrl,
  youtubeEmbedUrl,
} from "../shared/media.js";
import { animatedGif } from "./helpers.js";
const p = {
  kind: "digital",
  status: "published",
  available: true,
  title: "Asset",
  revision: "v1",
  currency: "USD",
  version: "1",
  thumbnail: "",
  editions: [
    {
      id: "original",
      name: "Original",
      available: true,
      price: 1200,
      licenseIds: ["personal"],
    },
  ],
  licenses: [
    {
      id: "personal",
      name: "Personal",
      extraPrice: 300,
      restrictions: "No resale",
    },
  ],
};
const line = {
  productId: "p",
  editionId: "original",
  licenseId: "personal",
  expectedPrice: 1500,
  revision: "v1",
  currency: "USD",
};
const quote = (items = [line], doc = p) =>
  snapshot(items, new Map([["p", doc]]));
test("supplied license text preserves all sections and confirmed identity", async () => {
  assert.equal(
    agreementText + "\n",
    await readFile(
      new URL("../docs/LICENSE_AGREEMENT.md", import.meta.url),
      "utf8",
    ),
  );
  assert.equal(agreementMetadata.licensor, "Nguyễn Đoàn Gia Thuận");
  assert.equal(agreementMetadata.effectiveDate, "2026-12-30");
  assert.equal(agreementMetadata.version, "1.0");
  assert.equal(
    policyBlocks(agreementText, true).filter(
      (block) => block.type === "heading",
    ).length,
    14,
  );
  assert.ok(!agreementText.includes("[Legal name]"));
  assert.ok(!agreementText.includes("[Effective date]"));
});
test("policy formatting supports paragraphs, headings and lists with safe links", () => {
  assert.deepEqual(
    policyBlocks(
      "# Title\n\n## Permissions\n\n- One\n- Two\n\nA paragraph",
      true,
    ),
    [
      { type: "heading", level: 2, text: "Permissions" },
      { type: "list", items: ["One", "Two"] },
      { type: "paragraph", text: "A paragraph" },
    ],
  );
  const parts = policyInline(
    "**Version** [Site](https://nauthdev.click) [Unsafe](javascript:alert) <img src=x onerror=alert(1)>",
  );
  assert.equal(parts[0].type, "strong");
  assert.equal(parts.filter((part) => part.type === "link").length, 1);
  assert.ok(
    parts.some((part) => part.type === "text" && part.text.includes("<img")),
  );
});
test("license presets preserve existing prices and never add a purchasable Studio tier", () => {
  const licenses = addLicensePresets(p.licenses);
  assert.equal(licenses.length, 2);
  assert.deepEqual(licenses[0], p.licenses[0]);
  assert.equal(licenses[1].tier, "commercial");
  assert.equal(licenses[1].pricingConfigured, false);
  assert.deepEqual(addLicensePresets(licenses), licenses);
  assert.throws(() => createLicensePreset("studio"));
  assert.equal(
    addLicensePresets([
      { ...p.licenses[0], id: "old", name: "Personal License" },
    ]).length,
    2,
  );
});
test("unset license prices cannot be offered or ordered and explicit zero remains valid", () => {
  const unpriced = { ...p, licenses: [createLicensePreset("personal")] };
  assert.deepEqual(options(unpriced, unpriced.editions[0]), []);
  assert.deepEqual(prices(unpriced), []);
  assert.equal(orderable(unpriced), false);
  assert.throws(() => quote([line], unpriced), /license is unavailable/);
  assert.equal(
    isLicensePriced({ extraPrice: 0, pricingConfigured: true }),
    true,
  );
  assert.equal(isLicensePriced({ extraPrice: 0 }), true);
  assert.equal(
    isLicensePriced({ extraPrice: 0, pricingConfigured: false }),
    false,
  );
});
test("YouTube links normalize known video URLs and reject unsafe or unrelated input", () => {
  const id = "nauthDemo01";
  for (const input of [
    `https://www.youtube.com/watch?v=${id}&feature=share`,
    `https://m.youtube.com/watch?v=${id}`,
    `youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}?si=tracking`,
    `youtu.be/${id}`,
    `https://www.youtube.com/shorts/${id}`,
    `https://youtube.com/live/${id}`,
    `https://www.youtube.com/embed/${id}`,
    `https://www.youtube-nocookie.com/embed/${id}`,
  ]) {
    assert.equal(youtubeVideoId(input), id);
    assert.equal(youtubeUrl(input), `https://www.youtube.com/watch?v=${id}`);
    assert.equal(
      youtubeEmbedUrl(input),
      `https://www.youtube-nocookie.com/embed/${id}`,
    );
  }
  for (const input of [
    "",
    null,
    "nauthDemo01",
    "javascript:alert(1)",
    `<iframe src="https://www.youtube.com/embed/${id}"></iframe>`,
    `https://youtube.com.evil.test/watch?v=${id}`,
    `https://youtube.com@evil.test/watch?v=${id}`,
    `https://user:password@youtube.com/watch?v=${id}`,
    `https://youtube.com:8080/watch?v=${id}`,
    `https://youtube.com/watch?v=${id}<script>`,
    `https://youtu.be/${id}/extra`,
    `https://vimeo.com/${id}`,
    "https://www.youtube.com/playlist?list=example",
    "https://www.youtube.com/watch?v=short",
  ]) {
    assert.equal(youtubeVideoId(input), null, String(input));
    assert.equal(youtubeEmbedUrl(input), null);
  }
});
test("currency editor converts displayed amounts into exact integer minor units", () => {
  for (const [currency, input, expected] of [
    ["USD", "12", 1200],
    ["USD", "12.34", 1234],
    ["USD", ".29", 29],
    ["USD", "0", 0],
    ["USD", "10000000000.00", 1_000_000_000_000],
    ["JPY", "1200", 1200],
    ["VND", "120000", 120000],
  ]) {
    assert.equal(parseAmount(input, currency), expected);
    assert.equal(
      parseAmount(amountInput(expected, currency), currency),
      expected,
    );
  }
  assert.equal(amountInput(1200, "USD"), "12.00");
  assert.equal(amountInput(null, "USD"), "");
  for (const input of [
    "",
    "1.001",
    "-1",
    "1e3",
    "Infinity",
    "10000000000.01",
    "NaN",
    "1,50",
  ])
    assert.equal(parseAmount(input, "USD"), null);
  assert.equal(parseAmount("12.5", "JPY"), null);
});
test("preview ordering preserves all media and rejects invalid positions", () => {
  const items = [{ url: "one" }, { url: "two" }, { url: "three" }];
  assert.deepEqual(
    movePreview(items, 0, 2).map((item) => item.url),
    ["two", "three", "one"],
  );
  assert.deepEqual(
    movePreview(items, 2, 0).map((item) => item.url),
    ["three", "one", "two"],
  );
  assert.equal(movePreview(items, -1, 0), items);
  assert.equal(movePreview(items, 0, 3), items);
  assert.equal(items[0].url, "one");
});
test("publication checklist points unpriced licenses back to pricing and accepts explicit zero", () => {
  const artwork = "/media/00000000-0000-0000-0000-000000000000.webp";
  const asset = {
    ...p,
    slug: "asset",
    categoryId: "models",
    description: "Details",
    shortDescription: "Summary",
    thumbnail: artwork,
    mediaGallery: [{ type: "image", url: artwork }],
    licenses: [createLicensePreset("personal")],
  };
  assert.deepEqual(
    publicationIssues(asset).map((issue) => issue.step),
    ["pricing"],
  );
  asset.licenses[0] = {
    ...asset.licenses[0],
    extraPrice: 0,
    pricingConfigured: true,
  };
  assert.deepEqual(publicationIssues(asset), []);
  assert.deepEqual(prices(asset), [1200]);
  assert.deepEqual(
    prices({ ...asset, editions: [{ ...asset.editions[0], price: null }] }),
    [],
  );
});
test("licensing installation preserves unrelated settings and updates only eligible drafts", () => {
  const store = {
    ...defaults,
    kind: "digital",
    contactEmail: "existing@example.test",
    policies: {
      ...defaults.policies,
      terms: "Existing terms",
      privacy: "Existing privacy",
      refund: "Existing refunds",
    },
  };
  const draft = { ...p, status: "draft", licenses: [] };
  const original = JSON.stringify(draft);
  const plan = licenseSetupPlan(store, [
    { id: creatorProductIds[0], data: draft },
    { id: creatorProductIds[1], data: p },
  ]);
  assert.equal(plan.settings.contactEmail, store.contactEmail);
  for (const key of ["terms", "privacy", "refund"])
    assert.equal(plan.settings.policies[key], store.policies[key]);
  assert.equal(plan.products[0].licenses.length, 2);
  assert.ok(
    plan.products[0].licenses.every((license) => !isLicensePriced(license)),
  );
  assert.equal(plan.products[1].action, "preserve");
  assert.equal(JSON.stringify(draft), original);
  const repeated = licenseSetupPlan({ ...store, ...plan.settings }, [
    {
      id: creatorProductIds[0],
      data: { ...draft, licenses: plan.products[0].licenses },
    },
  ]);
  assert.equal(repeated.settingsChanged, false);
  assert.equal(repeated.products[0].action, "preserve");
});
test("licensing setup initializes missing settings without inventing other policies", () => {
  const plan = licenseSetupPlan(undefined, []);
  assert.equal(plan.settingsChanged, true);
  assert.equal(plan.settings.contactEmail, "nguyenthuan.dev05@gmail.com");
  assert.equal(plan.settings.policies.license, agreementText);
  for (const key of ["terms", "privacy", "refund"])
    assert.equal(plan.settings.policies[key], "");
});
test("preview batches upload sequentially, retain successes and report individual failures", async () => {
  const files = [
    { name: "first.png", size: 100 },
    { name: "broken.png", size: 100 },
    { name: "large.png", size: maxPreviewBytes + 1 },
    { name: "last.png", size: 100 },
  ];
  const saved = [],
    attempted = [],
    progress = [];
  let active = 0;
  const result = await uploadPreviewFiles(files, {
    upload: async (file) => {
      active++;
      assert.equal(active, 1);
      attempted.push(file.name);
      await Promise.resolve();
      active--;
      if (file.name === "broken.png")
        throw Object.assign(Error("Invalid image."), { status: 400 });
      return { type: "image", url: file.name };
    },
    onUpload: (media) => saved.push(media.url),
    onProgress: (current, total) => progress.push([current, total]),
  });
  assert.equal(result.uploaded, 2);
  assert.deepEqual(saved, ["first.png", "last.png"]);
  assert.deepEqual(attempted, ["first.png", "broken.png", "last.png"]);
  assert.deepEqual(
    result.failed.map((entry) => entry.file.name),
    ["broken.png", "large.png"],
  );
  assert.match(result.failed[1].message, /50 MB/);
  assert.deepEqual(progress, [
    [1, 4],
    [2, 4],
    [3, 4],
    [4, 4],
  ]);
});
test("preview batches stop on storage, authentication and rate-limit failures", async () => {
  for (const status of [401, 403, 429, 503]) {
    let attempted = 0;
    const files = ["first.png", "second.png"].map((name) => ({
      name,
      size: 100,
    }));
    const result = await uploadPreviewFiles(files, {
      upload: async () => {
        attempted++;
        throw Object.assign(Error("Action required."), { status });
      },
      onUpload: () => assert.fail("No file should be added"),
    });
    assert.equal(attempted, 1);
    assert.equal(result.uploaded, 0);
    assert.equal(result.failed.length, 2);
    assert.match(result.failed[1].message, /Not uploaded/);
  }
});
test("preview storage failures explain configuration problems without exposing provider details", (t) => {
  const logs = [];
  t.mock.method(console, "error", (...args) => logs.push(args.join(" ")));
  for (const [code, local, expected] of [
    [404, false, /bucket does not exist/],
    ["404", false, /MEDIA_STORAGE=local/],
    ["storage/no-default-bucket", false, /bucket does not exist/],
    [403, false, /Storage permissions/],
    ["EACCES", true, /write permissions/],
    ["ENOSPC", true, /disk is full/],
    [500, false, /storage is unavailable/],
  ]) {
    const error = previewStorageError(
      { code, message: "private-provider-detail" },
      local,
    );
    const response = {
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        this.body = body;
        return this;
      },
    };
    errors(error, {}, response);
    assert.equal(response.statusCode, 503);
    assert.match(response.body.error, expected);
    assert.ok(!response.body.error.includes("private-provider-detail"));
  }
  assert.ok(logs.every((entry) => !entry.includes("private-provider-detail")));
});
test("local previews are processed and served through the restricted media namespace", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "nauth-previews-"));
  const previous = {
    mode: process.env.MEDIA_STORAGE,
    directory: process.env.MEDIA_DIRECTORY,
  };
  process.env.MEDIA_STORAGE = "local";
  process.env.MEDIA_DIRECTORY = directory;
  t.after(async () => {
    for (const [key, value] of [
      ["MEDIA_STORAGE", previous.mode],
      ["MEDIA_DIRECTORY", previous.directory],
    ]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await rm(directory, { recursive: true, force: true });
  });
  const body = await sharp({
    create: { width: 800, height: 600, channels: 3, background: "#345678" },
  })
    .png()
    .toBuffer();
  const preview = await upload(null, { body, get: () => "image/png" });
  assert.equal(preview.type, "image");
  assert.match(preview.url, /^\/media\/[a-f0-9-]{36}\.webp$/);
  assert.equal((await readdir(directory)).length, 3);
  await assert.rejects(
    upload(null, {
      body: Buffer.from("invalid image data repeated"),
      get: () => "image/png",
    }),
  );
  await writeFile(path.join(directory, "private.blend"), "private asset");
  const app = express();
  app.get("/media/:name", media);
  app.use(errors);
  const server = await new Promise((resolve) => {
    const running = app.listen(0, "127.0.0.1", () => resolve(running));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const response = await fetch(origin + preview.url);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /image\/webp/);
  assert.match(response.headers.get("cache-control"), /immutable/);
  assert.equal(
    (await sharp(Buffer.from(await response.arrayBuffer())).metadata()).width,
    800,
  );
  assert.equal(
    (await fetch(origin + preview.url.replace(".webp", "-640.webp"))).status,
    200,
  );
  assert.equal(
    (await fetch(origin + "/media/00000000-0000-0000-0000-000000000000.webp"))
      .status,
    404,
  );
  assert.equal((await fetch(origin + "/media/private.blend")).status, 404);
  assert.equal((await fetch(origin + "/media/%2e%2e%2f.env")).status, 404);
});
test("GIF uploads retain animation timing and loops in all responsive WebP previews", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "nauth-gif-"));
  const previous = {
    mode: process.env.MEDIA_STORAGE,
    directory: process.env.MEDIA_DIRECTORY,
  };
  process.env.MEDIA_STORAGE = "local";
  process.env.MEDIA_DIRECTORY = directory;
  t.after(async () => {
    for (const [key, value] of [
      ["MEDIA_STORAGE", previous.mode],
      ["MEDIA_DIRECTORY", previous.directory],
    ]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await rm(directory, { recursive: true, force: true });
  });
  const preview = await upload(null, {
    body: await animatedGif(),
    get: () => "image/gif",
  });
  assert.equal(preview.type, "image");
  const files = await readdir(directory);
  assert.equal(files.length, 3);
  for (const file of files) {
    const meta = await sharp(await readFile(path.join(directory, file)), {
      animated: true,
    }).metadata();
    assert.equal(meta.format, "webp");
    assert.equal(meta.pages, 2);
    assert.equal(meta.pageHeight, file.includes("-640") ? 480 : 600);
    assert.deepEqual(meta.delay, [1000, 1500]);
    assert.equal(meta.loop, 3);
  }
  await assert.rejects(
    upload(null, {
      body: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>',
      ),
      get: () => "image/gif",
    }),
    /valid JPEG/,
  );
  await assert.rejects(
    upload(null, {
      body: Buffer.from("GIF89a malformed image content"),
      get: () => "image/gif",
    }),
    /valid JPEG/,
  );
});
test("authentication failures explain registration rejections without raw provider details", () => {
  for (const [code, expected] of [
    ["auth/email-already-in-use", /already uses this email/],
    ["auth/weak-password", /stronger password/],
    ["auth/password-does-not-meet-requirements", /password policy/],
    ["auth/operation-not-allowed", /disabled in Firebase/],
    ["auth/admin-restricted-operation", /registration is restricted/],
    ["auth/too-many-requests", /Wait a few minutes/],
    ["auth/network-request-failed", /Check your connection/],
    ["auth/invalid-credential", /Unable to sign in/],
    ["auth/internal-error", /auth\/internal-error/],
  ]) {
    const result = authErrorMessage({
      code,
      message: "private-provider-detail",
    });
    assert.match(result, expected);
    assert.ok(!result.includes("private-provider-detail"));
  }
  assert.equal(
    authErrorMessage(new Error("Passwords do not match.")),
    "Passwords do not match.",
  );
});
test("trusted price and license snapshots", () => {
  const result = quote();
  assert.equal(result.total, 1500);
  assert.equal(result.items[0].title, "Asset");
  assert.equal(result.items[0].restrictions, "No resale");
  assert.equal(money(1500, "USD"), "$15.00");
});
test("rejects tampered price, currency, revision and selections", () => {
  for (const edit of [
    { expectedPrice: 1 },
    { currency: "EUR" },
    { revision: "old" },
    { editionId: "missing" },
    { licenseId: "commercial" },
  ])
    assert.throws(() => quote([{ ...line, ...edit }]));
});
test("rejects drafts, archived and unavailable editions", () => {
  for (const edit of [
    { status: "draft" },
    { status: "archived" },
    { available: false },
    { editions: [{ ...p.editions[0], available: false }] },
  ])
    assert.throws(() => quote([line], { ...p, ...edit }));
});
test("rejects duplicate selections and currencies", () => {
  assert.throws(() => quote([line, line]));
  assert.throws(() =>
    snapshot(
      [line, { ...line, productId: "q", currency: "EUR" }],
      new Map([
        ["p", p],
        ["q", { ...p, currency: "EUR" }],
      ]),
    ),
  );
});
test("bag identity includes edition and license", () => {
  assert.notEqual(lineKey(line), lineKey({ ...line, editionId: "lite" }));
  assert.notEqual(lineKey(line), lineKey({ ...line, licenseId: "commercial" }));
});
test("responsive preview URLs use the public preview namespace", () => {
  const config = {
    bucket: "demo-nauth.appspot.com",
    emulator: "127.0.0.1:9292",
  };
  const path = "/media/00000000-0000-0000-0000-000000000000.webp";
  assert.ok(
    previewUrl(path, config).includes(
      "/o/previews%2F00000000-0000-0000-0000-000000000000.webp?alt=media",
    ),
  );
  assert.ok(imageSources(path, config).includes("-640.webp?alt=media 640w"));
  assert.equal(previewUrl("/studio.webp", config), "/studio.webp");
  assert.equal(previewUrl(path), path);
  assert.ok(
    imageSources(path).startsWith(path.replace(".webp", "-640.webp") + " 640w"),
  );
});
test("order ownership and admin permissions", () => {
  assert.equal(canView({ kind: "digital", userId: "a" }, "a"), true);
  assert.equal(canView({ kind: "digital", userId: "a" }, "b"), false);
  assert.equal(canView({ userId: "a" }, "a"), false);
  assert.equal(canManage({ role: "customer" }), false);
  assert.equal(canManage({ role: "admin" }), true);
});
test("fulfillment transitions cannot skip or reopen terminal states", () => {
  assert.equal(canChange("Pending", "Confirmed"), true);
  assert.equal(canChange("Pending", "Fulfilled"), false);
  assert.equal(canChange("Fulfilled", "Pending"), false);
  assert.equal(canChange("Processing", "Cancelled"), true);
});
test("prices must be integer minor units and publishing requires artwork", () => {
  const draft = {
    ...p,
    status: "draft",
    slug: "asset",
    shortDescription: "An asset",
    description: "An original digital asset",
    categoryId: "models",
    tags: [],
    mediaGallery: [],
    featured: false,
    platforms: [],
    software: [],
    compatibility: [],
    fileFormats: [],
    technicalSpecifications: [],
    installationGuide: "",
    changelog: "",
    relatedIds: [],
    editions: [{ ...p.editions[0], compatibility: [], files: [] }],
  };
  assert.equal(product.parse(draft).basePrice, 1500);
  const youtube = {
    type: "youtube",
    url: "https://youtu.be/nauthDemo01?si=tracking",
  };
  assert.deepEqual(
    product.parse({ ...draft, mediaGallery: [youtube] }).mediaGallery,
    [{ type: "youtube", url: "https://www.youtube.com/watch?v=nauthDemo01" }],
  );
  assert.throws(() =>
    product.parse({
      ...draft,
      mediaGallery: [
        { ...youtube, url: "https://evil.test/embed/nauthDemo01" },
      ],
    }),
  );
  assert.throws(() =>
    product.parse({
      ...draft,
      editions: [{ ...draft.editions[0], price: 1.23 }],
    }),
  );
  assert.throws(() =>
    product.parse({
      ...draft,
      licenses: [{ ...draft.licenses[0], extraPrice: 0.5 }],
    }),
  );
  assert.throws(() => product.parse({ ...draft, status: "published" }));
  const artwork = "/media/00000000-0000-0000-0000-000000000000.webp";
  assert.equal(
    product.parse({
      ...draft,
      status: "published",
      thumbnail: artwork,
      mediaGallery: [{ type: "image", url: artwork }],
    }).status,
    "published",
  );
  assert.equal(
    orderInput.safeParse({ items: [], agreed: false }).success,
    false,
  );
});
test("metadata is HTML escaped and bootstrap JSON survives injection strings", () => {
  const data = {
    products: [],
    categories: [],
    collections: [],
    settings: { ...defaults, name: "</script><img src=x>" },
  };
  const result = renderPage(
    "<title>NAUTH</title>",
    "https://example.org",
    "/",
    data,
  );
  assert.equal(result.status, 200);
  assert.ok(result.html.includes("&lt;/script&gt;"));
  const embedded = result.html
    .split('id="catalog" type="application/json">')[1]
    .split("</script>")[0];
  assert.deepEqual(JSON.parse(embedded), data);
  assert.ok(!embedded.includes("</script>"));
});
test("unconfigured licenses do not produce a zero-price structured offer", () => {
  const catalog = {
    products: [
      {
        ...p,
        slug: "asset",
        basePrice: 0,
        shortDescription: "An asset",
        licenses: [createLicensePreset("personal")],
      },
    ],
    categories: [],
    collections: [],
    settings: defaults,
  };
  const rendered = renderPage(
    "<title>NAUTH</title>",
    "https://example.org",
    "/products/asset",
    catalog,
  );
  const data = JSON.parse(
    rendered.html
      .split('<script type="application/ld+json">')[1]
      .split("</script>")[0],
  );
  assert.equal(data["@type"], "Product");
  assert.equal(Object.hasOwn(data, "offers"), false);
});

// The emulator accepts compound queries without deployed indexes. This database
// double rejects ordered queries so local startup cannot regain that dependency.
function automaticIndexesOnly(data = {}) {
  const doc = (id, value) => ({
    id,
    exists: value !== undefined,
    data: () => (value === undefined ? undefined : { ...value }),
    get: (key) => value?.[key],
  });
  function query(table, filters = [], fields) {
    return {
      where(key, op, value) {
        assert.equal(op, "==");
        return query(table, [...filters, [key, value]], fields);
      },
      orderBy() {
        throw Object.assign(new Error("The query requires an index."), {
          code: 9,
        });
      },
      select(...keys) {
        return query(table, filters, keys);
      },
      async get() {
        return {
          docs: Object.entries(data[table] || {})
            .filter(([, value]) => filters.every(([k, v]) => value[k] === v))
            .map(([key, value]) =>
              doc(
                key,
                fields
                  ? Object.fromEntries(
                      fields
                        .filter((k) => k in value)
                        .map((k) => [k, value[k]]),
                    )
                  : value,
              ),
            ),
        };
      },
    };
  }
  return {
    collection: (table) => query(table),
    doc(path) {
      const [table, key] = path.split("/");
      return { get: async () => doc(key, data[table]?.[key]) };
    },
  };
}

test("empty catalog loads with automatic indexes only", async () => {
  const result = await catalogService(automaticIndexesOnly()).get();
  assert.deepEqual(result.products, []);
  assert.deepEqual(result.categories, []);
  assert.deepEqual(result.collections, []);
  assert.equal(result.settings.name, "NAUTH");
});

test("catalog sorts results and hides unpublished records without composite indexes", async () => {
  const artwork = "/media/00000000-0000-0000-0000-000000000000.webp";
  const asset = {
    ...p,
    slug: "asset",
    shortDescription: "An asset",
    description: "An original digital asset",
    categoryId: "models",
    tags: [],
    thumbnail: artwork,
    mediaGallery: [{ type: "image", url: artwork }],
    featured: false,
    platforms: [],
    software: [],
    compatibility: [],
    fileFormats: [],
    technicalSpecifications: [],
    installationGuide: "",
    changelog: "",
    relatedIds: ["old", "draft"],
    editions: [{ ...p.editions[0], compatibility: [], files: [] }],
  };
  const timestamp = (value) => ({ toDate: () => new Date(value) });
  const category = (position) => ({
    kind: "digital",
    name: "Models",
    icon: "Box",
    artwork: "",
    position,
  });
  const service = catalogService(
    automaticIndexesOnly({
      products: {
        old: { ...asset, publishedAt: timestamp("2026-01-01") },
        draft: { ...asset, status: "draft", publishedAt: null },
        new: { ...asset, publishedAt: timestamp("2026-12-01") },
        archived: { ...asset, status: "archived" },
        legacy: { name: "Historical product" },
      },
      categories: {
        later: category(9),
        first: category(0),
        legacy: { name: "Old" },
      },
      collections: {
        group: {
          kind: "digital",
          name: "Group",
          description: "",
          cover: "",
          featured: true,
          productIds: ["new", "draft"],
        },
      },
      storeSettings: {
        public: { ...defaults, heroId: "draft", featuredIds: ["draft", "new"] },
      },
    }),
  );
  const result = await service.get();
  assert.deepEqual(
    result.products.map((item) => item.id),
    ["new", "old"],
  );
  assert.deepEqual(
    result.categories.map((item) => item.id),
    ["first", "later"],
  );
  assert.deepEqual(result.products[0].relatedIds, ["old"]);
  assert.deepEqual(result.collections[0].productIds, ["new"]);
  assert.deepEqual(result.settings.featuredIds, ["new"]);
  assert.equal(result.settings.heroId, "");
  assert.equal((await service.managed()).products.length, 4);
});

test("owned and administrative order lists sort without composite indexes", async (t) => {
  const order = (userId, createdAt) => ({
    kind: "digital",
    userId,
    createdAt,
    customerName: "Customer",
    email: "customer@example.test",
    status: "Pending",
    total: 1500,
    currency: "USD",
  });
  const db = automaticIndexesOnly({
    users: { customer: { role: "customer" }, admin: { role: "admin" } },
    orders: {
      old: order("customer", "2026-01-01T00:00:00.000Z"),
      other: order("other", "2026-12-02T00:00:00.000Z"),
      new: order("customer", "2026-12-01T00:00:00.000Z"),
      legacy: { userId: "customer", createdAt: "2026-12-03T00:00:00.000Z" },
    },
  });
  const app = express();
  app.use(
    "/api",
    api({ db, auth: { verifyIdToken: async (uid) => ({ uid }) } }),
  );
  app.use(errors);
  const server = await new Promise((resolve) => {
    const running = app.listen(0, "127.0.0.1", () => resolve(running));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const request = (path, uid) =>
    fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      headers: { Authorization: "Bearer " + uid },
    });
  const owned = await request("/orders", "customer");
  assert.equal(owned.status, 200);
  assert.deepEqual(
    (await owned.json()).map((item) => item.id),
    ["new", "old"],
  );
  assert.equal((await request("/admin/orders", "customer")).status, 403);
  const managed = await request("/admin/orders", "admin");
  assert.equal(managed.status, 200);
  const result = await managed.json();
  assert.deepEqual(
    result.map((item) => item.id),
    ["other", "new", "old"],
  );
  assert.equal(result[0].userId, undefined);
});

test("missing-index diagnostics stay actionable without exposing SDK details", (t) => {
  const logs = [];
  t.mock.method(console, "error", (...args) => logs.push(args.join(" ")));
  const res = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  errors(
    Object.assign(new Error("The query requires an index. private-detail"), {
      code: 9,
    }),
    {},
    res,
  );
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.code, "FIRESTORE_INDEX_REQUIRED");
  assert.match(logs[0], /index is missing or still building/);
  assert.ok(!logs[0].includes("private-detail"));
  errors(
    Object.assign(new Error("Other precondition private-detail"), { code: 9 }),
    {},
    res,
  );
  assert.equal(res.body.code, undefined);
  assert.ok(!logs[1].includes("private-detail"));
});
