# Changelog

## Unreleased

- Fixed instant horizontal-showcase jumps with frame-based eased scrolling, one-card arrow steps and continuous mouse dragging followed by animated alignment. Rapid navigation replaces the current destination safely. Added directional product-image transitions and thumbnail scrolling. Native touch swiping and reduced-motion preferences remain supported.
- Added restrained one-time homepage section entrances, short page and menu fades, subtle desktop card and button feedback, and editor-tab, FAQ and image-dialog entrances. The hero stays immediate, touch controls avoid hover movement, reduced-motion preferences disable decorative movement and content remains visible without IntersectionObserver. No animation dependency was added.
- Added validated YouTube watch, share and Shorts links to product galleries, with drag ordering, click-to-load players, a Watch on YouTube fallback and a narrowly scoped frame policy. Added direct GIF uploads and preserved animation timing and loops in all responsive WebP variants.
- Split product setup into five accessible tabs with Next/Back controls, retained form state and a review checklist. Added direct currency inputs, explicit No surcharge actions and calculated edition/license customer prices. The API prevents publishing editions without a configured allowed license while retaining read access to older published listings.
- Added product gallery arrows, keyboard and image-drag navigation, hidden thumbnail scrollbars, counters and expanded-image navigation. Admin previews support file drops, drag reordering and move buttons while preserving the cover selection.
- Integrated the creator-supplied digital asset license v1.0 with the confirmed licensor and December 30, 2026 effective date. Policy pages render escaped headings, lists and safe links.
- Added Personal and Commercial license presets with explicit price configuration and separate Studio license inquiries. Unset prices remain unavailable for ordering.
- Saved accepted policy text and license version in new order requests, preserving the accepted agreement through later settings changes.
- Added explicit, transactional licensing setup with backups, draft-only product changes and idempotency checks. Existing prices, editions, media, publication status and unrelated policies are preserved.

- Added multiple public-preview selection with sequential uploads, progress, per-file failures and retrying failed files. Product saves wait for uploads, and the existing 24-preview and 50 MB limits are shown in the editor.
- Fixed image display and preload URLs to respect the server's preview-storage setting. Missing Firebase buckets, Storage permissions and local disk failures now produce actionable administrator upload errors.
- Documented the VPS local-storage setup and the separate transfer of existing preview files.
- Added creator-supplied product drafts through a create-only importer with source-file provenance and reusable preview uploads. Pricing and licenses remain unset until configured by the creator.
- Added filesystem preview storage for local and VPS use, plus tests for image processing, responsive variants and restricted file access. Unconfigured prices display as Pricing not set.
- Replaced generic authentication failures with specific registration, password-policy, configuration and rate-limit messages. Added browser coverage for registration, duplicate-email feedback and reset-email delivery in isolated emulators.
- Fixed local startup HTTP 503 and Firestore error 9 caused by undeployed composite indexes. Catalog and order lists retain database filters and sort complete results in Node.
- Added regression coverage for loading without composite indexes and safe, actionable missing-index diagnostics.

## 2.0.0 — 2026-12-28

- Replaced the physical retail storefront with the NAUTH digital studio identity and responsive landing page.
- Added a dynamic horizontal showcase, searchable catalog, curated collections and edition/license product pages.
- Added guest bags, authentication, verified-email requests, trusted snapshots, idempotency and persistent order rate limits.
- Replaced shipping workflow with Pending, Confirmed, Processing, Fulfilled and Cancelled requests.
- Added complete studio management, media uploads, draft previews, policy settings and separate internal fulfillment notes.
- Introduced the trusted Node service, production PM2 serving, crawler metadata, sitemap, strict Firestore/Storage rules and responsive preview images.
- Removed sample catalog fallbacks and destructive seed/reset commands. Preserved accounts and legacy orders.
- Added dry-run archival, guarded rollback, critical unit/integration tests and screenshot evidence.
