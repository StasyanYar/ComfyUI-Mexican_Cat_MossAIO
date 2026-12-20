try:
    import comfy_extras.nodes_seedvr2  # side-effect: registers native SeedVR2 nodes in NODE_CLASS_MAPPINGS
except Exception as _e_svr:
    print(f"[MossImage(AIO)] Warning: nodes_seedvr2 import skipped: {_e_svr}")

try:
    from . import gguf_core
except Exception as _e_gguf:
    print(f"[MossImage(AIO)] Warning: gguf_core import skipped: {_e_gguf}")
    gguf_core = None

try:
    from .layout_converters import build_outputs_from_raw as _build_moss_layout
except Exception as _e_lay:
    print(f"[MossImage(AIO)] Warning: layout_converters import skipped: {_e_lay}")
    _build_moss_layout = None

try:
    from .camera.camera_semantics import describe_camera_space as _describe_moss_cam3d
except Exception as _e_cam3d:
    print(f"[MossImage(AIO)] Warning: camera module import skipped: {_e_cam3d}")
    _describe_moss_cam3d = None

from .processing.film_grain import apply_film_grain as _apply_film_grain
from .core.memory_manager import cleanup_after_execution as _cleanup_memory
from .core.model_cache import (
    build_model_cache_key as _build_model_cache_key,
    get_cached_models as _get_cached_models,
    set_cached_models as _set_cached_models,
    clear_model_cache as _clear_model_cache,
)
from .core.architecture_detector import (
    guess_clip_type_from_name as _guess_clip_type,
    detect_architecture as _detect_architecture,
)
from .core.latent_factory import create_empty_latent as _create_empty_latent
from .integrations.node_registry import (
    resolve_node_class as _resolve_node_class,
    invoke_node as _invoke_node,
)
from .integrations.seedvr2_adapter import run_seedvr2_upscale as _run_seedvr2_upscale
from .integrations.llm_adapter import run_llm_text_generation as _run_llm_text_generation

import os
import gc
import csv
import json
import asyncio
import time
import ctypes
import random
import shutil
import threading
import subprocess
import numpy as np
import torch
import psutil
from PIL import Image
from aiohttp import web
from server import PromptServer
import folder_paths
import nodes
import comfy.sd
import comfy.utils
import comfy.samplers
import re
import comfy.model_patcher
import comfy.sample
import comfy.model_management as mm
import latent_preview

WEB_DIRECTORY = "./js"

_STUDIO_GPU_LOCK = threading.Lock()


def _is_comfy_busy():
    try:
        pq = getattr(PromptServer.instance, "prompt_queue", None)
        if pq is not None:
            running = getattr(pq, "currently_running", None)
            if running:
                return True
    except Exception:
        pass
    return False

_GPU_LOCK = threading.Lock()
_GPU_CACHE = {"at": 0.0, "rows": list(), "busy": False, "fails": 0, "off": False, "path": None}

def _get_smi_path():
    p = _GPU_CACHE.get("path")
    if p is None:
        p = shutil.which("nvidia-smi") or ""
        _GPU_CACHE["path"] = p
    return p or None


def _parse_nvidia_smi(text):
    rows = list()
    for raw_parts in csv.reader((text or "").strip().splitlines()):
        parts = [x.strip() for x in raw_parts]
        if len(parts) < 7:
            continue
        try:
            p0, p1, p2, p3, p4, p5, p6 = parts
            util = float(p2) if p2 not in ("", "[N/A]", "N/A") else None
            temp = float(p3) if p3 not in ("", "[N/A]", "N/A") else None
            power = float(p4) if p4 not in ("", "[N/A]", "N/A") else None
            mem_used = int(float(p5) * 1024 * 1024) if p5 not in ("", "[N/A]", "N/A") else 0
            mem_total = int(float(p6) * 1024 * 1024) if p6 not in ("", "[N/A]", "N/A") else 0
            rows.append({
                "index": int(p0), "name": p1,
                "util": util, "temp": temp, "power": power,
                "memUsed": mem_used, "memTotal": mem_total,
            })
        except Exception:
            continue
    return rows


def _gpu_refresh():
    rows = None
    try:
        exe = _get_smi_path()
        if exe:
            kwargs = {}
            flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
            if flags:
                kwargs["creationflags"] = flags
            args = (exe, "--query-gpu=index,name,utilization.gpu,temperature.gpu,power.draw,memory.used,memory.total", "--format=csv,noheader,nounits")
            out = subprocess.run(args, capture_output=True, text=True, timeout=4.0, **kwargs)
            if out.returncode == 0:
                rows = _parse_nvidia_smi(out.stdout)
    except Exception:
        rows = None
    with _GPU_LOCK:
        _GPU_CACHE["busy"] = False
        if rows:
            _GPU_CACHE["rows"] = rows
            _GPU_CACHE["at"] = time.monotonic()
            _GPU_CACHE["fails"] = 0
        else:
            _GPU_CACHE["fails"] += 1
            if _GPU_CACHE["fails"] >= 3:
                _GPU_CACHE["off"] = True
                _GPU_CACHE["rows"] = list()


def _get_gpu_rows():
    with _GPU_LOCK:
        if _GPU_CACHE["off"]:
            return list()
        stale = (time.monotonic() - _GPU_CACHE["at"]) >= 0.75
        start = stale and not _GPU_CACHE["busy"]
        if start:
            _GPU_CACHE["busy"] = True
        rows = list(_GPU_CACHE["rows"])
    if start:
        try:
            threading.Thread(target=_gpu_refresh, name="aio-gpu", daemon=True).start()
        except Exception:
            with _GPU_LOCK:
                _GPU_CACHE["busy"] = False
    return rows


def _get_devices_info():
    out = list()
    try:
        primary = mm.get_torch_device()
        try:
            devs = list(mm.get_all_torch_devices())
        except Exception:
            devs = list()
        devices = [primary] + [d for d in devs if d != primary] if devs else [primary]
        for dev in devices:
            try:
                total, torch_total = mm.get_total_memory(dev, torch_total_too=True)
                free, torch_free = mm.get_free_memory(dev, torch_free_too=True)
                out.append({
                    "name": mm.get_torch_device_name(dev),
                    "type": getattr(dev, "type", "cuda"),
                    "index": getattr(dev, "index", None),
                    "total": int(total), "used": int(total) - int(free),
                    "torchTotal": int(torch_total), "torchUsed": int(torch_total) - int(torch_free),
                })
            except Exception:
                continue
    except Exception:
        pass
    return out
def _safe_list(folder_names):
    items = list()
    for name in folder_names:
        try:
            items.extend(folder_paths.get_filename_list(name))
        except Exception:
            pass
    seen, out = set(), list()
    for x in items:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return sorted(out)


