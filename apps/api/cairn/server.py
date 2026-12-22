"""ASGI entry point: `uvicorn cairn.server:app`."""

from cairn.main import create_app

app = create_app()
