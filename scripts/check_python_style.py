"""Run Ruff on infrastructure and published, owner-authored programs."""

import argparse
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def scalar_field(lines: list[str], name: str) -> str | None:
    """Read the two plain frontmatter fields needed for target selection."""
    for line in lines:
        if not line.startswith(f"{name}:"):
            continue
        value = line.split(":", 1)[1].strip()
        if value.startswith(('"', "'")):
            closing_quote = value.find(value[0], 1)
            if closing_quote > 0:
                return value[1:closing_quote]
        return value.split(" #", 1)[0].strip()
    return None


def published_implementations() -> list[Path]:
    implementations = set()
    for path in sorted((ROOT / "conceptbase").rglob("*.md")):
        lines = path.read_text(encoding="utf-8").splitlines()
        if not lines or lines[0].strip() != "---":
            continue
        try:
            end = lines.index("---", 1)
        except ValueError as error:
            raise ValueError(
                f"{path.relative_to(ROOT)}: invalid frontmatter: {error}"
            ) from error
        frontmatter = lines[1:end]
        if scalar_field(frontmatter, "status") != "published":
            continue
        implementation = scalar_field(frontmatter, "implementation")
        if not implementation:
            raise ValueError(
                f"{path.relative_to(ROOT)}: published concept needs implementation"
            )
        target = (ROOT / implementation).resolve()
        if not target.is_relative_to(ROOT / "codebase") or target.suffix != ".py":
            raise ValueError(
                f"{path.relative_to(ROOT)}: implementation must be in codebase/"
            )
        if not target.is_file():
            raise ValueError(f"{path.relative_to(ROOT)}: missing {implementation}")
        implementations.add(target)
    return sorted(implementations)


def targets() -> list[str]:
    files = set(published_implementations())
    for directory in ("scripts", "tests"):
        files.update((ROOT / directory).rglob("*.py"))
    return [str(path.relative_to(ROOT)) for path in sorted(files)]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("lint", "format", "list"))
    args = parser.parse_args()
    try:
        paths = targets()
    except (OSError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1

    if args.mode == "list":
        print("\n".join(paths))
        return 0

    command = [sys.executable, "-m", "ruff"]
    command += ["check"] if args.mode == "lint" else ["format", "--check"]
    print(f"Checking {len(paths)} Python files with Ruff {args.mode}.")
    return subprocess.run([*command, *paths], cwd=ROOT, check=False).returncode


if __name__ == "__main__":
    raise SystemExit(main())
