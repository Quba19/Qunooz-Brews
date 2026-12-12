"""Qunooz-Brews - Smart Vintage Café Web Server.

Zero-dependency Python 3.12 full-stack server providing:
- REST API endpoints (/api/*)
- Real-time Server-Sent Events (/api/events/*) for live order notifications
- Static SPA & high-resolution local photography serving
"""

from __future__ import annotations

import json
import mimetypes
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from backend.config import settings
from backend.db import init_db
from backend.routes import event_bus, handle_api_request

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/svg+xml", ".svg")


class CoffeeCornerHandler(BaseHTTPRequestHandler):
    """HTTP handler serving API routes, SSE streams, and SPA static files."""

    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: object) -> None:
        # Clean concise server log
        print(f"[TCC] {self.address_string()} - {format % args}")

    def _host_origin(self) -> str:
        proto = (self.headers.get("X-Forwarded-Proto") or "http").split(",")[0].strip()
        host = self.headers.get("X-Forwarded-Host") or self.headers.get("Host") or f"{settings.HOST}:{settings.PORT}"
        return f"{proto}://{host}"

    def _send_bytes(
        self,
        status: int,
        data: bytes,
        content_type: str,
        cookies: list[str] | None = None,
        cache_control: str | None = None,
    ) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        if cache_control:
            self.send_header("Cache-Control", cache_control)
        if cookies:
            for c in cookies:
                self.send_header("Set-Cookie", c)
        self.end_headers()
        self.wfile.write(data)

    def _handle_sse(self, channel: str) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Connection", "keep-alive")
        self.end_headers()
        try:
            self.wfile.write(b": connected\n\n")
            self.wfile.flush()
            for _ in range(40):
                update = event_bus.wait_for_update(channel, timeout=15.0)
                if update is None:
                    self.wfile.write(b": keepalive\n\n")
                else:
                    msg = f"data: {json.dumps(update)}\n\n".encode("utf-8")
                    self.wfile.write(msg)
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass

    def _dispatch_api(self, method: str) -> None:
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length > 2 * 1024 * 1024:
            self._send_bytes(413, b'{"error":"Payload too large"}', "application/json")
            return
        body = self.rfile.read(length) if length > 0 else b""
        status, result, content_type, cookies = handle_api_request(
            method, self.path, self.headers, body, self._host_origin()
        )
        if isinstance(result, str):
            raw = result.encode("utf-8")
        else:
            raw = json.dumps(result).encode("utf-8")
        self._send_bytes(status, raw, content_type, cookies)

    def _serve_static(self, raw_path: str) -> None:
        parsed = urlparse(raw_path).path
        cache_control: str | None = None
        if parsed == "/favicon.ico":
            target = settings.STATIC_DIR / "images" / "logo.svg"
            cache_control = "public, max-age=3600"
        elif parsed == "/" or not parsed.startswith("/static/"):
            target = settings.STATIC_DIR / "index.html"
        else:
            rel = parsed[len("/static/"):]
            target = (settings.STATIC_DIR / rel).resolve()
            if not str(target).startswith(str(settings.STATIC_DIR.resolve())) or not target.is_file():
                # Fallback to SPA index.html for clean routes
                if "." not in Path(rel).name:
                    target = settings.STATIC_DIR / "index.html"
                else:
                    self._send_bytes(404, b"Not Found", "text/plain")
                    return
            cache_control = "public, max-age=3600"
        data = target.read_bytes()
        mime, _ = mimetypes.guess_type(str(target))
        self._send_bytes(200, data, mime or "application/octet-stream", cache_control=cache_control)

    def do_GET(self) -> None:  # noqa: N802
        parsed_path = urlparse(self.path).path
        sse_order = re.fullmatch(r"/api/events/orders/([A-Za-z0-9-]+)", parsed_path)
        if sse_order:
            self._handle_sse(f"order:{sse_order.group(1).upper()}")
            return
        if parsed_path == "/api/events/admin-orders":
            self._handle_sse("admin_orders")
            return
        if parsed_path.startswith("/api/"):
            self._dispatch_api("GET")
            return
        self._serve_static(self.path)

    def do_POST(self) -> None:  # noqa: N802
        self._dispatch_api("POST")

    def do_PUT(self) -> None:  # noqa: N802
        self._dispatch_api("PUT")

    def do_PATCH(self) -> None:  # noqa: N802
        self._dispatch_api("PATCH")

    def do_DELETE(self) -> None:  # noqa: N802
        self._dispatch_api("DELETE")


def run_server(host: str | None = None, port: int | None = None) -> None:
    """Initialize SQLite DB and launch the HTTP server."""
    init_db()
    bind_host = host or settings.HOST
    bind_port = port if port is not None else settings.PORT
    server = ThreadingHTTPServer((bind_host, bind_port), CoffeeCornerHandler)
    print(f"Qunooz-Brews running at http://{bind_host}:{bind_port}")
    print(f"Gemini AI configured: {settings.gemini_configured} | Demo Mode: {settings.DEMO_MODE}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    run_server()
