# Cloudinary cleanup Worker

This Worker deletes replaced product images and images from products removed in the admin. It uses Cloudinary's authenticated Admin API and validates the Firebase ID token against Google's signing keys. The Cloudinary API secret stays in Cloudflare and is never sent to the browser. This does not use Firebase Cloud Functions or require the Firebase Blaze plan.

## Deploy

1. Install Wrangler if it is not available: `npm install -g wrangler`.
2. From the project root, log in and deploy:

   ```sh
   wrangler login
   wrangler deploy --config cloudflare/wrangler.toml
   ```

3. Add the Cloudinary credentials as Worker secrets. Wrangler prompts for each value; enter the API key and API secret from Cloudinary **API Keys**, and the cloud name `r1iemopd`:

   ```sh
   wrangler secret put CLOUDINARY_API_KEY --config cloudflare/wrangler.toml
   wrangler secret put CLOUDINARY_API_SECRET --config cloudflare/wrangler.toml
   wrangler secret put CLOUDINARY_CLOUD_NAME --config cloudflare/wrangler.toml
   ```

4. Set `ALLOWED_ORIGINS` to the exact store origins that run the admin UI. Keep the local origin if using Live Server; add the production origin, without a trailing slash. For example: `http://127.0.0.1:5500,http://localhost:5500,https://shop.example.com`. Set this under the Worker **Settings → Variables and Secrets** in Cloudflare, or update `[vars]` in `wrangler.toml` and deploy again.
5. Copy the Worker URL shown by Cloudflare and set `CLOUDINARY_CLEANUP_ENDPOINT` in `assets/js/firebase.js` to `https://<worker-subdomain>.workers.dev/api/cloudinary-cleanup`.
6. Publish the updated storefront/admin files. Any old cleanup items in the browser queue will retry the next time the admin page opens.

The upload preset should keep its asset folder set to `products`; the admin's "delete all product images" action lists and removes only images in that folder.

## Notes

- Only the verified Firebase admin account `navu9971@gmail.com` can call the endpoint.
- The worker accepts at most 100 public IDs per request. Bulk folder cleanup processes one Cloudinary page at a time, so it stays within the Cloudflare Workers request budget for larger folders.
- Cloudinary image URLs are still stored in Firestore. Deleting/replacing an image removes its Cloudinary asset after the Worker is configured and reachable.
