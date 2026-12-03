from pathlib import Path
from urllib.parse import urlsplit

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse

from twenty import settings

HOST = "127.0.0.1"
LOCAL_NAMES = {"127.0.0.1", "localhost", "[::1]", "::1"}
LOCAL_CLIENTS = {"127.0.0.1", "::1", "localhost", "testclient"}
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
COMMON = {"X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer"}
API_POLICY = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
PAGE_POLICY = ("default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; "
               "img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; connect-src 'self'; "
               "worker-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
NO_PAGE = """<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>The Unknown</title></head>
<body style="font-family:system-ui;background:#06070a;color:#eadfca;display:grid;place-items:center;height:100vh;margin:0">
<main style="max-width:32rem;text-align:center"><h1>The Unknown</h1><p>This is the game server. The page has not been built yet.
Run <code>npm run dev</code> in the <code>frontend</code> folder and open http://localhost:3000, or build it with
<code>npm run generate</code>.</p></main></body></html>"""


def host_name(value: str) -> str:
    return (urlsplit(f"//{value}").hostname or "").lower()


def is_local(value: str) -> bool:
    name = host_name(value)
    return name in LOCAL_NAMES or f"[{name}]" in LOCAL_NAMES


def from_other_site(request: Request) -> bool:
    origin = request.headers.get("origin")
    if origin:
        return origin == "null" or not is_local(urlsplit(origin).netloc)
    return request.headers.get("sec-fetch-site", "same-origin") not in ("same-origin", "none")


def protect(app: FastAPI) -> None:
    @app.middleware("http")
    async def local_only(request: Request, call_next):
        if not is_local(request.headers.get("host", "")):
            return JSONResponse({"detail": "This page only answers to this computer."}, status_code=400)
        if request.method not in SAFE_METHODS and from_other_site(request):
            return JSONResponse({"detail": "Requests from other websites are refused."}, status_code=403)
        response = await call_next(request)
        page = not request.url.path.startswith(("/api/", "/games"))
        for name, value in COMMON.items():
            response.headers.setdefault(name, value)
        response.headers.setdefault("Content-Security-Policy", PAGE_POLICY if page else API_POLICY)
        hashed = request.url.path.startswith(("/_nuxt/", "/unknown/assets/"))
        response.headers.setdefault("Cache-Control", "public, max-age=31536000, immutable" if hashed else "no-cache" if page else "no-store")
        return response


def inside(folder: Path, target: Path) -> bool:
    return target == folder or folder in target.parents


def serve_page(app: FastAPI) -> None:
    folder = settings.page_dir().resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def page(path: str):
        if path in ("unknown", "play"):
            return RedirectResponse("/unknown/")
        target = (folder / path).resolve()
        if not inside(folder, target):
            return JSONResponse({"detail": "Not found."}, status_code=404)
        if target.is_dir():
            target = target / "index.html"
        if target.is_file():
            return FileResponse(target)
        if path.startswith(("api/", "_nuxt/", "unknown/")) or "." in path.rsplit("/", 1)[-1]:
            return JSONResponse({"detail": "Not found."}, status_code=404)
        for name in ("200.html", "index.html"):
            if (folder / name).is_file():
                return FileResponse(folder / name)
        return HTMLResponse(NO_PAGE, status_code=503)


def run(app: FastAPI, port: int) -> None:
    print(f"Open http://{HOST}:{port} in your browser. Press Ctrl+C to stop.")
    uvicorn.run(app, host=HOST, port=port, log_level="warning")
