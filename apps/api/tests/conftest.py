from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from cairn.config import REPO_ROOT, Settings
from cairn.main import create_app
from cairn.pack import Pack, load_packs

PACKS = load_packs(REPO_ROOT / "packs")


@pytest.fixture
def pour() -> Pack:
    return PACKS["pre_pour_record"][0]


@pytest.fixture
def ac() -> Pack:
    return PACKS["ac_service_visit"][0]


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(data_dir=tmp_path, asr_provider="mock", reviewer_passcode="", llm_base_url="")


@pytest.fixture
def client(settings: Settings) -> TestClient:
    return TestClient(create_app(settings))
