"""Checks a Cairn proof file offline. Needs only Python 3.11 or newer.

Usage:  python tools/verify_proof.py record.zip --code CODE_PRINTED_ON_THE_REPORT

This is written separately from the server on purpose, so the two can disagree.
Nothing is unpacked to disk.
"""

import argparse
import hashlib
import json
import sys
import zipfile
from pathlib import Path
from typing import Any


def canonical(data: Any) -> bytes:
    return json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def check_chain(events: list[dict[str, Any]]) -> list[str]:
    if not events:
        return ["There are no events"]
    previous = "0" * 64
    for number, event in enumerate(events, start=1):
        body = {k: event[k] for k in ("session_id", "seq", "at", "type", "payload")}
        expected = hashlib.sha256(previous.encode() + canonical(body)).hexdigest()
        if event["seq"] != number or event["prev_hash"] != previous or event["hash"] != expected:
            return [f"Event {number} is missing, out of order or changed"]
        previous = expected
    return []


def check_photos(record: dict[str, Any], files: zipfile.ZipFile) -> list[str]:
    problems = []
    for photo in record["photos"]:
        name = f"photos/{photo['id']}.jpg"
        if not photo["accepted"]:
            continue
        if name not in files.namelist():
            problems.append(f"Photo {photo['id']} is missing")
        elif hashlib.sha256(files.read(name)).hexdigest() != photo["sha256"]:
            problems.append(f"Photo {photo['id']} was changed")
    return problems


def check(path: Path, code: str | None) -> list[str]:
    try:
        with zipfile.ZipFile(path) as files:
            record = json.loads(files.read("record.json"))
            events = json.loads(files.read("events.json"))
            problems = check_chain(events) + check_photos(record, files)
        if events and events[-1]["payload"].get("state") != hashlib.sha256(canonical(record)).hexdigest():
            problems.append("The record does not match its last event")
        if code and events and events[-1]["hash"] != code.strip().lower():
            problems.append("The printed code does not match: the record was altered, or changed after printing")
    except (OSError, zipfile.BadZipFile, KeyError, TypeError, AttributeError, ValueError) as error:
        return [f"This is not a readable Cairn proof file ({type(error).__name__})"]
    return problems


def main() -> int:
    parser = argparse.ArgumentParser(description="Check a Cairn proof file offline")
    parser.add_argument("file", type=Path)
    parser.add_argument("--code", help="the integrity code printed on the report")
    args = parser.parse_args()
    problems = check(args.file, args.code)
    for problem in problems:
        print(f"PROBLEM: {problem}")
    if problems:
        return 1
    print("Unchanged: the events, record and photos agree with each other.")
    print("The printed code matches." if args.code else "No printed code given, so a fully rebuilt file would not be noticed.")
    print("This shows whether the file was altered. It does not say the work itself is right or safe.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
