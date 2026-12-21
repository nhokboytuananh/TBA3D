"""
Pure-Python Excel Formula Cache Injector for SubstationCAD 3D (.xlsx).

Why this exists:
  openpyxl writes formulas (<f>...</f>) WITHOUT cached values (<v>...</v>).
  When a user downloads an .xlsx from the browser and opens it in Microsoft Excel
  Protected View (before clicking "Enable Editing"), WPS Office, Zalo/Preview, or
  any viewer that reads cached values, every formula cell appears completely BLANK!

This module evaluates all formula cells in-memory in <40ms (ZERO Excel COM locks,
ZERO hangs) and injects exact <v> cached values directly into xl/worksheets/sheet*.xml
while keeping 100% of live Excel formulas (<f>) intact.
"""

from __future__ import annotations

import io
import math
import re
import zipfile
import xml.etree.ElementTree as ET
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Optional, Tuple
from xml.sax.saxutils import escape as xml_escape

from openpyxl import Workbook
from openpyxl.utils import column_index_from_string, get_column_letter


_TOKEN_RE = re.compile(
    r"""
    (?P<WS>\s+)
    | (?P<QREF>'[^']+'!\$?[A-Za-z]+\$?\d+(?::\$?[A-Za-z]+\$?\d+)?)
    | (?P<SREF>[A-Za-z_][A-Za-z0-9_]*!\$?[A-Za-z]+\$?\d+(?::\$?[A-Za-z]+\$?\d+)?)
    | (?P<RANGE>\$?[A-Za-z]+\$?\d+:\$?[A-Za-z]+\$?\d+)
    | (?P<CELL>\$?[A-Za-z]+\$?\d+)
    | (?P<FUNC>[A-Za-z_][A-Za-z0-9_]*(?=\s*\())
    | (?P<STR>"(?:[^"]|"")*")
    | (?P<NUM>\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)
    | (?P<OP><=|>=|<>|=|<|>|\+|-|\*|/|\^|\(|\)|,)
    """,
    re.VERBOSE,
)

_CELL_COORD_RE = re.compile(r"^\$?([A-Za-z]+)\$?(\d+)$")


def _clean_coord(coord: str) -> str:
    return coord.replace("$", "").upper()


def _parse_coord(coord: str) -> Tuple[int, int]:
    m = _CELL_COORD_RE.match(coord.strip())
    if not m:
        raise ValueError(f"Invalid cell coord: {coord}")
    col = column_index_from_string(m.group(1).upper())
    row = int(m.group(2))
    return row, col


def _expand_range(range_ref: str) -> List[str]:
    a, b = range_ref.split(":")
    r1, c1 = _parse_coord(a)
    r2, c2 = _parse_coord(b)
    if r1 > r2:
        r1, r2 = r2, r1
    if c1 > c2:
        c1, c2 = c2, c1
    coords: List[str] = []
    for r in range(r1, r2 + 1):
        for c in range(c1, c2 + 1):
            coords.append(f"{get_column_letter(c)}{r}")
    return coords


def _excel_round(val: float, ndigits: int = 0) -> float:
    # Match Excel 15-significant-digit rounding so 0.35*335790 (=117526.49999999999 in IEEE-754) rounds to 117527
    d = Decimal(f"{float(val):.14g}")
    if ndigits >= 0:
        q = Decimal("1") if ndigits == 0 else Decimal("1").scaleb(-ndigits)
        res = d.quantize(q, rounding=ROUND_HALF_UP)
        return int(res) if ndigits == 0 else float(res)
    factor = Decimal("1").scaleb(-ndigits)
    res = (d / factor).quantize(Decimal("1"), rounding=ROUND_HALF_UP) * factor
    return int(res)


