import json
import math
import uuid
from typing import Any, List, Optional, Tuple

ALLOWED_LABELS = ("object", "character", "text")
SCHEMA_VERSION = 1
MIN_CANVAS_SIZE = 64
MAX_CANVAS_SIZE = 8192
MAX_COORD_ABS = 65536


def clamp_int(val: Any, lo: int, hi: int) -> int:
    try:
        fv = float(val)
        if not math.isfinite(fv):
            iv = lo
        else:
            iv = int(round(fv))
    except (TypeError, ValueError):
        iv = lo
    return max(lo, min(hi, iv))


def parse_z_index(raw_z: Any, default_z: int) -> Tuple[float, Optional[str]]:
    if raw_z is None or isinstance(raw_z, bool):
        return float(default_z), None
    if isinstance(raw_z, (int, float)):
        fv = float(raw_z)
        if math.isfinite(fv):
            return fv, None
        return float(default_z), f"Non-finite z_index '{raw_z}' defaulted to {default_z}."
    if isinstance(raw_z, str):
        s = raw_z.strip()
        if not s:
            return float(default_z), None
        try:
            fv = float(s)
            if math.isfinite(fv):
                return fv, None
        except ValueError:
            pass
    return float(default_z), f"Invalid z_index '{raw_z}' defaulted to {default_z}."


def validate_canvas_size(width: Any, height: Any) -> Tuple[int, int, List[str]]:
    warnings: List[str] = []
    try:
        fw = float(width)
        if not math.isfinite(fw):
            raise ValueError("non-finite width")
        w = int(round(fw))
    except (TypeError, ValueError):
        w = 1024
        warnings.append("Invalid canvas width; defaulted to 1024.")

    try:
        fh = float(height)
        if not math.isfinite(fh):
            raise ValueError("non-finite height")
        h = int(round(fh))
    except (TypeError, ValueError):
        h = 1024
        warnings.append("Invalid canvas height; defaulted to 1024.")

    if w < MIN_CANVAS_SIZE:
        warnings.append(f"Canvas width {w} < {MIN_CANVAS_SIZE}; clamped.")
        w = MIN_CANVAS_SIZE
    elif w > MAX_CANVAS_SIZE:
        warnings.append(f"Canvas width {w} > {MAX_CANVAS_SIZE}; clamped.")
        w = MAX_CANVAS_SIZE

    if h < MIN_CANVAS_SIZE:
        warnings.append(f"Canvas height {h} < {MIN_CANVAS_SIZE}; clamped.")
        h = MIN_CANVAS_SIZE
    elif h > MAX_CANVAS_SIZE:
        warnings.append(f"Canvas height {h} > {MAX_CANVAS_SIZE}; clamped.")
        h = MAX_CANVAS_SIZE

    return w, h, warnings


def parse_raw_layout_json(
    raw_data: Any,
    fallback_width: int = 1024,
    fallback_height: int = 1024,
    fallback_summary: str = "",
) -> Tuple[dict, List[str]]:
    warnings: List[str] = []
    if raw_data is None:
        w, h, w_warns = validate_canvas_size(fallback_width, fallback_height)
        return {
            "schema_version": SCHEMA_VERSION,
            "width": w,
            "height": h,
            "summary_caption": str(fallback_summary or "").strip(),
            "items": [],
        }, w_warns

    if isinstance(raw_data, str):
        s = raw_data.strip()
        if not s:
            w, h, w_warns = validate_canvas_size(fallback_width, fallback_height)
            return {
                "schema_version": SCHEMA_VERSION,
                "width": w,
                "height": h,
                "summary_caption": str(fallback_summary or "").strip(),
                "items": [],
            }, w_warns
        try:
            data = json.loads(s)
        except json.JSONDecodeError as e:
            raise ValueError(f"Invalid layout JSON: {e}") from e
    elif isinstance(raw_data, dict):
        data = raw_data
    else:
        raise ValueError("Layout draft must be a JSON string or dict.")

    if not isinstance(data, dict):
        raise ValueError("Root layout JSON must be an object.")

    ver = data.get("schema_version", SCHEMA_VERSION)
    if ver != SCHEMA_VERSION:
        warnings.append(f"Unsupported schema_version '{ver}' (expected {SCHEMA_VERSION}); migrated safely.")

    raw_items = data.get("items")
    if raw_items is None:
        raw_items = []
    elif not isinstance(raw_items, list):
        raise ValueError("'items' must be a list.")

    return data, warnings


