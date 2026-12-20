from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient

from main import app

URL = "/api/v1/openai"
KEY = {"api_key": "fake-key"}


@pytest.fixture
def api(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://example.invalid")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "fake")
    state = {"user_id": str(uuid4()), "session_id": str(uuid4())}

    async def auth(url, **kwargs):
        assert kwargs["headers"]["Authorization"] == "Bearer student"
        return httpx.Response(200, content="null" if not state else None,
                              json=state or None, request=httpx.Request("POST", url))

    async def provider(url, **kwargs):
        assert url == "https://api.openai.com/v1/models"
        assert kwargs["headers"]["Authorization"] == "Bearer fake-key"
        return httpx.Response(client.provider_status, request=httpx.Request("GET", url))

    with TestClient(app) as client:
        client.provider_status = 200
        client.headers["Authorization"] = "Bearer student"
        monkeypatch.setattr(app.state.http, "post", auth)
        monkeypatch.setattr(app.state.http, "get", provider)
        yield client, state


def test_login_isolation_and_disconnect(api):
    client, state = api
    assert client.put(URL, json=KEY).json() == {"connected": True}
    for field in state:
        original = state[field]
        state[field] = str(uuid4())
        assert client.get(URL).json() == {"connected": False}
        state[field] = original
    assert client.get(URL).json() == {"connected": True}
    assert client.delete(URL).json() == {"connected": False}
    assert client.get(URL).json() == {"connected": False}


@pytest.mark.parametrize("status,expected", [(401, 422), (403, 403), (429, 429), (500, 503)])
def test_failed_replacement(api, status, expected):
    client, _ = api
    client.put(URL, json=KEY)
    client.provider_status = status
    response = client.put(URL, json=KEY)
    assert response.status_code == expected
    assert "fake-key" not in response.text
    assert client.get(URL).json()["connected"]


def test_missing_and_revoked_session(api):
    client, state = api
    state.clear()
    assert client.put(URL, json=KEY).status_code == 401
    del client.headers["Authorization"]
    assert client.get(URL).status_code == 401


def test_malformed_key_is_not_echoed(api):
    client, _ = api
    response = client.put(URL, json={"api_key": ["fake-key"]})
    assert response.status_code == 422
    assert "fake-key" not in response.text


@pytest.mark.parametrize("upstream,expected", [(401, 401), (500, 503)])
def test_auth_failure_stops_before_provider(api, monkeypatch, upstream, expected):
    client, _ = api

    async def failed_auth(url, **kwargs):
        return httpx.Response(upstream, request=httpx.Request("POST", url))

    async def unexpected_call(*args, **kwargs):
        pytest.fail("Provider called before authentication")

    monkeypatch.setattr(app.state.http, "post", failed_auth)
    monkeypatch.setattr(app.state.http, "get", unexpected_call)
    assert client.put(URL, json=KEY).status_code == expected


def test_missing_session_function_reports_only_the_category(api, monkeypatch, caplog):
    client, _ = api

    async def missing(url, **kwargs):
        return httpx.Response(404, json={"code": "PGRST202", "message": "private-detail"},
                              request=httpx.Request("POST", url))

    monkeypatch.setattr(app.state.http, "post", missing)
    response = client.get(URL)
    assert response.status_code == 503
    assert "active session migration" in caplog.text
    assert "private-detail" not in caplog.text + response.text
