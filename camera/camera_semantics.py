from typing import Tuple
from .camera_math import normalize_camera_params

def describe_camera_space(yaw: float, pitch: float, dist: float, roll: float = 0.0) -> Tuple[str, str, str]:
    pose = normalize_camera_params(yaw, pitch, dist, roll)
    ay = abs(pose.yaw)

    if ay <= 15.0:
        az = "straight-on front view, subject facing directly toward the camera"
        vis = "both eyes and full front chest clearly visible"
        neg = "back view, rear view, turned away, side profile"
    elif ay <= 45.0:
        side = "left" if pose.yaw < 0 else "right"
        az = f"three-quarter front view angled from the {side}"
        vis = f"front and {side} side of subject visible"
        neg = "back view, rear view, facing away"
    elif ay <= 115.0:
        side = "left" if pose.yaw < 0 else "right"
        az = f"strict 90-degree {side} side profile view"
        vis = f"only {side} profile of face and body visible"
        neg = "front view, facing camera, looking at viewer, both eyes visible"
    elif ay <= 155.0:
        side = "left" if pose.yaw < 0 else "right"
        az = f"three-quarter rear view from behind on the {side}, over-the-shoulder perspective"
        vis = f"back of head, shoulders and {side} cheek profile visible, turned away from camera"
        neg = "front view, facing camera, looking at viewer, full face visible, chest front"
    else:
        az = "direct rear view straight from behind, subject facing completely away from the camera"
        vis = "only back of head, hair, back and spine visible"
        neg = "front view, face, eyes, nose, mouth, chest, looking at viewer"

    if pose.pitch <= -40.0:
        el = "extreme worm's-eye low-angle shot looking sharply upward from ground level"
    elif pose.pitch <= -12.0:
        el = "low-angle shot looking upward at the subject"
    elif pose.pitch <= 15.0:
        el = "eye-level horizontal camera angle"
    elif pose.pitch <= 48.0:
        el = "high-angle shot looking downward from above"
    else:
        el = "top-down overhead bird's-eye view looking straight down"

    if pose.distance <= 0.65:
        ds = "extreme close-up framing"
    elif pose.distance <= 0.9:
        ds = "close-up head-and-shoulders framing"
    elif pose.distance <= 1.35:
        ds = "medium waist-up shot"
    elif pose.distance <= 2.0:
        ds = "full-body wide shot"
    else:
        ds = "distant long shot with expansive environment"

    rl = ""
    if abs(pose.roll) >= 4.0:
        rdir = "counter-clockwise" if pose.roll < 0 else "clockwise"
        rl = f", tilted {abs(pose.roll):.0f}-degree {rdir} Dutch angle horizon"

    cam_line = f"{az}, {el}, {ds}{rl}"
    return cam_line, vis, neg
