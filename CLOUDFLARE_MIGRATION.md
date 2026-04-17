# Vercel Deployment Guide (Frontend + API in One Repo)

This project is now migrated for Vercel full-stack hosting:

- Frontend: `index.html`
- Backend API routes: `api/*.js`
- Storage: none (cleaned CSV returned directly to browser)

## Project routes

1. `GET /api/health`
2. `POST /api/clean-upload`
3. `POST /api/clean-from-source`

## What changed

1. Frontend now uses same-origin calls:
   - `/api/clean-upload`
   - `/api/clean-from-source`
2. Added Vercel function files under `api/`.
3. Shared ETL logic moved to `api/_lib.js`.

## Deploy to Vercel

1. Push this repo to GitHub.
2. Go to Vercel dashboard -> Add New... Project.
3. Import your GitHub repository.
4. Keep default settings:
   - Framework Preset: `Other`
   - Build Command: empty
   - Output Directory: empty
5. Click Deploy.

## Test after deploy

1. Open:
   - `https://<your-app>.vercel.app/api/health`
2. Confirm JSON response:
   - `{"ok":true,"service":"vercel-etl-api"}`
3. Open your site root and upload `raw.csv`.
4. Confirm cleaned CSV auto-download works.

## Local optional testing

If you install Vercel CLI:

```powershell
npm i -g vercel
vercel dev
```

Then test locally:
- `http://localhost:3000/api/health`

## Portfolio description idea

Built and deployed a serverless ETL web app on Vercel that ingests CSV/API data, cleans records (trim, deduplication, missing-ID fill), and returns downloadable cleaned CSV outputs.
