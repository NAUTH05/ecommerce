# Firestore schema and trust boundaries

The HTTP backend uses the Admin SDK. Customers authenticate with Firebase ID tokens, which are verified for expiration, revocation and disabled accounts. The existing users/{uid}.role field controls administrative access. Only trusted server operations can change roles. All browser database writes are denied by rules. Public catalog responses project an allowlisted schema and exclude drafts and archived records.

## Main collections

| Collection | Content |
| --- | --- |
| users/{uid} | uid, email, fullName, discord, customer/admin role, timestamps. Legacy fields are preserved where already present. |
| products/{id} | kind digital, title, unique slug, descriptions, categoryId, tags, thumbnail, mediaGallery, status, available, featured, currency, derived basePrice, editions, licenses, version, platforms, software, compatibility, fileFormats, specifications, installationGuide, changelog, relatedIds, revision, timestamps. |
| categories/{id} | kind digital, name, icon, artwork, display position, revision and timestamps. |
| collections/{id} | kind digital, name, cover, description, ordered productIds, featured, revision and timestamps. collectionIds on public products are derived from these records. |
| storeSettings/public | kind digital, name, currency, logo, heroId, heroCopy, featuredIds, collectionIds, social links, contactEmail, support, about, FAQ, policy content, revision and timestamps. |
| carts/{uid} | items array with productId, editionId and licenseId, updatedAt. Maximum 20 distinct selections. Old items subcollections remain separate. |
| orders/{reference} | kind digital, userId, customerName, verified account email, discord, notes, trusted item snapshots, integer total, currency, status, customerNote, termsRevision, agreedAt, timestamps. |
| orderNotes/{reference} | Internal admin note and timestamp. Never returned to customer endpoints. |
| policyVersions/{revision} | Immutable policy snapshot and timestamp recorded whenever settings are saved. |
| orderRequests/{digest} | Per-user retry key digest, request digest and resulting order reference. Server-only. |
| orderLimits/{uid} | Rolling timestamps for five accepted requests per ten minutes. Server-only. |
| _migrationBackups/{key} | Original legacy document, migration state and guarded rollback metadata. Server-only. |

## Products and money

Each edition has a stable id, name, integer price, available flag, compatibility, included file labels and allowed licenseIds. Each license has an id, name, integer extraPrice and restrictions. The final selection price is edition.price plus license.extraPrice. basePrice is computed on the server from available edition/license combinations, falling back to configured combinations for an unavailable listing.

Licenses also carry tier, which is custom, personal or commercial, and pricingConfigured. Existing licenses without these fields default to custom with pricing configured. New presets have pricingConfigured false and a zero storage placeholder. They remain unavailable for ordering until the creator explicitly enters a price, including zero. Empty price fields remain unset across saves. Prices, catalog free/paid filters, structured offers, cart validation and trusted snapshots distinguish an unset price from an explicitly configured zero.

Store settings include licenseAgreement with version, ISO effectiveDate and licensor. The complete agreement text stays in policies.license. policyVersions records preserve both policy text and this metadata for each settings revision. New orders also store acceptedPolicies with the exact terms, license text and metadata read in the order transaction. Older orders are preserved without retroactive changes.

Amounts use integer minor units. The shared Intl currency metadata handles zero-decimal currencies such as JPY and VND. Currency is constrained to the supported selector list. An order cannot mix currencies. Distinct editions and licenses of the same product have separate bag identities. Each digital selection appears once. There are no quantities or inventory operations.

The five-step product editor accepts major currency amounts and converts decimal strings to integer minor units without floating-point rounding. A USD input of 12 becomes 1200 in Firestore. Existing stored amounts retain their value when opened in the new editor. No surcharge explicitly stores extraPrice 0 with pricingConfigured true. An empty license surcharge remains unconfigured. Gallery reordering updates only mediaGallery order and preserves the selected thumbnail.

A published asset needs a category, summary, description, at least one edition with an allowed license and a gallery image selected as the thumbnail. Uploaded media paths refer to managed uploads. A mediaGallery entry has type image, video, model or youtube. YouTube entries store a normalized HTTPS watch URL after validating an allowlisted hostname, path and 11-character video ID. The viewer constructs its iframe URL on www.youtube-nocookie.com from that ID. Arbitrary URLs and embed HTML are rejected. YouTube entries share the 24-item gallery limit, can be reordered and cannot be used as image thumbnails. Descriptions and notes are plain text escaped by React, with line breaks preserved. HTML input never becomes executable markup.

Publishing or updating a published product also requires each edition to have a configured allowed license. This check runs in the trusted save service. Catalog reads continue to accept older published products with unconfigured prices so that administrators can repair them. An unused unconfigured license does not block publication. The order endpoint continues to reject any unconfigured selection.

## Order transaction

A verified account submits current product revisions and expected selection prices for explicit change detection. Node rereads every product, edition and license, validates availability and currency, and creates immutable item snapshots from Firestore. Totals supplied by the browser are never used. A changed listing or settings revision returns HTTP 409 for the customer to review.

The same transaction checks persistent rate limits and the retry key, writes the order and clears only submitted selections from the bag. A successful retry returns the original reference even if products later change. Reusing a key with different content returns HTTP 409. UUID-based references have an N- prefix and 20 hexadecimal characters. Status transitions follow Pending → Confirmed → Processing → Fulfilled. Active requests can be cancelled. Terminal states cannot be reopened through this UI.

Customers can read only their own digital orders. Legacy orders remain untouched and outside new catalog, history and dashboard queries. Admin order lists omit internal notes and customer full detail until a detail view is requested. Order notes are separate documents so direct SDK reads cannot disclose them.

## Storage

Only trusted admin uploads can create preview files. Images are decoded, resized and reencoded as WebP at up to 640, 1280 and 2240 pixels. SVG uploads are excluded. Videos are checked for MP4/WebM signatures. Model previews accept self-contained GLB/GLTF 2 files with embedded resources. Draco, Meshopt and Basis decoder-dependent compression is rejected. The viewer initializes only after a user explicitly loads it. Public media paths use UUID file names and immutable caching. Images use the same-origin /media/ endpoint, which serves local previews or redirects to configured public Storage. File formats listed in product editions describe deliverables. They are never private download URLs.

GIF uploads and animated WebP inputs retain their animation frames, delays and loop count in each responsive WebP output. Processing reads all frames within the 40-million input-pixel limit and 50 MB request limit. All image variants are encoded successfully before storage writes begin. Invalid image input returns a safe HTTP 400 response. The processed images use the existing .webp namespace, so GIF support introduces no new public file extension or Storage rule.

YouTube videos are external embeds and are never downloaded or proxied by the store. A player iframe is created only after the viewer requests it and is removed when another preview is selected. Its URL uses the fixed privacy-enhanced embed origin, a descriptive title, fullscreen support and strict-origin-when-cross-origin referrer policy. CSP adds only https://www.youtube-nocookie.com to frame-src. No general iframe source, remote image source or third-party script permission is added.
