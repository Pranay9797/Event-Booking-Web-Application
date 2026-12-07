import os
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from db import init_db
from server import ConventionHandler

# Initialize SQLite database (stored in /tmp/convention.db on Vercel)
init_db()


class handler(ConventionHandler):
    """Vercel Python serverless entrypoint."""

    def do_GET(self):
        init_db()
        return super().do_GET()

    def do_POST(self):
        init_db()
        return super().do_POST()
