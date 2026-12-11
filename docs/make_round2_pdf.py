#!/usr/bin/env python
"""Render docs/ROUND2_SUBMISSION.md to a dependency-free PDF.

This mirrors the app's own simple PDF renderer (standard Helvetica fonts, no
external libraries) so the submission PDF can be regenerated on any machine
with Python 3.
"""

from __future__ import annotations

import io
import re
import textwrap
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs" / "ROUND2_SUBMISSION.md"
TARGET = ROOT / "docs" / "ROUND2_SUBMISSION.pdf"


def to_ascii(value: str) -> str:
    replacements = {
        "\u2014": "-",
        "\u2013": "-",
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u00b7": "-",
        "\u2265": ">=",
        "\u2264": "<=",
        "\u2192": "->",
        "\u00a7": "Section ",
        "\u2022": "-",
        "\u00e9": "e",
        "\u00f6": "o",
        "\u00fc": "u",
    }
    for old, new in replacements.items():
        value = value.replace(old, new)
    return value


def markdown_to_lines(markdown: str) -> list[str]:
    lines: list[str] = []
    in_code = False

    for raw in markdown.splitlines():
        line = raw.rstrip()

        if line.startswith("```"):
            in_code = not in_code
            lines.append("" if in_code else "")
            continue
        if in_code:
            lines.append("    " + line)
            continue

        line = re.sub(r"^#{1,6}\s*", "", line)
        line = re.sub(r"^>\s?", "", line)
        line = line.replace("**", "").replace("__", "")
        line = re.sub(r"(?<!\w)\*([^*]+)\*(?!\w)", r"\1", line)
        line = re.sub(r"`([^`]+)`", r"\1", line)
        line = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1 (\2)", line)
        line = line.replace("- [x]", "[DONE]").replace("- [ ]", "[ ]")
        line = re.sub(r"^\s*[-*]\s+", "- ", line)
        if line.strip() in {"---", "***", "___"}:
            lines.append("")
            continue
        if line.startswith("|"):
            cells = [cell.strip() for cell in line.strip("|").split("|")]
            if all(set(cell) <= set("-: ") for cell in cells):
                continue
            lines.append(" | ".join(cells))
            continue

        lines.append(to_ascii(line))

    # Collapse runs of blank lines.
    collapsed: list[str] = []
    for line in lines:
        if not line.strip() and collapsed and not collapsed[-1].strip():
            continue
        collapsed.append(line)
    return collapsed


def render_pdf(title: str, lines: list[str]) -> bytes:
    wrapped: list[str] = []
    for raw in lines:
        if not raw.strip():
            wrapped.append("")
            continue
        for sub in textwrap.wrap(raw, width=96, replace_whitespace=False):
            wrapped.append(sub)

    lines_per_page = 48
    pages = [wrapped[i : i + lines_per_page] for i in range(0, max(1, len(wrapped)), lines_per_page)]

    def pdf_escape(value: str) -> str:
        safe = value.encode("latin-1", "replace").decode("latin-1")
        return safe.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

    objects: list[bytes] = []
    objects.append(b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")
    page_obj_ids = [5 + i * 2 for i in range(len(pages))]
    kids = " ".join(f"{pid} 0 R" for pid in page_obj_ids)
    objects.append(f"2 0 obj\n<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>\nendobj\n".encode("ascii"))
    objects.append(b"3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n")
    objects.append(b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n")

    for page_idx, page_lines in enumerate(pages):
        page_id = 5 + page_idx * 2
        content_id = page_id + 1
        stream = ["BT", "/F2 14 Tf", "50 760 Td"]
        if page_idx == 0:
            stream.append(f"({pdf_escape(title)}) Tj")
            stream.append("0 -26 Td")
        stream.append("/F1 9 Tf")
        for line in page_lines:
            stream.append(f"({pdf_escape(line)}) Tj")
            stream.append("0 -14 Td")
        stream.append("ET")
        stream_bytes = "\n".join(stream).encode("latin-1")

        objects.append(
            f"{page_id} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {content_id} 0 R >>\nendobj\n".encode("ascii")
        )
        objects.append(
            f"{content_id} 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream\nendobj\n"
        )

    out = io.BytesIO()
    out.write(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(out.tell())
        out.write(obj)
    xref_pos = out.tell()
    out.write(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    out.write(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.write(f"{off:010d} 00000 n \n".encode("ascii"))
    out.write(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return out.getvalue()


def main() -> int:
    markdown = SOURCE.read_text(encoding="utf-8")
    # The PDF title is rendered separately; drop the duplicate H1.
    if markdown.startswith("# "):
        markdown = markdown.split("\n", 1)[1].lstrip("\n")
    lines = markdown_to_lines(markdown)
    TARGET.write_bytes(render_pdf("BriefReady - Round 2 Submission", lines))
    print(f"Wrote {TARGET} ({TARGET.stat().st_size} bytes, {len(lines)} lines)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
