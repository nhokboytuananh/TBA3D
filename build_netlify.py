"""
Static build script for Vercel & Netlify deployment of SubstationCAD 3D.
Assembles `dist/` containing:
  - Static web frontend (`web/` -> `dist/`)
  - Python EVN engineering engine (`engine/*.py`, `engine/*.json`, `engine/norms/*` -> `dist/py/engine/`) for browser Pyodide WASM
  - Lossless EVNCPC 2026 Word templates (`templates/*.docx` -> `dist/py/templates/`)
  - Deployment version manifest (`dist/version.json`) & cache-busting stamps in `dist/index.html`
"""

from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import shutil
import subprocess

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
APP_VERSION = "2.8.2"


def _read_git_head_sha(root: Path) -> str:
    """Read HEAD commit SHA directly from .git without requiring git on PATH."""
    git_dir = root / ".git"
    head_file = git_dir / "HEAD"
    if not head_file.is_file():
        return ""
    head = head_file.read_text(encoding="utf-8").strip()
    if not head.startswith("ref:"):
        return head if len(head) >= 7 else ""
    ref_rel = head.split(":", 1)[1].strip()
    ref_file = git_dir / ref_rel
    if ref_file.is_file():
        return ref_file.read_text(encoding="utf-8").strip()
    packed = git_dir / "packed-refs"
    if packed.is_file():
        for line in packed.read_text(encoding="utf-8").splitlines():
            if not line or line.startswith("#") or line.startswith("^"):
                continue
            parts = line.split(" ", 1)
            if len(parts) == 2 and parts[1].strip() == ref_rel:
                return parts[0].strip()
    return ""


def _resolve_commit_info() -> tuple[str, str, str]:
    """Return (short_sha, full_sha, platform) from CI env vars or local git."""
    for env_key, plat in (
        ("VERCEL_GIT_COMMIT_SHA", "vercel"),
        ("COMMIT_REF", "netlify"),
        ("GITHUB_SHA", "github"),
    ):
        val = (os.environ.get(env_key) or "").strip()
        if val:
            return val[:7], val, plat
    try:
        full = subprocess.check_output(
            ["git", "-C", str(ROOT), "rev-parse", "HEAD"],
            stderr=subprocess.DEVNULL,
            text=True,
        ).strip()
        if full:
            return full[:7], full, "local"
    except Exception:
        pass
    try:
        full = _read_git_head_sha(ROOT)
        if full:
            return full[:7], full, "local"
    except Exception:
        pass
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M")
    return stamp, stamp, "static"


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

    # 4. Write dist/version.json & stamp cache-busting + commit badge into dist/index.html
    short_sha, full_sha, platform = _resolve_commit_info()
    built_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    ver_payload = {
        "app_version": APP_VERSION,
        "commit": short_sha,
        "commit_full": full_sha,
        "built_at": built_at,
        "platform": platform,
        "drawings_standard": "EVNCPC/QNPC 2026 (TBA-101..TBA-139D)",
    }
    (DIST / "version.json").write_text(
        json.dumps(ver_payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    idx_path = DIST / "index.html"
    idx_html = idx_path.read_text(encoding="utf-8")
    idx_html = re.sub(r'/styles\.css(?:\?v=[^"]*)?', f"/styles.css?v={short_sha}", idx_html)
    idx_html = re.sub(r'/js/main\.js(?:\?v=[^"]*)?', f"/js/main.js?v={short_sha}", idx_html)
    badge_txt = f"v{APP_VERSION} · {short_sha}"
    idx_html = re.sub(
        r'(<span id="buildVersionBadge"[^>]*>)[^<]*(</span>)',
        rf"\g<1>{badge_txt}\g<2>",
        idx_html,
    )
    idx_html = re.sub(
        r'(<span id="helpBuildVersion"[^>]*>)[^<]*(</span>)',
        rf"\g<1>{badge_txt} ({built_at})\g<2>",
        idx_html,
    )
    build_script = f'<script>window.__SCAD_BUILD__={json.dumps(ver_payload, ensure_ascii=False)};</script>'
    idx_html = idx_html.replace("</head>", f"  {build_script}\n</head>", 1)
    idx_path.write_text(idx_html, encoding="utf-8")

    # 5. Strict build integrity assertions (fail fast if any critical asset is missing or stale)
    required = [
        "index.html",
        "version.json",
        "favicon.ico",
        "assets/brand/evncpc-logo-transparent.png",
        "assets/brand/evncpc-star.png",
        "assets/brand/evncpc-power-bg.webp",
        "assets/samples/manifest.json",
        "assets/samples/TBA-139.svg.gz",
        "js/main.js",
        "js/sampleSvgLoader.js",
        "js/sampleTitleBlockOverlay.js",
        "js/evnBackdrop.js",
        "js/drawings2d.js",
        "js/cadSampleSheets.js",
        "js/cadSampleCabinet.js",
        "js/cadSampleGndSdnl.js",
        "js/cadEquipment.js",
        "js/substationBuilder.js",
        "js/inputSpotlight.js",
        "py/engine/sample_drawings_catalog.json",
        "py/engine/sample_drawings.py",
        "py/engine/catalog.py",
        "py/engine/calculator.py",
        "py/engine/exporters.py",
        "py/engine/norms_excel.py",
        "py/engine/svg_dxf.py",
        "py/engine/norms/tt38_2026_v1.json",
    ]
    missing = [rel for rel in required if not (DIST / rel).is_file()]
    if missing:
        raise RuntimeError(f"Build dist/ missing required files: {missing}")
    if "BV-01" in idx_html or "17 tờ A3" in idx_html:
        raise RuntimeError("Build dist/index.html still contains stale BV-01 / 17 tờ A3 text!")

    total_files = sum(1 for p in DIST.rglob("*") if p.is_file())
    total_mb = sum(p.stat().st_size for p in DIST.rglob("*") if p.is_file()) / (1024 * 1024)
    print(f"Built publish directory: {DIST} ({total_files} files, {total_mb:.2f} MB) | {badge_txt} [{platform}]")


if __name__ == "__main__":
    build()
