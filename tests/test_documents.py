"""Text extraction from uploaded plans (.docx, .pdf, .txt, .md)."""
import io
import zipfile

import pytest

from app.documents import extract_text

DOCX_XML = ('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
            '<w:p><w:r><w:t>Relies on [2011] 9 </w:t></w:r><w:r><w:t>S.C.R. 382.</w:t></w:r></w:p>'
            '<w:p><w:r><w:t>Second paragraph.</w:t></w:r></w:p></w:body></w:document>')


def make_docx(xml=DOCX_XML):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("word/document.xml", xml)
    return buf.getvalue()


def test_docx_text_joins_runs_and_keeps_paragraphs():
    assert extract_text("brief.docx", make_docx()) == "Relies on [2011] 9 S.C.R. 382.\nSecond paragraph."


def test_txt_is_decoded():
    assert extract_text("brief.txt", b"Relies on [2019] 5 S.C.R. 579") == "Relies on [2019] 5 S.C.R. 579"


@pytest.mark.parametrize("name,data", [("brief.exe", b"x"), ("brief.docx", b"not a zip"), ("brief.pdf", b"%PDF-broken"),
                                       ("empty.txt", b"   ")])
def test_bad_files_raise_a_readable_error(name, data):
    with pytest.raises(ValueError):
        extract_text(name, data)


def test_docx_with_a_dtd_is_rejected():
    bomb = '<?xml version="1.0"?><!DOCTYPE d [<!ENTITY a "aaaa"><!ENTITY b "&a;&a;&a;">]>' + DOCX_XML
    with pytest.raises(ValueError):
        extract_text("bomb.docx", make_docx(bomb))


def test_docx_with_a_utf16_dtd_is_rejected():
    bomb = '<?xml version="1.0" encoding="UTF-16"?><!DOCTYPE d [<!ENTITY a "aaaa">]>' + DOCX_XML
    with pytest.raises(ValueError):
        extract_text("bomb16.docx", make_docx(bomb.encode("utf-16")))
