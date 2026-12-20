from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field

from materials import Materials

router = APIRouter(prefix="/api/v1/study-sets")


class Details(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=150)
    coverage_instructions: str = Field(default="", max_length=4000)


@router.post("", status_code=201)
async def create(details: Details, db: Materials = Depends()):
    return (await db.rows("study_sets", "POST", json=details.model_dump()))[0]


@router.get("")
async def library(db: Materials = Depends()):
    return await db.rows("study_sets", params={
        "user_id": f"eq.{db.owner}", "order": "updated_at.desc",
        "select": "*,documents(*)",
    })


@router.get("/{item}")
async def detail(item: UUID, db: Materials = Depends()):
    result = await db.one("study_sets", item)
    result["documents"] = await db.rows("documents", params={"study_set_id": f"eq.{item}"})
    return result


@router.patch("/{item}")
async def edit(item: UUID, details: Details, db: Materials = Depends()):
    return await db.one("study_sets", item, "PATCH", json={
        **details.model_dump(), "updated_at": datetime.now(timezone.utc).isoformat()
    })


@router.delete("/{item}", status_code=204)
async def delete(item: UUID, db: Materials = Depends()):
    study_set = await detail(item, db)
    # Keep the parent until every private object has been removed.
    for document in study_set["documents"]:
        await db.remove(document)
    await db.one("study_sets", item, "DELETE")
