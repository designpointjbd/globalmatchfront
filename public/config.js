// Frontend runtime config.
// Local dev uses localhost backend; all deployed hosts use the custom API domain.
window.GM_API_BASE =
  (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost")
    ? "http://127.0.0.1:8000"
    : "https://api.seekbride.com";
