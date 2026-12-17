"""
High-precision 9-sheet SVG -> AutoCAD DXF converter for SubstationCAD 3D.
Translates the exact 2D CAD SVG sheets (BV-01 .. BV-09, viewBox 0..1320 x 0..840)
into uniform ISO A3 Landscape (420 x 297 mm) sheets arranged in a 3x3 CAD grid
in ModelSpace so geometry, tables, boxes, hatches, clearances, and title blocks
match the A3 Vector PDF 1:1.

Supports:
- AutoCAD R2010 (AC1024) via `ezdxf` when available (LWPOLYLINE, HATCH, TrueType Arial VN)
- Zero-dependency pure-Python DXF generator (works identically in browser Pyodide WASM)
"""

from __future__ import annotations

import io
import math
import re
import xml.etree.ElementTree as ET
from typing import Any, Dict, List, Optional, Sequence, Tuple


Point2D = Tuple[float, float]
Matrix2D = Tuple[float, float, float, float, float, float]  # (a, b, c, d, e, f)

# A3 Landscape CAD sheet grid constants (mm)
PAGE_W_MM = 420.0
PAGE_H_MM = 297.0
STEP_X_MM = 460.0
STEP_Y_MM = 340.0
DEFAULT_SVG_W = 1320.0
DEFAULT_SVG_H = 840.0

LAYER_SPECS: List[Tuple[str, int, str]] = [
    ("KHUNG_GIAY_A3", 8, "DASHED"),
    ("KHUNG_TEN", 7, "CONTINUOUS"),
    ("NET_CO_BAN", 7, "CONTINUOUS"),
    ("NET_PHU", 8, "DASHED"),
    ("KICH_THUOC", 4, "CONTINUOUS"),
    ("TIM_TRUC", 1, "CENTER"),
    ("TRUNG_AP", 1, "CONTINUOUS"),
    ("HA_AP", 5, "CONTINUOUS"),
    ("PHA_A", 2, "CONTINUOUS"),
    ("PHA_B", 3, "CONTINUOUS"),
    ("PHA_C", 1, "CONTINUOUS"),
    ("PHA_N_PE", 8, "CONTINUOUS"),
    ("TIEP_DIA", 3, "CONTINUOUS"),
    ("HATCH_BT", 8, "CONTINUOUS"),
    ("CANH_BAO", 1, "CONTINUOUS"),
    ("TEXT", 7, "CONTINUOUS"),
]


def _mat_identity() -> Matrix2D:
    return (1.0, 0.0, 0.0, 1.0, 0.0, 0.0)


def _mat_mul(m1: Matrix2D, m2: Matrix2D) -> Matrix2D:
    a1, b1, c1, d1, e1, f1 = m1
    a2, b2, c2, d2, e2, f2 = m2
    return (
        a1 * a2 + c1 * b2,
        b1 * a2 + d1 * b2,
        a1 * c2 + c1 * d2,
        b1 * c2 + d1 * d2,
        a1 * e2 + c1 * f2 + e1,
        b1 * e2 + d1 * f2 + f1,
    )


def _mat_apply(m: Matrix2D, x: float, y: float) -> Point2D:
    a, b, c, d, e, f = m
    return (a * x + c * y + e, b * x + d * y + f)


def _parse_transform(expr: Optional[str]) -> Matrix2D:
    if not expr:
        return _mat_identity()
    cur = _mat_identity()
    for fn, raw_args in re.findall(r"([a-zA-Z]+)\s*\(([^)]*)\)", expr):
        nums = [float(v) for v in re.findall(r"[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?", raw_args)]
        loc = _mat_identity()
        name = fn.lower()
        if name == "translate" and len(nums) >= 1:
            tx = nums[0]
            ty = nums[1] if len(nums) >= 2 else 0.0
            loc = (1.0, 0.0, 0.0, 1.0, tx, ty)
        elif name == "scale" and len(nums) >= 1:
            sx = nums[0]
            sy = nums[1] if len(nums) >= 2 else sx
            loc = (sx, 0.0, 0.0, sy, 0.0, 0.0)
        elif name == "rotate" and len(nums) >= 1:
            rad = math.radians(nums[0])
            ca, sa = math.cos(rad), math.sin(rad)
            if len(nums) >= 3:
                cx, cy = nums[1], nums[2]
                t1 = (1.0, 0.0, 0.0, 1.0, cx, cy)
                rot = (ca, sa, -sa, ca, 0.0, 0.0)
                t2 = (1.0, 0.0, 0.0, 1.0, -cx, -cy)
                loc = _mat_mul(_mat_mul(t1, rot), t2)
            else:
                loc = (ca, sa, -sa, ca, 0.0, 0.0)
        elif name == "matrix" and len(nums) >= 6:
            loc = (nums[0], nums[1], nums[2], nums[3], nums[4], nums[5])
        cur = _mat_mul(cur, loc)
    return cur


