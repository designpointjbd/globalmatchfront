"""Local development server with clean SPA URLs.

Run: cd frontend/public && python serve.py 5500
Then open http://127.0.0.1:5500/ (or /about, /contact, /faq, ...).
"""
import http.server
import os
import socketserver
import sys

SPA_PAGES = {
    "/", "/about", "/contact", "/privacy", "/terms", "/refund", "/safety", "/faq",
    "/pricing", "/register", "/login", "/forgot", "/reset", "/dashboard",
    "/discover", "/liked", "/matchcards", "/matches", "/notifications",
    "/package", "/profile", "/settings", "/admin", "/admin_payments",
    "/admin_users", "/admin_disputes", "/admin_pricing",
}


class Handler(http.server.SimpleHTTPRequestHandler):
    def _rewrite_spa(self):
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        if path.endswith("/") and len(path) > 1:
            path = path.rstrip("/")
        if path in SPA_PAGES or path.startswith("/lp/"):
            self.path = "/index.html"

    def do_GET(self):
        self._rewrite_spa()
        super().do_GET()

    def do_HEAD(self):
        self._rewrite_spa()
        super().do_HEAD()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5500
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    with socketserver.TCPServer(("127.0.0.1", port), Handler) as httpd:
        print("Serving GlobalMatch on http://127.0.0.1:%d/" % port)
        httpd.serve_forever()
