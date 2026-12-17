import json
from .camera.camera_math import normalize_camera_params, compute_camera_position
from .camera.camera_semantics import describe_camera_space as _describe_camera_space

class MexicanCatCamera3DNode:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "prompt": ("STRING", {"multiline": True, "default": ""}),
                "camera_state": ("STRING", {"default": '{"yaw":25,"pitch":15,"dist":1.0,"roll":0}'}),
                "yaw": ("FLOAT", {"default": 25.0, "min": -180.0, "max": 180.0, "step": 1.0}),
                "pitch": ("FLOAT", {"default": 15.0, "min": -85.0, "max": 85.0, "step": 1.0}),
                "distance": ("FLOAT", {"default": 1.0, "min": 0.3, "max": 3.0, "step": 0.05}),
                "roll": ("FLOAT", {"default": 0.0, "min": -45.0, "max": 45.0, "step": 1.0}),
            }
        }

    RETURN_TYPES = ("STRING", "STRING", "FLOAT", "FLOAT", "FLOAT", "FLOAT")
    RETURN_NAMES = ("camera_prompt", "camera_json", "yaw", "pitch", "distance", "roll")
    FUNCTION = "execute"
    CATEGORY = "Mexican Cat Studio/3D Camera"

    def execute(self, prompt="", camera_state="{}", yaw=25.0, pitch=15.0, distance=1.0, roll=0.0):
        try:
            st = json.loads(camera_state) if isinstance(camera_state, str) and camera_state.strip() else {}
        except Exception:
            st = {}

        pose = normalize_camera_params(
            st.get("yaw", yaw),
            st.get("pitch", pitch),
            st.get("dist", distance),
            st.get("roll", roll),
        )
        cx, cy, cz = compute_camera_position(pose)

        cam_line, vis_side, cam_neg = _describe_camera_space(pose.yaw, pose.pitch, pose.distance, pose.roll)
        base = (prompt or "").strip()
        full_prompt = f"{cam_line}, {vis_side}. {base}" if base else f"{cam_line}, {vis_side}"

        cam_json = json.dumps(
            {
                "yaw_deg": pose.yaw,
                "pitch_deg": pose.pitch,
                "distance": pose.distance,
                "roll_deg": pose.roll,
                "camera_pos_xyz": [cx, cy, cz],
                "target_xyz": [0.0, 0.0, 0.0],
                "visible_side": vis_side,
                "negative_hints": cam_neg,
            },
            ensure_ascii=False,
        )

        return (full_prompt, cam_json, float(pose.yaw), float(pose.pitch), float(pose.distance), float(pose.roll))

CAMERA_3D_CLASS_MAPPINGS = {
    "MexicanCatCamera3D": MexicanCatCamera3DNode,
}

CAMERA_3D_DISPLAY_NAME_MAPPINGS = {
    "MexicanCatCamera3D": "🎥 3D Camera Angle (Mexican Cat)",
}
