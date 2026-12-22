"""A local page for recording the test sentences in your own voice.

Usage, from apps/api:  python ../../eval/record_speech.py
Then open http://127.0.0.1:8765. Recordings stay in eval/speech/recordings, which git ignores.
"""

import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import yaml

HERE = Path(__file__).parent / "speech"
OUT = HERE / "recordings"
PORT = 8765
MAX_BYTES = 10 * 1024 * 1024
ADDRESS = f"127.0.0.1:{PORT}"


class Recorder(BaseHTTPRequestHandler):
    def _send(self, status: int, body: bytes, kind: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path == "/sentences":
            rows = yaml.safe_load((HERE / "sentences.yaml").read_text(encoding="utf-8"))
            listing = [
                {"id": r["id"], "text": r["text"], "roman": r.get("spoken", ""), "done": (OUT / f"{r['id']}-me.wav").exists()}
                for r in rows
            ]  # fmt: skip
            self._send(200, json.dumps(listing).encode(), "application/json")
        elif self.path == "/":
            self._send(200, (HERE / "recorder.html").read_bytes(), "text/html; charset=utf-8")
        else:
            self._send(404, b"", "text/plain")

    def do_POST(self) -> None:
        """Accepts one clip, only from this page and only for a known sentence."""
        rows = yaml.safe_load((HERE / "sentences.yaml").read_text(encoding="utf-8"))
        name, size = self.path.strip("/"), int(self.headers.get("Content-Length", 0))
        from_page = self.headers.get("Host") == ADDRESS and self.headers.get("Origin") == f"http://{ADDRESS}"
        if not from_page or name not in {r["id"] for r in rows} or not 44 < size < MAX_BYTES:
            self._send(400, b"", "text/plain")
            return
        OUT.mkdir(exist_ok=True)
        (OUT / f"{name}-me.wav").write_bytes(self.rfile.read(size))
        self._send(200, b"saved", "text/plain")

    def log_message(self, *_: object) -> None:
        """Keeps the terminal quiet."""


if __name__ == "__main__":
    print(f"Open http://{ADDRESS} to record. Press Ctrl+C here when you are done.")
    HTTPServer(("127.0.0.1", PORT), Recorder).serve_forever()
