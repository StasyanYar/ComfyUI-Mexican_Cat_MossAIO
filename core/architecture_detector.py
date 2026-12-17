import os
import json
from dataclasses import dataclass
import folder_paths
import comfy.sd

@dataclass(frozen=True)
class ArchitectureSpec:
    family: str
    latent_channels: int
    downscale_ratio: int
    clip_type: str

def _qwen_moss_clip_type() -> str:
    if hasattr(comfy.sd.CLIPType, "FLUX2"):
        return "flux2"
    if hasattr(comfy.sd.CLIPType, "QWEN_IMAGE"):
        return "qwen_image"
    return "lumina2"

def _resolve_clip_filepath(clip_name: str) -> str:
    if not clip_name or clip_name in ("None", "Auto / None"):
        return ""
    for folder_key in ("clip", "text_encoders", "clip_gguf"):
        try:
            full = folder_paths.get_full_path(folder_key, clip_name)
            if full and os.path.exists(full):
                return full
        except Exception:
            continue
    return ""

def _inspect_clip_header(filepath: str) -> str:
    if not filepath or not os.path.exists(filepath):
        return ""
    low = filepath.lower()
    try:
        if low.endswith(".gguf"):
            import gguf
            reader = gguf.GGUFReader(filepath, "r")
            arch_field = reader.get_field("general.architecture")
            if arch_field and arch_field.parts:
                raw_bytes = bytes(arch_field.parts[arch_field.data[0]])
                arch = raw_bytes.decode("utf-8", errors="ignore").strip().lower()
                if any(k in arch for k in ("qwen", "moss", "gemma", "llama", "mistral")):
                    return _qwen_moss_clip_type()
                if "t5" in arch:
                    return "flux"
        elif low.endswith(".safetensors"):
            with open(filepath, "rb") as f:
                header_len = int.from_bytes(f.read(8), "little")
                if 0 < header_len <= 16 * 1024 * 1024:
                    header = json.loads(f.read(header_len).decode("utf-8", errors="ignore"))
            meta = header.get("__metadata__") or {}
            meta_blob = json.dumps(meta).lower()
            sample_keys = " ".join(list(header.keys())[:40]).lower()
            combined = f"{meta_blob} {sample_keys}"
            if any(k in combined for k in ("qwen", "moss", "qwen2", "gemma", "embed_tokens")):
                return _qwen_moss_clip_type()
            if "t5xxl" in combined or "encoder.block.23" in combined:
                return "flux"
            if "clip_g" in combined and "t5" in combined:
                return "sd3"
    except Exception:
        pass
    return ""

def guess_clip_type_from_name(clip_name: str, model_name: str = "") -> str:
    # 1. Приоритет: структурная проверка заголовка файла CLIP (.gguf / .safetensors)
    clip_path = _resolve_clip_filepath(clip_name)
    if clip_path:
        detected = _inspect_clip_header(clip_path)
        if detected:
            return detected

    # 2. Вторичный признак: имя файла CLIP или модели
    cn = f"{clip_name or ''} {model_name or ''}".lower()
    if "qwen" in cn or "moss" in cn or "flux2" in cn:
        return _qwen_moss_clip_type()
    if "flux" in cn or "t5" in cn:
        return "flux"
    if "sd3" in cn:
        return "sd3"
    return "stable_diffusion"

def detect_architecture(
    model=None,
    clip=None,
    vae=None,
    model_name: str = "",
    clip_name: str = "",
    vae_name: str = "",
) -> ArchitectureSpec:
    clip_type = guess_clip_type_from_name(clip_name, model_name)

    # Уточнение типа CLIP по уже загруженному объекту cond_stage_model
    if clip is not None:
        stage = getattr(clip, "cond_stage_model", None)
        stage_name = type(stage).__name__.lower() if stage is not None else ""
        if any(k in stage_name for k in ("qwen", "moss", "flux2", "lumina")):
            clip_type = _qwen_moss_clip_type()
        elif "flux" in stage_name and clip_type == "stable_diffusion":
            clip_type = "flux"
        elif "sd3" in stage_name:
            clip_type = "sd3"

    # 1. Приоритет: структурная интроспекция загруженного ModelPatcher -> BaseModel -> latent_format
    inner_model = getattr(model, "model", model) if model is not None else None
    latent_fmt = getattr(inner_model, "latent_format", None) if inner_model is not None else None
    if latent_fmt is not None:
        channels = getattr(latent_fmt, "latent_channels", None)
        ratio = getattr(latent_fmt, "downscale_ratio", None) or getattr(latent_fmt, "spacial_compression_ratio", None)
        if isinstance(channels, int) and channels > 0:
            if channels == 32:
                return ArchitectureSpec("flux2_moss", 32, int(ratio or 16), clip_type)
            if channels == 16:
                fam = "sd3" if clip_type == "sd3" else "flux"
                return ArchitectureSpec(fam, 16, int(ratio or 8), clip_type)
            if channels == 4:
                return ArchitectureSpec("sd_classic", 4, int(ratio or 8), clip_type)

    # 2. Вторичный признак: интроспекция VAE (latent_channels / downscale_ratio)
    if vae is not None:
        v_channels = getattr(vae, "latent_channels", None)
        v_ratio = getattr(vae, "downscale_ratio", None)
        if isinstance(v_channels, int) and v_channels > 0:
            if v_channels == 32:
                return ArchitectureSpec("flux2_moss", 32, int(v_ratio or 16), clip_type)
            if v_channels == 16:
                return ArchitectureSpec("flux", 16, int(v_ratio or 8), clip_type)
            if v_channels == 4:
                return ArchitectureSpec("sd_classic", 4, int(v_ratio or 8), clip_type)

    # 3. Fallback по явным признакам конфигурации и имён
    vn = (vae_name or "").lower()
    mn = (model_name or "").lower()
    cn = (clip_name or "").lower()

    if "flux2" in vn or "moss" in mn or (vae_name == "Baked / Auto" and ("qwen" in cn or "moss" in cn or "flux2" in mn)):
        return ArchitectureSpec("flux2_moss", 32, 16, clip_type)
    if "flux" in vn or "flux" in mn or "qwen" in cn:
        return ArchitectureSpec("flux", 16, 8, clip_type)
    if "sd3" in vn or "sd3" in mn:
        return ArchitectureSpec("sd3", 16, 8, clip_type)

    return ArchitectureSpec("sd_classic", 4, 8, clip_type)
