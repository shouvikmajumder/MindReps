from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

from defusedxml.ElementTree import fromstring
from fastapi import HTTPException
from pypdf import PdfReader

LIMIT = 25_000_000


def validate(filename, data):
    if not data or len(data) > LIMIT:
        raise HTTPException(413, "Choose a nonempty file up to 25 MB.")
    kind = Path(filename).suffix.lower()[1:]
    if not filename or len(filename) > 255 or any(c in filename for c in '/\\\r\n\x00'):
        raise HTTPException(422, "Choose a valid filename.")
    try:
        if kind == "txt":
            if not data.decode("utf-8-sig").strip() or b"\0" in data:
                raise ValueError
        elif kind == "pdf" and data.startswith(b"%PDF-"):
            reader = PdfReader(BytesIO(data), strict=True)
            if reader.is_encrypted or not len(reader.pages):
                raise ValueError
        elif kind in ("docx", "pptx"):
            path, root = ("word/document.xml", "document") if kind == "docx" else (
                "ppt/presentation.xml", "presentation"
            )
            with ZipFile(BytesIO(data)) as archive:
                content_type = ("wordprocessingml.document" if kind == "docx"
                                else "presentationml.presentation")
                expected = f"application/vnd.openxmlformats-officedocument.{content_type}.main+xml"
                # Only inspect required parts and bound expansion of compressed input.
                for part in ["[Content_Types].xml", path]:
                    if archive.getinfo(part).file_size > LIMIT:
                        raise ValueError
                    element = fromstring(archive.read(part))
                    if part != path and not any(
                        node.get("PartName") == "/" + path and node.get("ContentType") == expected
                        for node in element
                    ):
                        raise ValueError
                    if part == path and element.tag.split("}")[-1] != root:
                        raise ValueError
        else:
            raise ValueError
    except Exception:
        raise HTTPException(422, "Choose a readable PDF, DOCX, PPTX or UTF-8 TXT file.") from None
    return kind