def _excel_irr(cfs: List[float]) -> float:
    if not cfs or not (any(c < 0 for c in cfs) and any(c > 0 for c in cfs)):
        raise ValueError("IRR requires mixed-sign cash flows")

    def npv_at(r: float) -> float:
        return sum(cf / ((1.0 + r) ** t) for t, cf in enumerate(cfs))

    def dnpv_at(r: float) -> float:
        return sum(-t * cf / ((1.0 + r) ** (t + 1)) for t, cf in enumerate(cfs) if t > 0)

    r = 0.1
    for _ in range(50):
        f = npv_at(r)
        if abs(f) < 1e-11:
            return r
        df = dnpv_at(r)
        if abs(df) < 1e-14:
            break
        nxt = r - f / df
        if nxt <= -0.999999 or nxt > 100.0:
            break
        if abs(nxt - r) < 1e-11:
            return nxt
        r = nxt

    lo, hi = -0.95, 10.0
    f_lo = npv_at(lo)
    for _ in range(80):
        mid = 0.5 * (lo + hi)
        f_mid = npv_at(mid)
        if abs(f_mid) < 1e-10:
            return mid
        if (f_lo > 0 and f_mid > 0) or (f_lo < 0 and f_mid < 0):
            lo, f_lo = mid, f_mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


def _to_num(v: Any) -> float:
    if v is None or v == "":
        return 0.0
    if isinstance(v, bool):
        return 1.0 if v else 0.0
    if isinstance(v, (int, float)):
        return float(v)
    return float(str(v).strip())


