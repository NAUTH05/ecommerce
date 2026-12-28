# Implementation and production-readiness report

Latest verification on December 29, 2026 in Asia/Saigon. Release 2.0.0.

## Outcome

The repository now contains the NAUTH digital asset storefront, trusted order service and studio administration interface. Implementation and local verification are complete. Production cutover remains subject to the launch checklist in [DEPLOYMENT.md](DEPLOYMENT.md).

The initial rebuild performed no production deployment, live migration, product publication, customer mutation or reset. Its test accounts, products, policies and orders were created exclusively in the isolated demo-nauth emulators. Empty-store screenshots show that initial experience. A subsequent creator-authorized import added six real draft listings to the configured Firestore project. See [PRODUCT_IMPORT.md](PRODUCT_IMPORT.md) for the import, local preview storage and verification details. Existing Firebase settings, credentials, customer records and roles were preserved.

On December 29, 2026, the creator authorized installation of the supplied digital asset agreement and product license choices. The v1.0 agreement uses the confirmed legal name Nguyễn Đoàn Gia Thuận and takes effect on December 30, 2026. The setup transaction created previously absent store settings with the supplied license and contact information. Terms, Privacy and Refund remain blank. Personal and Commercial presets were added to all six drafts with pricing unconfigured. Existing editions, images, availability flags and all other product fields were verified against the local pre-change backup and remained unchanged. No product was published and no account, role or existing order was changed.

The public API was verified to contain the supplied policy text. The VPS frontend and backend still require deployment of this implementation for structured policy rendering, price-state handling and agreement snapshots. The local development server was restarted and verified against the configured project. No VPS process or environment was changed.

## Delivered functionality

| Area | Implementation |
| --- | --- |
| Landing page | Managed featured hero, draggable and keyboard-controlled scroll-snap showcase, categories, releases, collections, creator introduction, five-step ordering guide and configurable FAQ. |
| Catalog | URL-based search, categories, platform, compatibility, format, currency, free/paid and price filters. Newest, name and currency-grouped price sorting. |
| Product pages | Responsive media gallery with previous/next controls, keyboard navigation and image swipes, fullscreen image zoom, animated images, uploaded videos, explicitly loaded YouTube and 3D previews, editions, allowed licenses, current prices, technical attributes, installation, changelog and related assets. |
| Bag and accounts | Guest persistence, signed-in merging, edition/license identities, profile editing, registration, verification, reset and owned order history. |
| Orders | Verified-email requests, authoritative prices and snapshots, retry protection, persistent submission limits, terms revisions, unique references and confirmation screens. No website payment collection. |
| Studio administration | Database-derived dashboard, five-tab product editor with Back/Next navigation, publication checklist, direct currency inputs and price totals, draft preview, multi-file drop uploads including GIFs, validated YouTube links, draggable gallery ordering, independent thumbnail selection, categories, ordered collections, customers, fulfillment and store settings. |
| Information | Managed contact, social links, support, creator copy, branding and policy pages. Unfinished content remains explicitly unfinished. |
| Operations | Trusted Express production server, PM2 configuration, HTTPS reverse-proxy guidance, rules, indexes, reversible archival and release documentation. |

Shipping, COD, physical quantities, stock mutations, sample catalog fallbacks and destructive seed/reset commands have been removed from the active workflow. Legacy accounts and historical orders are preserved and remain outside the new digital queries.

## Architecture and implementation choices

- React, Vite, React Router, Firebase Authentication, Firestore, Storage and Admin SDK remain in use. Dependencies were updated to address production advisories. Verification used Node 24.19.0.
- A same-origin Express service supplies the trusted operations required by the existing VPS workflow. Browsers cannot write database or Storage records directly.
- Administrative access retains the existing users document role convention. Profile updates cannot promote an account. The trusted promotion script remains available.
- Product and settings writes use server validation and revision checks. Public catalog responses project only permitted fields and published digital products. The process caches the catalog for 30 seconds and invalidates it after management changes.
- Orders reread authoritative records inside a transaction. Each snapshot records the actual edition, license, restrictions, revision, price and currency. An identical retry returns the original reference. A changed payload using the same retry key is rejected.
- Private notes use separate documents. Private deliverables are outside the preview namespace and inaccessible through the application. Fulfillment is manual and a new request grants no file access.
- Managed images are reencoded as responsive WebP previews. Public previews use the configured Firebase Storage or local filesystem backend. Initial HTML preloads the primary responsive image. HTML, CSS and JavaScript use HTTP compression.
- Product and social metadata, canonical URLs, structured data and the public catalog bootstrap are present in the initial HTML. Private routes are marked noindex. Unknown routes return 404.
- The interface defaults to English. Shared route metadata, policy names, status definitions and currency formatting are centralized. A language selector and translation catalog were outside the requested scope.
- Terms, license content and a contact email must be configured before accepting requests. Binding policies and social accounts were left for the creator to supply.