def _apply_slg_dit(model, double_layers="", single_layers="22", start_percent=0.0, end_percent=0.5):
    def skip(args, extra_args):
        return args

    model_sampling = model.get_model_object("model_sampling")
    sigma_start = model_sampling.percent_to_sigma(float(start_percent))
    sigma_end = model_sampling.percent_to_sigma(float(end_percent))

    d_layers = [int(i) for i in re.findall(r"\d+", str(double_layers or ""))]
    s_layers = [int(i) for i in re.findall(r"\d+", str(single_layers or ""))]

    if len(d_layers) == 0 and len(s_layers) == 0:
        return model

    def calc_cond_batch_function(args):
        x = args["input"]
        mdl = args["model"]
        conds = args["conds"]
        sigma = args["sigma"]

        model_options = args["model_options"]
        slg_model_options = model_options.copy()

        for layer in d_layers:
            slg_model_options = comfy.model_patcher.set_model_options_patch_replace(
                slg_model_options, skip, "dit", "double_block", layer
            )
        for layer in s_layers:
            slg_model_options = comfy.model_patcher.set_model_options_patch_replace(
                slg_model_options, skip, "dit", "single_block", layer
            )

        cond, uncond = conds
        sigma_ = sigma[0].item()
        if sigma_ >= sigma_end and sigma_ <= sigma_start and uncond is not None:
            cond_out, _ = comfy.samplers.calc_cond_batch(mdl, [cond, None], x, sigma, model_options)
            _, uncond_out = comfy.samplers.calc_cond_batch(mdl, [None, uncond], x, sigma, slg_model_options)
            return [cond_out, uncond_out]
        return comfy.samplers.calc_cond_batch(mdl, conds, x, sigma, model_options)

    m = model.clone()
    m.set_model_sampler_calc_cond_batch_function(calc_cond_batch_function)
    return m


_NODE_CLS_CACHE = {}


def _require_gguf():
    if gguf_core is None:
        raise RuntimeError("Модуль GGUF недоступен: установите библиотеку 'gguf' (pip install gguf).")
    return gguf_core

def _build_save_prefix(st, actual_seed):
    parts = [st.get("savePrefix") or "ComfyUI"]
    if st.get("saveAddDate"):
        parts.append(time.strftime("%Y-%m-%d"))
    m_name = st.get("model") or ""
    if st.get("saveAddModel") and m_name and m_name != "None":
        clean_m = os.path.splitext(os.path.basename(m_name))[0]
        if clean_m:
            parts.append(clean_m)
    if st.get("saveAddSeed") and actual_seed is not None:
        parts.append(str(actual_seed))
    return "_".join(parts)


def _save_image_tensor(tensor, prefix, fmt, mode="Save", pnginfo=None, exif_bytes=None):
    out_dir = folder_paths.get_temp_directory() if mode == "Preview" else folder_paths.get_output_directory()
    full_dir, filename, counter, subfolder, _ = folder_paths.get_save_image_path(prefix or "ComfyUI", out_dir, tensor.shape[2], tensor.shape[1])
    ext = (fmt or "PNG").lower()
    saved = list()
    for i in range(tensor.shape[0]):
        arr = np.clip(255.0 * tensor[i].detach().float().cpu().numpy(), 0, 255).astype(np.uint8)
        im = Image.fromarray(arr)
        file_name = f"{filename}_{counter:05}_.{ext}"
        full_path = os.path.join(full_dir, file_name)
        if ext in ("jpg", "jpeg"):
            kw = {"format": "JPEG", "quality": 95}
            if exif_bytes:
                kw["exif"] = exif_bytes
            im.convert("RGB").save(full_path, **kw)
        elif ext == "webp":
            kw = {"format": "WEBP", "quality": 95}
            if exif_bytes:
                kw["exif"] = exif_bytes
            im.save(full_path, **kw)
        else:
            im.save(full_path, format="PNG", pnginfo=pnginfo, compress_level=4)
        saved.append({"filename": file_name, "subfolder": subfolder, "type": "temp" if mode == "Preview" else "output"})
        counter += 1
    return saved
def _resolve_image_path(info, default_type="output"):
    if not isinstance(info, dict) or not info.get("filename"):
        raise ValueError("Не указано имя файла изображения.")
    itype = info.get("type") or default_type
    if itype == "temp":
        base_dir = folder_paths.get_temp_directory()
    elif itype == "input":
        base_dir = folder_paths.get_input_directory()
    else:
        base_dir = folder_paths.get_output_directory()
    base_real = os.path.realpath(base_dir)
    sub = info.get("subfolder") or ""
    raw_path = os.path.join(base_real, sub, info["filename"]) if sub else os.path.join(base_real, info["filename"])
    full_real = os.path.realpath(raw_path)
    if os.path.commonpath([base_real, full_real]) != base_real:
        raise PermissionError("Недопустимый путь к файлу изображения.")
    return full_real
for _k, _targets in [("unet_gguf", ["diffusion_models", "unet"]), ("clip_gguf", ["text_encoders", "clip"])]:
    _dirs = []
    for _t in _targets:
        if _t in folder_paths.folder_names_and_paths:
            _dirs.extend(folder_paths.folder_names_and_paths[_t][0])
    if _dirs:
        folder_paths.folder_names_and_paths[_k] = (list(dict.fromkeys(_dirs)), {".gguf"})


@PromptServer.instance.routes.get("/aio_studio/api/lists")
async def api_aio_lists(request):
    return web.json_response({
        "ok": True,
        "models": _safe_list(["diffusion_models", "unet", "unet_gguf", "checkpoints"]),
        "clips": _safe_list(["clip", "text_encoders", "clip_gguf"]),
        "vaes": _safe_list(["vae"]),
        "loras": _safe_list(["loras"]),
        "samplers": list(getattr(comfy.samplers.KSampler, "SAMPLERS", ["euler", "dpmpp_2m"])),
        "schedulers": list(getattr(comfy.samplers.KSampler, "SCHEDULERS", ["normal", "simple", "karras", "beta"])),
    })


@PromptServer.instance.routes.get("/aio_studio/api/stats")
async def api_aio_stats(request):
    payload = {"ok": True}
    try:
        vm = psutil.virtual_memory()
        used = int(vm.total - vm.available)
        payload["ram"] = {"total": int(vm.total), "used": used, "pct": round((used / vm.total) * 100, 1) if vm.total else 0}
        payload["cpu"] = {"pct": float(psutil.cpu_percent(interval=None))}
    except Exception:
        pass
    devices = _get_devices_info()
    smi_rows = _get_gpu_rows()
    if devices:
        smi_by_idx = {r["index"]: r for r in smi_rows if r.get("index") is not None}
        for i, d in enumerate(devices):
            idx = d.get("index") if d.get("index") is not None else i
            extra = smi_by_idx.get(idx) or (smi_rows[i] if i < len(smi_rows) else None)
            if extra:
                d["util"] = extra.get("util")
                d["temp"] = extra.get("temp")
                d["power"] = extra.get("power")
        payload["devices"] = devices
    elif smi_rows:
        payload["devices"] = [{"name": r.get("name") or "GPU", "type": "cuda", "index": r.get("index"), "total": r.get("memTotal") or 0, "used": r.get("memUsed") or 0, "util": r.get("util"), "temp": r.get("temp"), "power": r.get("power")} for r in smi_rows]
    return web.json_response(payload, headers={"Cache-Control": "no-store"})
