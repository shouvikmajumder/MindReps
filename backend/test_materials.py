from types import SimpleNamespace
from uuid import uuid4

import httpx
import pytest
from fastapi.testclient import TestClient

from identity import identify
from main import app

SETS = "/api/v1/study-sets"


def test_private_materials(monkeypatch):
    owner = SimpleNamespace(user_id=uuid4())
    other = uuid4()
    item = str(uuid4())
    upload = str(uuid4())
    rows, objects = [], {}
    study = {"id": item, "title": "Rome"}
    monkeypatch.setenv("SUPABASE_URL", "https://fake.invalid")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "fake")

    async def request(method, url, headers, params=None, json=None, content=None, **kwargs):
        assert headers["Authorization"] == "Bearer fake"
        if "/storage/" in url:
            path = f"{owner.user_id}/{item}/{upload}"
            if method == "DELETE":
                assert json == {"prefixes": [path]}
                objects.pop(path)
            else:
                assert url.endswith(path)
                if method == "POST":
                    objects[path] = content
                return httpx.Response(200, content=objects[path], request=httpx.Request(method, url))
            result = []
        elif url.endswith("study_sets"):
            assert params["user_id"] == f"eq.{owner.user_id}"
            result = [] if owner.user_id == other else [study]
        elif method == "POST":
            rows.append(json | {"status": "uploading"})
            result = rows
        elif method == "PATCH":
            rows[0].update(json)
            result = rows
        elif method == "DELETE":
            result = [rows.pop()]
        else:
            result = rows
        return httpx.Response(200, json=result, request=httpx.Request(method, url))

    with TestClient(app) as client:
        assert client.get(SETS).status_code == 401
        client.headers["Authorization"] = "Bearer fake"
        monkeypatch.setitem(app.dependency_overrides, identify, lambda: owner)
        monkeypatch.setattr(app.state.http, "request", request)
        url = f"{SETS}/{item}/documents?upload_id={upload}"
        for _ in range(2):
            assert client.post(url, files={"file": ("notes.txt", b"Rome")}).status_code == 201
        assert len(rows) == len(objects) == 1
        assert client.get(f"/api/v1/documents/{upload}/download").content == b"Rome"
        initial = owner.user_id
        owner.user_id = other
        assert client.delete(f"{SETS}/{item}").status_code == 404
        owner.user_id = initial
        assert client.delete(f"{SETS}/{item}").status_code == 204
        assert not rows and not objects


@pytest.mark.parametrize("name,data", [
    ("bad.pdf", b"not pdf"), ("bad.docx", b"not office"), ("bad.pptx", b"PK"),
    ("bad.exe", b"hello"), ("blank.txt", b""), ("big.txt", b"a"*25000001),
])
def test_invalid_files(name, data):
    from fastapi import HTTPException
    from validation import validate
    with pytest.raises(HTTPException):
        validate(name, data)
