import os
import shutil
from pathlib import Path
from app import CoffeeCornerHandler
from backend.config import settings
from backend.db import init_db

# Vercel mein sirf /tmp folder mein database likha ja sakta hai
tmp_db = Path("/tmp/coffee_corner.db")
if hasattr(settings, "DB_PATH"):
    orig_db = Path(settings.DB_PATH)
    if orig_db.exists() and not tmp_db.exists():
        shutil.copy2(orig_db, tmp_db)
    settings.DB_PATH = tmp_db

init_db()


class handler(CoffeeCornerHandler):
    pass
