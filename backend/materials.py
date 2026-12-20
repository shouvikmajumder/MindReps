import os

import httpx
from fastapi import Depends, HTTPException, Request

from identity import Identity, identify


class Materials:
    def __init__(self, request: Request, owner: Identity = Depends(identify)):
        self.owner = owner.user_id
        self.http = request.app.state.http
        self.base = os.environ["SUPABASE_URL"].rstrip("/")
        # Forward the caller's token so database and storage policies both apply.
        self.headers = {"apikey": os.environ["SUPABASE_PUBLISHABLE_KEY"],
                        "Authorization": request.headers["authorization"]}

    async def send(self, method, path, **options):
        try:
            response = await self.http.request(
                method, self.base + path, headers={**self.headers, **options.pop("headers", {})},
                timeout=60, **options
            )
            if response.status_code in (401, 403, 404):
                raise HTTPException(response.status_code, "Material unavailable.")
            if response.status_code in (400, 409):
                raise HTTPException(409, "Check study set limits and refresh before retrying.")
            response.raise_for_status()
            return response
        except httpx.HTTPError:
            raise HTTPException(503, "Storage unavailable. Try again.") from None

    async def rows(self, table, method="GET", **options):
        response = await self.send(method, "/rest/v1/" + table,
                                   headers={"Prefer": "return=representation"}, **options)
        return response.json()

    async def one(self, table, item, method="GET", **options):
        params = {"id": f"eq.{item}"}
        if table == "study_sets":
            params["user_id"] = f"eq.{self.owner}"
        rows = await self.rows(table, method, params=params, **options)
        if not rows:
            raise HTTPException(404, "Material not found.")
        return rows[0]

    def path(self, document):
        return f"{self.owner}/{document['study_set_id']}/{document['id']}"

    async def remove(self, document):
        await self.send("DELETE", "/storage/v1/object/study-materials",
                        json={"prefixes": [self.path(document)]})
        await self.one("documents", document["id"], "DELETE")
