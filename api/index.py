"""Vercel Serverless entrypoint for Qunooz-Brews."""

import shutil
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlparse

from app import CoffeeCornerHandler
from backend.config import settings
from backend.db import init_db

tmp_db = Path("/tmp/coffee_corner.db")
if hasattr(settings, "DB_PATH"):
    orig_db = Path(settings.DB_PATH)
    if orig_db.exists() and not tmp_db.exists():
        shutil.copy2(orig_db, tmp_db)
    settings.DB_PATH = tmp_db

init_db()


class handler(CoffeeCornerHandler):
    """Vercel HTTP handler with rewrite path restoration and serverless-safe SSE."""

    def _fix_path(self) -> None:
        parsed = urlparse(self.path)
        params = parse_qsl(parsed.query, keep_blank_values=True)
        target_path = None
        remaining: list[tuple[str, str]] = []
        for k, v in params:
            if k == "__path" and target_path is None:
                target_path = v if v.startswith("/") else f"/{v}"
            else:
                remaining.append((k, v))

        if target_path is not None:
            qs = urlencode(remaining)
            self.path = f"{target_path}?{qs}" if qs else target_path
        elif parsed.path == "/api/index":
            self.path = f"/?{parsed.query}" if parsed.query else "/"
        elif parsed.path.startswith("/api/index/"):
            rest = parsed.path[len("/api/index"):]
            self.path = f"{rest}?{parsed.query}" if parsed.query else rest

    def _handle_sse(self, channel: str) -> None:
        # Vercel serverless functions cannot keep long-lived sockets open;
        # send a quick keepalive so the frontend's polling fallback takes over cleanly.
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        try:
            self.wfile.write(b"retry: 5000\n: serverless-sse-ok\n\n")
            self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass

    def do_GET(self) -> None:  # noqa: N802
        self._fix_path()
        super().do_GET()

    def do_POST(self) -> None:  # noqa: N802
        self._fix_path()
        super().do_POST()

    def do_PUT(self) -> None:  # noqa: N802
        self._fix_path()
        super().do_PUT()

    def do_PATCH(self) -> None:  # noqa: N802
        self._fix_path()
        super().do_PATCH()

    def do_DELETE(self) -> None:  # noqa: N802
        self._fix_path()
        super().do_DELETE()
