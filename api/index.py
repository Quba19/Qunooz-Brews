import shutil
from pathlib import Path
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
    def _fix_path(self) -> None:
        if self.path == "/api/index":
            self.path = "/"
        elif self.path.startswith("/api/index?"):
            self.path = "/" + self.path[len("/api/index"):]

    def do_GET(self) -> None:
        self._fix_path()
        super().do_GET()

    def do_POST(self) -> None:
        self._fix_path()
        super().do_POST()

    def do_PUT(self) -> None:
        self._fix_path()
        super().do_PUT()

    def do_PATCH(self) -> None:
        self._fix_path()
        super().do_PATCH()

    def do_DELETE(self) -> None:
        self._fix_path()
        super().do_DELETE()
