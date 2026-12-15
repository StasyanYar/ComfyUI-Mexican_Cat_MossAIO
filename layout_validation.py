import json
import uuid

ALLOWED_LABELS = ("object", "character", "text")
SCHEMA_VERSION = 1
MIN_CANVAS_SIZE = 64
MAX_CANVAS_SIZE = 8192

def clamp_int(val, lo: int, hi: int) -> int:
    try:
        iv = int(round(float(val)))
    except (TypeError, ValueError):
        iv = lo
    return max(lo, min(hi, iv))

def validate_canvas_size(width, height):
    warnings = []
    try:
        w = int(round(float(width)))
    except (TypeError, ValueError):
        w = 1024
        warnings.append("Invalid canvas width; defaulted to 1024.")
    try:
        h = int(round(float(height)))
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

def normalize_item(raw_item, idx: int, width: int, height: int, seen_ids: set, clamp_bounds: bool = True):
    warnings = []
    if not isinstance(raw_item, dict):
        return None, [f"Item #{idx}: invalid format (expected object)."]

    raw_id = str(raw_item.get("id") or "").strip()
    if not raw_id or raw_id in seen_ids:
        if raw_id in seen_ids:
            warnings.append(f"Item #{idx}: duplicate id '{raw_id}' replaced.")
        raw_id = f"box_{uuid.uuid4().hex[:8]}"
    seen_ids.add(raw_id)

    label = str(raw_item.get("label") or "object").strip().lower()
    if label not in ALLOWED_LABELS:
        warnings.append(f"Item #{idx}: unknown label '{label}', defaulted to 'object'.")
        label = "object"
    caption = str(raw_item.get("caption") or "").strip()
    text_val = str(raw_item.get("text") or "").strip() if label == "text" else ""

    if not caption:
        warnings.append(f"Item #{idx + 1} ({label}): empty caption.")
    if label == "text" and not text_val:
        warnings.append(f"Item #{idx + 1} (text): empty text content.")

    bbox = raw_item.get("bbox")
    if not isinstance(bbox, (list, tuple)) or len(bbox) != 4:
        return None, warnings + [f"Item #{idx + 1}: invalid bbox (expected 4 numbers)."]

    try:
        x1, y1, x2, y2 = [int(round(float(v))) for v in bbox]
    except (TypeError, ValueError):
        return None, warnings + [f"Item #{idx + 1}: non-numeric bbox coordinates."]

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

def parse_and_validate_draft(raw_data, fallback_width: int = 1024, fallback_height: int = 1024, fallback_summary: str = "", clamp_bounds: bool = True):
    warnings = []
    if isinstance(raw_data, str):
        s = raw_data.strip()
        if not s:
            w, h, w_warns = validate_canvas_size(fallback_width, fallback_height)
            return {"schema_version": SCHEMA_VERSION, "width": w, "height": h, "summary_caption": fallback_summary.strip(), "items": []}, w_warns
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

    w, h, w_warns = validate_canvas_size(data.get("width", fallback_width), data.get("height", fallback_height))
    warnings.extend(w_warns)

    summary_caption = str(data.get("summary_caption") if data.get("summary_caption") is not None else fallback_summary).strip()
    raw_items = data.get("items") or []
    if not isinstance(raw_items, list):
        raise ValueError("'items' must be a list.")

    sorted_raw = sorted(enumerate(raw_items), key=lambda pair: pair[1].get("z_index", pair[0]) if isinstance(pair[1], dict) else pair[0])
    seen_ids = set()
    clean_items = []
    for _, raw_it in sorted_raw:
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
