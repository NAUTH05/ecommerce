# Bundled brand artwork

public/studio.webp and studio-sm.webp show an original abstract metallic ribbon sculpture. The six public/discipline-*.webp images are related original studio studies. These are brand illustrations. They do not represent uploaded products, deliverable models or listings.

The built-in image generation service was attempted but returned a workspace permission error. No generated image output was used. The final artwork was created with Three.js geometry and a custom reflective shader, rendered once in local headless Chromium and encoded to WebP with Sharp. No WebGL scene runs on the landing page.

The source is scripts/artwork.mjs. Run node scripts/artwork.mjs in development to regenerate the static images. The script creates no Firebase records and uses only installed local modules. It requires the Playwright browser.

The requested image prompt was a cinematic NAUTH studio render with dark metallic mechanical forms, cyan edge lighting and substantial negative space for web copy. The final procedural interpretation uses layered metallic ribbons and additional sphere, orbit and folded-form studies. No third-party art or stock photography was copied.
