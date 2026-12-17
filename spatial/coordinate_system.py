from typing import Iterable, List, Sequence

COORDINATE_ORIGIN = "top_left"
AXIS_X_DIRECTION = "right"
AXIS_Y_DIRECTION = "down"


def xyxy_top_left_to_yxyx_centered(bbox_xyxy: Sequence[float], width: int, height: int) -> List[int]:
    x_min, y_min, x_max, y_max = [int(round(float(v))) for v in bbox_xyxy]
    half_w = width / 2.0
    half_h = height / 2.0
    centered_x_min = int(round(x_min - half_w))
    centered_x_max = int(round(x_max - half_w))
    centered_y_min = int(round(y_min - half_h))
    centered_y_max = int(round(y_max - half_h))
    return [centered_y_min, centered_x_min, centered_y_max, centered_x_max]


def scale_bbox_xyxy(bbox_xyxy: Sequence[float], scale_x: float, scale_y: float) -> List[int]:
    x1, y1, x2, y2 = [float(v) for v in bbox_xyxy]
    return [
        int(round(x1 * scale_x)),
        int(round(y1 * scale_y)),
        int(round(x2 * scale_x)),
        int(round(y2 * scale_y)),
    ]


def scale_draft_to_resolution(draft: dict, target_width: int, target_height: int) -> dict:
    if not isinstance(draft, dict):
        return {}
    draft_copy = dict(draft)
    new_w = max(1, int(round(float(target_width))))
    new_h = max(1, int(round(float(target_height))))
    old_w = int(round(float(draft_copy.get("width") or new_w)))
    old_h = int(round(float(draft_copy.get("height") or new_h)))

    if (old_w != new_w or old_h != new_h) and old_w > 0 and old_h > 0:
        sx = new_w / float(old_w)
        sy = new_h / float(old_h)
        scaled_items = []
        raw_items: Iterable = draft_copy.get("items") or []
        for it in raw_items:
            if isinstance(it, dict):
                it_copy = dict(it)
                bx = it_copy.get("bbox")
                if isinstance(bx, (list, tuple)) and len(bx) == 4:
                    try:
                        it_copy["bbox"] = scale_bbox_xyxy(bx, sx, sy)
                    except (TypeError, ValueError):
                        pass
                scaled_items.append(it_copy)
            else:
                scaled_items.append(it)
        draft_copy["items"] = scaled_items

    draft_copy["width"] = new_w
    draft_copy["height"] = new_h
    return draft_copy
