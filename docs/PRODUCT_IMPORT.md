# Creator product import

Six creator-supplied products were added to the configured ecommerce-121c8 Firestore project following the request to add all products as drafts. None were published. Ordering is disabled, editions and licenses are empty, and prices are unconfigured. Each draft inherits the store's existing USD currency setting, which remains editable.

## Saved listings

| Product | Category | Gallery previews | Product ID |
| --- | --- | --- | --- |
| Modular Tactical Backpack | Avatar Accessories | 6 images | modular-tactical-backpack |
| Modular Tactical Battle Belt | Avatar Accessories | 5 images | modular-tactical-battle-belt |
| Modular Tactical Combat Boots | Avatar Accessories | 5 images | modular-tactical-combat-boots |
| Modular Tactical Carrier | Avatar Accessories | 4 images | modular-tactical-carrier |
| VESPER — Cyber Wings | Wings & Wearables | 5 images and 1 video | vesper-cyber-wings |
| VESPER V2 — ASCENSION | Wings & Wearables | 6 images and 1 video | vesper-v2-ascension |

The import creates two digital categories. Existing legacy category records are preserved under their original IDs. Repeated VESPER archives and working copies were treated as one product family. The belt uses its repaired V2 files and matching preview evidence. Boots use the Production package and retain its pending final visual acceptance warning.

Descriptions, configuration names, setup guidance, formats and specifications come from the supplied documentation. The carrier had no preview package, so four renders and configuration counts were produced in a background Blender process with source-file auto-execution disabled. The original Blender file was never saved or changed. No Unity, VRChat or other engine certification was added.

## Manage the drafts

Sign in with the existing administrator account and open /admin/products. Select a listing to edit it. The edit route is /admin/products/PRODUCT_ID/edit using an ID from the table.

1. Review the description, gallery and documented limitations.
2. Choose the intended currency.
3. Add the actual license terms and editions with their prices. Assign an allowed license to each edition.
4. Set edition availability and Available for ordering when appropriate.
5. Change publication status to Published and save when the listing is ready.

Storewide contact and commercial policies also need to be completed before order requests can be accepted. Original model files and archives remain in the supplied D-drive folders for manual delivery. Only preview images and videos were copied into the application. No account, role, order or policy was changed.

## Preview storage

The Firebase project currently has no Storage bucket. The local .env now selects MEDIA_STORAGE=local and MEDIA_DIRECTORY=./data/previews. Existing Firebase settings and credentials were preserved. The development backend was restarted to activate this setting.

There are 33 gallery previews, comprising 31 images and two videos. Image processing generated three responsive WebP files per image, giving 95 files totaling approximately 12.2 MB in data/previews. This public-preview directory is ignored by Git and excluded from dist. Back it up and copy it, with filenames intact, to the configured persistent preview directory during VPS deployment. Keep deliverable models elsewhere. See DEPLOYMENT.md for both preview backends and switching requirements.

## Verification and repeat imports

- All six Firestore records were read back with draft status, disabled ordering, no editions, no licenses and a valid thumbnail.
- All 95 preview URLs returned HTTP 200 through the running local server. Both videos support HTTP byte-range requests.
- The public catalog excludes all six drafts. The admin catalog requires authentication. Arbitrary private filenames are rejected by the media route.
- A repeated apply preserved every product revision, updated timestamp and preview file count. The importer never overwrites an existing listing.
- All 16 unit tests and 16 emulator integration groups passed. The production build and formatting check passed. Integration tests explicitly select emulator-backed Firebase media storage and leave the real preview directory alone.

The import manifest, source-document and deliverable references, saved record summary and checks are recorded under output/product-import. The machine-specific catalog.json, media-cache.json, import-result.json and verification.json stay local and are excluded from Git. Product records remain in Firestore, and the preview directory requires a separate deployment copy. These local source paths are absent from the Firestore product records. The script supports a dry run and an explicit create-only apply from the repository root.

~~~powershell
node scripts/importLocalProducts.js --manifest output/product-import/catalog.json
node scripts/importLocalProducts.js --manifest output/product-import/catalog.json --apply
~~~

The manifest describes this specific import. Existing products should be edited through the admin interface. No deployment, product publication, asset delivery or commercial license approval was performed.
