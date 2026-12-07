# Vercel deployment

The Vite frontend and Express API are deployed from the project root. Vercel serves the API through `api/[...path].js`; no separate Express server process is needed in production.

## Vercel project settings

- Framework preset: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Root directory: the repository root

Set `MONGODB_URI` in the Vercel project settings for Production and Preview.

## Image storage

Create a **Public** Blob store from the Vercel project's **Storage** tab and connect it to this project for Production and Preview. Vercel provides the Blob credentials to the serverless function; no ImgBB API key is needed. After connecting the store, redeploy the project.

The app stores uploaded image URLs in MongoDB. Existing ImgBB image URLs continue to work; new uploads go to Vercel Blob. Uploads are limited to 3 MB.

When a profile image is replaced and the profile update succeeds, the previous image is automatically deleted from Vercel Blob if no image field in that profile still uses it. Existing ImgBB URLs are not deleted.

Blob URLs are public. Do not upload real identity-card or QR images to this store. For local uploads, set `BLOB_READ_WRITE_TOKEN` in `.env`. Run the Express server with `npm run server` and the frontend with `npm run dev`; Vite proxies `/api` requests to `http://localhost:3000`.