def _sanitize_svg(svg_str: str) -> str:
    # Escape bare ampersands and unescaped `<digit` inside text labels so XML parses strictly
    s = re.sub(r"&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)", "&amp;", svg_str)
    s = re.sub(r"<(?=\d)", "&lt;", s)
    return s


def _parse_float(val: Any, default: float = 0.0) -> float:
    if val is None:
        return default
    m = re.search(r"[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?", str(val))
    return float(m.group(0)) if m else default


def _parse_points(raw: Optional[str]) -> List[Point2D]:
    if not raw:
        return []
    nums = [float(v) for v in re.findall(r"[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?", raw)]
    return [(nums[i], nums[i + 1]) for i in range(0, len(nums) - 1, 2)]


def _tessellate_arc(
    x1: float, y1: float, rx: float, ry: float, phi_deg: float,
    large_arc: int, sweep: int, x2: float, y2: float, steps: int = 16
) -> List[Point2D]:
    """Convert SVG elliptical arc command into crisp polyline segments."""
    if (x1 == x2 and y1 == y2) or rx == 0 or ry == 0:
        return [(x2, y2)]
    rx, ry = abs(rx), abs(ry)
    phi = math.radians(phi_deg % 360.0)
    cp, sp = math.cos(phi), math.sin(phi)
    dx2, dy2 = (x1 - x2) * 0.5, (y1 - y2) * 0.5
    x1p = cp * dx2 + sp * dy2
    y1p = -sp * dx2 + cp * dy2

    lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
    if lam > 1.0:
        s_lam = math.sqrt(lam)
        rx *= s_lam
        ry *= s_lam

    rx2, ry2 = rx * rx, ry * ry
    x1p2, y1p2 = x1p * x1p, y1p * y1p
    num = max(0.0, rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2)
    den = rx2 * y1p2 + ry2 * x1p2
    factor = math.sqrt(num / den) if den > 1e-12 else 0.0
    if large_arc == sweep:
        factor = -factor
    cxp = factor * (rx * y1p) / ry
    cyp = factor * -(ry * x1p) / rx
    cx = cp * cxp - sp * cyp + (x1 + x2) * 0.5
    cy = sp * cxp + cp * cyp + (y1 + y2) * 0.5

    def angle(ux: float, uy: float, vx: float, vy: float) -> float:
        dot = ux * vx + uy * vy
        nrm = math.hypot(ux, uy) * math.hypot(vx, vy)
        val = max(-1.0, min(1.0, dot / nrm)) if nrm > 1e-12 else 1.0
        a = math.acos(val)
        return -a if (ux * vy - uy * vx) < 0 else a

    ux, uy = (x1p - cxp) / rx, (y1p - cyp) / ry
    vx, vy = (-x1p - cxp) / rx, (-y1p - cyp) / ry
    theta1 = angle(1.0, 0.0, ux, uy)
    dtheta = angle(ux, uy, vx, vy)
    if sweep == 0 and dtheta > 0:
        dtheta -= 2.0 * math.pi
    elif sweep == 1 and dtheta < 0:
        dtheta += 2.0 * math.pi

    n = max(6, int(abs(dtheta) / (math.pi / steps)) + 1)
    pts: List[Point2D] = []
    for i in range(1, n + 1):
        t = theta1 + dtheta * (i / n)
        ex, ey = rx * math.cos(t), ry * math.sin(t)
        pts.append((cp * ex - sp * ey + cx, sp * ex + cp * ey + cy))
    return pts


