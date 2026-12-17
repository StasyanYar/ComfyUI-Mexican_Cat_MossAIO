import math
from dataclasses import dataclass
from typing import Tuple

@dataclass(frozen=True)
class CameraPose:
    yaw: float
    pitch: float
    distance: float
    roll: float

def _safe_float(val, default: float) -> float:
    try:
        fv = float(val)
        return fv if math.isfinite(fv) else default
    except (TypeError, ValueError):
        return default

def normalize_camera_params(yaw: float, pitch: float, dist: float, roll: float = 0.0) -> CameraPose:
    raw_yaw = _safe_float(yaw, 0.0)
    norm_yaw = ((raw_yaw + 180.0) % 360.0) - 180.0

    raw_pitch = _safe_float(pitch, 0.0)
    norm_pitch = max(-85.0, min(85.0, raw_pitch))

    raw_dist = _safe_float(dist, 1.0)
    norm_dist = max(0.3, min(3.0, raw_dist))

    raw_roll = _safe_float(roll, 0.0)
    norm_roll = max(-45.0, min(45.0, raw_roll))

    return CameraPose(
        yaw=round(norm_yaw, 4),
        pitch=round(norm_pitch, 4),
        distance=round(norm_dist, 4),
        roll=round(norm_roll, 4),
    )

def compute_camera_position(pose: CameraPose) -> Tuple[float, float, float]:
    yaw_rad = math.radians(pose.yaw)
    pitch_rad = math.radians(pose.pitch)
    cx = pose.distance * math.cos(pitch_rad) * math.sin(yaw_rad)
    cy = pose.distance * math.sin(pitch_rad)
    cz = pose.distance * math.cos(pitch_rad) * math.cos(yaw_rad)
    return round(cx, 3), round(cy, 3), round(cz, 3)
