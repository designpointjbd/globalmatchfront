# SEO Landing Pages — managed in Django admin

Landing pages are edited in **Django admin** (model `LandingPage`):
**https://globalmatchback.vercel.app/admin/ → Landing pages**.

How it works:

1. You add/edit pages in Django admin and set **Status = Published**.
2. The backend serves them at `GET https://globalmatchback.vercel.app/api/landings/`
   (published pages only, as one JSON list).
3. The Cloudflare Worker (`frontend/src/index.js`) reads that API and renders
   each page at `https://YOUR-DOMAIN/lp/<slug>`, plus `/sitemap.xml` and
   `/robots.txt` from the same list — automatically, no hand-editing.

**No code change and no frontend deploy are needed to add or edit a page.**
Changes appear live within about a minute (the Worker caches the list for
30 seconds; the API response also asks caches to keep it for 60 seconds).

Fallback: if the API is unreachable, the Worker falls back to the bundled
`frontend/public/landings.json`. Normally you never edit that file — it is
only a safety net containing the same three starter pages. Note: a
*successful* API response is authoritative, so if every page in admin is a
Draft, the landing URLs return 404 (the fallback is not used).

## One-time setup (already done in code — deploy steps)

1. Replace the backend files and run:
   - `python manage.py migrate` (creates the `LandingPage` table via migration `0004_landingpage`)
   - `python manage.py seed_landings` (imports the 3 current pages:
     `international-dating`, `online-dating`, `free-dating-for-women`)
2. Deploy the backend (Vercel) and the frontend (`npm run deploy` in `frontend/`).
3. From then on, manage everything in Django admin.

## Add / edit a page in Django admin

1. **Landing pages → Add landing page.**
2. Fill the fields (table below). **Name** is an admin-only label; **Slug**
   is the URL name (pre-filled from the name; lowercase letters, numbers and
   hyphens only, no spaces).
3. Set **Status = Published** and Save. The page is live at `/lp/<slug>`
   within about a minute.
4. To hide a page without deleting it: set **Status = Draft** (URL returns
   404, removed from the sitemap).
5. Admin list actions can also **Publish selected** / **Move to Draft** in bulk.

List fields (`keywords`, `intro`, `features`, `faqs`) are edited as JSON in
the admin form — the help text under each field shows the exact format, and
the form rejects wrong shapes with a clear error.

## Fields

| Admin field | Meaning |
|---|---|
| `name` | Admin-only label, e.g. `Dating in Italy`. Not shown on the page. |
| `slug` | URL name: `https://YOUR-DOMAIN/lp/<slug>`. Lowercase letters/numbers/hyphens. Leave blank to auto-generate from the name/heading. |
| `status` | `Published` = live. `Draft` = offline (404, out of sitemap). |
| `meta_title` | Browser tab title + Google result title. Aim 50–60 characters. |
| `meta_description` | Google result snippet. Aim 140–160 characters. |
| `keywords` | JSON list of strings, e.g. `["dating in italy", "meet italian singles"]`. |
| `featured_image` | Image shown on the page and used for social sharing (OG/Twitter). Site path like `/images/hero-1.webp` or a full `https://…` URL. Blank uses `/images/hero-1.webp`. |
| `featured_image_alt` | Alt text describing the featured image. |
| `h1` | Main heading shown at the top of the page. |
| `intro` | JSON list of paragraph strings, e.g. `["First paragraph…", "Second paragraph…"]`. |
| `features` | JSON list of sections: `[{"title": "…", "text": "…"}]`. |
| `faqs` | JSON list of `{"q": "Question?", "a": "Answer."}`. Also emitted as FAQ structured data (JSON-LD) for Google rich results. |
| `noindex` | Hide from search engines and sitemap, but keep reachable by link. |
| `sort` | Ordering in the sitemap/API (lower first). |

These map 1:1 to the JSON the API returns (`metaTitle`, `featuredImage`,
`features[].title`, `faqs[].q`, …) — the Worker renders whatever the API sends.

## Featured images

- Put new images in `frontend/public/images/` and reference them as
  `/images/your-image.webp` (WebP/JPG recommended, ~1200×630 for social sharing).
  Adding a *new image file* needs a frontend deploy; changing which image a
  page uses does not (edit the field in admin).
- Or use any full `https://…` image URL.
- The same image is used for the page hero, `og:image`, Twitter card,
  and JSON-LD — one place to change per page.

## What each page outputs automatically

- `<title>`, meta description, meta keywords, robots directive
- Canonical URL (`/lp/<slug>`)
- Open Graph + Twitter card tags (title, description, URL, image)
- JSON-LD structured data: `WebPage` + `BreadcrumbList` (+ `FAQPage` when FAQs exist)
- Mobile-friendly article layout with the featured image, intro,
  feature sections, FAQs, and a "Join GlobalMatch free" button to the app

## Starter pages (seeded from the old landings.json)

- `/lp/international-dating`
- `/lp/online-dating`
- `/lp/free-dating-for-women`

Edit their text/images in Django admin from now on.
