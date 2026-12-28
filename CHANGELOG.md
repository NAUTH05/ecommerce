# Changelog

## Unreleased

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
