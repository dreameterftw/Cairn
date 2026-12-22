"""Small client used by the API tests."""

from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

from cairn import main

FIXTURES = Path(main.__file__).parent / "fixtures"


class Worker:
    def __init__(self, client: TestClient, pack: str = "pre_pour_record", **options: Any):
        self.client = client
        response = client.post("/sessions", json={"pack_id": pack, **options})
        assert response.status_code == 201, response.text
        self.view: dict[str, Any] = response.json()

    @property
    def path(self) -> str:
        return f"/sessions/{self.view['id']}"

    def _done(self, response: Any, status: int) -> dict[str, Any]:
        assert response.status_code == status, response.text
        if status == 200:
            self.view = response.json()
        return response.json()

    def say(self, text: str, status: int = 200, **data: Any) -> dict[str, Any]:
        return self._done(
            self.client.post(f"{self.path}/turn", data={"text": text, **data}), status
        )

    def play(self, name: str, status: int = 200, **data: Any) -> dict[str, Any]:
        files = {"audio": (name, (FIXTURES / "audio" / name).read_bytes(), "audio/wav")}
        return self._done(self.client.post(f"{self.path}/turn", data=data, files=files), status)

    def photo(self, field: str, content: str | bytes, status: int = 200, **data: Any) -> dict:
        raw = (
            content if isinstance(content, bytes) else (FIXTURES / "photos" / content).read_bytes()
        )
        response = self.client.post(
            f"{self.path}/evidence", data={"field": field, **data}, files={"photo": ("p.jpg", raw)}
        )
        return self._done(response, status)

    def post(self, route: str, status: int = 200, **body: Any) -> dict[str, Any]:
        return self._done(self.client.post(f"{self.path}/{route}", json=body), status)

    def fact(self, field: str) -> dict[str, Any]:
        return next(f for f in self.view["facts"] if f["field"] == field)

    def codes(self) -> set[str]:
        return {i["code"] for i in self.view["issues"]}

    def complete(self) -> None:
        """Fills the pour record with values that agree."""
        self.say("grid B4")
        self.photo("formwork_photo", "formwork.jpg")
        self.photo("rebar_photo", "rebar.jpg")
        self.say("12 by 3 by 0.2 meter")
        self.say("haan")
        self.say("7.2 cubic meter")
        self.say("haan")
        self.say("slump 120 mm")
        self.say("haan")
        self.photo("slump", "slump.jpg")
        if self.view["prompt"]["kind"] == "confirm":
            self.say("haan")
        self.say("crew 12 log")
        self.say("haan")