@PromptServer.instance.routes.post("/aio_studio/api/upscale_seedvr2")
async def api_aio_upscale_seedvr2(request):
    try:
        data = await request.json()
        st = data.get("state") or {}
        img_info = data.get("image") or {}
        fb_info = data.get("fallback_image") or {}
        if not img_info.get("filename") and not fb_info.get("filename"):
          return web.json_response({"ok": False, "error": "Нет изображения в окне SAVE IMAGE!"}, status=400)
        img_path = None
        for cand in (img_info, fb_info):
          if isinstance(cand, dict) and cand.get("filename"):
            try:
              cand_path = _resolve_image_path(cand, default_type="output")
              if os.path.exists(cand_path):
                img_path = cand_path
                break
            except PermissionError as pe:
              return web.json_response({"ok": False, "error": str(pe)}, status=403)
        if not img_path:
          return web.json_response({"ok": False, "error": "Файл исходного изображения не найден на диске. Сгенерируйте кадр заново."}, status=404)
        if _is_comfy_busy():
          return web.json_response({"ok": False, "error": "Дождитесь завершения текущей генерации ComfyUI перед запуском SeedVR2."}, status=409)
        def _worker():
            with _STUDIO_GPU_LOCK:
                try:
                    mm.interrupt_current_processing(False)
                except Exception:
                    pass
                try:
                    pil_in = Image.open(img_path).convert("RGB")
                    arr_in = np.array(pil_in).astype(np.float32) / 255.0
                    raw_img = torch.from_numpy(arr_in)[None, ...]

                    seed = int(st.get("seed") or random.randint(1, 2**53 - 1))
                    with torch.inference_mode():
                        up_img = _run_seedvr2_upscale(
                            raw_img,
                            st,
                            seed=seed,
                            gguf_loader_fn=lambda m: _require_gguf().load_gguf_unet(m),
                        ).detach()

                    if st.get("grainOn"):
                        up_img = _apply_film_grain(
                            up_img,
                            float(st.get("grainIntensity") or 0.05),
                            float(st.get("grainScale") or 3.0),
                            float(st.get("grainTemp") or 0.0),
                            float(st.get("grainVignette") or 0.15),
                            seed=seed,
                        )

                    after_files = _save_image_tensor(up_img, "aio_after", "PNG", mode="Preview")
                    if st.get("saveMeta", True):
                        up_pnginfo, up_exif = _build_image_metadata(st, seed, up_img.shape[2], up_img.shape[1], (st.get("prompt") or "").strip())
                    else:
                        up_pnginfo, up_exif = None, None
                    final_files = _save_image_tensor(
                        up_img, _build_save_prefix(st, seed), st.get("saveFormat") or "PNG", mode=st.get("saveMode") or "Save",
                        pnginfo=up_pnginfo, exif_bytes=up_exif
                    )

                    del up_img, raw_img
                    return final_files, after_files
                finally:
                    try:
                        mm.interrupt_current_processing(False)
                        _cleanup_memory(bool(st.get("clearVram")), bool(st.get("clearRam")))
                    except Exception:
                        pass
        final_files, after_files = await asyncio.to_thread(_worker)
        return web.json_response({"ok": True, "images": final_files, "aio_after": after_files})
    except mm.InterruptProcessingException:
        return web.json_response({"ok": False, "interrupted": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)

DEFAULT_IMAGE_LLM_SYSTEM_PROMPT = (
    "You are an expert prompt engineer for AI image generation (Flux, Qwen-Image, SDXL). "
    "Expand the user's short idea (which may be in Russian or English) into a single, rich, "
    "highly detailed descriptive prompt in natural English. "
    "Preserve every element, subject, style, and detail requested by the user. "
    "Add concrete visual details: lighting, textures, materials, camera framing, depth of field, "
    "atmosphere, and composition. "
    "Output ONLY the final prompt as one continuous paragraph in English. "
    "No titles, no quotes, no markdown, no explanations."
)

@PromptServer.instance.routes.post("/aio_studio/api/llm_enhance")
async def api_aio_llm_enhance(request):
    try:
        data = await request.json()
        st = data.get("state") or {}
        raw_prompt = (st.get("prompt") or "").strip()
        use_ref = bool(data.get("use_ref"))
        ref_info = st.get("refImage") if use_ref else None
        if use_ref and not (isinstance(ref_info, dict) and ref_info.get("filename")):
            return web.json_response({"ok": False, "error": "Сначала загрузите референс-фото!"}, status=400)
        if not use_ref and not raw_prompt:
            return web.json_response({"ok": False, "error": "Введите хотя бы пару слов в поле Prompt!"}, status=400)

        clip_name = st.get("clip") or "None"
        if not clip_name or clip_name == "None":
            return web.json_response({"ok": False, "error": "Выберите CLIP (например, Qwen или Gemma) в левой колонке!"}, status=400)
        if _is_comfy_busy():
            return web.json_response({"ok": False, "error": "Дождитесь завершения текущей генерации ComfyUI перед запуском LLM."}, status=409)

        def _llm_worker():
            with _STUDIO_GPU_LOCK, torch.inference_mode():
                if not hasattr(PromptServer.instance, "last_prompt_id"):
                    PromptServer.instance.last_prompt_id = ""
                ctype = _guess_clip_type(clip_name)
                if clip_name.lower().endswith(".gguf"):
                    clip = _require_gguf().load_gguf_clip(clip_name, ctype)
                else:
                    try:
                        clip = nodes.CLIPLoader().load_clip(clip_name, ctype)[0]
                    except Exception:
                        clip = nodes.CLIPLoader().load_clip(clip_name, "stable_diffusion")[0]
                try:
                    ref_tensor = None
                    if isinstance(ref_info, dict) and ref_info.get("filename"):
                        r_path = _resolve_image_path(ref_info, default_type="input")
                        if os.path.exists(r_path):
                            pil_ref = Image.open(r_path).convert("RGB")
                            arr_ref = np.array(pil_ref).astype(np.float32) / 255.0
                            ref_tensor = torch.from_numpy(arr_ref)[None, ...]

                    default_sys = DEFAULT_IMAGE_LLM_SYSTEM_PROMPT
                    if ref_tensor is not None:
                        default_sys = (
                            "You are an expert vision-to-prompt engineer for AI image generation. "
                            "Analyze the attached reference image in thorough detail: describe the main subject, "
                            "appearance, clothing, pose, facial expression, objects, background environment, "
                            "lighting, color palette, camera angle, depth of field, and artistic/photographic style. "
                            "If the user also wrote instructions in the prompt, apply those modifications to the scene. "
                            "Output ONLY one continuous, rich, natural English prompt paragraph. "
                            "No titles, no quotes, no markdown, no explanations."
                        )

                    sys_prompt = (st.get("llmSystemPrompt") or "").strip() or default_sys
                    llm_style_key = st.get("promptStyle") or ""
                    llm_style_desc = AIO_STYLE_PROMPTS.get(llm_style_key, "")
                    if llm_style_desc and not (st.get("llmSystemPrompt") or "").strip():
                        sys_prompt += (
                            f" IMPORTANT TARGET STYLE: Adapt all visual descriptions, medium, lighting, "
                            f"and artistic rendering strictly to match this style: {llm_style_desc}. "
                            f"Do NOT add camera lens specs or bokeh if the style is non-photographic."
                        )
                    user_text = raw_prompt if raw_prompt else "Describe this image in rich detail as an image generation prompt."

                    max_len = int(st.get("llmMaxLen") or 320)
                    temp = float(st.get("llmTemp") or 0.7)
                    seed = int(st.get("seed") or random.randint(1, 2**31 - 1))

                    out_text = _run_llm_text_generation(
                        clip=clip,
                        clip_name=clip_name,
                        user_text=user_text,
                        system_prompt=sys_prompt,
                        max_length=max_len,
                        temperature=temp,
                        seed=seed,
                        ref_tensor=ref_tensor,
                    )
                finally:
                    del clip
                _cleanup_memory(bool(st.get("clearVram")), bool(st.get("clearRam")))
                return out_text

        enhanced = await asyncio.to_thread(_llm_worker)
        return web.json_response({"ok": True, "prompt": enhanced})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)

