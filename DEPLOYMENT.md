# Vercel deployment

The Vite frontend and Express API are deployed from the project root. Vercel serves the API through `api/[...path].js`; no separate Express server process is needed in production.

## Vercel project settings

- Framework preset: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Root directory: the repository root

Add these environment variables in the Vercel project settings for each deployment environment:

- `MONGODB_URI`: the MongoDB connection string
- `IMGBB_API_KEY`: the ImgBB API key

Do not commit these values or set `VITE_API_URL` for a same-domain deployment. The app calls `/api/...` on its current domain.

Vercel Functions limit request bodies, so image uploads are limited to 3 MB. For local development, run the Express server with `npm run server` and the frontend with `npm run dev`; Vite proxies `/api` requests to `http://localhost:3000`.