def _parse_svg_path(d_str: str) -> List[Tuple[List[Point2D], bool]]:
    """Parse SVG `<path d='...'>` into list of `(points, closed)` polylines."""
    if not d_str:
        return []
    tokens = re.findall(r"[MLHVCSQTAZmlhvcsqtaz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?", d_str)
    subpaths: List[Tuple[List[Point2D], bool]] = []
    cur_pts: List[Point2D] = []
    cx = cy = 0.0
    sx = sy = 0.0
    last_ctrl_c: Optional[Point2D] = None
    last_ctrl_q: Optional[Point2D] = None
    cmd = ""
    i = 0

    def is_num(tok: str) -> bool:
        return tok[0] in "0123456789+-."

    while i < len(tokens):
        if not is_num(tokens[i]):
            cmd = tokens[i]
            i += 1
            if cmd in ("Z", "z"):
                if cur_pts:
                    subpaths.append((cur_pts, True))
                    cur_pts = []
                cx, cy = sx, sy
                last_ctrl_c = last_ctrl_q = None
                continue
        if not cmd:
            i += 1
            continue

        rel = cmd.islower()
        ucmd = cmd.upper()

        if ucmd == "M":
            if i + 1 >= len(tokens):
                break
            nx, ny = float(tokens[i]), float(tokens[i + 1])
            i += 2
            if rel and (cur_pts or sx or sy):
                nx += cx
                ny += cy
            if cur_pts:
                subpaths.append((cur_pts, False))
            cx, cy = nx, ny
            sx, sy = nx, ny
            cur_pts = [(cx, cy)]
            cmd = "l" if rel else "L"
            last_ctrl_c = last_ctrl_q = None
        elif ucmd == "L":
            if i + 1 >= len(tokens):
                break
            nx, ny = float(tokens[i]), float(tokens[i + 1])
            i += 2
            if rel:
                nx += cx
                ny += cy
            cx, cy = nx, ny
            cur_pts.append((cx, cy))
            last_ctrl_c = last_ctrl_q = None
        elif ucmd == "H":
            if i >= len(tokens):
                break
            nx = float(tokens[i]) + (cx if rel else 0.0)
            i += 1
            cx = nx
            cur_pts.append((cx, cy))
            last_ctrl_c = last_ctrl_q = None
        elif ucmd == "V":
            if i >= len(tokens):
                break
            ny = float(tokens[i]) + (cy if rel else 0.0)
            i += 1
            cy = ny
            cur_pts.append((cx, cy))
            last_ctrl_c = last_ctrl_q = None
        elif ucmd in ("C", "S"):
            if ucmd == "C":
                if i + 5 >= len(tokens):
                    break
                x1, y1 = float(tokens[i]), float(tokens[i + 1])
                x2, y2 = float(tokens[i + 2]), float(tokens[i + 3])
                x3, y3 = float(tokens[i + 4]), float(tokens[i + 5])
                i += 6
                if rel:
                    x1 += cx; y1 += cy; x2 += cx; y2 += cy; x3 += cx; y3 += cy
            else:
                if i + 3 >= len(tokens):
                    break
                if last_ctrl_c:
                    x1, y1 = 2 * cx - last_ctrl_c[0], 2 * cy - last_ctrl_c[1]
                else:
                    x1, y1 = cx, cy
                x2, y2 = float(tokens[i]), float(tokens[i + 1])
                x3, y3 = float(tokens[i + 2]), float(tokens[i + 3])
                i += 4
                if rel:
                    x2 += cx; y2 += cy; x3 += cx; y3 += cy
            for k in range(1, 13):
                t = k / 12.0
                mt = 1.0 - t
                px = mt**3 * cx + 3 * mt**2 * t * x1 + 3 * mt * t**2 * x2 + t**3 * x3
                py = mt**3 * cy + 3 * mt**2 * t * y1 + 3 * mt * t**2 * y2 + t**3 * y3
                cur_pts.append((px, py))
            last_ctrl_c = (x2, y2)
            last_ctrl_q = None
            cx, cy = x3, y3
        elif ucmd in ("Q", "T"):
            if ucmd == "Q":
                if i + 3 >= len(tokens):
                    break
                x1, y1 = float(tokens[i]), float(tokens[i + 1])
                x2, y2 = float(tokens[i + 2]), float(tokens[i + 3])
                i += 4
                if rel:
                    x1 += cx; y1 += cy; x2 += cx; y2 += cy
            else:
                if i + 1 >= len(tokens):
                    break
                if last_ctrl_q:
                    x1, y1 = 2 * cx - last_ctrl_q[0], 2 * cy - last_ctrl_q[1]
                else:
                    x1, y1 = cx, cy
                x2, y2 = float(tokens[i]), float(tokens[i + 1])
                i += 2
                if rel:
                    x2 += cx; y2 += cy
            for k in range(1, 11):
                t = k / 10.0
                mt = 1.0 - t
                px = mt**2 * cx + 2 * mt * t * x1 + t**2 * x2
                py = mt**2 * cy + 2 * mt * t * y1 + t**2 * y2
                cur_pts.append((px, py))
            last_ctrl_q = (x1, y1)
            last_ctrl_c = None
            cx, cy = x2, y2
        elif ucmd == "A":
            if i + 6 >= len(tokens):
                break
            rx, ry = float(tokens[i]), float(tokens[i + 1])
            rot = float(tokens[i + 2])
            large = int(float(tokens[i + 3]))
            sweep = int(float(tokens[i + 4]))
            nx, ny = float(tokens[i + 5]), float(tokens[i + 6])
            i += 7
            if rel:
                nx += cx; ny += cy
            cur_pts.extend(_tessellate_arc(cx, cy, rx, ry, rot, large, sweep, nx, ny))
            cx, cy = nx, ny
            last_ctrl_c = last_ctrl_q = None
        else:
            i += 1

    if cur_pts:
        subpaths.append((cur_pts, False))
    return subpaths