## Verification results

| Check | Result |
| --- | --- |
| npm test | 31 tests passed |
| npm run test:integration | 34 grouped integration checks passed |
| npm run build | Passed using the preserved client environment configuration |
| npm run format:check | Passed |
| npm audit --omit=dev | Zero reported vulnerabilities |
| Full dependency audit | Seven moderate findings in development-only Firebase CLI transitive dependencies |
| Responsive route checks | Passed at 375, 768, 1024 and 1440 pixels |
| Browser runtime exceptions | None during the verified storefront and management flows |

The integration suite exercises reversible migration behavior, admin authorization, draft isolation, price/revision tampering, agreement and verified-email requirements, identical retries, changed-payload conflicts, bag preservation, ownership, fulfillment transitions, private notes, direct SDK denials, private Storage denial, persistent rate limits, crawler metadata, search, carousel buttons/keyboard/drag, image zoom, explicitly loaded models, guest merging, sign-in, request submission and persisted admin editing.

The model test verifies that selecting its gallery thumbnail makes no model request until Load 3D preview is pressed. Uncompressed embedded geometry then loads successfully. External resource references and compressed decoder-dependent previews are rejected.

The emulator logs include expected permission-denied messages from negative rule tests. The Java 26 runtime also emits an upstream Storage emulator deprecation warning. These did not fail the suite.

### Local startup correction

The first local run against the configured Firebase project exposed missing composite indexes in the product and category queries. The resulting Firestore failed-precondition code 9 was reduced to a generic 503 response. The earlier emulator verification missed this because the emulator accepts queries without deployed composite indexes.

Catalog and order-list queries now retain their equality filters in Firestore and sort their complete result sets in Node. This removes the composite-index dependency without broadening public publication filters or customer ownership filters. Existing index definitions remain available for compatibility. Unit tests now reject ordered queries in a database double and verify empty catalogs, sorting, draft isolation and customer/admin order lists. Missing-index errors receive a safe diagnostic code and an actionable server log without raw SDK details.

Read-only checks against the configured project confirmed HTTP 200 for the home page and catalog API. Browser checks confirmed the home page and catalog navigation with zero runtime exceptions or HTTP 5xx responses. All 14 unit tests, 15 integration groups, the production build and formatting check passed after the correction. No Firebase deployment or live data mutation was performed.

### Account recovery verification

Generic authentication errors now have specific messages for existing emails, password failures, disabled sign-in methods, request limits and configuration errors. The reported signup rejection was an existing Authentication account. Read-only diagnostics confirmed Authentication accounts remained after the Firestore user profiles were removed. Authentication accounts and Firestore profiles are separate resources.

A browser test now registers a customer, checks duplicate-email feedback, confirms verification and reset email generation in the emulator, removes that fixture's Firestore profile, signs into its existing Authentication account and recreates the profile using Save changes. The recovered role is customer. Administrative access requires the trusted promotion script. The complete rerun passed 15 unit tests and 16 integration groups. No live account, password or role was changed.

The verification evidence is saved in [verification.json](../output/verification.json), the [screenshot index](../output/SCREENSHOTS.md) and the [development test guide](testing/TESTING_GUIDE.md).

### Preview storage and multiple uploads

A read-only check of the configured Firebase bucket returned exists=false while the supplied VPS configuration selected MEDIA_STORAGE=firebase. The documented recovery selects local storage and preserves all Firebase settings. The example environment now recommends local storage for this store. No VPS environment or process was changed during this fix.

The gallery file input previously accepted only one file. It now supports multiple selections with sequential requests, visible progress, per-file errors and retries limited to failed or unattempted files. It enforces the existing 24-preview gallery limit and 50 MB file limit before sending requests. Saving and opening the draft preview wait for uploads to complete. A storage outage, permission rejection or HTTP rate limit stops the remaining queue. Single-image logo and cover fields retain single selection.

