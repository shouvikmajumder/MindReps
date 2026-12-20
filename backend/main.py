import asyncio
import re
from contextlib import asynccontextmanager, suppress

import httpx
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, SecretStr

from identity import Identity, identify
from store import Store
from study_sets import router as sets_router
from documents import router as documents_router


async def cleanup(store):
    while True:
        await asyncio.sleep(60)
        store.sweep()


@asynccontextmanager
async def lifespan(app):
    app.state.store = Store()
    async with httpx.AsyncClient(timeout=8, trust_env=False) as http:
        app.state.http = http
        task = asyncio.create_task(cleanup(app.state.store))
        try:
            yield
        finally:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
            app.state.store.entries.clear()


app = FastAPI(lifespan=lifespan)
app.include_router(sets_router)
app.include_router(documents_router)


@app.get("/health")
def health():
    return {"status": "ok"}


class Connection(BaseModel):
    api_key: SecretStr


@app.exception_handler(RequestValidationError)
async def validation_error(request, error):
    # FastAPI's default errors can echo submitted credentials.
    return Response(status_code=422)


@app.get("/api/v1/openai")
async def status(request: Request, response: Response, owner: Identity = Depends(identify)):
    response.headers["Cache-Control"] = "no-store"
    return {"connected": bool(request.app.state.store.get(owner))}


@app.delete("/api/v1/openai")
async def disconnect(request: Request, owner: Identity = Depends(identify)):
    request.app.state.store.remove(owner)
    return {"connected": False}


@app.put("/api/v1/openai")
async def connect(body: Connection, request: Request, owner: Identity = Depends(identify)):
    key = body.api_key.get_secret_value().strip()
    if not re.fullmatch(r"[!-~]{1,1024}", key):
        raise HTTPException(422, "Invalid key")
    store = request.app.state.store
    ticket = store.begin(owner)
    try:
        result = await request.app.state.http.get(
            "https://api.openai.com/v1/models", headers={"Authorization": f"Bearer {key}"}
        )
        if result.status_code == 401:
            raise HTTPException(422, "Invalid key")
        if result.status_code in (403, 429):
            raise HTTPException(result.status_code, "Check permissions or usage limits")
        result.raise_for_status()
        if not store.finish(owner, ticket, key):
            raise HTTPException(409, "Connection superseded")
        return {"connected": True}
    except httpx.HTTPError:
        raise HTTPException(503, "OpenAI unavailable") from None
    finally:
        store.finish(owner, ticket)