def validate_item_schema(raw_item: Any, idx: int) -> Tuple[bool, List[str]]:
    if not isinstance(raw_item, dict):
        return False, [f"Item #{idx + 1}: invalid format (expected object)."]

    bbox = raw_item.get("bbox")
    if not isinstance(bbox, (list, tuple)) or len(bbox) != 4:
        return False, [f"Item #{idx + 1}: invalid bbox (expected 4 numbers)."]

    for coord in bbox:
        if isinstance(coord, bool):
            return False, [f"Item #{idx + 1}: boolean value in bbox coordinates."]
        try:
            fv = float(coord)
            if not math.isfinite(fv) or abs(fv) > MAX_COORD_ABS:
                return False, [f"Item #{idx + 1}: out-of-range bbox coordinate '{coord}'."]
        except (TypeError, ValueError):
            return False, [f"Item #{idx + 1}: non-numeric bbox coordinates."]

    return True, []


def normalize_item(
    raw_item: dict,
    idx: int,
    width: int,
    height: int,
    seen_ids: set,
    clamp_bounds: bool = True,
) -> Tuple[Optional[dict], List[str]]:
    is_valid, schema_warns = validate_item_schema(raw_item, idx)
    if not is_valid:
        return None, schema_warns

    warnings: List[str] = list(schema_warns)

    raw_id = str(raw_item.get("id") or "").strip()
    if not raw_id or raw_id in seen_ids:
        if raw_id in seen_ids:
            warnings.append(f"Item #{idx + 1}: duplicate id '{raw_id}' replaced.")
        raw_id = f"box_{uuid.uuid4().hex[:8]}"
    seen_ids.add(raw_id)

    label = str(raw_item.get("label") or "object").strip().lower()
    if label not in ALLOWED_LABELS:
        warnings.append(f"Item #{idx + 1}: unknown label '{label}', defaulted to 'object'.")
        label = "object"

    caption = str(raw_item.get("caption") or "").strip()
    text_val = str(raw_item.get("text") or "").strip() if label == "text" else ""

    if not caption:
        warnings.append(f"Item #{idx + 1} ({label}): empty caption.")
    if label == "text" and not text_val:
        warnings.append(f"Item #{idx + 1} (text): empty text content.")

    x1, y1, x2, y2 = [int(round(float(v))) for v in raw_item["bbox"]]

    if x1 > x2:
        x1, x2 = x2, x1
        warnings.append(f"Item #{idx + 1}: swapped inverted x_min/x_max.")
    if y1 > y2:
        y1, y2 = y2, y1
        warnings.append(f"Item #{idx + 1}: swapped inverted y_min/y_max.")

    if clamp_bounds:
        cx1 = clamp_int(x1, 0, width)
        cy1 = clamp_int(y1, 0, height)
        cx2 = clamp_int(x2, 0, width)
        cy2 = clamp_int(y2, 0, height)
        if (cx1, cy1, cx2, cy2) != (x1, y1, x2, y2):
            warnings.append(f"Item #{idx + 1}: coordinates clamped to canvas {width}x{height}.")
        x1, y1, x2, y2 = cx1, cy1, cx2, cy2

    if x2 - x1 <= 0 or y2 - y1 <= 0:
        return None, warnings + [f"Item #{idx + 1}: zero-area box skipped."]

    return {
        "id": raw_id,
        "label": label,
        "caption": caption,
        "text": text_val,
        "bbox": [x1, y1, x2, y2],
        "z_index": idx,
    }, warnings


def parse_and_validate_draft(
    raw_data: Any,
    fallback_width: int = 1024,
    fallback_height: int = 1024,
    fallback_summary: str = "",
    clamp_bounds: bool = True,
) -> Tuple[dict, List[str]]:
    data, warnings = parse_raw_layout_json(
        raw_data,
        fallback_width=fallback_width,
        fallback_height=fallback_height,
        fallback_summary=fallback_summary,
    )

    w, h, w_warns = validate_canvas_size(data.get("width", fallback_width), data.get("height", fallback_height))
    warnings.extend(w_warns)

    summary_caption = str(
        data.get("summary_caption") if data.get("summary_caption") is not None else fallback_summary
    ).strip()

    raw_items = data.get("items") or []
    indexed_items = []
    for orig_idx, raw_it in enumerate(raw_items):
        raw_z = raw_it.get("z_index") if isinstance(raw_it, dict) else None
        z_val, z_warn = parse_z_index(raw_z, orig_idx)
        if z_warn:
            warnings.append(f"Item #{orig_idx + 1}: {z_warn}")
        indexed_items.append((z_val, orig_idx, raw_it))

    indexed_items.sort(key=lambda entry: (entry[0], entry[1]))

    seen_ids = set()
    clean_items = []
    for _, _, raw_it in indexed_items:
        norm, it_warns = normalize_item(raw_it, len(clean_items), w, h, seen_ids, clamp_bounds=clamp_bounds)
        warnings.extend(it_warns)
        if norm is not None:
            clean_items.append(norm)

    return {
        "schema_version": SCHEMA_VERSION,
        "width": w,
        "height": h,
        "summary_caption": summary_caption,
        "items": clean_items,
    }, warnings