def _classify_layer(stroke: str, fill: str, dash: str = "") -> str:
    c = (stroke or fill or "").strip().lower()
    if "warnhatch" in (fill or "").lower():
        return "CANH_BAO"
    if any(h in (fill or "").lower() for h in ("conchatch", "soilhatch", "leanhatch", "pestripe")):
        return "HATCH_BT"
    if dash and "," in dash:
        parts = [float(x) for x in re.findall(r"\d+\.?\d*", dash)]
        if len(parts) >= 4:
            return "TIM_TRUC"
        return "NET_PHU"
    if c in ("#ca8a04", "#facc15", "#eab308"):
        return "PHA_A"
    if c in ("#15803d", "#22c55e", "#16a34a", "#4ade80"):
        return "PHA_B"
    if c in ("#b91c1c", "#dc2626", "#f87171", "#ef4444"):
        return "TRUNG_AP"
    if c in ("#0369a1", "#38bdf8"):
        return "HA_AP"
    if c in ("#0284c7",):
        return "KICH_THUOC"
    if c in ("#1e293b", "#475569", "#94a3b8", "#cbd5e1"):
        return "PHA_N_PE"
    if c in ("#b45309", "#fbbf24"):
        return "PHA_A"
    return "NET_CO_BAN"


def _clean_cad_symbols(s: str) -> str:
    """Replace UI emoji/symbol glyphs absent from standard AutoCAD Arial/SHX fonts."""
    return (
        s.replace("✓", "[OK]")
        .replace("✗", "[X]")
        .replace("⚠", "[!]")
        .replace("⚡", "!")
        .replace("▽", "CT:")
        .strip()
    )


def _dxf_unicode(s: str) -> str:
    """Encode non-ASCII characters using AutoCAD `\\U+XXXX` escapes for universal R12/R2010 safety."""
    out: List[str] = []
    for ch in s:
        code = ord(ch)
        if code < 128:
            out.append(ch)
        else:
            out.append(f"\\U+{code:04X}")
    return "".join(out)


def _extract_hatch_lines(pts: List[Point2D], kind: str, step_mm: float = 2.6) -> List[Tuple[Point2D, Point2D]]:
    """Generate simple crisp diagonal hatch lines clipped inside an axis-aligned or polygonal bounding box."""
    if len(pts) < 3:
        return []
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    if (x1 - x0) < step_mm * 0.35 or (y1 - y0) < step_mm * 0.35:
        return []
    lines: List[Tuple[Point2D, Point2D]] = []
    # Check ray-cast polygon containment along scanlines rotated 45 deg
    dx = x1 - x0
    dy = y1 - y0
    if "warn" in kind:
        sp = max(step_mm * 0.7, min(step_mm * 1.4, min(dx, dy) * 0.25))
    elif "soil" in kind:
        sp = step_mm * 1.35
    else:
        sp = step_mm

    # Exact scanline intersection for diagonal y = x + c (45 deg)
    c_min = (y0 - x1)
    c_max = (y1 - x0)
    n_steps = min(80, max(1, int((c_max - c_min) / sp) + 1))
    actual_sp = (c_max - c_min) / max(1, n_steps)
    n_pts = len(pts)
    for k in range(1, n_steps):
        c = c_min + k * actual_sp
        hits: List[float] = []
        for idx in range(n_pts):
            ax, ay = pts[idx]
            bx, by = pts[(idx + 1) % n_pts]
            # Line (x(t) - y(t) + c = 0): d = (x - y + c)
            da = ax - ay + c
            db = bx - by + c
            if (da <= 0 < db) or (db <= 0 < da):
                t = da / (da - db)
                hits.append(ax + t * (bx - ax))
        hits.sort()
        for j in range(0, len(hits) - 1, 2):
            hx1, hx2 = hits[j], hits[j + 1]
            if hx2 - hx1 > 0.25:
                lines.append(((hx1, hx1 + c), (hx2, hx2 + c)))
    return lines


