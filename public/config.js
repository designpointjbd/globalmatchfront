// Frontend runtime config.
// Local dev uses localhost backend; deployed frontend uses the deployed API.
window.GM_API_BASE =
  (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost")
    ? "http://127.0.0.1:8000"
    : (window.location.hostname === "globalmatchback.vercel.app")
      ? "https://globalmatchback.vercel.app"
      : "https://api.seekbride.com";