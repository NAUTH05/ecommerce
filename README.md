# NAUTH Digital Store

A single-creator digital asset storefront built with React, Vite, React Router, Firebase Authentication, Firestore, Storage and a trusted Express service. Product previews are public. Orders are requests reviewed and fulfilled manually by the creator. The website collects no online payment.

## Run locally

Use Node.js 24 LTS. Keep your existing root .env and Firebase client settings. For a new installation, copy .env.example and fill it in. Keep the Admin SDK key outside served directories. The backend validates that the key and client configuration use the same project.

~~~powershell
npm ci
npm run env:check:admin
npm run dev
~~~

Open the address on port 7000. The Node development server integrates Vite middleware with the same API as production. For a built application, run npm run build and npm start. Production runs require SITE_URL with the public HTTPS origin.

The root .env stays ignored. VITE_ settings are embedded at build time. Server settings are loaded at runtime. Never put a credential in a VITE_ variable. The frontend imports only Firebase Authentication. Firestore, price validation and administrative mutations run through Node.

### Local startup troubleshooting

A 503 response with `Store operation failed Error 9` previously occurred when the catalog's ordered Firestore queries required composite indexes that had not been deployed. Catalog and order lists now use equality filters and sort their complete results in Node. Published status, digital-product isolation and customer ownership remain database query filters. These lists work with the default automatic indexes and require no composite-index deployment for local startup.

After updating backend files, restart npm run dev. If a later query requires an index, the API returns the safe diagnostic code FIRESTORE_INDEX_REQUIRED and the server logs an actionable explanation. Production deployment remains an explicit operator action. Startup does not deploy indexes, alter rules or seed data.

Registration and password reset show specific authentication failures. An existing-email message means you should sign in or recover that account through /reset. Password, request-limit and Firebase configuration failures have separate explanations. An HTTP 400 in the browser console alone does not identify the cause. Read the form's message. The Firebase project's email/password provider must be enabled.

Firebase Authentication accounts are separate from Firestore users documents. Removing the users collection does not remove sign-in accounts or free their email addresses for registration. Inspect those accounts under Firebase Console → Authentication → Users. Recover your existing account through /reset if needed, sign in, then save /profile to recreate its missing profile document. A recreated profile has the customer role. To restore administrative access, use the trusted firebase:admin command in the studio workflow below. Profile editing never grants an admin role.

## Studio workflow

1. Register through the storefront, verify the email, and promote your existing account with npm run firebase:admin -- --email your-address. This trusted command preserves the existing Firestore role convention.
2. Open /admin/settings and publish your contact email, support information and reviewed commercial policies. Configure real social links there. No accounts or URLs are invented.
3. Create managed categories and collections. Category suggestions do not write data until saved.
4. Open the product editor and work through Details, Media, Pricing & licenses, Specifications, then Review & publish. Next, Back and the tabs preserve your input. Enter prices in the selected currency, such as 12 for USD 12.00. Choose No surcharge or enter a license surcharge, select allowed licenses for each edition and check the calculated customer prices. Preview the listing, resolve the publication checklist and save. Drafts can retain unconfigured license prices.
5. Review requests in /admin/orders. Confirm, process and fulfill each order. Keep private administration notes in the internal field. Customer-visible notes appear in order details.

The featured hero, product order, collections, FAQ, brand name and logo are configurable. An empty database displays an honest empty studio. Original abstract brand artwork is bundled with the application. It does not represent a product for sale.

### Digital asset licensing

The creator-supplied [license agreement](docs/LICENSE_AGREEMENT.md) is version 1.0, effective December 30, 2026, with Nguyễn Đoàn Gia Thuận as licensor. The License Policy page formats its headings, lists and links while keeping raw HTML escaped. The agreement text remains editable in Studio settings. The supplied-agreement button loads the text and metadata into the form before saving. This integration preserves the supplied terms and does not assess their legal enforceability.

Product editors offer Personal and Commercial presets. Their surcharges remain blank until explicitly configured. Choose No surcharge for a license included in the edition price, or enter an extra charge in the displayed currency. Enable the chosen licenses for each edition and set that edition's price separately. USD 12.00 is stored as 1200 minor units. The final customer price is the edition price plus the selected license surcharge. Studio licensing is offered through contact and a separate written agreement. Presets do not create a Studio checkout option. Unconfigured licenses are excluded from orderable selections and rejected by the server. Publishing requires each edition to have at least one configured allowed license. Existing unpriced published listings remain readable so administrators can correct them.

The Media tab accepts multiple-file selection and file drops, with upload progress and retrying failed files. Drag preview cards to reorder them or use their move buttons. Reordering preserves the chosen cover. Removing the cover selects the first remaining image. Public galleries have previous/next controls, thumbnail buttons and a position counter. Arrow keys and horizontal image drags navigate previews. Expanded images have their own previous/next controls and zoom. Swiping images preserves vertical page scrolling, and video controls and 3D orbit interactions keep their native behavior.

