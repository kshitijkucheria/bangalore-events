from pathlib import Path

import pytest

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture
def fixtures() -> Path:
    return FIXTURES


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    """Tests must never touch the network."""
    import httpx

    def blocked(*args, **kwargs):
        raise RuntimeError("network access in tests")

    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", blocked)