The image component and server-rendered preload also previously sent images directly to Firebase even when the server selected local storage. Both now use /media/ so the server chooses the backend at runtime. Upload failures have safe, actionable messages for missing buckets, Storage access and local disk failures.

All 19 unit tests and 18 emulator integration groups passed, including browser checks for multiple uploads, partial failure, retry, unavailable storage, excess selections, displayed images and persisted galleries. Production build and formatting checks passed. A local-only public-previews.zip packages the 95 existing public preview files for a separate VPS transfer. It contains no credentials or deliverable models and remains excluded from Git.

### License integration verification

The final licensing checks passed 26 unit tests and 24 emulator integration groups. Browser coverage verifies structured policy rendering, Personal and Commercial presets, persisted unset prices, server rejection of unpriced selections and renewed agreement after settings change. Accepted policy text and metadata remain stable after later policy edits. The setup command was exercised in the emulator for dry-run behavior, transactional installation, preserved draft contents and idempotency. A read-only follow-up against the configured creator project confirmed the installed agreement and preserved product data.

Production build and formatting checks passed. The existing dynamically loaded model-viewer chunk still triggers Vite's large-chunk warning. It is unrelated to licensing and is loaded only when requested by a visitor. The integration preserves the supplied legal content and does not determine its enforceability.

### Product pricing, editor phases and gallery navigation

The reported Backpack listing already had a USD edition price of 1200 minor units. Its only allowed Personal License still had pricingConfigured=false. The public price calculation therefore had no configured edition/license combination. A guarded transaction set that Personal License to a configured zero surcharge, retained the existing edition amount, publication status and all other product content, and refreshed the derived price and revision. A local pre-change backup is excluded from Git. No other product, customer, account, role or order was changed. The public catalog API and a browser check both confirmed $12.00.

The editor now uses Details, Media, Pricing & licenses, Specifications and Review & publish tabs. State is preserved between steps. Currency inputs accept 12 for USD $12.00 and convert exactly to 1200 minor units. No surcharge explicitly configures a zero-cost license. Per-license totals and publication checks explain missing setup. Trusted saves reject incomplete published listings while retaining read access to existing incomplete records so they can be repaired. Unused license presets can remain unpriced.

The media step accepts file drops through the existing sequential upload queue, supports draggable reordering and accessible move buttons, and keeps the cover independent of gallery order. The public gallery provides previous/next controls, keyboard navigation, image dragging and touch swipes. Video and model controls retain their native interactions. Fullscreen image navigation skips non-image previews.

The current rerun passed 29 unit tests and 27 integration groups, including exact currency conversion, the missing-license-price publication guard, an end-to-end USD $12 listing, preserved tab state, hidden invalid-field focus, multi-file drops, gallery reordering, cover persistence and lightbox keyboard focus. Responsive checks include the product editor at 375, 768, 1024 and 1440 pixels. Browser fixtures remained isolated in demo-nauth emulators.

The live price correction is complete. The updated editor and gallery still require the coordinated frontend/backend deployment on the VPS. An attempted SSH connection to store.nauthdev.click on port 22 timed out. No VPS files, process or environment were changed.

### YouTube previews and animated image uploads

The Media editor now accepts validated YouTube video links alongside uploaded previews. Known watch, share, Shorts, live-video and embed links are normalized to a canonical watch URL. Script URLs, lookalike hosts, embedded HTML, credentials, custom ports and unrelated video services are rejected. Links can be dragged or moved through the existing gallery controls, count toward the 24-item limit and preserve the independent image cover.

The public viewer creates a privacy-enhanced player only after Load YouTube preview is pressed. Navigating to another preview removes the iframe. The player has a descriptive title, fullscreen support and an explicit referrer policy. A Watch on YouTube fallback is available. The server adds only the exact embed origin to frame-src. No YouTube API key, iframe API script, remote thumbnail download or video proxy is introduced.

The upload picker and drop zone accept GIF files. The image processor reads all animation frames and preserves their timing and loop count in each responsive WebP output. The existing 50 MB file and 40-million decoded-pixel limits remain. Invalid files produce a safe validation error, and all image variants are encoded before storage writes begin. GIF originals are not retained as downloadable deliverables. This change also preserves animated WebP inputs.

