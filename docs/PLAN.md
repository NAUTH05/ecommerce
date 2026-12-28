# Audit and implementation plan

The original React Router app has one storefront module and a nested admin flow. Authentication uses Firebase email/password and a users document for roles. Cart rows use product IDs, price floats and quantities. The client writes order totals, decrements stock and deletes cart rows in a transaction. Existing rules allow customer order creation and product updates. Static samples mask missing records. Storage is unused. PM2 runs the Vite preview server. The reset command supplies its own confirmation.

1. Retain the React entry, provider structure, route conventions, error boundary, root environment validation, Admin SDK setup and role source. Replace sample fallbacks, quantity checkout, reset and preview serving.
2. Put catalog validation, authentication, ownership, transactions, preview uploads, metadata and fulfillment behind a same-origin Node service. Keep private files out of the storefront. Isolate legacy records and plan reversible archival.
3. Split storefront, product viewer, account and management routes. Use managed artwork for products and original brand imagery for an empty studio.
4. Prove the order and access boundaries locally, exercise the deployed build shape at multiple widths, capture screenshots and document cutover gates. Never run a live migration or deploy during this work.