@PromptServer.instance.routes.post("/aio_studio/api/free_ram")
async def api_aio_free_ram(request):
    try:
        if _is_comfy_busy() or _STUDIO_GPU_LOCK.locked():
            return web.json_response({"ok": False, "error": "Очистка памяти недоступна во время активной генерации."}, status=409)
        def _free_worker():
            with _STUDIO_GPU_LOCK:
                _clear_model_cache()
                _cleanup_memory(True, True, hard_os_trim=True)
        await asyncio.to_thread(_free_worker)
        return web.json_response({"ok": True})
    except Exception as e:
        return web.json_response({"ok": False, "error": str(e)}, status=500)
def _extract_lora_triggers(lora_name, max_tags=5):
    if not lora_name or lora_name == "None":
        return []
    lora_path = folder_paths.get_full_path("loras", lora_name)
    if not lora_path or not os.path.exists(lora_path) or not lora_path.lower().endswith(".safetensors"):
        return []
    try:
        with open(lora_path, "rb") as f:
            header_len = int.from_bytes(f.read(8), "little")
            if header_len <= 0 or header_len > 10 * 1024 * 1024:
                return []
            header = json.loads(f.read(header_len).decode("utf-8", errors="ignore"))
        meta = header.get("__metadata__") or {}
        triggers = []

        for key in ("modelspec.trigger_phrase", "trigger_words", "trained_words", "activation_text"):
            val = meta.get(key)
            if isinstance(val, str) and val.strip():
                for part in val.split(","):
                    t = part.strip()
                    if t and t not in triggers:
                        triggers.append(t)

        if not triggers and "ss_tag_frequency" in meta:
            freq_raw = meta["ss_tag_frequency"]
            freq_dict = json.loads(freq_raw) if isinstance(freq_raw, str) else freq_raw
            if isinstance(freq_dict, dict):
                counts = {}
                for _, tags in freq_dict.items():
                    if isinstance(tags, dict):
                        for tag, cnt in tags.items():
                            clean_t = str(tag).strip().replace("_", " ")
                            if clean_t:
                                counts[clean_t] = counts.get(clean_t, 0) + int(cnt)
                sorted_tags = sorted(counts.items(), key=lambda x: x[1], reverse=True)
                triggers = [t for t, _ in sorted_tags[:max_tags]]

        return triggers
    except Exception:
        return []


def _build_image_metadata(st, actual_seed, width, height, final_prompt, prompt=None, extra_pnginfo=None):
    from PIL.PngImagePlugin import PngInfo
    pnginfo = PngInfo()
    if prompt is not None:
        pnginfo.add_text("prompt", json.dumps(prompt))
    if extra_pnginfo is not None:
        for k, v in extra_pnginfo.items():
            pnginfo.add_text(k, json.dumps(v))

    neg = (st.get("negPrompt") or "").strip()
    model_short = os.path.splitext(os.path.basename(st.get("model") or "unknown"))[0]
    active_loras = []
    if st.get("turboLora") and st.get("turboLora") != "None" and st.get("turboLoraOn", True):
        tw_meta = float(st.get("turboLoraWeight") if st.get("turboLoraWeight") is not None else 1.0)
        active_loras.append(f"<lora:{os.path.splitext(os.path.basename(st['turboLora']))[0]}:{tw_meta}>")
    for lr in (st.get("loras") or []):
        if lr.get("on") and lr.get("name") and lr.get("name") != "None":
            active_loras.append(f"<lora:{os.path.splitext(os.path.basename(lr['name']))[0]}:{lr.get('weight', 1.0)}>")

    lora_line = (" " + " ".join(active_loras)) if active_loras else ""
    params_text = (
        f"{final_prompt}{lora_line}\n"
        f"Negative prompt: {neg}\n"
        f"Steps: {st.get('steps', 8)}, Sampler: {st.get('sampler', 'euler')}, "
        f"Schedule type: {st.get('scheduler', 'simple')}, CFG scale: {st.get('cfg', 1.0)}, "
        f"Seed: {actual_seed}, Size: {width}x{height}, Model: {model_short}"
    )
    pnginfo.add_text("parameters", params_text)
    pnginfo.add_text("aio_studio_state", json.dumps(st, ensure_ascii=False))

    exif_bytes = None
    try:
        exif = Image.Exif()
        exif[0x9286] = b"UNICODE\x00" + params_text.encode("utf-16le", errors="ignore")
        exif_bytes = exif.tobytes()
    except Exception:
        pass

    return pnginfo, exif_bytes


