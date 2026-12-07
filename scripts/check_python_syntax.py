"""Check Python syntax without executing programs or creating bytecode files."""

import sys
import tokenize
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIRECTORIES = ("codebase", "scripts", "tests")


def main() -> int:
    failures = []
    checked = 0
    for directory in DIRECTORIES:
        for path in sorted((ROOT / directory).rglob("*.py")):
            if any(
                part.startswith(".") or part == "__pycache__" for part in path.parts
            ):
                continue
            checked += 1
            try:
                with tokenize.open(path) as source_file:
                    source = source_file.read()
                compile(source, str(path.relative_to(ROOT)), "exec")
            except (SyntaxError, UnicodeError) as error:
                failures.append(f"{path.relative_to(ROOT)}: {error}")

    if failures:
        print("\n".join(failures), file=sys.stderr)
        return 1
    print(f"Checked syntax of {checked} Python files.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
