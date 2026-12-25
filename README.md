# GlobalMatch Frontend (Cloudflare Workers)

Static frontend for GlobalMatch, served by a Cloudflare Worker.
Pages: landing, register/login, dashboard, discover, liked, matches/chat,
notifications (dropdown + page), packages (demo checkout), profile,
settings, and the staff admin panel. All data comes from the Django API
(separate repository) — set its URL in public/config.js (see below).

Note: in the delivered zip the ignore file is named ".gitignore"
(plain name in the workspace copy only).

## Deploy on Cloudflare Workers

Option A — Wrangler CLI:

    npm install
    npx wrangler login
    npm run deploy

Option B — GitHub: connect this repository in the Cloudflare dashboard
(Workers & Pages → Create → connect repo). Build command: (none needed),
Deploy command: npx wrangler deploy.

## Point the frontend at the backend

Edit public/config.js and set window.GM_API_BASE to your deployed Django
API URL (custom domain on Vercel), for example:

    window.GM_API_BASE = "https://api.seekbride.com";

Commit and redeploy. Also make sure the backend CORS_ALLOWED_ORIGINS
includes this frontend origin (`https://seekbride.com`).

## Local development

    npm install
    npm run dev        (http://127.0.0.1:8787)

Or with Python only: `cd public && python serve.py 5500`
(http://127.0.0.1:5500). Clean URLs like `/about` work on direct load and
refresh; `npx wrangler dev` serves them directly too.

Run the backend locally too (python manage.py runserver on port 8000) —
the default config.js already points at http://127.0.0.1:8000.

## Notes

- Package purchases use the backend demo checkout (no real payments yet).
- Password-reset codes are shown only when the backend RESET_ECHO=True.
- Profile photos upload to the backend and are stored as data URLs;
  switch the backend to file/S3 storage for production.
