"""Plain text from an uploaded plan or design review (.docx, .pdf, .txt or .md)."""
import io
import re
import zipfile
from xml.etree import ElementTree
from xml.parsers import expat

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
MAX_DOCX_XML_BYTES = 20_000_000  # guards against zip bombs


def _refuse_dtd(*_):
    raise ValueError("This document declares a DTD, which a Word file never needs; it was not read.")


def _parse_without_dtd(xml):
    """Parse XML with expat refusing any DTD or entity declaration, whatever the encoding."""
    tree = ElementTree.TreeBuilder()
    p = expat.ParserCreate(namespace_separator="}")
    name = lambda n: "{" + n if "}" in n else n  # noqa: E731  expat "uri}tag" -> ElementTree "{uri}tag"
    p.StartElementHandler = lambda tag, attrs: tree.start(name(tag), {name(k): v for k, v in attrs.items()})
    p.EndElementHandler = lambda tag: tree.end(name(tag))
    p.CharacterDataHandler = tree.data
    p.StartDoctypeDeclHandler = _refuse_dtd
    p.EntityDeclHandler = _refuse_dtd
    try:
        p.Parse(xml, True)
    except expat.ExpatError as e:
        raise ValueError("Could not read this file. Is it a valid .docx?") from e
    return tree.close()


def _docx(data):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        info = z.getinfo("word/document.xml")
        if info.file_size > MAX_DOCX_XML_BYTES:
            raise ValueError("The document is too large to read.")
        xml = z.read(info)
    root = _parse_without_dtd(xml)
    paras = ["".join(t.text or "" for t in p.iter(f"{W}t")) for p in root.iter(f"{W}p")]
    return "\n".join(p for p in paras if p.strip())


def _pdf(data):
    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(data))
    return "\n".join((page.extract_text() or "") for page in reader.pages[:200])


def extract_text(filename, data):
    name = filename.lower()
    try:
        if name.endswith(".docx"):
            text = _docx(data)
        elif name.endswith(".pdf"):
            text = _pdf(data)
        elif name.endswith((".txt", ".md")):
            text = data.decode("utf-8", errors="replace")
        else:
            raise ValueError("Upload a .docx, .pdf or .txt file.")
    except (zipfile.BadZipFile, KeyError, ElementTree.ParseError) as e:
        raise ValueError("Could not read this file. Is it a valid .docx?") from e
    except ValueError:
        raise
    except Exception as e:  # pypdf raises many types for broken PDFs
        raise ValueError("Could not read this PDF.") from e
    text = re.sub(r"[ \t]+", " ", text).strip()
    if not text:
        raise ValueError("No text found in the file (a scanned PDF needs OCR first).")
    return text
