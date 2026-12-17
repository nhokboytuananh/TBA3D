"""
Build script for static Netlify deployment of SubstationCAD 3D.
Assembles `dist/` containing:
  - Static web frontend (`web/` -> `dist/`)
  - Python EVN engineering engine (`engine/*.py` -> `dist/py/engine/`) for browser Pyodide WASM
  - Lossless EVNCPC 2026 Word templates (`templates/*.docx` -> `dist/py/templates/`)
"""

from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"


def build() -> None:
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir(parents=True, exist_ok=True)

    # 1. Copy static web frontend
    shutil.copytree(ROOT / "web", DIST, dirs_exist_ok=True)

    # 2. Copy Python engineering engine modules & versioned norm JSON data (excluding __pycache__)
    py_engine_dst = DIST / "py" / "engine"
    py_engine_dst.mkdir(parents=True, exist_ok=True)
    for py_file in sorted((ROOT / "engine").glob("*.py")):
        shutil.copy2(py_file, py_engine_dst / py_file.name)
    for json_file in sorted((ROOT / "engine").glob("*.json")):
        shutil.copy2(json_file, py_engine_dst / json_file.name)
    norms_src = ROOT / "engine" / "norms"
    if norms_src.exists():
        norms_dst = py_engine_dst / "norms"
        norms_dst.mkdir(parents=True, exist_ok=True)
        for nf in sorted(norms_src.iterdir()):
            if nf.is_file() and nf.suffix.lower() in (".json", ".md"):
                shutil.copy2(nf, norms_dst / nf.name)

    # 3. Copy lossless Word templates (.docx)
    py_tpl_dst = DIST / "py" / "templates"
    py_tpl_dst.mkdir(parents=True, exist_ok=True)
    tpl_dir = ROOT / "templates"
    if tpl_dir.exists():
        for docx_file in sorted(tpl_dir.glob("*.docx")):
            shutil.copy2(docx_file, py_tpl_dst / docx_file.name)

    total_files = sum(1 for p in DIST.rglob("*") if p.is_file())
    total_mb = sum(p.stat().st_size for p in DIST.rglob("*") if p.is_file()) / (1024 * 1024)
    print(f"Built Netlify publish directory: {DIST} ({total_files} files, {total_mb:.2f} MB)")


if __name__ == "__main__":
    build()