Verification uses generated two-frame GIFs in both local and emulator Firebase storage. Browser checks cover upload, persisted gallery order, unchanged cover selection, unsafe and duplicate YouTube links, click-to-load behavior, iframe referrer headers, unloading and mobile layouts. The YouTube iframe response is mocked locally. Actual playback and the embedding permissions of a creator's video have not been verified. No live media, product, account or order records were changed for this feature.

The complete feature requires a frontend build and Node restart on the VPS. A fresh SSH attempt also timed out on port 22. Deployment remains blocked by remote connectivity.

### Restrained interface motion

Homepage sections below the initial viewport use a single IntersectionObserver and enter once with a 12-pixel movement over 420 milliseconds. The observer uses its asynchronous geometry entries and does not measure layout synchronously on startup. Initial viewport content and hero artwork render immediately. Content remains visible before observation, after animation and when the observer is unavailable. Focusing a section's control cancels its movement, and observed sections are released after their first entrance.

Other routes use a short opacity-only entrance, preserving the geometry of sticky and fullscreen controls. Menus, editor panels, FAQ answers and the image dialog have brief entrance feedback. Fine-pointer hover adds a 2.5-percent image zoom and a one-pixel button lift. Touch layouts retain stable card images. No animation framework, scroll listener, parallax, autoplay carousel or continuous decorative animation was added. The existing loading indicator remains an activity signal.

Reduced-motion preferences disable animations and transitions, including pseudo-elements and hover transforms. Switching that preference on while the homepage is open disconnects observation and clears active entrances. Browser regression checks cover timing, one-time behavior, keyboard focus, URL-filter input preservation, desktop and emulated touch interactions, reduced motion and missing-observer fallback. Physical-device frame-rate and cross-browser acceptance remain staging checks. No production product, account or order data was changed.

The final rerun passed 31 unit tests, 34 integration groups, the production build and formatting checks. Local health checks returned HTTP 200. An SSH attempt to the VPS again timed out on port 22, so this interface update has not been deployed there. Local read-only checks also encountered existing missing preview files for some remotely uploaded artwork. This motion change does not copy those files from the VPS. Populated browser verification uses complete emulator fixtures.

### Horizontal carousel motion correction

A read-only public-site check after the creator's VPS update confirmed that index-BD4mS2cA.js and index-CfifM-J6.css matched the preceding motion build. HTML used no-store caching. A browser frame trace still showed an immediate jump between the initial and final carousel positions while prefers-reduced-motion was false. The controls depended on native smooth scrolling, and mouse dragging retained mandatory CSS scroll snapping. The earlier carousel test checked only the final scroll offset and did not detect missing intermediate movement.

Carousel controls now animate scrollLeft over 360 milliseconds with cubic easing. Snap alignment is suspended during animation and mouse dragging, then restored at the aligned destination. Each arrow advances to the next card, repeated presses use the pending destination and reversing direction cancels the previous animation. Dragging follows pointer distance and settles to the nearest card after release. Pointer cancellation clears drag state, and dragging cannot open a product link. Touch swiping stays native. Wheel input, touch input, resizing, unmounting and a live reduced-motion change interrupt or finish active motion.

Product images use a short 280-millisecond directional entrance when selected through arrows, thumbnails or swipes. An image also follows horizontal dragging with restrained displacement and returns smoothly after a short gesture. Thumbnail auto-scrolling shares the controlled scrolling implementation. Video, YouTube and model previews retain their explicit loading behavior. Reduced-motion preferences continue to disable automatic movement and decorative transitions.

This correction changes interface behavior only. It does not update production products, accounts, media files or orders. The SSH connection to store.nauthdev.click again timed out on port 22, so deployment requires the existing VPS release procedure. Local preview files missing from earlier remote uploads remain a separate local-data limitation. Browser regression uses complete emulator fixtures.

The correction passed 31 unit tests, 37 integration groups, the production build and formatting checks. Carousel tests now verify intermediate positions, card alignment, short and long drags, rapid presses, reversal, pointer cancellation, wheel interruption, resizing, route cleanup, native touch swipes and live reduced-motion changes. Product-image tests verify intermediate opacity, drag feedback and retained click navigation. Browser verification used Chromium and emulated touch input. Physical-device and other-browser checks remain staging work.

## Measured performance

Lighthouse 13.9.1 ran against the production-shaped Node server and local Firebase emulators using Chrome 159, default mobile emulation, simulated mobile network conditions and four-times CPU slowdown. This is a local populated fixture catalog measurement. It does not establish a score for the public VPS or future artwork.