AIO_STYLE_PROMPTS = {
    "iphone": (
        "candid shot taken on iPhone 16 Pro Max, natural unedited smartphone photography, "
        "authentic everyday lighting, slight natural lens flare, realistic dynamic range, "
        "subtle sensor grain, genuine candid atmosphere, no studio lighting, raw mobile photo aesthetic"
    ),
    "realism": (
        "ultra-realistic raw photograph, shot on 35mm full-frame DSLR camera, 85mm f/1.4 prime lens, "
        "hyper-detailed natural skin pores and fabric textures, true-to-life natural lighting, "
        "accurate shadows and reflections, shallow depth of field, sharp focus, photorealistic, 8k uhd"
    ),
    "dramatic": (
        "dramatic chiaroscuro lighting, deep moody shadows, intense high-contrast rim light, "
        "cinematic volumetric light beams cutting through atmospheric haze, rich emotional tension, "
        "deep desaturated shadows with warm highlights, fine film grain, powerful dramatic composition"
    ),
    "cyberpunk": (
        "cyberpunk futuristic aesthetic, rain-slicked neon streets at night, glowing cyan and magenta "
        "holographic reflections, intricate cybernetic tech details, dense atmospheric fog and steam, "
        "anamorphic lens flares, high-tech low-life dystopian metropolis vibe, vivid neon color grading"
    ),
    "pixelart": (
        "authentic 16-bit retro pixel art illustration, crisp pixel-perfect edges, deliberate limited color palette, "
        "classic dithering shading technique, nostalgic arcade game sprite aesthetic, clean pixel grid, "
        "no anti-aliasing, no smooth gradients, pure handcrafted pixel art"
    ),
    "oilpaint": (
        "expressive impasto oil painting on textured linen canvas, thick visible palette knife brushstrokes, "
        "rich layered oil pigments, tactile paint ridges catching warm gallery light, classical fine art "
        "color harmony, painterly chiaroscuro, authentic museum canvas texture"
    ),
    "pencil": (
        "detailed traditional graphite pencil sketch on heavyweight textured off-white drawing paper, "
        "expressive cross-hatching shading, delicate fine linework, smudged charcoal shadows, "
        "hand-drawn artistic study, visible paper grain and authentic pencil strokes, monochrome graphite"
    ),
    "cinematic": (
        "cinematic IMAX 70mm film still, anamorphic widescreen lens bokeh, Hollywood color grading "
        "with rich teal and orange tones, atmospheric depth, subtle Kodak Vision3 500T film grain, "
        "professional theatrical lighting setup, dramatic storytelling composition"
    ),
    "anime": (
        "high-budget Japanese anime feature film key visual, crisp cel-shaded linework, luminous "
        "atmospheric lighting, vibrant sky and background painting, expressive character design, "
        "Makoto Shinkai inspired light reflections and lens bloom, clean modern anime aesthetic"
    ),
    "noir": (
        "classic 1940s film noir black and white photography, stark high-contrast monochrome shadows, "
        "venetian blind shadow patterns, moody cigarette smoke and wet street reflections, "
        "silver halide vintage film grain, dramatic low-key lighting, timeless noir cinema atmosphere"
    ),
    "watercolor": (
        "delicate hand-painted watercolor illustration on cold-pressed cotton paper, translucent wet-on-wet "
        "pigment washes, soft bleeding edges, subtle ink contour accents, visible water blooms and "
        "organic paper texture, airy luminous artistic palette"
    ),
    "render3d": (
        "stylized high-end 3D CGI render, Octane Render and Unreal Engine 5 quality, soft global illumination, "
        "subsurface scattering, tactile clay and matte studio materials, crisp rim lighting, "
        "smooth beveled edges, vibrant modern animated movie aesthetic"
    ),
    "cartoon": (
        "expressive 2D cartoon illustration, bold clean ink outlines, vibrant cel-shaded colors, "
        "exaggerated dynamic poses and facial expressions, classic Saturday morning and modern animated "
        "series aesthetic, smooth stylized shading, playful graphic appeal"
    ),
    "steampunk": (
        "intricate Victorian steampunk aesthetic, polished brass gears, copper pipes, pressure gauges, "
        "mahogany wood and riveted leather details, billowing steam clouds, warm amber gaslight glow, "
        "retro-futuristic 19th-century clockwork engineering, rich metallic textures, atmospheric depth"
    ),
    "retro": (
        "authentic 1970s-1980s vintage retro aesthetic, warm faded Kodachrome analog film colors, "
        "nostalgic sun-drenched tones, subtle halation and optical softness, classic mid-century design "
        "elements, authentic vintage print grain, timeless nostalgic atmosphere"
    ),
    "pinup": (
        "classic 1950s vintage pin-up illustration style, Gil Elvgren and Alberto Vargas inspired painterly "
        "brushwork, glamorous retro fashion, soft airbrushed skin highlights, warm studio lighting, "
        "playful mid-century Americana poster aesthetic, rich pastel and cherry-red color accents"
    ),
    "popart": (
        "bold 1960s Pop Art comic book illustration, Roy Lichtenstein and Andy Warhol inspired halftone "
        "Ben-Day dots, thick black ink contours, high-contrast primary colors, vibrant graphic screenprint "
        "texture, punchy retro comic aesthetic"
    ),
    "fantasy": (
        "epic high-fantasy digital concept art, Greg Rutkowski and Magic the Gathering card illustration "
        "quality, dramatic mystical lighting, intricate ornate armor and magical glowing runes, "
        "sweeping atmospheric landscapes, rich painterly detail, heroic composition"
    ),
    "bw": "black and white photography, pure monochrome, rich tonal range, crisp contrast, timeless silver gelatin look",
    "lowkey": "low-key lighting photography, deep dramatic shadows, selective rim light, dark moody background, high contrast chiaroscuro",
    "highkey": "high-key lighting photography, bright soft diffused light, minimal shadows, clean airy highlights, luminous atmosphere",
    "macro": "extreme macro photography, razor-sharp focus, intricate surface micro-details, shallow depth of field, creamy natural bokeh",
    "fisheye": "ultra-wide fisheye lens photography, dramatic barrel distortion, dynamic close-up perspective, expansive field of view",
    "comic": "bold comic book illustration, crisp black ink outlines, halftone dot shading, dynamic cel colors, graphic novel art style",
    "tiltshift": "tilt-shift miniature photography, selective shallow plane of focus, toy-like scale illusion, top and bottom optical blur, vibrant daylight colors",
    "doubleexp": "artistic double exposure photography, seamless silhouette overlay blending subject with atmospheric landscape, dreamy poetic translucency, fine editorial print aesthetic",
    "polaroid": "vintage Polaroid instant camera photograph, soft nostalgic pastel tones, gentle direct flash falloff, subtle analog haze, authentic instant film look",
    "studio": "professional commercial studio photography, softbox key light with crisp rim lighting, clean seamless backdrop, razor-sharp focus, 85mm portrait lens",
    "clay": "handcrafted stop-motion claymation style, tactile sculpted polymer clay textures, subtle artisan fingerprints, miniature physical set lighting, charming tactile depth",
    "graffiti": "vibrant urban street art graffiti mural, bold aerosol spray paint tags, dynamic drips and overspray splatters, textured concrete brick wall background",
    "neon": "atmospheric neon night photography, glowing magenta and electric cyan light reflections, wet urban surfaces, moody high-contrast nocturnal ambiance",
    "artdeco": "1920s Art Deco luxury illustration, bold geometric symmetry, metallic gold leaf accents, sleek streamlined elegance, vintage Gatsby era poster aesthetic",
    "renaissance": "classical High Renaissance oil painting, museum masterpiece quality, soft sfumato chiaroscuro lighting, rich drapery textures, timeless Old Master color palette",
    "poster": "vintage Soviet constructivist propaganda poster art, bold geometric diagonal composition, limited crimson red, black and cream color palette, screenprint texture",
    "gothic": "dark atmospheric Gothic aesthetic, towering pointed arches, dramatic candlelight and mist, intricate wrought iron and stone carvings, brooding romantic mood",
    "minimal": "ultra-clean minimalist composition, generous negative space, simple geometric forms, soft diffused natural lighting, calm muted monochrome-accent palette",
    "ukiyoe": "traditional Japanese Ukiyo-e woodblock print, Hokusai and Hiroshige inspired flat color planes, bold sumi ink outlines, stylized waves and clouds, textured washi paper",
    "embroidery": "intricate handcrafted textile embroidery art, dense raised satin and chain stitches, tactile cotton and silk thread sheen, visible woven linen fabric canvas",
    "darkfantasy": "grim dark fantasy concept art, Dark Souls and Berserk inspired atmosphere, ancient weathered ruins, drifting ash and fog, ominous volumetric lighting, painterly realism",
    "vhs": "creepy 1990s found-footage VHS camcorder frame, analog magnetic tape tracking lines, chromatic aberration color bleed, harsh direct flashlight, eerie analog horror vibe",
    "sticker": "die-cut glossy vinyl sticker illustration, thick clean white border outline, bold vibrant vector-style shading, subtle drop shadow isolated on neutral background",
    "blueprint": "technical engineering blueprint schematic, crisp white architectural drafting lines on deep Prussian blue paper, grid measurements, cross-section annotations",
}

