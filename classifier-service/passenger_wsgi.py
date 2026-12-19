"""Pintu masuk untuk cPanel "Setup Python App" (Passenger memakai WSGI, FastAPI memakai ASGI, jadi dijembatani a2wsgi)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # folder aplikasi harus dapat diimpor ("app.main")

from a2wsgi import ASGIMiddleware  # noqa: E402

from app.main import app  # noqa: E402

application = ASGIMiddleware(app)