class _DxfSceneCollector:
    """Walks an SVG sheet tree and emits true 1:1 millimeter DXF primitives."""

    def __init__(self, ox: float, oy: float, svg_w: float, svg_h: float, cad_mm_per_px: Optional[float] = None):
        self.ox = ox
        self.oy = oy
        self.svg_w = svg_w
        self.svg_h = svg_h
        if cad_mm_per_px and cad_mm_per_px > 0:
            self.scale = cad_mm_per_px
            self.frame_w = svg_w * self.scale
            self.frame_h = svg_h * self.scale
            self.x_pad = 0.0
            self.y_pad = 0.0
        else:
            self.scale = 4200.0 / max(1.0, svg_w)
            self.frame_w = 4200.0
            self.frame_h = 2970.0
            self.x_pad = 0.0
            self.y_pad = (self.frame_h - svg_h * self.scale) * 0.5
        self.primitives: List[Tuple[str, Any]] = []

    def to_cad(self, sx: float, sy: float) -> Point2D:
        return (
            self.ox + self.x_pad + sx * self.scale,
            self.oy + self.y_pad + (self.svg_h - sy) * self.scale,
        )

    def _add_poly(self, pts: List[Point2D], layer: str, closed: bool = True, fill: str = ""):
        if len(pts) < 2:
            return
        self.primitives.append(("POLY", (pts, layer, closed)))
        low_fill = (fill or "").lower()
        if closed and any(h in low_fill for h in ("conchatch", "soilhatch", "leanhatch", "warnhatch", "pestripe")):
            self.primitives.append(("HATCH", (pts, low_fill, "CANH_BAO" if "warn" in low_fill else "HATCH_BT")))

    def _emit_marker(self, p_from: Point2D, p_to: Point2D, is_start: bool, kind: str, layer: str):
        dx, dy = p_to[0] - p_from[0], p_to[1] - p_from[1]
        seg_len = math.hypot(dx, dy)
        if seg_len < 1e-4:
            return
        ux, uy = dx / seg_len, dy / seg_len
        px, py = (p_from if is_start else p_to)
        if "dimtick" in kind:
            # 45-deg AutoCAD architectural tick slash scaled proportionally to CAD sheet
            sz = 3.8 * self.scale
            ang = math.atan2(uy, ux) + math.pi / 4.0
            tx, ty = sz * math.cos(ang), sz * math.sin(ang)
            self.primitives.append(("LINE", ((px - tx, py - ty), (px + tx, py + ty), layer)))
        elif "arrow" in kind:
            sz = 5.2 * self.scale
            dir_s = 1.0 if is_start else -1.0
            bx, by = px + dir_s * ux * sz, py + dir_s * uy * sz
            nx, ny = -uy * (sz * 0.35), ux * (sz * 0.35)
            self.primitives.append(("POLY", ([(px, py), (bx + nx, by + ny), (bx - nx, by - ny)], layer, True)))

    def walk(self, node: ET.Element, cur_mat: Matrix2D, inherited_style: Dict[str, str]):
        tag = node.tag.split("}")[-1].lower()
        if tag in ("defs", "pattern", "marker", "title", "desc"):
            return

        mat = _mat_mul(cur_mat, _parse_transform(node.attrib.get("transform")))
        style = dict(inherited_style)
        for k in ("stroke", "fill", "stroke-dasharray", "font-size", "font-weight", "text-anchor"):
            if k in node.attrib and node.attrib[k]:
                style[k] = node.attrib[k]

        stroke = style.get("stroke", "none")
        fill = style.get("fill", "none")
        dash = style.get("stroke-dasharray", "")
        layer = _classify_layer(stroke, fill, dash)

        if tag == "rect":
            x = _parse_float(node.attrib.get("x"))
            y = _parse_float(node.attrib.get("y"))
            w = _parse_float(node.attrib.get("width"))
            h = _parse_float(node.attrib.get("height"))
            # Skip full-page white backdrop rectangle or subtle translucent label backing pills
            is_backdrop = (w >= self.svg_w - 5 and h >= self.svg_h - 5 and stroke.lower() == "none")
            is_pill = (stroke.lower() == "none" and node.attrib.get("opacity"))
            is_hatch = "url(" in fill.lower()
            is_table_fill = fill.lower() not in ("none", "", "#ffffff", "#fff") and stroke.lower() != "none"
            if not is_backdrop and not is_pill and w > 0 and h > 0:
                if stroke.lower() != "none" or is_hatch or is_table_fill:
                    corners = [
                        self.to_cad(*_mat_apply(mat, x, y)),
                        self.to_cad(*_mat_apply(mat, x + w, y)),
                        self.to_cad(*_mat_apply(mat, x + w, y + h)),
                        self.to_cad(*_mat_apply(mat, x, y + h)),
                    ]
                    self._add_poly(corners, layer, closed=True, fill=fill)

        elif tag == "line":
            x1 = _parse_float(node.attrib.get("x1"))
            y1 = _parse_float(node.attrib.get("y1"))
            x2 = _parse_float(node.attrib.get("x2"))
            y2 = _parse_float(node.attrib.get("y2"))
            if stroke.lower() != "none":
                p1 = self.to_cad(*_mat_apply(mat, x1, y1))
                p2 = self.to_cad(*_mat_apply(mat, x2, y2))
                self.primitives.append(("LINE", (p1, p2, layer)))
                ms = (node.attrib.get("marker-start") or "").lower()
                me = (node.attrib.get("marker-end") or "").lower()
                if ms:
                    self._emit_marker(p1, p2, True, ms, layer)
                if me:
                    self._emit_marker(p1, p2, False, me, layer)

        elif tag in ("polyline", "polygon"):
            pts_raw = _parse_points(node.attrib.get("points"))
            if len(pts_raw) >= 2 and (stroke.lower() != "none" or "url(" in fill.lower() or fill.lower() not in ("none", "", "#ffffff")):
                pts = [self.to_cad(*_mat_apply(mat, px, py)) for px, py in pts_raw]
                self._add_poly(pts, layer, closed=(tag == "polygon"), fill=fill)

        elif tag == "circle":
            cx = _parse_float(node.attrib.get("cx"))
            cy = _parse_float(node.attrib.get("cy"))
            r = _parse_float(node.attrib.get("r"))
            if r > 0 and (stroke.lower() != "none" or fill.lower() != "none"):
                c_cad = self.to_cad(*_mat_apply(mat, cx, cy))
                edge_cad = self.to_cad(*_mat_apply(mat, cx + r, cy))
                r_cad = math.hypot(edge_cad[0] - c_cad[0], edge_cad[1] - c_cad[1])
                if r_cad > 0.05 * self.scale:
                    self.primitives.append(("CIRCLE", (c_cad[0], c_cad[1], r_cad, layer)))

        elif tag == "path":
            d_str = node.attrib.get("d") or ""
            for sp_pts, is_closed in _parse_svg_path(d_str):
                if len(sp_pts) >= 2:
                    pts = [self.to_cad(*_mat_apply(mat, px, py)) for px, py in sp_pts]
                    self._add_poly(pts, layer, closed=is_closed, fill=fill)

        elif tag == "text":
            raw_text = "".join(node.itertext())
            clean_text = _clean_cad_symbols(re.sub(r"\s+", " ", raw_text).strip())
            if clean_text:
                x = _parse_float(node.attrib.get("x"))
                y = _parse_float(node.attrib.get("y"))
                p0 = self.to_cad(*_mat_apply(mat, x, y))
                p1 = self.to_cad(*_mat_apply(mat, x + 10.0, y))
                rot_deg = math.degrees(math.atan2(p1[1] - p0[1], p1[0] - p0[0]))
                fs_px = _parse_float(style.get("font-size"), 10.0)
                h_mm = max(1.2, fs_px * self.scale * 0.68)
                anchor = (style.get("text-anchor") or "start").lower()
                text_layer = "KICH_THUOC" if layer == "KICH_THUOC" else ("TRUNG_AP" if layer == "TRUNG_AP" else ("HA_AP" if layer == "HA_AP" else "TEXT"))
                self.primitives.append(("TEXT", (clean_text, p0[0], p0[1], h_mm, rot_deg, anchor, text_layer)))
            return  # already consumed child <tspan> text via itertext()

        for child in node:
            self.walk(child, mat, style)


