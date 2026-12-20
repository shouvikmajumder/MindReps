from urllib.parse import quote
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile
from starlette.concurrency import run_in_threadpool

from materials import Materials
from validation import LIMIT, validate

router = APIRouter(prefix="/api/v1")
bucket = "/storage/v1/object/study-materials/"


@router.post("/study-sets/{item}/documents", status_code=201)
async def upload(item: UUID, file: UploadFile, upload_id: UUID | None = None,
                 db: Materials = Depends()):
    await db.one("study_sets", item)
    data = await file.read(LIMIT + 1)
    kind = await run_in_threadpool(validate, file.filename or "", data)
    # A lost success response must not create a second copy on retry.
    if upload_id:
        existing = await db.rows("documents", params={
            "id": f"eq.{upload_id}", "study_set_id": f"eq.{item}",
        })
        if existing:
            if existing[0]["status"] == "ready":
                return existing[0]
            if existing[0]["status"] == "uploading":
                raise HTTPException(409, "Refresh and remove the incomplete upload before retrying.")
            await db.remove(existing[0])
    document = {"id": str(upload_id or uuid4()), "study_set_id": str(item), "file_type": kind,
                "original_filename": file.filename, "file_size": len(data)}
    path = db.path(document)
    await db.rows("documents", "POST", json={**document, "storage_path": path})
    try:
        await db.send("POST", bucket + path, content=data,
                      headers={"Content-Type": "application/octet-stream"})
    except HTTPException:
        await db.one("documents", document["id"], "PATCH", json={"status": "failed"})
        raise
    return await db.one("documents", document["id"], "PATCH", json={"status": "ready"})


@router.get("/documents/{item}/download")
async def download(item: UUID, db: Materials = Depends()):
    document = await db.one("documents", item)
    if document["status"] != "ready":
        raise HTTPException(409, "File is not ready.")
    result = await db.send("GET", bucket + db.path(document))
    name = quote(document["original_filename"], safe="")
    return Response(result.content, media_type="application/octet-stream", headers={
        "Content-Disposition": f"attachment; filename*=UTF-8''{name}",
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    })


@router.delete("/documents/{item}", status_code=204)
async def remove(item: UUID, db: Materials = Depends()):
    await db.remove(await db.one("documents", item))
