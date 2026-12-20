import logging
import os
from uuid import UUID

import httpx
from fastapi import Header, HTTPException, Request
from pydantic import BaseModel


class Identity(BaseModel, frozen=True):
    user_id: UUID
    session_id: UUID


async def identify(request: Request, authorization: str = Header("")) -> Identity:
    if not authorization.startswith("Bearer ") or not authorization[7:].strip():
        raise HTTPException(401, "Sign in again")
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY")
    if not url.startswith("https://") or not key:
        raise HTTPException(503, "Authentication unavailable")
    try:
        # Supabase verifies the JWT before invoking this parameterless function.
        result = await request.app.state.http.post(
            f"{url}/rest/v1/rpc/mindreps_session",
            headers={"apikey": key, "Authorization": authorization},
            json={},
        )
        if result.status_code == 401:
            raise HTTPException(401, "Sign in again")
        result.raise_for_status()
        data = result.json()
        if data is None:
            raise HTTPException(401, "Sign in again")
        return Identity.model_validate(data)
    except httpx.HTTPStatusError as error:
        response = error.response
        # Provider messages can contain sensitive details. Report only the category.
        if response.status_code == 404 and b'PGRST202' in response.content:
            logging.warning("Supabase cannot find mindreps_session. Check the active session migration and schema cache.")
        else:
            logging.warning("Supabase session check returned HTTP %d.", response.status_code)
    except httpx.RequestError as error:
        logging.warning("Supabase session connection failed (%s).", type(error).__name__)
    except ValueError:
        logging.warning("Invalid Supabase session response.")
    raise HTTPException(503, "Authentication unavailable")
