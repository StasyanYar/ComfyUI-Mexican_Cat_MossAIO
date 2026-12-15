import json
import math
import random
import importlib
import nodes

def _find_llm_generate_cls():
    mappings = getattr(nodes, "NODE_CLASS_MAPPINGS", {})
    for hint in ("TextGenerateV2", "TextGenerate", "Generate Text"):
        if hint in mappings:
            return mappings[hint]
    try:
        mod = importlib.import_module("comfy_extras.nodes_llm")
        return getattr(mod, "TextGenerateV2", None)
    except Exception:
        return None

def _describe_camera_space(yaw: float, pitch: float, dist: float, roll: float):
    ay = abs(yaw)
    side = "left" if yaw > 0 else "right"
    screen_dir = "right" if yaw > 0 else "left"
    neg_parts = ["camera", "video camera", "photographer", "cameraman", "tripod", "film crew"]

    if ay <= 15:
        yaw_desc = "straight-on front viewpoint (0° azimuth), looking directly forward into the scene"
        vis_side = "front-facing orientation toward the viewer"
        neg_parts.extend(["back view", "rear view", "from behind", "side profile"])
    elif ay <= 55:
        yaw_desc = f"three-quarter front angle from the {side} ({int(round(yaw))}° azimuth)"
        vis_side = f"angled {side}-front viewpoint across the scene toward the {screen_dir}"
        neg_parts.extend(["back view", "rear view", "from behind"])
    elif ay <= 115:
        yaw_desc = f"strict 90-degree lateral side angle from the {side} ({int(round(yaw))}° azimuth)"
        vis_side = f"sideways profile viewpoint looking from the {side} across the scene toward the {screen_dir}"
        neg_parts.extend(["front view", "rear view"])
    elif ay <= 160:
        yaw_desc = f"three-quarter rear viewpoint from behind ({int(round(yaw))}° azimuth) on the {side} side"
        vis_side = f"rear three-quarter angle looking into the scene from behind and {side}"
        neg_parts.extend(["front view", "front facade", "over-the-shoulder", "extra person"])
    else:
        yaw_desc = f"180-degree rear viewpoint directly from behind ({int(round(yaw))}° azimuth)"
        vis_side = "rear angle looking straight forward from behind toward the background"
        neg_parts.extend(["front view", "front facade", "over-the-shoulder", "extra person"])
    if pitch >= 70:
        pitch_desc = f"extreme 90-degree overhead bird's-eye view looking straight down vertically ({int(round(pitch))}° elevation)"
        neg_parts.extend(["eye-level shot", "low angle", "horizon line"])
    elif pitch >= 30:
        pitch_desc = f"steep high-angle shot from above looking sharply downward ({int(round(pitch))}° elevation)"
        neg_parts.extend(["eye-level shot", "low angle"])
    elif pitch >= 10:
        pitch_desc = f"elevated high-angle shot looking down ({int(round(pitch))}° elevation)"
    elif pitch <= -65:
        pitch_desc = f"extreme worm's-eye view from ground level looking straight up ({int(round(pitch))}° elevation)"
        neg_parts.extend(["high angle", "top-down", "eye-level"])
    elif pitch <= -20:
        pitch_desc = f"dramatic low-angle shot looking steeply upward ({int(round(pitch))}° elevation)"
        neg_parts.extend(["high angle", "top-down"])
    elif pitch <= -8:
        pitch_desc = f"low-angle shot looking slightly upward ({int(round(pitch))}° elevation)"
    else:
        pitch_desc = "eye-level horizon height (0° elevation)"

    if dist <= 0.45:
        dist_desc = f"extreme macro detail close-up ({dist:.2f}x distance), central detail fills 95% of frame"
        neg_parts.extend(["wide shot", "distant view", "full-length", "full body", "waist-up"])
    elif dist <= 0.70:
        dist_desc = f"tight close-up framing ({dist:.2f}x distance), top portion fills frame"
        neg_parts.extend(["wide shot", "distant view", "full-length", "full body"])
    elif dist <= 0.95:
        dist_desc = f"medium close-up framing ({dist:.2f}x distance), upper portion prominent"
        neg_parts.extend(["distant view", "tiny figure"])
    elif dist <= 1.35:
        dist_desc = f"standard medium-full framing ({dist:.2f}x distance)"
    elif dist <= 1.95:
        dist_desc = f"far full-length distance ({dist:.2f}x), entire subject visible from top to bottom on the ground/floor surface"
        neg_parts.extend(["close-up", "macro", "headshot", "bust shot", "waist-up", "half-body"])
    else:
        dist_desc = f"ultra-distant panoramic establishing view ({dist:.2f}x), small full-length subject visible from top to bottom on ground surface surrounded by vast scenery"
        neg_parts.extend(["close-up", "medium shot", "headshot", "bust shot", "waist-up", "half-body", "portrait"])

    roll_desc = f", tilted Dutch angle horizon ({int(round(roll))}° roll)" if abs(roll) >= 5 else ""
    cam_line = f"{yaw_desc}, {pitch_desc}, {dist_desc}{roll_desc}"
    return cam_line, vis_side, ", ".join(dict.fromkeys(neg_parts))

