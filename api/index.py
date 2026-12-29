"""Vercel Python entrypoint. Requests to /api/py/* are rewritten here (see vercel.json)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from cmt.api import app  # noqa: E402,F401