def _collect_all_sheets(svg_pages: List[str]) -> List[_DxfSceneCollector]:
    parsed: List[Tuple[int, ET.Element, float, float, Optional[float]]] = []
    for idx, svg_raw in enumerate(svg_pages):
        if not svg_raw or "<svg" not in svg_raw:
            continue
        root = ET.fromstring(_sanitize_svg(svg_raw))
        vb = root.attrib.get("viewBox")
        svg_w, svg_h = DEFAULT_SVG_W, DEFAULT_SVG_H
        if vb:
            parts = [float(v) for v in re.findall(r"[-+]?(?:\d+\.?\d*|\.\d+)", vb)]
            if len(parts) == 4 and parts[2] > 0 and parts[3] > 0:
                svg_w, svg_h = parts[2], parts[3]
        raw_mm_px = root.attrib.get("data-cad-mm-per-px")
        mm_per_px = float(raw_mm_px) if raw_mm_px else None
        parsed.append((idx, root, svg_w, svg_h, mm_per_px))

    if not parsed:
        return []

    # Group into Row 1 (Detail/Tables ~3m tall) and Row 2 (Full Site/Foundation 1:1 mm ~10-20m tall)
    # Preserves 1 DXF unit = 1 mm everywhere so DLI / DIST reads exact millimeter labels!
    def sheet_dims(item: Tuple[int, ET.Element, float, float, Optional[float]]) -> Tuple[float, float]:
        _, _, sw, sh, mpx = item
        if mpx and mpx > 0:
            return (sw * mpx, sh * mpx)
        return (4200.0, 2970.0)

    small_items = [it for it in parsed if sheet_dims(it)[1] <= 4500.0]
    large_items = [it for it in parsed if sheet_dims(it)[1] > 4500.0]

    placed: Dict[int, Tuple[float, float]] = {}
    cols_per_row = 6
    cur_x = 0.0
    cur_y = 0.0
    row_max_h = 0.0
    for pos_i, it in enumerate(small_items):
        idx = it[0]
        fw, fh = sheet_dims(it)
        if pos_i > 0 and pos_i % cols_per_row == 0:
            cur_x = 0.0
            cur_y -= (row_max_h + 750.0)
            row_max_h = 0.0
        placed[idx] = (cur_x, cur_y)
        cur_x += fw + 550.0
        row_max_h = max(row_max_h, fh)

    cur_x2 = 0.0
    row2_y = (max(sheet_dims(it)[1] for it in small_items) + 1800.0) if small_items else 0.0
    for it in large_items:
        idx = it[0]
        fw, _ = sheet_dims(it)
        placed[idx] = (cur_x2, row2_y)
        cur_x2 += fw + 1800.0

    scenes: List[_DxfSceneCollector] = []
    for idx, root, svg_w, svg_h, mm_per_px in parsed:
        ox, oy = placed[idx]
        collector = _DxfSceneCollector(ox, oy, svg_w, svg_h, mm_per_px)
        fw, fh = collector.frame_w, collector.frame_h
        collector.primitives.append((
            "POLY",
            ([(ox, oy), (ox + fw, oy), (ox + fw, oy + fh), (ox, oy + fh)], "KHUNG_GIAY_A3", True),
        ))
        scale_tag = "TY LE CAD 1:1 (DLI = mm thuc te)" if mm_per_px else "KHUNG A3 CHUAN"
        sheet_no = (root.attrib.get("data-sheet-no") or f"TO-{idx + 1:02d}").strip()
        sheet_title = (root.attrib.get("data-sheet-title") or "").strip()
        hdr_label = f"TO {idx + 1:02d}: {sheet_no}" + (f" — {sheet_title}" if sheet_title else "") + f" ({scale_tag})"
        hdr_h = max(45.0, fh * 0.017)
        collector.primitives.append((
            "TEXT",
            (hdr_label, ox + hdr_h, oy + fh + hdr_h * 0.45, hdr_h, 0.0, "start", "KHUNG_GIAY_A3"),
        ))
        collector.walk(root, _mat_identity(), {})
        scenes.append(collector)
    return scenes


