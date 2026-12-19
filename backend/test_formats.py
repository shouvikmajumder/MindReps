from io import BytesIO
from zipfile import ZipFile

import pytest
from fastapi import HTTPException
from pypdf import PdfWriter

from validation import validate


def test_pdf():
    data = BytesIO()
    writer = PdfWriter()
    writer.add_blank_page(width=100, height=100)
    writer.write(data)
    assert validate("chapter.PDF", data.getvalue()) == "pdf"


@pytest.mark.parametrize("kind,path,root,subtype", [
    ("docx", "word/document.xml", "document", "wordprocessingml.document"),
    ("pptx", "ppt/presentation.xml", "presentation", "presentationml.presentation"),
])
def test_office_package(kind, path, root, subtype):
    data = BytesIO()
    mime = f"application/vnd.openxmlformats-officedocument.{subtype}.main+xml"
    with ZipFile(data, "w") as package:
        package.writestr("[Content_Types].xml",
                         f'<Types><Override PartName="/{path}" ContentType="{mime}"/></Types>')
        package.writestr(path, f"<{root}/>")
    assert validate(f"lecture.{kind}", data.getvalue()) == kind
    with pytest.raises(HTTPException):
        validate("other.docx" if kind == "pptx" else "other.pptx", data.getvalue())
