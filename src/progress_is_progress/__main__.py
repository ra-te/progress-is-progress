"""Entry point for running Progress is Progress."""

from __future__ import annotations

import os
import sys

from progress_is_progress.app import run_app


def main() -> None:
    debug = "--debug" in sys.argv or os.environ.get("PIP_DEBUG") == "1"
    run_app(debug=debug)


if __name__ == "__main__":
    main()