def _export_via_ezdxf(scenes: List[_DxfSceneCollector]) -> bytes:
    import ezdxf
    from ezdxf.enums import TextEntityAlignment

    doc = ezdxf.new("R2010", setup=True)
    # Register TrueType Arial style for crisp Vietnamese diacritics in AutoCAD
    if "VN_ARIAL" not in doc.styles:
        doc.styles.add("VN_ARIAL", font="arial.ttf")

    for ds in doc.dimstyles:
        ds.dxf.dimlfac = 1.0
        ds.dxf.dimdec = 1
        ds.dxf.dimtzin = 8
        ds.dxf.dimtxt = 35.0
        ds.dxf.dimasz = 28.0
        ds.dxf.dimtxsty = "VN_ARIAL"

    for lname, aci, ltype in LAYER_SPECS:
        lt = ltype if ltype in doc.linetypes else "CONTINUOUS"
        if lname not in doc.layers:
            doc.layers.add(lname, color=aci, linetype=lt)
        else:
            doc.layers.get(lname).color = aci

    msp = doc.modelspace()
    for sc in scenes:
        for kind, data in sc.primitives:
            if kind == "POLY":
                pts, layer, closed = data
                msp.add_lwpolyline(pts, close=closed, dxfattribs={"layer": layer})
            elif kind == "LINE":
                p1, p2, layer = data
                msp.add_line(p1, p2, dxfattribs={"layer": layer})
            elif kind == "CIRCLE":
                cx, cy, r, layer = data
                msp.add_circle((cx, cy), r, dxfattribs={"layer": layer})
            elif kind == "HATCH":
                pts, low_fill, hlayer = data
                ht = msp.add_hatch(color=(1 if "warn" in low_fill else 8), dxfattribs={"layer": hlayer})
                hscale = max(0.45, sc.scale * 0.35)
                if "conc" in low_fill:
                    ht.set_pattern_fill("AR-CONC", scale=hscale)
                elif "lean" in low_fill:
                    ht.set_pattern_fill("ANSI37", scale=hscale * 1.3)
                elif "soil" in low_fill:
                    ht.set_pattern_fill("ANSI31", scale=hscale * 1.8)
                else:
                    ht.set_pattern_fill("ANSI31", scale=hscale * 1.2)
                ht.paths.add_polyline_path(pts, is_closed=True)
            elif kind == "TEXT":
                txt_val, x, y, h_mm, rot_deg, anchor, layer = data
                align = (
                    TextEntityAlignment.CENTER if anchor == "middle"
                    else (TextEntityAlignment.RIGHT if anchor == "end" else TextEntityAlignment.LEFT)
                )
                msp.add_text(
                    txt_val,
                    height=h_mm,
                    rotation=rot_deg,
                    dxfattribs={"layer": layer, "style": "VN_ARIAL"},
                ).set_placement((x, y), align=align)

    if scenes:
        xs = [s.ox for s in scenes] + [s.ox + s.frame_w for s in scenes]
        ys = [s.oy for s in scenes] + [s.oy + s.frame_h * 1.04 for s in scenes]
        doc.header["$INSUNITS"] = 4
        doc.header["$MEASUREMENT"] = 1
        doc.header["$DIMSTYLE"] = "Standard"
        doc.header["$DIMLFAC"] = 1.0
        doc.header["$DIMDEC"] = 1
        doc.header["$DIMTZIN"] = 8
        doc.header["$DIMTXT"] = 35.0
        doc.header["$DIMASZ"] = 28.0
        doc.header["$DIMTXSTY"] = "VN_ARIAL"
        doc.header["$EXTMIN"] = (min(xs) - 250.0, min(ys) - 250.0, 0.0)
        doc.header["$EXTMAX"] = (max(xs) + 250.0, max(ys) + 250.0, 0.0)

    buf = io.StringIO()
    doc.write(buf)
    return buf.getvalue().encode("utf-8")