_PHOTO_STYLE_KEYS = {
    "iphone", "realism", "dramatic", "cinematic", "noir", "bw",
    "lowkey", "highkey", "macro", "fisheye", "tiltshift",
    "doubleexp", "polaroid", "studio", "neon", "vhs",
}
_RE_PHOTO_CLUTTER = re.compile(
    r"\b(?:"
    r"shot\s+(?:with|on)\s+(?:a\s+)?\d+mm(?:\s+lens)?|"
    r"f/\d+(?:\.\d+)?|"
    r"(?:shallow\s+|creamy\s+|soft\s+)?depth\s+of\s+field|"
    r"(?:soft\s+|creamy\s+)?bokeh|"
    r"(?:authentic\s+)?kodak\s+portra(?:\s+\d+)?(?:\s+film\s+grain)?|"
    r"(?:fine\s+|subtle\s+|analog\s+)?film\s+grain|"
    r"(?:candid,\s*)?(?:natural\s+)?(?:raw\s+)?(?:unedited\s+)?(?:\d+mm\s+)?(?:film\s+)?photograph(?:y|s)?(?:\s+of)?|"
    r"raw\s+unedited\s+documentary\s+snapshot(?:\s+aesthetic)?|"
    r"documentary\s+snapshot(?:\s+aesthetic)?|"
    r"realistic\s+pores(?:\s+and)?|"
    r"photorealistic|hyperrealistic|ultra[-\s]?realistic|raw\s+photo|"
    r"dslr|\d+mm\s+lens|\d+mm\s+film|"
    r"cinematic\s+atmosphere|octane\s+render|unreal\s+engine|3d\s+render"
    r")\b",
    re.IGNORECASE,
)

_RE_ART_CLUTTER = re.compile(
    r"\b(?:anime(?:\s+style)?|cartoon|2d\s+illustration|cel[-\s]?shaded|oil\s+painting|"
    r"watercolor|pencil\s+sketch|pixel\s+art|3d\s+render|octane\s+render|cgi|comic\s+book)\b",
    re.IGNORECASE,
)

_RE_STUDIO_CLUTTER = re.compile(
    r"\b(?:dslr|studio\s+lighting|softbox|85mm\s+f/1\.4|professional\s+commercial\s+studio)\b",
    re.IGNORECASE,
)


def _apply_style_to_prompt(base_prompt: str, style_key: str):
    style_suffix = AIO_STYLE_PROMPTS.get(style_key, "")
    clean = (base_prompt or "").strip()
    if not style_suffix:
        return clean, "", ""

    if style_key in _PHOTO_STYLE_KEYS:
        clean = _RE_ART_CLUTTER.sub("", clean)
        if style_key == "iphone":
            clean = _RE_STUDIO_CLUTTER.sub("", clean)
        style_neg = "anime, cartoon, 2d illustration, oil painting, watercolor, sketch, 3d render, cgi"
    else:
        clean = _RE_PHOTO_CLUTTER.sub("", clean)
        style_neg = "photorealistic, raw photo, dslr, 85mm lens, bokeh, depth of field, 3d render"

    clean = re.sub(r"\s*,\s*(?:,\s*)+", ", ", clean)
    clean = re.sub(r"\s{2,}", " ", clean).strip(" ,.")

    if not clean:
        styled = style_suffix
    else:
        styled = f"Style: {style_suffix}. {clean}. Medium and artistic technique: {style_suffix}."
    return styled, style_suffix, style_neg

