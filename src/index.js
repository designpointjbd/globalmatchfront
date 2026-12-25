// GlobalMatch frontend worker:
// - serves the static SPA (public/) with basic security headers (unchanged)
// - renders SEO landing pages at /lp/<slug> from the Django-admin-managed
//   API (GET /api/landings/ on globalmatchback), falling back to the
//   bundled public/landings.json when the API is unreachable
// - generates /sitemap.xml and /robots.txt from the same list
// Landing pages are managed in Django admin (Landing pages) - no code
// changes or frontend deploy needed to add/edit them.

const SITE_NAME = "GlobalMatch";
const CANONICAL_HOST = "seekbride.com";
const CANONICAL_ORIGIN = "https://" + CANONICAL_HOST;
const DEFAULT_IMAGE = "/images/hero-1.webp"; // used when a landing has no featuredImage
const LANDINGS_API = "https://api.seekbride.com/api/landings/";

// Public, indexable clean URLs (SPA pages served by index.html).
const PUBLIC_PAGES = {
  "/": {
    title: "GlobalMatch — Match Anywhere",
    description: "GlobalMatch is a worldwide matchmaking app. Create a profile, discover people, and match anywhere in the world.",
  },
  "/about": {
    title: "About GlobalMatch — Worldwide Matchmaking",
    description: "Learn about GlobalMatch, a global matchmaking community where singles create a profile, discover compatible people, and connect anywhere in the world.",
  },
  "/contact": {
    title: "Contact GlobalMatch",
    description: "Get in touch with the GlobalMatch team for support, questions, and partnership enquiries.",
  },
  "/privacy": {
    title: "Privacy Policy — GlobalMatch",
    description: "Read how GlobalMatch collects, uses, and protects your personal information.",
  },
  "/terms": {
    title: "Terms of Service — GlobalMatch",
    description: "Read the terms and conditions for using GlobalMatch.",
  },
  "/refund": {
    title: "Refund Policy — GlobalMatch",
    description: "Learn about GlobalMatch's refund policy for package purchases.",
  },
  "/safety": {
    title: "Safety Tips — GlobalMatch",
    description: "Stay safe while meeting people online with these GlobalMatch safety tips.",
  },
  "/faq": {
    title: "Frequently Asked Questions — GlobalMatch",
    description: "Answers to common questions about GlobalMatch profiles, matches, packages, and safety.",
  },
};

// Private app routes: reachable by direct URL, but not indexable.
const APP_PAGES = new Set([
  "/pricing", "/register", "/login", "/forgot", "/reset", "/dashboard",
  "/discover", "/liked", "/matchcards", "/matches", "/notifications",
  "/package", "/profile", "/settings", "/admin", "/admin_payments",
  "/admin_users", "/admin_disputes", "/admin_pricing",
]);

let _landingsCache = { at: 0, data: null };

