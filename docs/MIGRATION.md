# Legacy archival and rollback

The application never resets production. Authentication accounts and orders are preserved. Active digital queries require kind digital. Existing physical products, categories and cart-item subcollections are excluded before any archival script is applied.

## Preview

Use the correct root environment and confirm the configured project. The default migration reads products and categories, counts legacy candidates and reports a plan. It does not write documents.

~~~bash
npm run migrate -- --project YOUR_PROJECT_ID
~~~

## Apply after operator approval

Take a managed Firestore backup/export and retain the previous application release. Schedule the new rules, backend and indexes as one cutover. Use the following command only after reviewing the dry-run and receiving authorization for the live write.

~~~bash
npm run migrate -- --project YOUR_PROJECT_ID --apply
~~~

Each legacy product/category is archived in place with kind legacy and status archived. A transaction first stores its entire original document under _migrationBackups. Accounts, orders, carts and Storage objects are untouched. Digital records are skipped. Repeated runs skip documents already tagged digital-v2 and preserve the backup. There is no conversion from physical merchandise to digital products and no sample catalog publication. Create actual digital releases through the admin UI.

## Rollback

~~~bash
npm run migrate -- --project YOUR_PROJECT_ID --rollback
npm run migrate -- --project YOUR_PROJECT_ID --rollback --apply
~~~

Rollback restores the saved original only when the current document still carries the migration tag and its entire contents match the archived snapshot. Records changed since archival are skipped for manual review. The backup records remain with state rolledBack. A later intentional archival can run again. The script does not restore unrelated customer or order changes. Roll back application code and rules in a coordinated maintenance window if you need the old application. Never restore a full database export over newer orders without a separate recovery plan.

No live migration was run during the rebuild. Emulator verification covers apply, repeat and rollback behavior. Production IAM permissions, database size, export retention and change windows remain operational decisions.