class AllInOneStudio:

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {},
            "optional": {
                "studio_state": ("STRING", {"default": "{}"}),
            },
            "hidden": {
                "prompt": "PROMPT",
                "extra_pnginfo": "EXTRA_PNGINFO",
            },
        }

    RETURN_TYPES = (
        "IMAGE",
        "IMAGE",
        "CONDITIONING",
        "LATENT",
        "MASK",
        "VAE",
        "CLIP",
        "MODEL",
        "STRING",
        "INT",
    )

    RETURN_NAMES = (
        "IMAGE",
        "RAW IMAGE",
        "CONDITION",
        "LATENT",
        "MASK",
        "VAE",
        "CLIP",
        "MODEL",
        "STRING",
        "SEED",
    )
    FUNCTION = "run"
    OUTPUT_NODE = True
    CATEGORY = "Mexican Cat Studio"

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        # Осознанно возвращаем NaN: студия управляет состоянием через JSON и Random Seed,
        # поэтому нажатие кнопки генерации должно всегда запускать узел заново.
        return float("NaN")

    def run(self, studio_state="{}", prompt=None, extra_pnginfo=None):
        try:
            st = json.loads(studio_state) if isinstance(studio_state, str) else {}
        except Exception:
            st = {}

        model_name = st.get("model") or ""
        is_gguf = bool(st.get("isGGUF"))
        clip_name = st.get("clip") or "None"
        vae_name = st.get("vae") or "Baked / Auto"
        if not model_name:
            raise ValueError("Выберите модель в левой колонке MossImage(AIO)!")

        turbo = st.get("turboLora") or "None"
        cache_key = _build_model_cache_key(st)
        cached_bundle = _get_cached_models(cache_key)

        if cached_bundle is not None:
            model, clip, vae = cached_bundle
        else:
            _clear_model_cache()
            model, clip, vae = None, None, None
            if is_gguf:
                model = _require_gguf().load_gguf_unet(model_name)
            else:
                if model_name in folder_paths.get_filename_list("diffusion_models") or model_name in folder_paths.get_filename_list("unet"):
                    model = nodes.UNETLoader().load_unet(model_name, "default")[0]
                else:
                    model, clip, vae = nodes.CheckpointLoaderSimple().load_checkpoint(model_name)

            if clip_name and clip_name != "None":
                ctype = _guess_clip_type(clip_name)
                if clip_name.lower().endswith(".gguf"):
                    clip = _require_gguf().load_gguf_clip(clip_name, ctype)
                else:
                    try:
                        clip = nodes.CLIPLoader().load_clip(clip_name, ctype)[0]
                    except Exception:
                        clip = nodes.CLIPLoader().load_clip(clip_name, "stable_diffusion")[0]

            if vae_name and vae_name != "Baked / Auto":
                vae = nodes.VAELoader().load_vae(vae_name)[0]

            if clip is None or vae is None:
                raise ValueError("Укажите CLIP и VAE в левой колонке MossImage(AIO)!")

            lora_loader = nodes.LoraLoader()
            if turbo and turbo != "None" and st.get("turboLoraOn", True):
                t_weight = float(st.get("turboLoraWeight") if st.get("turboLoraWeight") is not None else 1.0)
                if t_weight != 0:
                    model, clip = lora_loader.load_lora(model, clip, turbo, t_weight, t_weight)

            for lr in st.get("loras") or list():
                if lr.get("on") and lr.get("name") and lr.get("name") != "None":
                    w = float(lr.get("weight") or 1.0)
                    if w != 0:
                        model, clip = lora_loader.load_lora(model, clip, lr["name"], w, w)

            if st.get("slgOn"):
                model = _apply_slg_dit(
                    model,
                    double_layers=str(st.get("slgDouble") or ""),
                    single_layers=str(st.get("slgSingle") or "22"),
                    start_percent=float(st.get("slgStart") if st.get("slgStart") is not None else 0.0),
                    end_percent=float(st.get("slgEnd") if st.get("slgEnd") is not None else 0.5),
                )
            if not is_gguf:
                mab_spec = _resolve_node_class(["ModelAttentionBackend"])
                if mab_spec:
                    try:
                        mab_res = _invoke_node(mab_spec, model, "comfy kitchen attention") if mab_spec.is_v3_execute else _invoke_node(mab_spec, model=model, attention="comfy kitchen attention")
                        model = mab_res[0] if isinstance(mab_res, (tuple, list)) else mab_res
                    except Exception:
                        pass

            if st.get("shiftOn"):
                shift_val = float(st.get("shiftVal") if st.get("shiftVal") is not None else 5.0)
                shift_sampling = st.get("shiftSampling") or "flow"
                ms_spec = _resolve_node_class(["ModelSamplingAuraFlow"])
                if ms_spec:
                    try:
                        ms_res = _invoke_node(ms_spec, model, shift_val, shift_sampling) if ms_spec.is_v3_execute else _invoke_node(ms_spec, model=model, shift=shift_val, sampling=shift_sampling)
                    except TypeError:
                        ms_res = _invoke_node(ms_spec, model, shift_val) if ms_spec.is_v3_execute else _invoke_node(ms_spec, model=model, shift=shift_val)
                    model = ms_res[0] if isinstance(ms_res, (tuple, list)) else ms_res
            _set_cached_models(cache_key, model, clip, vae)

        pos_text = (st.get("prompt") or "").strip()
        style_key = st.get("promptStyle") or ""
        pos_text, style_suffix, style_neg = _apply_style_to_prompt(pos_text, style_key)

        active_loras = []
        if turbo and turbo != "None" and st.get("turboLoraOn", True):
            active_loras.append(turbo)
        for lr in (st.get("loras") or []):
            if lr.get("on") and lr.get("name") and lr.get("name") != "None":
                active_loras.append(lr["name"])
        added_triggers = []
        trig_str = ""
        low_prompt = pos_text.lower()
        for l_name in active_loras:
            for trig in _extract_lora_triggers(l_name):
                if trig.lower() not in low_prompt and trig not in added_triggers:
                    added_triggers.append(trig)
        if added_triggers:
            trig_str = ", ".join(added_triggers)
            pos_text = f"{pos_text}, {trig_str}" if pos_text else trig_str

        width = int(st.get("width") or 1024)
        height = int(st.get("height") or 1024)

        neg_text = (st.get("negPrompt") or "").strip()
        if style_neg:
            neg_text = f"{neg_text}, {style_neg}" if neg_text else style_neg

        cam_directive = ""
        if st.get("cam3dOn") and _describe_moss_cam3d:
            c_yaw = float(st.get("cam3dYaw") if st.get("cam3dYaw") is not None else 25.0)
            c_pitch = float(st.get("cam3dPitch") if st.get("cam3dPitch") is not None else 15.0)
            c_dist = float(st.get("cam3dDist") if st.get("cam3dDist") is not None else 1.0)
            c_roll = float(st.get("cam3dRoll") if st.get("cam3dRoll") is not None else 0.0)
            cam_line, vis_side, cam_neg = _describe_moss_cam3d(c_yaw, c_pitch, c_dist, c_roll)
            cam_directive = f"{cam_line}, {vis_side}"
            pos_text = f"{cam_directive}. {pos_text}" if pos_text else cam_directive
            if cam_neg:
                neg_text = f"{neg_text}, {cam_neg}" if neg_text else cam_neg

        layout_draft = st.get("layoutDraft")
        if st.get("layoutOn", True) and _build_moss_layout and isinstance(layout_draft, dict) and layout_draft.get("items"):
            raw_user_prompt = (st.get("prompt") or "").strip()
            effective_draft = dict(layout_draft)
            draft_w = int(round(float(effective_draft.get("width") or width)))
            draft_h = int(round(float(effective_draft.get("height") or height)))

            scene_modifiers = [m for m in (cam_directive, style_suffix, trig_str) if m]
            mod_tail = ", ".join(scene_modifiers)
            text_style_tail = ", ".join([m for m in (style_suffix, trig_str) if m])

            merged_items = []
            has_full_bg = False
            for it in (layout_draft.get("items") or []):
                if not isinstance(it, dict):
                    merged_items.append(it)
                    continue
                bx = it.get("bbox")
                if isinstance(bx, (list, tuple)) and len(bx) == 4:
                    try:
                        bw = abs(float(bx[2]) - float(bx[0]))
                        bh = abs(float(bx[3]) - float(bx[1]))
                        if bw >= draft_w * 0.85 and bh >= draft_h * 0.85:
                            has_full_bg = True
                    except (TypeError, ValueError):
                        pass

                it_copy = dict(it)
                lbl = str(it_copy.get("label") or "").lower()
                cap = str(it_copy.get("caption") or "").strip()
                if lbl in ("character", "object") and mod_tail:
                    it_copy["caption"] = f"{cap}, {mod_tail}" if cap else mod_tail
                elif lbl == "text" and text_style_tail:
                    it_copy["caption"] = f"{cap}, {text_style_tail}" if cap else text_style_tail
                merged_items.append(it_copy)

            if (raw_user_prompt or mod_tail) and not has_full_bg:
                bg_base = raw_user_prompt if raw_user_prompt else "full scene background"
                bg_caption = (
                    f"detailed background environment and scenery: {bg_base}, {mod_tail}"
                    if mod_tail
                    else f"detailed background environment and scenery: {bg_base}"
                )
                merged_items.insert(0, {
                    "id": "auto_bg_env",
                    "label": "object",
                    "caption": bg_caption,
                    "bbox": list((0, 0, draft_w, draft_h)),
                    "z_index": -100,
                })

            effective_draft["items"] = merged_items
            layout_summary = (
                f"{pos_text}. Scene environment and background: {raw_user_prompt}"
                if (cam_directive and raw_user_prompt)
                else pos_text
            )
            pos_text, _, _, _, lay_warns = _build_moss_layout(
                effective_draft,
                width=width,
                height=height,
                summary_caption=layout_summary,
                clamp_bounds=True,
                auto_scale=True,
            )
            if lay_warns:
                print(f"[MossImage(AIO)] Layout warnings: {' | '.join(lay_warns)}")

        pos_cond = nodes.CLIPTextEncode().encode(clip, pos_text)[0]
        neg_cond = nodes.CLIPTextEncode().encode(clip, neg_text or "")[0]
        batch = int(st.get("batch") or 1)
        arch_spec = _detect_architecture(
            model=model,
            clip=clip,
            vae=vae,
            model_name=model_name,
            clip_name=clip_name,
            vae_name=vae_name,
        )
        latent = _create_empty_latent(arch_spec, width, height, batch)

        if st.get("seedRandom"):
            seed = random.randint(1, 2**53 - 1)
        else:
            seed = int(st.get("seed") or 1)

        steps = int(st.get("steps") or 8)
        cfg = float(st.get("cfg") or 1.0)
        sampler_name = st.get("sampler") or "euler"
        scheduler = st.get("scheduler") or "simple"
        denoise = float(st.get("denoise") if st.get("denoise") is not None else 1.0)

        out_latent = nodes.common_ksampler(
            model, seed, steps, cfg, sampler_name, scheduler, pos_cond, neg_cond, latent, denoise=denoise
        )[0]
        raw_img = nodes.VAEDecode().decode(vae, out_latent)[0]
        proc_img = raw_img

        if st.get("seedvr2On"):
            svr_model_name = st.get("svrModel") or ""
            if svr_model_name and svr_model_name not in ("Auto / None", "None"):
                proc_img = _run_seedvr2_upscale(
                    proc_img,
                    st,
                    seed=seed,
                    fallback_vae=vae,
                    gguf_loader_fn=lambda m: _require_gguf().load_gguf_unet(m),
                )
            else:
                print("[MossImage(AIO)] SeedVR2 включён, но не выбрана модель SeedVR2 Model — шаг пропущен.")

        if st.get("grainOn"):
            proc_img = _apply_film_grain(
                proc_img,
                float(st.get("grainIntensity") or 0.05),
                float(st.get("grainScale") or 3.0),
                float(st.get("grainTemp") or 0.0),
                float(st.get("grainVignette") or 0.15),
                seed=seed,
            )

        if st.get("saveMeta", True):
            pnginfo, exif_bytes = _build_image_metadata(
                st, seed, proc_img.shape[2], proc_img.shape[1], pos_text, prompt=prompt, extra_pnginfo=extra_pnginfo
            )
        else:
            pnginfo, exif_bytes = None, None
        final_prefix = _build_save_prefix(st, seed)
        before_files = _save_image_tensor(raw_img, "aio_before", "PNG", mode="Preview")
        after_files = _save_image_tensor(proc_img, "aio_after", "PNG", mode="Preview")
        final_files = _save_image_tensor(
            proc_img, final_prefix, st.get("saveFormat") or "PNG", mode=st.get("saveMode") or "Save",
            pnginfo=pnginfo, exif_bytes=exif_bytes
        )

        # Сохраняем выходные данные до очистки памяти
        output_image = proc_img
        output_raw = raw_img
        output_condition = pos_cond
        output_latent = out_latent

        # Пустая маска: нулевые значения означают отсутствие выделенной области
        output_mask = torch.zeros(
            (batch, height, width),
            dtype=torch.float32,
            device=mm.intermediate_device()
        )

        # Передаём загруженные объекты моделей
        output_vae = vae
        output_clip = clip
        output_model = model

        # Текст с учётом стиля и триггеров LoRA
        output_string = pos_text

        # Используемый seed
        output_seed = seed

        if st.get("clearVram") or st.get("clearRam"):
            _clear_model_cache()
        _cleanup_memory(
            clear_vram=bool(st.get("clearVram")),
            clear_ram=bool(st.get("clearRam")),
            keep_models=[output_model, output_clip, output_vae],
        )

        return {
            "ui": {
                "images": final_files,
                "aio_before": before_files,
                "aio_after": after_files,
                "aio_seed": [seed],
            },
            "result": (
                output_image,
                output_raw,
                output_condition,
                output_latent,
                output_mask,
                output_vae,
                output_clip,
                output_model,
                output_string,
                output_seed,
            )
        }

NODE_CLASS_MAPPINGS = {"MossImageAIO": AllInOneStudio}
NODE_DISPLAY_NAME_MAPPINGS = {"MossImageAIO": "MossImage(AIO)"}
