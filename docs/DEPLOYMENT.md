# Linux deployment

## Prepare the release

Use Node.js 24 LTS on the VPS. Preserve the existing root .env and the PM2 application name ecommerce. Put the Admin key outside dist and public, with permissions restricted to the service user. Enable Firebase email/password authentication, add the production hostname to authorized domains, and configure verification/reset email templates. Enable Firestore for the same Firebase project. Public preview storage can use Firebase Storage or a persistent local directory as described below.

Set HOST=127.0.0.1, PORT=7000 and SITE_URL=https://your-real-host in .env. Keep all existing VITE_FIREBASE_ values. FIREBASE_ADMIN_CREDENTIALS accepts an absolute path or a repository-relative path. Use a dedicated service account with only the permissions needed for Firestore, Storage and Auth verification. Do not run the web process as root.

~~~bash
npm ci
npm run env:check:admin
npm test
npm run build
pm2 start ecosystem.config.cjs --env production
pm2 save
~~~

PM2 runs server/index.js directly. It serves dist, the same-origin API and crawler metadata. Vite preview is no longer the production server. Run one process as configured. Transactional per-user order rate limits survive restarts. The additional per-IP HTTP limiter is process-local.

Deploy the frontend build and Node server together for YouTube preview support. The server schema recognizes youtube gallery entries and its CSP allows https://www.youtube-nocookie.com in frame-src. If the reverse proxy sets an additional Content-Security-Policy header, its frame-src must also permit that exact origin. Keep the remaining policy restrictions. GIF previews use the existing WebP storage paths and need no additional Storage rule or API key. Verify an authorized video permits embedding on the deployed HTTPS domain.

## Firebase configuration

Review the rule changes against your project before the cutover. All browser writes now pass through Node. Deploy rules and review the index manifest in a maintenance window coordinated with the new server release. The catalog and order-list queries use equality filters with automatic indexes, then sort in Node. They do not depend on the composite indexes retained in firestore.indexes.json for compatibility. Any future ordered queries that use those indexes must wait until the indexes finish building.

~~~bash
npx firebase deploy --only firestore:rules,firestore:indexes,storage --project YOUR_PROJECT_ID
~~~

This command is documented for the operator and has not been executed by the rebuild. firebase.json intentionally omits SPA hosting because the Node server provides crawler metadata and trusted operations. Serving dist on a static-only host omits these features.

Deploy Storage CORS for the exact storefront origin when using the optional 3D viewer. Substitute your own origin in the example below and apply it with the Google Cloud CLI. Image requests use ordinary image elements. Never allow browser uploads to private asset paths.

~~~json
[{"origin":["https://your-real-host"],"method":["GET","HEAD"],"responseHeader":["Content-Type","Range"],"maxAgeSeconds":3600}]
~~~

Public previews are uploaded through authenticated admin endpoints. Original deliverable asset files stay outside the preview namespace. Download delivery is manual. An order submission grants no file access.

### Preview storage

The default MEDIA_STORAGE=firebase writes to the configured bucket under previews/. Enable the bucket and confirm its billing requirements, rules and CORS before using this mode. Storage rules deny every private read and write.

MEDIA_STORAGE=local writes processed images and approved preview videos/models to MEDIA_DIRECTORY. The default directory is data/previews relative to the repository root. An absolute persistent path is supported for VPS releases. Only validated UUID media names are served through /media/. Arbitrary paths, original model files and environment files are inaccessible through this route. This directory must contain public previews only.

The current local creator-product import uses MEDIA_STORAGE=local because the Firebase project has no bucket. Preserve and back up data/previews. These files are ignored by Git and are absent from dist. Copy them to the VPS preview directory with their filenames intact when deploying the product catalog. The process user needs read/write access. Keep private deliverables in a separate location.

Changing storage modes requires copying existing preview files and responsive variants to the new backend while preserving filenames. The application uses one configured preview backend at a time. Restart the Node service after changing either media setting.

### Recover a preview upload returning HTTP 503

The current creator project has no Firebase Storage bucket. A bucket name in VITE_FIREBASE_STORAGE_BUCKET does not create a bucket. With MEDIA_STORAGE=firebase, uploads require that bucket to exist and the server service account to have access. Do not loosen browser Storage rules to repair a server upload.

For the VPS installation using local previews, set these entries in its existing root .env. Preserve all Firebase client settings and the Admin credential path.

~~~dotenv
MEDIA_STORAGE=local
MEDIA_DIRECTORY=./data/previews
~~~