def _export_pure_python_r2010(scenes: List[_DxfSceneCollector]) -> bytes:
    """Zero-dependency pure-Python AutoCAD R2010 (AC1024) UTF-8 DXF writer for browser Pyodide."""
    from .dxf_r2010_tpl import DXF_PREFIX, DXF_SUFFIX, MSP_OWNER, START_HANDLE

    handle = START_HANDLE
    ent: List[str] = []

    def next_h() -> str:
        nonlocal handle
        h = f"{handle:X}"
        handle += 1
        return h

    def add_line(p1: Point2D, p2: Point2D, layer: str):
        ent.extend([
            "0", "LINE",
            "5", next_h(),
            "330", MSP_OWNER,
            "100", "AcDbEntity",
            "8", layer,
            "100", "AcDbLine",
            "10", f"{p1[0]:.4f}", "20", f"{p1[1]:.4f}", "30", "0.0",
            "11", f"{p2[0]:.4f}", "21", f"{p2[1]:.4f}", "31", "0.0",
        ])

    def add_poly(pts: List[Point2D], layer: str, closed: bool):
        if len(pts) < 2:
            return
        ent.extend([
            "0", "LWPOLYLINE",
            "5", next_h(),
            "330", MSP_OWNER,
            "100", "AcDbEntity",
            "8", layer,
            "100", "AcDbPolyline",
            "90", str(len(pts)),
            "70", "1" if closed else "0",
        ])
        for px, py in pts:
            ent.extend(["10", f"{px:.4f}", "20", f"{py:.4f}"])

    for sc in scenes:
        for kind, data in sc.primitives:
            if kind == "LINE":
                p1, p2, layer = data
                add_line(p1, p2, layer)
            elif kind == "POLY":
                pts, layer, closed = data
                add_poly(pts, layer, closed)
            elif kind == "CIRCLE":
                cx, cy, r, layer = data
                ent.extend([
                    "0", "CIRCLE",
                    "5", next_h(),
                    "330", MSP_OWNER,
                    "100", "AcDbEntity",
                    "8", layer,
                    "100", "AcDbCircle",
                    "10", f"{cx:.4f}", "20", f"{cy:.4f}", "30", "0.0",
                    "40", f"{r:.4f}",
                ])
            elif kind == "HATCH":
                pts, low_fill, hlayer = data
                for h_p1, h_p2 in _extract_hatch_lines(pts, low_fill, step_mm=max(2.8, 9.0 * sc.scale)):
                    add_line(h_p1, h_p2, hlayer)
            elif kind == "TEXT":
                txt_val, x, y, h_mm, rot_deg, anchor, layer = data
                halign = 1 if anchor == "middle" else (2 if anchor == "end" else 0)
                ent.extend([
                    "0", "TEXT",
                    "5", next_h(),
                    "330", MSP_OWNER,
                    "100", "AcDbEntity",
                    "8", layer,
                    "100", "AcDbText",
                    "10", f"{x:.4f}", "20", f"{y:.4f}", "30", "0.0",
                    "40", f"{h_mm:.4f}",
                    "1", txt_val.replace("\n", " "),
                    "50", f"{rot_deg:.2f}",
                    "7", "VN_ARIAL",
                ])
                if halign != 0:
                    ent.extend(["72", str(halign), "11", f"{x:.4f}", "21", f"{y:.4f}", "31", "0.0"])
                ent.extend(["100", "AcDbText"])

    xs = [s.ox for s in scenes] + [s.ox + s.frame_w for s in scenes]
    ys = [s.oy for s in scenes] + [s.oy + s.frame_h * 1.04 for s in scenes]
    prefix = (
        DXF_PREFIX.replace("__HANDSEED__", f"{handle + 16:X}")
        .replace("__EXTMIN_X__", f"{(min(xs) - 250.0):.2f}")
        .replace("__EXTMIN_Y__", f"{(min(ys) - 250.0):.2f}")
        .replace("__EXTMAX_X__", f"{(max(xs) + 250.0):.2f}")
        .replace("__EXTMAX_Y__", f"{(max(ys) + 250.0):.2f}")
    )
    body = "\n".join(ent) + ("\n" if ent else "")
    return (prefix + body + DXF_SUFFIX).encode("utf-8")


def export_drawings_dxf_bytes(svg_pages: List[str]) -> bytes:
    """Convert rendered SVG sheets (BV-01 .. BV-09) into an AutoCAD R2010 DXF drawing matching the PDF layout 1:1."""
    scenes = _collect_all_sheets(svg_pages)
    if not scenes:
        raise ValueError("Khong co ban ve SVG hop le de xuat DXF.")
    try:
        return _export_via_ezdxf(scenes)
    except ImportError:
        return _export_pure_python_r2010(scenes)