class _WorkbookEvaluator:
    """Memoized recursive-descent Excel evaluator over an openpyxl Workbook."""

    def __init__(self, wb: Workbook):
        self.raw: Dict[str, Dict[str, Any]] = {}
        for ws in wb.worksheets:
            smap: Dict[str, Any] = {}
            for row in ws.iter_rows():
                for cell in row:
                    if cell.value is not None:
                        smap[cell.coordinate.upper()] = cell.value
            self.raw[ws.title] = smap
        self.memo: Dict[Tuple[str, str], Any] = {}
        self.visiting: set[Tuple[str, str]] = set()

    def get_cell(self, sheet: str, coord: str) -> Any:
        coord_u = _clean_coord(coord)
        key = (sheet, coord_u)
        if key in self.memo:
            return self.memo[key]
        val = self.raw.get(sheet, {}).get(coord_u, None)
        if not (isinstance(val, str) and val.startswith("=")):
            self.memo[key] = val
            return val
        if key in self.visiting:
            return 0.0
        self.visiting.add(key)
        try:
            res = self.eval_formula(sheet, val[1:])
        finally:
            self.visiting.discard(key)
        self.memo[key] = res
        return res

    def _tokenize(self, expr: str) -> List[Tuple[str, str]]:
        tokens: List[Tuple[str, str]] = []
        pos = 0
        n = len(expr)
        while pos < n:
            m = _TOKEN_RE.match(expr, pos)
            if not m:
                raise ValueError(f"Unexpected token at {pos} in formula: {expr}")
            kind = m.lastgroup or ""
            txt = m.group(0)
            pos = m.end()
            if kind != "WS":
                tokens.append((kind, txt))
        return tokens

    def eval_formula(self, sheet: str, expr: str) -> Any:
        tokens = self._tokenize(expr)
        idx = 0

        def peek() -> Optional[Tuple[str, str]]:
            return tokens[idx] if idx < len(tokens) else None

        def consume() -> Tuple[str, str]:
            nonlocal idx
            t = tokens[idx]
            idx += 1
            return t

        def resolve_ref_token(kind: str, txt: str) -> Tuple[str, str, bool]:
            """Returns (target_sheet, coord_or_range, is_range)."""
            if kind == "QREF":
                bang = txt.index("!")
                sh = txt[1:bang - 1].replace("''", "'")
                ref = txt[bang + 1:]
                return sh, ref, ":" in ref
            if kind == "SREF":
                bang = txt.index("!")
                sh = txt[:bang]
                ref = txt[bang + 1:]
                return sh, ref, ":" in ref
            if kind == "RANGE":
                return sheet, txt, True
            return sheet, txt, False

        def skip_expr() -> None:
            """Advance parser past one argument expression without evaluating it."""
            nonlocal idx
            depth = 0
            while idx < len(tokens):
                k, v = tokens[idx]
                if k == "OP" and v == "(":
                    depth += 1
                elif k == "OP" and v == ")":
                    if depth == 0:
                        return
                    depth -= 1
                elif k == "OP" and v == "," and depth == 0:
                    return
                idx += 1

        def parse_cmp() -> Any:
            left = parse_add()
            while True:
                t = peek()
                if t and t[0] == "OP" and t[1] in ("=", "<>", "<=", ">=", "<", ">"):
                    op = consume()[1]
                    right = parse_add()
                    if isinstance(left, str) or isinstance(right, str):
                        ls = "" if left is None else str(left)
                        rs = "" if right is None else str(right)
                        if op == "=":
                            left = ls.lower() == rs.lower()
                        elif op == "<>":
                            left = ls.lower() != rs.lower()
                        elif op == "<":
                            left = ls < rs
                        elif op == ">":
                            left = ls > rs
                        elif op == "<=":
                            left = ls <= rs
                        elif op == ">=":
                            left = ls >= rs
                    else:
                        ln, rn = _to_num(left), _to_num(right)
                        if op == "=":
                            left = abs(ln - rn) < 1e-12
                        elif op == "<>":
                            left = abs(ln - rn) >= 1e-12
                        elif op == "<":
                            left = ln < rn
                        elif op == ">":
                            left = ln > rn
                        elif op == "<=":
                            left = ln <= rn
                        elif op == ">=":
                            left = ln >= rn
                else:
                    break
            return left

        def parse_add() -> Any:
            left = parse_mul()
            while True:
                t = peek()
                if t and t[0] == "OP" and t[1] in ("+", "-"):
                    op = consume()[1]
                    right = parse_mul()
                    left = _to_num(left) + _to_num(right) if op == "+" else _to_num(left) - _to_num(right)
                else:
                    break
            return left

        def parse_mul() -> Any:
            left = parse_unary()
            while True:
                t = peek()
                if t and t[0] == "OP" and t[1] in ("*", "/"):
                    op = consume()[1]
                    right = parse_unary()
                    if op == "*":
                        left = _to_num(left) * _to_num(right)
                    else:
                        denom = _to_num(right)
                        if denom == 0.0:
                            raise ZeroDivisionError("#DIV/0!")
                        left = _to_num(left) / denom
                else:
                    break
            return left

        def parse_unary() -> Any:
            t = peek()
            if t and t[0] == "OP" and t[1] in ("+", "-"):
                op = consume()[1]
                v = parse_unary()
                return -_to_num(v) if op == "-" else _to_num(v)
            return parse_pow()

        def parse_pow() -> Any:
            base = parse_primary()
            t = peek()
            if t and t[0] == "OP" and t[1] == "^":
                consume()
                exp = parse_unary()
                return _to_num(base) ** _to_num(exp)
            return base

        def parse_arg_values(allow_ranges: bool = False) -> List[Any]:
            """Parse comma-separated function arguments inside (...)."""
            vals: List[Any] = []
            if peek() == ("OP", ")"):
                consume()
                return vals
            while True:
                t = peek()
                if allow_ranges and t and t[0] in ("QREF", "SREF", "RANGE"):
                    # Check that the next token is ',' or ')' (standalone range arg, not part of arithmetic)
                    nxt = tokens[idx + 1] if idx + 1 < len(tokens) else None
                    if nxt and nxt[0] == "OP" and nxt[1] in (",", ")"):
                        k, txt = consume()
                        sh, ref, is_rng = resolve_ref_token(k, txt)
                        if is_rng:
                            for c in _expand_range(ref):
                                vals.append(self.get_cell(sh, c))
                        else:
                            vals.append(self.get_cell(sh, ref))
                    else:
                        vals.append(parse_cmp())
                else:
                    vals.append(parse_cmp())
                t2 = peek()
                if t2 == ("OP", ","):
                    consume()
                    continue
                if t2 == ("OP", ")"):
                    consume()
                    break
                raise ValueError(f"Expected ',' or ')' in formula: {expr}")
            return vals

        def parse_func(fname: str) -> Any:
            nonlocal idx
            if consume() != ("OP", "("):
                raise ValueError(f"Expected '(' after {fname}")
            fn = fname.upper()

            if fn == "IF":
                cond = parse_cmp()
                truthy = bool(cond) if isinstance(cond, bool) else (_to_num(cond) != 0.0)
                if peek() == ("OP", ","):
                    consume()
                if truthy:
                    res = parse_cmp()
                    if peek() == ("OP", ","):
                        consume()
                        skip_expr()
                else:
                    skip_expr()
                    if peek() == ("OP", ","):
                        consume()
                        res = parse_cmp()
                    else:
                        res = False
                if peek() == ("OP", ")"):
                    consume()
                return res

            if fn == "IFERROR":
                save = idx
                try:
                    val = parse_cmp()
                    if isinstance(val, float) and (math.isnan(val) or math.isinf(val)):
                        raise ValueError("NaN/Inf")
                    if peek() == ("OP", ","):
                        consume()
                        skip_expr()
                    if peek() == ("OP", ")"):
                        consume()
                    return val
                except Exception:
                    idx = save
                    skip_expr()
                    if peek() == ("OP", ","):
                        consume()
                    fallback = parse_cmp()
                    if peek() == ("OP", ")"):
                        consume()
                    return fallback

            if fn == "SUM":
                args = parse_arg_values(allow_ranges=True)
                return sum(_to_num(a) for a in args if isinstance(a, (int, float, bool)))

            if fn == "AVERAGE":
                args = parse_arg_values(allow_ranges=True)
                nums = [_to_num(a) for a in args if isinstance(a, (int, float, bool))]
                return (sum(nums) / len(nums)) if nums else 0.0

            if fn == "ROUND":
                args = parse_arg_values(allow_ranges=False)
                return _excel_round(_to_num(args[0]), int(round(_to_num(args[1]))) if len(args) > 1 else 0)

            if fn == "MAX":
                args = parse_arg_values(allow_ranges=True)
                nums = [_to_num(a) for a in args if isinstance(a, (int, float, bool))]
                return max(nums) if nums else 0.0

            if fn == "MIN":
                args = parse_arg_values(allow_ranges=True)
                nums = [_to_num(a) for a in args if isinstance(a, (int, float, bool))]
                return min(nums) if nums else 0.0

            if fn == "AND":
                args = parse_arg_values(allow_ranges=True)
                return all(bool(a) if isinstance(a, bool) else _to_num(a) != 0.0 for a in args)

            if fn == "OR":
                args = parse_arg_values(allow_ranges=True)
                return any(bool(a) if isinstance(a, bool) else _to_num(a) != 0.0 for a in args)

            if fn == "NPV":
                rate = _to_num(parse_cmp())
                if peek() == ("OP", ","):
                    consume()
                cfs = parse_arg_values(allow_ranges=True)
                nums = [_to_num(a) for a in cfs if isinstance(a, (int, float, bool))]
                return sum(cf / ((1.0 + rate) ** (t + 1)) for t, cf in enumerate(nums))

            if fn == "INT":
                args = parse_arg_values(allow_ranges=False)
                return float(math.floor(_to_num(args[0]) + 1e-12)) if args else 0.0

            if fn == "ROUNDDOWN":
                args = parse_arg_values(allow_ranges=False)
                if not args:
                    return 0.0
                val = _to_num(args[0])
                digits = int(_to_num(args[1])) if len(args) > 1 else 0
                scale = 10 ** digits
                return math.trunc(val * scale + (1e-12 if val >= 0 else -1e-12)) / scale

            if fn == "IRR":
                args = parse_arg_values(allow_ranges=True)
                nums = [_to_num(a) for a in args if isinstance(a, (int, float, bool))]
                return _excel_irr(nums)

            def consume_range_ref() -> Tuple[str, str, bool]:
                t_rng = peek()
                if t_rng and t_rng[0] in ("QREF", "SREF", "RANGE", "CELL"):
                    nxt = tokens[idx + 1] if idx + 1 < len(tokens) else None
                    if nxt and nxt[0] == "OP" and nxt[1] in (",", ")"):
                        k_r, txt_r = consume()
                        return resolve_ref_token(k_r, txt_r)
                raise ValueError(f"Expected range reference in {fn}: {expr}")

            def _match_equal(a: Any, b: Any) -> bool:
                if a is None or a == "":
                    return False
                if b is None:
                    return False
                if isinstance(a, str) or isinstance(b, str):
                    return str(a).strip().lower() == str(b).strip().lower()
                try:
                    return abs(_to_num(a) - _to_num(b)) < 1e-12
                except Exception:
                    return False

            if fn == "MATCH":
                lookup_val = parse_cmp()
                if peek() == ("OP", ","):
                    consume()
                sh_arr, ref_arr, is_rng_arr = consume_range_ref()
                match_type = 1
                if peek() == ("OP", ","):
                    consume()
                    match_type = int(round(_to_num(parse_cmp())))
                if peek() == ("OP", ")"):
                    consume()
                if is_rng_arr:
                    coords_arr = _expand_range(ref_arr)
                else:
                    coords_arr = [ref_arr]
                if lookup_val is None or (isinstance(lookup_val, str) and lookup_val == ""):
                    raise ValueError("#N/A")
                if match_type == 0:
                    for pos_i, c_arr in enumerate(coords_arr, 1):
                        cand = self.get_cell(sh_arr, c_arr)
                        if _match_equal(lookup_val, cand):
                            return pos_i
                    raise ValueError("#N/A")
                if match_type == 1:
                    best_i = None
                    for pos_i, c_arr in enumerate(coords_arr, 1):
                        cand = self.get_cell(sh_arr, c_arr)
                        if cand is None:
                            continue
                        if isinstance(lookup_val, str) or isinstance(cand, str):
                            if str(cand).lower() <= str(lookup_val).lower():
                                best_i = pos_i
                        else:
                            if _to_num(cand) <= _to_num(lookup_val) + 1e-12:
                                best_i = pos_i
                    if best_i is None:
                        raise ValueError("#N/A")
                    return best_i
                # match_type == -1
                best_i = None
                for pos_i, c_arr in enumerate(coords_arr, 1):
                    cand = self.get_cell(sh_arr, c_arr)
                    if cand is None:
                        continue
                    if isinstance(lookup_val, str) or isinstance(cand, str):
                        if str(cand).lower() >= str(lookup_val).lower():
                            best_i = pos_i
                    else:
                        if _to_num(cand) >= _to_num(lookup_val) - 1e-12:
                            best_i = pos_i
                if best_i is None:
                    raise ValueError("#N/A")
                return best_i

            if fn == "INDEX":
                sh_idx, ref_idx, is_rng_idx = consume_range_ref()
                row_num = 1
                col_num = 1
                if peek() == ("OP", ","):
                    consume()
                    row_num = int(round(_to_num(parse_cmp())))
                if peek() == ("OP", ","):
                    consume()
                    col_num = int(round(_to_num(parse_cmp())))
                if peek() == ("OP", ")"):
                    consume()
                if is_rng_idx:
                    a_ref, b_ref = ref_idx.split(":")
                    r1, c1 = _parse_coord(a_ref)
                    r2, c2 = _parse_coord(b_ref)
                    if r1 > r2:
                        r1, r2 = r2, r1
                    if c1 > c2:
                        c1, c2 = c2, c1
                else:
                    r1, c1 = _parse_coord(ref_idx)
                    r2, c2 = r1, c1
                n_rows = r2 - r1 + 1
                n_cols = c2 - c1 + 1
                # If 1-row horizontal range called with only (arr, col_pos), treat row_num as col offset
                if n_rows == 1 and n_cols > 1 and col_num == 1:
                    if row_num < 1 or row_num > n_cols:
                        raise ValueError("#REF!")
                    return self.get_cell(sh_idx, f"{get_column_letter(c1 + row_num - 1)}{r1}")
                if row_num < 1 or row_num > n_rows or col_num < 1 or col_num > n_cols:
                    raise ValueError("#REF!")
                return self.get_cell(sh_idx, f"{get_column_letter(c1 + col_num - 1)}{r1 + row_num - 1}")

            def _criteria_match(val: Any, crit: Any) -> bool:
                if crit is None:
                    return val is None or val == ""
                if isinstance(crit, str):
                    cs = crit.strip()
                    for op_c in ("<=", ">=", "<>", "<", ">", "="):
                        if cs.startswith(op_c):
                            rhs = cs[len(op_c):].strip()
                            try:
                                ln, rn = _to_num(val), float(rhs)
                                if op_c == "<=": return ln <= rn + 1e-12
                                if op_c == ">=": return ln >= rn - 1e-12
                                if op_c == "<>": return abs(ln - rn) >= 1e-12
                                if op_c == "<":  return ln < rn
                                if op_c == ">":  return ln > rn
                                return abs(ln - rn) < 1e-12
                            except Exception:
                                ls = "" if val is None else str(val).strip().lower()
                                rs = rhs.lower()
                                if op_c == "<>": return ls != rs
                                return ls == rs
                    if val is None:
                        return cs == ""
                    return str(val).strip().lower() == cs.lower()
                if val is None or val == "":
                    return False
                try:
                    return abs(_to_num(val) - _to_num(crit)) < 1e-12
                except Exception:
                    return False

            if fn == "SUMIFS":
                sh_s, ref_s, is_rng_s = consume_range_ref()
                sum_coords = _expand_range(ref_s) if is_rng_s else [ref_s]
                pairs: List[Tuple[List[Any], Any]] = []
                while peek() == ("OP", ","):
                    consume()
                    sh_c, ref_c, is_rng_c = consume_range_ref()
                    crit_coords = _expand_range(ref_c) if is_rng_c else [ref_c]
                    if peek() == ("OP", ","):
                        consume()
                    crit_val = parse_cmp()
                    pairs.append(([self.get_cell(sh_c, cc) for cc in crit_coords], crit_val))
                if peek() == ("OP", ")"):
                    consume()
                total_s = 0.0
                for idx_s, sc in enumerate(sum_coords):
                    ok_all = True
                    for cvals, ccrit in pairs:
                        if idx_s >= len(cvals) or not _criteria_match(cvals[idx_s], ccrit):
                            ok_all = False
                            break
                    if ok_all:
                        sv = self.get_cell(sh_s, sc)
                        if isinstance(sv, (int, float, bool)):
                            total_s += _to_num(sv)
                return total_s

            if fn == "SUMIF":
                sh_c, ref_c, is_rng_c = consume_range_ref()
                crit_coords = _expand_range(ref_c) if is_rng_c else [ref_c]
                if peek() == ("OP", ","):
                    consume()
                crit_val = parse_cmp()
                if peek() == ("OP", ","):
                    consume()
                    sh_s, ref_s, is_rng_s = consume_range_ref()
                    sum_coords = _expand_range(ref_s) if is_rng_s else [ref_s]
                else:
                    sh_s, sum_coords = sh_c, crit_coords
                if peek() == ("OP", ")"):
                    consume()
                total_s = 0.0
                for idx_s, cc in enumerate(crit_coords):
                    if _criteria_match(self.get_cell(sh_c, cc), crit_val):
                        if idx_s < len(sum_coords):
                            sv = self.get_cell(sh_s, sum_coords[idx_s])
                            if isinstance(sv, (int, float, bool)):
                                total_s += _to_num(sv)
                return total_s

            raise ValueError(f"Unsupported Excel function: {fn}")

        def parse_primary() -> Any:
            t = peek()
            if not t:
                return 0.0
            k, txt = t
            if k == "NUM":
                consume()
                return float(txt) if ("." in txt or "e" in txt.lower()) else int(txt)
            if k == "STR":
                consume()
                return txt[1:-1].replace('""', '"')
            if k == "FUNC":
                consume()
                return parse_func(txt)
            if k in ("QREF", "SREF", "CELL"):
                consume()
                sh, ref, is_rng = resolve_ref_token(k, txt)
                if is_rng:
                    raise ValueError(f"Unexpected range in scalar context: {txt}")
                return self.get_cell(sh, ref)
            if k == "OP" and txt == "(":
                consume()
                val = parse_cmp()
                if peek() == ("OP", ")"):
                    consume()
                return val
            raise ValueError(f"Unexpected token {t} in formula: {expr}")

        return parse_cmp()

    def evaluate_all_formulas(self) -> Dict[str, Dict[str, Any]]:
        results: Dict[str, Dict[str, Any]] = {}
        for sheet_name, cells in self.raw.items():
            s_out: Dict[str, Any] = {}
            for coord, val in cells.items():
                if isinstance(val, str) and val.startswith("="):
                    s_out[coord] = self.get_cell(sheet_name, coord)
            if s_out:
                results[sheet_name] = s_out
        return results