Interface motion is intentionally brief. Homepage sections enter once when first scrolled into view, while the hero and initial viewport stay immediate. Pages, menus, editor tabs, FAQ answers and image dialogs use short fades. Fine-pointer devices get a small card-image zoom and button feedback. The interface respects the device's reduced-motion preference, including changes made while the page is open. Content stays visible if IntersectionObserver is unavailable. Motion uses CSS and one shared homepage observer, with no additional dependency or continuous decorative animation.

To add a YouTube preview, paste a video URL into YouTube video URL in the Media tab, choose Add YouTube preview, arrange it with the other previews and save. Watch, youtu.be share, Shorts, live-video and embed URLs are normalized to a video link. Pasting iframe HTML is unsupported. The product page connects to the YouTube player only after the viewer chooses Load YouTube preview. A Watch on YouTube link remains available. Use a video whose owner permits embedding. YouTube previews count toward the 24-item gallery limit and cannot be selected as the image cover. No YouTube API key is required by this implementation.

Upload or drop GIF files through the same file picker as other public previews. JPEG, PNG, WebP, AVIF, GIF, MP4, WebM and self-contained GLB/GLTF are accepted. GIFs are decoded and optimized into animated WebP at the existing responsive sizes, preserving frame delays and loop counts. The original GIF is not retained as a deliverable. The existing 50 MB upload and 40-million decoded-pixel limits apply, including all animation frames. Resize or shorten animations that exceed processing limits. Existing GIFs uploaded before this change must be uploaded again if their earlier preview was flattened.

New order requests retain the accepted terms, full license agreement and version metadata. Customers and administrators can expand the accepted text in order details. Subsequent policy edits leave those snapshots intact. Existing orders remain unchanged.

For an explicit installation into a configured Firebase project, the trusted setup command supports a read-only preview and an apply operation. Replace the project ID with the intended configured project. The command changes the license policy and adds missing presets only to the six named creator drafts. It preserves existing prices, editions, artwork, publication state and other policies. It creates a local backup under ignored output/license-setup before applying all changes in one transaction. Running it again preserves an already configured store.

~~~powershell
npm run license:setup -- --project your-project-id
npm run license:setup -- --project your-project-id --apply
~~~

Startup and build never run this setup automatically. Deploy and restart the updated server and frontend to use the pricing state and version metadata consistently.

## Routes

| Route | Purpose |
| --- | --- |
| / | Landing page and featured horizontal showcase |
| /products | Shareable search and catalog filters |
| /products/:slug | Media gallery, edition and license selection |
| /collections and /collections/:id | Curated groups |
| /about and /support | Creator and contact information |
| /policies/:policy | Configurable terms, privacy, license and refund content |
| /cart | Guest or signed-in edition-aware bag |
| /checkout | Authenticated order request |
| /orders and /orders/:id | Owned requests and fulfillment notes |
| /login, /register, /reset, /profile | Authentication and account management |
| /admin | Protected studio management |

## Verification

~~~powershell
npm test
$env:JAVA_HOME='C:/Program Files/Java/jdk-26.0.1'
$env:PATH="$env:JAVA_HOME/bin;$env:PATH"
npm run test:integration
npm run build
~~~

The integration runner requires Java 25 or later for the pinned Firebase CLI major and local Chromium installed for Playwright. Use npx playwright install chromium if needed. It creates only the demo-nauth emulator project, overrides every Firebase client setting and refuses a missing or unexpected emulator. Its build goes to ignored tests/.dist. It does not read a real project's product data or mutate production. Fixture accounts and products exist only in local emulators. Screenshots are written to output/playwright and the check list to output/verification.json.

The suite verifies HTTP order validation, idempotency, rate limiting, permissions, database and Storage rules, public metadata, catalog filtering, carousel controls, guest bags, sign-in, order submission and admin editing. It also checks image zoom, explicitly loaded 3D previews and responsive layouts, then writes mobile Lighthouse reports to output/lighthouse-mobile.json and output/lighthouse-mobile.html. Unit tests cover calculation, selection identity, ownership, transitions, escaped metadata and catalog/order reads without composite indexes. See docs/testing/TESTING_GUIDE.md.

## Operations

- [Deployment](docs/DEPLOYMENT.md) covers Linux, PM2, Nginx, HTTPS and Firebase rules.
- [Schema](docs/SCHEMA.md) describes records, trust boundaries and money.
- [Migration](docs/MIGRATION.md) covers dry-run archival and guarded rollback.
- [Implementation report](docs/IMPLEMENTATION_REPORT.md) records verification and remaining launch requirements.
- [Changelog](CHANGELOG.md) summarizes the rebuild.

Existing accounts and historical orders are preserved. New orders are marked kind digital. Legacy physical data is excluded from active storefront queries. The old seed and reset scripts have been removed. No migration or Firebase deployment runs during startup or build.
