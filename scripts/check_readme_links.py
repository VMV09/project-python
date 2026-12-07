"""Validate local links in README files, including exact path casing."""

import os
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
IGNORED_DIRS = {".git", ".venv", "node_modules", "dist", ".astro"}
INLINE_LINK = re.compile(r"!?\[[^\]]*\]\(\s*(<[^>]+>|[^\s)]+)")
REFERENCE_LINK = re.compile(r"^\s*\[[^\]]+\]:\s*(<[^>]+>|\S+)")
HTML_LINK = re.compile(r"\b(?:href|src)\s*=\s*[\"']([^\"']+)[\"']")
HEADING = re.compile(r"^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$")


def readmes():
    found = []
    for directory, subdirectories, filenames in os.walk(ROOT):
        subdirectories[:] = sorted(set(subdirectories) - IGNORED_DIRS)
        found.extend(
            Path(directory) / filename
            for filename in filenames
            if filename.lower() == "readme.md"
        )
    yield from sorted(found)


def links(path):
    in_fence = False
    for line_number, line in enumerate(
        path.read_text(encoding="utf-8").splitlines(), 1
    ):
        if re.match(r"^\s*(```|~~~)", line):
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        for pattern in (INLINE_LINK, REFERENCE_LINK, HTML_LINK):
            for match in pattern.finditer(line):
                yield line_number, match.group(1).strip("<>")


def exact_case_exists(path):
    """Check component spelling even on case-insensitive local filesystems."""
    path = Path(os.path.normpath(path.absolute()))
    parent = Path(path.anchor)
    for part in path.parts[1:]:
        try:
            if part not in {entry.name for entry in parent.iterdir()}:
                return False
        except (OSError, NotADirectoryError):
            return False
        parent /= part
    return True


def heading_anchors(path):
    anchors = set()
    duplicates = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        match = HEADING.match(line)
        if not match:
            continue
        title = re.sub(r"<[^>]*>", "", match.group(1)).lower()
        title = re.sub(r"[^\w\s-]", "", title, flags=re.UNICODE)
        slug = re.sub(r"\s+", "-", title.strip())
        count = duplicates.get(slug, 0)
        duplicates[slug] = count + 1
        anchors.add(f"{slug}-{count}" if count else slug)
    return anchors


def main():
    failures = []
    checked = 0
    for readme in readmes():
        for line_number, target in links(readme):
            parts = urlsplit(target)
            if parts.scheme or parts.netloc or target.startswith("//"):
                continue
            if not parts.path and not parts.fragment:
                continue
            checked += 1
            destination = readme.parent / unquote(parts.path) if parts.path else readme
            if not exact_case_exists(destination):
                failures.append(
                    f"{readme.relative_to(ROOT)}:{line_number}: missing {target}"
                )
                continue
            if parts.fragment and destination.suffix.lower() == ".md":
                fragment = unquote(parts.fragment).lower()
                if fragment not in heading_anchors(destination):
                    failures.append(
                        f"{readme.relative_to(ROOT)}:{line_number}: "
                        f"missing anchor {target}"
                    )
    if failures:
        print("\n".join(failures), file=sys.stderr)
        return 1
    print(f"Checked {checked} local README links.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