Run these commands as the same unprivileged user that owns the PM2 ecommerce process, from the application directory. A new directory enables future uploads. Existing catalog previews require the separate file transfer described below.

~~~bash
mkdir -p data/previews
test -w data/previews && echo 'Preview directory is writable'
npm ci
npm run build
pm2 restart ecosystem.config.cjs --env production --update-env
pm2 save
~~~

If a writable-directory check fails, correct ownership or permissions for the service user before retrying. Keep the directory persistent across release changes. The latest frontend also fixes image and preload requests to use /media/ so the Node service selects the configured backend. A frontend build is required when deploying this fix. Later MEDIA_STORAGE or MEDIA_DIRECTORY changes require a backend restart.

The imported previews are excluded from Git. Copy the local data/previews contents into this VPS directory, keeping every UUID filename and responsive variant unchanged. Do not copy model deliverables or the service-account JSON into this directory.

A local-only transfer archive is available at output/product-import/public-previews.zip in the creator workspace. It contains the 95 existing preview files at the archive root. Upload it separately, then extract it into data/previews. The archive remains excluded from Git.

~~~bash
unzip -n public-previews.zip -d data/previews
~~~

After restarting, open Studio admin, edit an asset and choose Upload public previews. The gallery accepts multiple selections and uploads one file at a time. Its existing limits are 24 previews per product and 50 MB per file. Successful uploads remain in the editor when another file fails. Retry failed uploads resends only failed or unattempted files. Save asset stores the completed gallery after uploads finish. Logo and cover fields accept one image.

If uploads still fail, inspect the authenticated /api/admin/media response and the service logs locally. The new errors distinguish missing buckets, Storage access and local disk problems. Avoid posting complete .env files, credentials or unfiltered logs.

~~~bash
pm2 logs ecommerce --lines 50 --nostream
~~~

## Reverse proxy and TLS

Use an Nginx server with a valid TLS certificate. Replace the hostname and certificate paths with your configuration. Redirect HTTP to HTTPS in your certificate setup.

~~~nginx
server {
    listen 443 ssl;
    server_name your-real-host;
    ssl_certificate /etc/letsencrypt/live/your-real-host/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-real-host/privkey.pem;
    client_max_body_size 51m;
    location / {
        proxy_pass http://127.0.0.1:7000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_read_timeout 90s;
        gzip on;
        gzip_types text/css application/javascript application/json image/svg+xml;
    }
}
~~~

The Node listener binds to loopback by default. Firewall port 7000 from the internet. Express trusts only a loopback proxy and uses the fixed SITE_URL for metadata. Requests to application routes return index HTML with catalog metadata. Missing routes return HTTP 404. Hashed assets receive one-year immutable caching. HTML and private API responses use no-store. Public previews receive long-lived immutable storage headers. The content security policy restricts scripts and connections to the application and required Firebase services.

## Release updates

~~~bash
npm ci
npm run build
pm2 restart ecosystem.config.cjs --env production --update-env
pm2 save
curl --fail https://your-real-host/healthz
~~~

Keep the previous release directory and build for application rollback. Rebuild whenever VITE_ settings change. Preserve root environment configuration and credential files across code updates. Never include emulator variables in the VPS environment.

## Launch requirements

- Back up Firestore, Storage and the previous release using your normal operational process.
- Review the migration dry-run. Apply only with explicit operator approval as described in MIGRATION.md.
- Publish actual assets with accurate compatibility, licensed artwork and complete editions.
- Supply the real contact email, optional social URLs, brand copy and reviewed terms, privacy, license and refund policies. Unfinished policies are visible as unfinished. Terms and a license policy are required to accept requests.
- Confirm Firebase Auth authorized domains, verification and reset emails, IAM, Storage CORS, deployed rules and active indexes.
- Verify an order with a real verified account on staging, inspect it as admin and confirm manual contact and delivery procedures.
- Check crawler HTML with curl, sitemap URLs, HTTPS, cache headers, logs and a production Lighthouse run through the real reverse proxy.
- Establish monitoring, backups and a retention/deletion process for customer data, idempotency records, policy versions and orphaned preview media. /healthz reports process availability. It does not assert Firebase availability.

Build and startup do not deploy Firebase resources, publish policies or mutate customer records. Explicit administrative operations and trusted setup commands update the configured project when invoked. The creator-authorized licensing installation is documented in IMPLEMENTATION_REPORT.md. Its frontend and backend changes require a build and process restart on the VPS.
