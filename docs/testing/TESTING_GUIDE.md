# Development verification

Run npm test for order, identity, permission and metadata unit checks. Run npm run test:integration with Java 25+ for the Firebase emulators, built application, HTTP checks, security rules and Playwright browser flows.

The Firestore emulator does not enforce composite-index requirements. The unit suite includes a database double that rejects ordered queries. It verifies empty and populated catalog loading, publication and legacy isolation, category ordering, related-product filtering and customer/admin order lists using automatic indexes alone. A missing-index error also has a regression test for useful diagnostics without private SDK details. These checks supplement emulator coverage.

The runner exclusively uses demo-nauth on loopback ports 8182, 9192 and 9292. It overrides all client Firebase variables and writes its build into tests/.dist. Do not set emulator flags in production. A runtime guard rejects partial emulator configurations or any emulator use with a real project. Fixtures are defined only in tests/run.js and disappear when the emulators exit.

Review desktop and mobile screenshots in output/playwright. Populated screenshots use explicit local fixtures and make no claims about actual inventory or supported software. home-empty screenshots show the honest initial storefront.

The runner also writes output/lighthouse-mobile.json using default mobile Lighthouse settings. It uses CHROME_PATH when supplied, the standard Windows Chrome installation when available, or the installed Playwright Chromium. Use a recent compatible Chrome version for Lighthouse. The verification here used system Chrome 159. Lighthouse could not complete with the older bundled Chromium 147. Scores are local measurements and should be repeated against staging and the public HTTPS deployment.

Critical checks include current prices and editions, duplicate retries, changed payload reuse, rate limits, verified email, cross-account reads, blocked direct writes, private file denial, internal note isolation, status transitions, crawler metadata, URL filters, the horizontal showcase, guest bag merging, sign-in, manual request confirmation and admin editing.

Account checks create a new customer through the browser, confirm its persisted customer role, reject a second registration with the same email using an actionable message and confirm both verification and password-reset emails through the local Auth emulator. They also remove only that fixture's Firestore profile, verify that its Authentication account remains, sign in again and recreate the customer profile through the profile editor. No account creation or email sending occurs against the live Firebase project during these tests.

Media unit checks cover local image processing and restricted serving, sequential batches, oversized files, retained successes, stopped queues and safe Storage diagnostics. Browser checks select several files in one picker action, inject a single-file failure, retry only that file and confirm the gallery images load through /media/. They also reject an excessive selection before any upload, inject a missing-bucket 503, confirm the remaining queue stops and retry the unuploaded files. Saving persists the completed gallery. The integration server explicitly uses emulator Firebase storage and never writes to the real data/previews directory.

For staging acceptance, use real authorized artwork and your own verified staging accounts. Check keyboard navigation, reduced motion, image expansion, video controls, an optional self-contained 3D preview, verification/reset email delivery, policy review and actual manual fulfillment. Keep all test fixture material and credentials outside the production project.