class MexicanCatCamera3DNode:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "azimuth": ("FLOAT", {"default": 25.0, "min": -180.0, "max": 180.0, "step": 1.0}),
                "elevation": ("FLOAT", {"default": 15.0, "min": -90.0, "max": 90.0, "step": 1.0}),
                "distance": ("FLOAT", {"default": 1.0, "min": 0.25, "max": 3.0, "step": 0.05}),
                "roll": ("FLOAT", {"default": 0.0, "min": -35.0, "max": 35.0, "step": 1.0}),
                "qwen_json_builder": ("BOOLEAN", {"default": True}),
            },
            "optional": {
                "prompt": ("STRING", {"default": "", "forceInput": True}),
                "negative_prompt": ("STRING", {"default": "", "forceInput": True}),
                "clip": ("CLIP",),
            },
        }

    RETURN_TYPES = ("STRING", "STRING", "STRING", "STRING", "FLOAT", "FLOAT", "FLOAT", "FLOAT")
    RETURN_NAMES = ("POSITIVE_PROMPT", "NEGATIVE_PROMPT", "CAMERA_PROMPT", "JSON_PROMPT", "AZIMUTH", "ELEVATION", "DISTANCE", "ROLL")
    FUNCTION = "execute"
    CATEGORY = "Mexican Cat Studio"

    def execute(self, azimuth=25.0, elevation=15.0, distance=1.0, roll=0.0, qwen_json_builder=True, prompt="", negative_prompt="", clip=None, **kwargs):
        yaw, pitch, dist, rl = float(azimuth), float(elevation), float(distance), float(roll)
        cam_line, vis_side, cam_neg = _describe_camera_space(yaw, pitch, dist, rl)
        base_pos = (prompt or "").strip()
        base_neg = (negative_prompt or "").strip()

        yr, pr = math.radians(yaw), math.radians(pitch)
        cx, cy, cz = round(dist * math.cos(pr) * math.sin(yr), 3), round(dist * math.sin(pr), 3), round(dist * math.cos(pr) * math.cos(yr), 3)

        scene_desc = base_pos
        if qwen_json_builder and clip is not None and hasattr(clip, "generate"):
            tgen_cls = _find_llm_generate_cls()
            if tgen_cls is not None:
                try:
                    sys_p = (
                        "You are a 3D spatial camera perspective rewriter for AI image generation. "
                        "Rewrite the user's scene description strictly as it appears from the specified 3D camera coordinates and visible side. "
                        "CRITICAL RULES: "
                        "1. Never invent or add humans, characters, or objects that are not present in BASE_SCENE. "
                        "2. Strictly enforce 'visible_side' for whatever subject is in BASE_SCENE (e.g., if rear view 180°, describe only the rear/back side of that building, vehicle, object, or character facing away from the camera; if lateral view, orient it strictly left or right as specified). "
                        "3. Strictly enforce distance scale (if >= 1.40x, show the entire subject from top to bottom on the ground surface; if <= 0.65x, show a tight close-up of its central/upper details). "
                        "4. Output ONLY one clean descriptive English paragraph (max 95 words). No JSON, no markdown, no negative words."
                    )
                    usr_p = f"CAMERA: {cam_line}\nVISIBLE_SIDE: {vis_side}\nBASE_SCENE: {base_pos or 'photorealistic outdoor scene'}"
                    samp = {"sampling_mode": "on", "temperature": 0.25, "top_k": 40, "top_p": 0.9, "min_p": 0.05, "repetition_penalty": 1.05, "presence_penalty": 0.0, "seed": random.randint(1, 2**31 - 1)}
                    res = tgen_cls.execute(clip=clip, prompt=usr_p, max_length=220, sampling_mode=samp, thinking=False, use_default_template=True, mtp="auto", system_prompt=sys_p)
                    args = res.args if hasattr(res, "args") else res
                    txt_out = (args[0] if isinstance(args, (tuple, list)) else str(args)).strip()
                    if txt_out:
                        scene_desc = txt_out
                except Exception as _e:
                    print(f"[MexicanCat Camera3D] Qwen scene rewrite skipped: {_e}")

        json_payload = {
            "camera": {
                "azimuth_deg": int(round(yaw)),
                "elevation_deg": int(round(pitch)),
                "distance": round(dist, 2),
                "roll_deg": int(round(rl)),
                "position_xyz": [cx, cy, cz],
                "view_directive": cam_line,
            },
            "visible_side": vis_side,
            "scene": scene_desc,
        }
        final_json = json.dumps(json_payload, ensure_ascii=False, indent=2)

        final_pos = final_json if qwen_json_builder else (f"{cam_line}. {base_pos}" if base_pos else cam_line)
        final_neg = f"{base_neg}, {cam_neg}" if (base_neg and cam_neg) else (cam_neg or base_neg)
        return (final_pos, final_neg, cam_line, final_json, yaw, pitch, dist, rl)

CAMERA_3D_CLASS_MAPPINGS = {"MossCamera3DPanorama": MexicanCatCamera3DNode}
CAMERA_3D_DISPLAY_NAME_MAPPINGS = {"MossCamera3DPanorama": "3D Camera Panorama (Mexican Cat)"}