function esc(v) {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function absUrl(origin, v) {
  const s = String(v || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return origin + (s.startsWith("/") ? s : "/" + s);
}

async function loadLandings(env, request) {
  const now = Date.now();
  if (_landingsCache.data && now - _landingsCache.at < 30000) return _landingsCache.data;
  let data = null;
  // Primary source: Django admin-managed landing pages (GET /api/landings/).
  // A 200 response is authoritative (even an empty list = every page is a
  // draft in admin); any failure falls back to the bundled JSON below.
  try {
    const res = await fetch(LANDINGS_API);
    if (res && res.ok) {
      const json = await res.json();
      if (Array.isArray(json)) data = json;
      else if (json && Array.isArray(json.pages)) data = json.pages;
    }
  } catch (e) {
    data = null;
  }
  // Fallback: bundled landings.json (used until the backend endpoint is
  // deployed, and whenever the API is unreachable).
  if (data === null) {
    try {
      const res = await env.ASSETS.fetch(new Request(new URL("/landings.json", request.url).toString()));
      if (res && res.ok) {
        const json = await res.json();
        if (Array.isArray(json)) data = json;
        else if (json && Array.isArray(json.pages)) data = json.pages;
      }
    } catch (e) {
      data = [];
    }
  }
  _landingsCache = { at: now, data: data || [] };
  return _landingsCache.data;
}

function publicLandings(list) {
  return (list || []).filter(function (p) {
    return p && p.slug && !p.draft && String(p.slug).charAt(0) !== "_";
  });
}

function findLanding(list, slug) {
  const all = publicLandings(list);
  for (const p of all) if (String(p.slug) === slug) return p;
  return null;
}

function withHeaders(response) {
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return response;
}

function htmlResponse(html, status) {
  return withHeaders(new Response(html, {
    status: status || 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
    },
  }));
}

function renderLanding(page, origin) {
  const title = page.metaTitle || page.h1 || SITE_NAME;
  const desc = page.metaDescription || "";
  const keywords = Array.isArray(page.keywords) ? page.keywords.join(", ") : String(page.keywords || "");
  const canonical = origin + "/lp/" + page.slug;
  const image = absUrl(origin, page.featuredImage || DEFAULT_IMAGE);
  const imageAlt = page.featuredImageAlt || page.h1 || title;
  const h1 = page.h1 || title;
  const robots = page.noindex ? "noindex, follow" : "index, follow";
  const updated = page.updated || "";

  const introHtml = (Array.isArray(page.intro) ? page.intro : page.intro ? [page.intro] : [])
    .map(function (p) { return "      <p>" + esc(p) + "</p>"; }).join("\n");

  const featuresHtml = (Array.isArray(page.features) ? page.features : [])
    .map(function (f) {
      return "      <section><h2>" + esc(f.title || "") + "</h2><p>" + esc(f.text || "") + "</p></section>";
    }).join("\n");

  const faqs = Array.isArray(page.faqs) ? page.faqs : [];
  const faqsHtml = faqs.length
    ? "    <section>\n      <h2>Frequently asked questions</h2>\n" +
      faqs.map(function (f) { return "      <h3>" + esc(f.q || "") + "</h3><p>" + esc(f.a || "") + "</p>"; }).join("\n") +
      "\n    </section>"
    : "";

  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": canonical,
        url: canonical,
        name: title,
        description: desc,
        image: image || undefined,
        inLanguage: "en",
        isPartOf: { "@type": "WebSite", name: SITE_NAME, url: origin + "/" },
        ...(updated ? { dateModified: updated } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: origin + "/" },
          { "@type": "ListItem", position: 2, name: h1, item: canonical },
        ],
      },
      ...(faqs.length ? [{
        "@type": "FAQPage",
        mainEntity: faqs.map(function (f) {
          return { "@type": "Question", name: f.q || "", acceptedAnswer: { "@type": "Answer", text: f.a || "" } };
        }),
      }] : []),
    ],
  };
  const ldJson = JSON.stringify(ld).replace(/</g, "\\u003c");

  const year = new Date().getUTCFullYear();

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${keywords ? `<meta name="keywords" content="${esc(keywords)}">` : ""}
<meta name="robots" content="${robots}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canonical)}">
${image ? `<meta property="og:image" content="${esc(image)}">\n<meta property="og:image:alt" content="${esc(imageAlt)}">` : ""}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
${image ? `<meta name="twitter:image" content="${esc(image)}">` : ""}
${updated ? `<meta property="article:modified_time" content="${esc(updated)}">` : ""}
<script type="application/ld+json">${ldJson}</script>
<style>
  *{box-sizing:border-box} body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#2e1420;background:#fff7f9;line-height:1.65}
  header{padding:14px 20px} header a{font-weight:800;font-size:19px;color:#e11d63;text-decoration:none}
  main{max-width:760px;margin:0 auto;padding:8px 20px 40px}
  h1{font-size:32px;line-height:1.2;margin:18px 0 10px} h2{font-size:21px;margin:28px 0 6px} h3{font-size:16px;margin:20px 0 2px}
  p{margin:10px 0;font-size:16.5px} figure{margin:18px 0} figure img{width:100%;height:auto;border-radius:18px;display:block}
  .cta{margin:32px 0;text-align:center} .cta a{display:inline-block;background:#e11d63;color:#fff;font-weight:800;font-size:17px;text-decoration:none;padding:14px 34px;border-radius:999px}
  .cta small{display:block;margin-top:10px;color:#8a6675;font-size:13px}
  footer{max-width:760px;margin:0 auto;padding:18px 20px 34px;border-top:1px solid #f3d7e0;color:#8a6675;font-size:13.5px}
  footer a{color:#e11d63}
  @media(max-width:560px){h1{font-size:26px}}
</style>
</head>
<body>
<header><a href="/">${SITE_NAME}</a></header>
<main>
${image ? `  <figure><img src="${esc(image)}" alt="${esc(imageAlt)}" width="1200" height="630"></figure>\n` : ""}  <h1>${esc(h1)}</h1>
${introHtml}
${featuresHtml}
${faqsHtml}
  <p class="cta"><a href="/">Join GlobalMatch free</a><small>Women join free forever &middot; Adults only</small></p>
</main>
<footer>&copy; ${year} ${SITE_NAME} &middot; <a href="/">Home</a></footer>
</body>
</html>
`;
}

function renderNotFound(origin) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found | ${SITE_NAME}</title>
<meta name="robots" content="noindex, follow">
<style>body{margin:0;font-family:system-ui,sans-serif;color:#2e1420;background:#fff7f9;line-height:1.6}main{max-width:640px;margin:0 auto;padding:48px 20px}h1{font-size:28px}a{color:#e11d63;font-weight:700}</style>
</head>
<body><main><h1>Page not found</h1><p>This page does not exist. <a href="/">Go to the GlobalMatch home page</a>.</p></main></body>
</html>
`;
}

function renderSitemap(list, origin) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = Object.keys(PUBLIC_PAGES).map(function (p) {
    return { loc: origin + p, lastmod: today };
  });
  publicLandings(list)
    .filter(function (p) { return !p.noindex; })
    .forEach(function (p) { urls.push({ loc: origin + "/lp/" + p.slug, lastmod: p.updated || today }); });
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(function (u) { return "  <url><loc>" + esc(u.loc) + "</loc><lastmod>" + esc(u.lastmod) + "</lastmod></url>"; }).join("\n") +
    "\n</urlset>\n"
  );
}

function renderRobots(origin) {
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    ...Array.from(APP_PAGES).map(function (p) { return "Disallow: " + p; }),
    "",
    "Sitemap: " + origin + "/sitemap.xml",
    "",
  ].join("\n");
}

function applyAppSeo(html, path) {
  const isPublic = Object.prototype.hasOwnProperty.call(PUBLIC_PAGES, path);
  const info = PUBLIC_PAGES[path] || PUBLIC_PAGES["/"];
  const canonical = CANONICAL_ORIGIN + (path === "/" ? "/" : path);
  const robots = isPublic ? "index, follow" : "noindex, nofollow";
  return html
    .replace(/<title>[\s\S]*?<\/title>/i, "<title>" + esc(info.title) + "</title>")
    .replace(/<meta name="description" content="[^"]*">/i, '<meta name="description" content="' + esc(info.description) + '">')
    .replace(/<link rel="canonical" href="[^"]*">/i, '<link rel="canonical" href="' + esc(canonical) + '">')
    .replace(/<meta name="robots" content="[^"]*">/i, '<meta name="robots" content="' + robots + '">')
    .replace(/<meta property="og:title" content="[^"]*">/i, '<meta property="og:title" content="' + esc(info.title) + '">')
    .replace(/<meta property="og:description" content="[^"]*">/i, '<meta property="og:description" content="' + esc(info.description) + '">')
    .replace(/<meta property="og:url" content="[^"]*">/i, '<meta property="og:url" content="' + esc(canonical) + '">')
    .replace(/<meta name="twitter:title" content="[^"]*">/i, '<meta name="twitter:title" content="' + esc(info.title) + '">')
    .replace(/<meta name="twitter:description" content="[^"]*">/i, '<meta name="twitter:description" content="' + esc(info.description) + '">');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = CANONICAL_ORIGIN;
    const host = (request.headers.get("Host") || url.hostname).toLowerCase().split(":")[0];

    // Canonical URL hygiene: one HTTPS host (seekbride.com), no /index.html,
    // no duplicate slashes or trailing slashes. 301 all variants so search
    // engines consolidate ranking on the canonical URL.
    let cleanPath = url.pathname.replace(/\/{2,}/g, "/");
    if (cleanPath.length > 1 && cleanPath.endsWith("/")) cleanPath = cleanPath.slice(0, -1);
    if (cleanPath === "/index.html") cleanPath = "/";
    if (url.protocol !== "https:" || host !== CANONICAL_HOST || cleanPath !== url.pathname) {
      const target = CANONICAL_ORIGIN + (cleanPath === "/" ? "/" : cleanPath) + url.search;
      return new Response(null, {
        status: 301,
        headers: { Location: target, "Cache-Control": "no-store" },
      });
    }

    // SEO landing pages + sitemap + robots (landing-pages API, JSON fallback)
    try {
      if (url.pathname === "/robots.txt") {
        return withHeaders(new Response(renderRobots(origin), {
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" },
        }));
      }
      if (url.pathname === "/sitemap.xml") {
        const list = await loadLandings(env, request);
        return withHeaders(new Response(renderSitemap(list, origin), {
          headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" },
        }));
      }
      if (url.pathname.startsWith("/lp/")) {
        const slug = decodeURIComponent(url.pathname.slice(4).replace(/\/+$/, ""));
        const list = await loadLandings(env, request);
        const page = findLanding(list, slug);
        if (!page) return htmlResponse(renderNotFound(origin), 404);
        return htmlResponse(renderLanding(page, origin), 200);
      }
    } catch (e) {
      // fall through to static assets below
    }

    // Clean SPA routes: serve index.html with route-specific SEO metadata.
    const isPublicPage = Object.prototype.hasOwnProperty.call(PUBLIC_PAGES, cleanPath);
    const isAppPage = APP_PAGES.has(cleanPath);
    if (isPublicPage || isAppPage) {
      const appRes = await env.ASSETS.fetch(new Request(CANONICAL_ORIGIN + "/index.html"));
      const headers = new Headers(appRes.headers);
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
      headers.set("Content-Type", "text/html; charset=utf-8");
      headers.set("Cache-Control", "no-cache, must-revalidate");
      if (!isPublicPage) headers.set("X-Robots-Tag", "noindex, nofollow");
      return new Response(applyAppSeo(await appRes.text(), cleanPath), { status: 200, headers });
    }

    // Static assets: serve public/ with basic security headers.
    const response = await env.ASSETS.fetch(new Request(CANONICAL_ORIGIN + url.pathname));
    if (response.status === 404) return htmlResponse(renderNotFound(origin), 404);
    const headers = new Headers(response.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    const ct = headers.get("Content-Type") || "";
    if (ct.startsWith("text/html") && !/charset=/i.test(ct)) {
      headers.set("Content-Type", "text/html; charset=utf-8");
    }
    // Always revalidate the HTML page so a new deploy (e.g. an updated
    // public/index.html) is picked up immediately instead of being
    // served from the browser's cache.
    if (url.pathname.endsWith(".html")) {
      headers.set("Cache-Control", "no-cache, must-revalidate");
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
