"""Runs the five stress conditions end to end through the HTTP API."""

from typing import Any

import pytest
import yaml
from api import FIXTURES, Worker
from fastapi.testclient import TestClient

SCENARIOS = yaml.safe_load((FIXTURES / "scenarios.yaml").read_text(encoding="utf-8"))


def look_up(view: dict[str, Any], reply: dict | None, path: str) -> Any:
    head, *rest = path.split(".")
    if head == "fact":
        return next(f for f in view["facts"] if f["field"] == rest[0])[rest[1]]
    if head == "reply":
        return (reply or {}).get(rest[0])
    if head == "issue":
        return any(i["code"] == rest[0] for i in view["issues"])
    if head == "tickets":
        return len(view["tickets"])
    return view[head]


def run_step(worker: Worker, step: dict[str, Any]) -> None:
    focus = {"focus": step["focus"]} if "focus" in step else {}
    match step["do"]:
        case "audio":
            worker.play(step["file"], **focus)
        case "text":
            worker.say(step["text"], **focus)
        case "photo":
            worker.photo(step["field"], step["file"])
        case "form":
            worker.post("form", values=step["values"])
        case "confirm":
            worker.post("confirm", fields=step["fields"], action="yes")
        case "choose":
            worker.post("confirm", fields=step["fields"], action="choose", value=step["value"])
        case "ask":
            worker.post("ask", question=step["question"])
        case "submit":
            worker.post("submit", status=409 if step.get("refused") else 200)


@pytest.mark.parametrize("scenario", SCENARIOS, ids=lambda s: s["id"])
def test_stress_condition(scenario: dict[str, Any], client: TestClient):
    worker = Worker(client, scenario["pack"], lang=scenario["lang"], synthetic=True)
    for step in scenario["steps"]:
        run_step(worker, step)
        for check in step["expect"]:
            actual = look_up(worker.view, worker.view["reply"], check["path"])
            if "contains" in check:
                assert check["contains"] in actual, check
            else:
                assert actual == check["equals"], check
    assert client.get(f"/audit/{worker.view['id']}/verify").json()["intact"]
