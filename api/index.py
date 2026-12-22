from __future__ import annotations

import os
import sys

# Ensure backend package is importable inside Vercel's Python serverless runtime
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND_DIR = os.path.join(ROOT_DIR, "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

# Signal serverless mode so SQLite writes cleanly to /tmp/classrescue.db
os.environ.setdefault("VERCEL", "1")

from app.main import app  # noqa: E402, F401