| Category or metric | Result |
| --- | --- |
| Performance | 94 |
| Accessibility | 100 |
| Best practices | 100 |
| SEO | 100 |
| First contentful paint | 0.8 seconds |
| Largest contentful paint | 3.0 seconds |
| Total blocking time | 70 milliseconds |
| Cumulative layout shift | 0.001 |

The initial measured performance score was 80. Responsive preloading, direct public preview requests, compression, improved card image sizes and a smaller Authentication import improved an earlier measurement to 95. The account-recovery rerun scored 86 while a production build was also running on the same machine. The product-import regression run scored 93. The storage and multiple-upload regression run scored 90 using backend-selected preview URLs. The licensing regression run scored 91. The product-editor and gallery regression run scored 94. The YouTube and animated-image regression run scored 92. The first motion regression measured 83 with 430 milliseconds of total blocking time. After removing synchronous startup geometry reads, the final motion regression measured 92 with 180 milliseconds of blocking time. The carousel correction measured 94 with 70 milliseconds of blocking time. Other local workload variation can also affect these measurements. The table reflects the latest saved report. Repeat the measurement through the deployed HTTPS endpoint before release.

The main production JavaScript chunk is approximately 222.94 kB, or 74.75 kB gzip. The Authentication chunk is about 98 kB, or 28.74 kB gzip. Routes are split. The optional model-viewer chunk is about 1.04 MB, or 297.42 kB gzip, and remains unloaded until explicitly requested. Vite reports its size warning. This warning is retained to keep that cost visible.

The full measurement is available as [Lighthouse JSON](../output/lighthouse-mobile.json) and [Lighthouse HTML](../output/lighthouse-mobile.html). Repeat the audit through the real HTTPS reverse proxy after launch. Larger artwork, catalog growth, network latency and hosting configuration can change these results.

## Known limitations and launch requirements

1. The original import created six drafts with Personal and Commercial license presets. The creator subsequently published Modular Tactical Backpack. Its configured Personal combination now displays $12.00. Review prices, license choices and product details for each remaining listing before publishing. This correction did not publish any additional products.
2. The supplied license agreement and contact email are configured. Terms, Privacy and Refund remain blank. Add the creator's reviewed content and support details before launch. No additional policy text was invented.
3. Deploy the coordinated Node release, Firestore rules, Storage rules and indexes with explicit approval. Confirm HTTPS, SITE_URL, restricted Admin credentials, firewalling and the Firebase authorized domain.
4. Verify real email verification/reset delivery, Storage CORS for optional models, administrator access and an end-to-end manual fulfillment on staging. Browser verification was performed in Chromium. Cross-browser and assistive-technology acceptance remain release checks.
5. Model previews support self-contained, uncompressed GLB/GLTF 2 with embedded resources. Export Draco, Meshopt and Basis-compressed previews without those extensions. Native video codec compatibility should be checked with the creator's actual uploads.
6. Fulfillment has no automatic download entitlement, payment processing or order-email notification service. The creator manages contact and delivery using the recorded request and customer-visible notes.
7. Seven moderate development advisories remain in glob/minimatch through Firebase CLI dependencies including exegesis and archiver. npm's proposed full fix downgrades the CLI across major versions. That downgrade was not applied. Runtime dependencies have a clean audit. Review upstream CLI updates as maintenance work.
8. Migration was tested with emulator records. Production data volume, IAM, backups and recovery windows require operator review. Backups store both original and archived snapshots in a document, so unusually large legacy documents may require an export-based migration approach to stay within Firestore document limits.
9. Establish live monitoring, retention, backups and orphaned-preview cleanup. The health endpoint reports process availability.

The bundled abstract studio artwork is an original procedural render. The image generation service was unavailable because of workspace permissions, so no generated output was used. [ARTWORK.md](ARTWORK.md) records the process and regeneration source. The artwork is brand illustration and does not imply a product for sale.

## Handoff files

- [README](../README.md) covers local setup, routes and studio operation.
- [DEPLOYMENT.md](DEPLOYMENT.md) covers VPS cutover and outstanding configuration.
- [SCHEMA.md](SCHEMA.md) describes records, money and access boundaries.
- [MIGRATION.md](MIGRATION.md) describes dry-run archival and guarded rollback.
- [CHANGELOG.md](../CHANGELOG.md) records the release.
