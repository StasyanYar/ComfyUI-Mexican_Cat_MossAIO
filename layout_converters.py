import json
from .layout_validation import parse_and_validate_draft

def xyxy_top_left_to_yxyx_centered(bbox_xyxy, width: int, height: int):
    x_min, y_min, x_max, y_max = [int(round(float(v))) for v in bbox_xyxy]
    half_w = width / 2.0
    half_h = height / 2.0
    centered_x_min = int(round(x_min - half_w))
    centered_x_max = int(round(x_max - half_w))
    centered_y_min = int(round(y_min - half_h))
    centered_y_max = int(round(y_max - half_h))
    return [centered_y_min, centered_x_min, centered_y_max, centered_x_max]

def draft_to_moss_prompt_dict(draft: dict) -> dict:
    w = int(draft["width"])
    h = int(draft["height"])
    summary_caption = str(draft.get("summary_caption") or "").strip()

    moss_items = []
    for item in draft.get("items", []):
        label = item["label"]
        entry = {
            "label": label,
            "caption": str(item.get("caption") or "").strip(),
        }
        if label == "text":
            entry["text"] = str(item.get("text") or "").strip()
        entry["bbox"] = xyxy_top_left_to_yxyx_centered(item["bbox"], w, h)
        moss_items.append(entry)

    return {
        "summary": {
            "meta": [],
            "canvas": "single",
            "caption": summary_caption,
        },
        "items": moss_items,
        "bbox_coord_space": "abs_centralized",
        "bbox_format": "yxyx",
    }

def build_outputs_from_raw(raw_draft, width: int, height: int, summary_caption: str = "", clamp_bounds: bool = True):
    draft, warnings = parse_and_validate_draft(
        raw_draft,
        fallback_width=width,
        fallback_height=height,
        fallback_summary=summary_caption,
        clamp_bounds=clamp_bounds,
    )
    moss_dict = draft_to_moss_prompt_dict(draft)
    prompt_str = json.dumps(moss_dict, ensure_ascii=False, separators=(",", ":"))
    draft_str = json.dumps(draft, ensure_ascii=False, indent=2)
    items_str = json.dumps(moss_dict["items"], ensure_ascii=False, indent=2)
    return prompt_str, draft_str, items_str, draft, warnings