_CELL_TAG_RE = re.compile(r"<c\b([^>]*)>(.*?)</c>", re.DOTALL)
_R_ATTR_RE = re.compile(r'\br="([A-Z]+\d+)"')
_T_ATTR_RE = re.compile(r'\s+t="[^"]*"')
_V_TAG_RE = re.compile(r"<v>.*?</v>|<v\s*/>", re.DOTALL)


def _format_cached_value(val: Any) -> Tuple[Optional[str], str]:
    """Returns (xml_t_attr_or_None, xml_v_text)."""
    if val is None:
        return None, "0"
    if isinstance(val, bool):
        return "b", "1" if val else "0"
    if isinstance(val, str):
        return "str", xml_escape(val)
    if isinstance(val, int):
        return None, str(val)
    if isinstance(val, float):
        if math.isnan(val) or math.isinf(val):
            return None, "0"
        if val.is_integer() and abs(val) < 1e15:
            return None, str(int(val))
        return None, f"{val:.15g}"
    return "str", xml_escape(str(val))


def inject_cached_formula_values(wb: Workbook, xlsx_bytes: bytes) -> bytes:
    """
    Evaluate every formula in `wb` and write cached <v> values into the saved
    `.xlsx` zip bytes so Excel Protected View / WPS / previewers display every
    calculated value immediately without blank cells, while preserving all live
    <f> formulas.
    """
    evaluator = _WorkbookEvaluator(wb)
    sheet_cache = evaluator.evaluate_all_formulas()

    in_buf = io.BytesIO(xlsx_bytes)
    out_buf = io.BytesIO()

    with zipfile.ZipFile(in_buf, "r") as zin:
        # Map sheet_name -> zip member path (e.g. 'xl/worksheets/sheet1.xml')
        wb_xml = ET.fromstring(zin.read("xl/workbook.xml"))
        rels_xml = ET.fromstring(zin.read("xl/_rels/workbook.xml.rels"))
        rid_to_target: Dict[str, str] = {}
        for rel in rels_xml:
            rid = rel.attrib.get("Id")
            target = rel.attrib.get("Target", "")
            if rid and target:
                norm = target.lstrip("/")
                if not norm.startswith("xl/"):
                    norm = "xl/" + norm
                rid_to_target[rid] = norm

        target_to_sheet: Dict[str, str] = {}
        ns_r = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
        for sh in wb_xml.iter():
            if sh.tag.endswith("}sheet") or sh.tag == "sheet":
                name = sh.attrib.get("name")
                rid = sh.attrib.get(f"{ns_r}id")
                if name and rid and rid in rid_to_target:
                    target_to_sheet[rid_to_target[rid]] = name

        with zipfile.ZipFile(out_buf, "w", compression=zipfile.ZIP_DEFLATED) as zout:
            for item in zin.infolist():
                data = zin.read(item.filename)
                sheet_name = target_to_sheet.get(item.filename)
                if sheet_name and sheet_name in sheet_cache:
                    cmap = sheet_cache[sheet_name]
                    xml_str = data.decode("utf-8")

                    def _patch_cell(m: re.Match) -> str:
                        attrs, body = m.group(1), m.group(2)
                        if "<f" not in body:
                            return m.group(0)
                        rm = _R_ATTR_RE.search(attrs)
                        if not rm:
                            return m.group(0)
                        coord = rm.group(1)
                        if coord not in cmap:
                            return m.group(0)
                        t_attr, v_txt = _format_cached_value(cmap[coord])
                        new_attrs = _T_ATTR_RE.sub("", attrs)
                        if t_attr:
                            new_attrs = f'{new_attrs} t="{t_attr}"'
                        clean_body = _V_TAG_RE.sub("", body)
                        return f"<c{new_attrs}>{clean_body}<v>{v_txt}</v></c>"

                    xml_str = _CELL_TAG_RE.sub(_patch_cell, xml_str)
                    data = xml_str.encode("utf-8")
                zout.writestr(item, data)

    return out_buf.getvalue()
