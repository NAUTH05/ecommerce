# Verification screenshots

Captured from the built application on December 29, 2026 in Asia/Saigon. Populated screens use isolated local emulator fixtures. Their listings, compatibility labels, customer accounts and order terms are verification data. The License Policy uses the supplied creator agreement. These browser tests created no production records. Empty-store views show the initial public experience.

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Empty landing page | [View](playwright/home-empty-desktop.png) | [View](playwright/home-empty-mobile.png) |
| Populated landing page | [View](playwright/home-desktop.png) | [View](playwright/home-mobile.png) |
| Catalog | [View](playwright/catalog-desktop.png) | [View](playwright/catalog-mobile.png) |
| Product and edition selection | [View](playwright/product-desktop.png) | [View](playwright/product-mobile.png) |
| Digital asset license agreement | [View](playwright/license-desktop.png) | [View](playwright/license-mobile.png) |
| Curated collections | [View](playwright/collections-desktop.png) | |
| Shopping bag | | [View](playwright/bag-mobile.png) |
| Order request | | [View](playwright/request-mobile.png) |
| Confirmation | | [View](playwright/confirmation-mobile.png) |
| Order history | | [View](playwright/orders-mobile.png) |
| Account profile | | [View](playwright/profile-mobile.png) |
| Studio dashboard | [View](playwright/admin-desktop.png) | [View](playwright/admin-mobile.png) |
| Product editor pricing | [View](playwright/product-editor-pricing-desktop.png) | |
| Product editor publication checklist | | [View](playwright/product-editor-review-mobile.png) |
| Product editor media ordering | [View](playwright/product-editor-media-desktop.png) | |
| YouTube links and GIF uploads in the Media editor | [View](playwright/admin-youtube-media-desktop.png) | [View](playwright/admin-youtube-media-mobile.png) |
| YouTube preview before loading | [View](playwright/product-youtube-desktop.png) | [View](playwright/product-youtube-mobile.png) |
| Multiple gallery uploads and retry | [View](playwright/admin-multi-upload.png) | |
| Subtle product hover feedback and mobile menu | [View](playwright/motion-feedback-desktop.png) | [View](playwright/motion-menu-mobile.png) |
| Reduced-motion catalog layout | [View](playwright/motion-reduced-desktop.png) | [View](playwright/motion-reduced-mobile.png) |

Desktop captures use a 1440-pixel viewport. Mobile captures use 375 pixels. Automated overflow checks also cover 768 and 1024 pixels. Full-page captures disable animations for a stable view.

Motion screenshots show static states from emulator fixtures. Separate browser assertions verify animation events, one-time entrances, durations, reduced-motion handling and touch behavior. Still images do not establish frame-rate smoothness on physical devices.

YouTube screenshots show a local fixture link and the store's click-to-load placeholder. Playback tests replace the remote iframe response with a local test document. No YouTube video, artwork or soundtrack was downloaded. GIFs in the media tests are locally generated animation fixtures.

## Public price verification

[Modular Tactical Backpack at $12.00](playwright/backpack-live-price.png) was captured from the public HTTPS storefront after the creator-requested price correction. It shows the existing deployed frontend and real product data. The editor screenshots above show the updated local build. The public capture was read-only and created no accounts or orders.
