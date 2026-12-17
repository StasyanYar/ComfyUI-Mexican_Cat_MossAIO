from typing import Any, Callable
import nodes
import comfy.utils
from .node_registry import resolve_node_class, invoke_node, unwrap_node_output

def run_seedvr2_upscale(
    proc_img,
    st: dict,
    seed: int = 1,
    fallback_vae: Any = None,
    gguf_loader_fn: Callable[[str], Any] = None,
):
    svr_model_name = st.get("svrModel") or ""
    svr_vae_name = st.get("svrVae") or ""
    if not svr_model_name or svr_model_name in ("Auto / None", "None"):
        raise ValueError("Выберите SeedVR2 Model в настройках SeedVR2!")
    use_external_vae = bool(svr_vae_name and svr_vae_name not in ("Auto / None", "None", "Baked / Auto"))
    if not use_external_vae and fallback_vae is None:
        raise ValueError("Выберите SeedVR2 VAE в настройках SeedVR2!")

    prep_spec = resolve_node_class(["SeedVR2Preprocess", "Pre-Process SeedVR2", "SeedVR2Input"])
    cond_spec = resolve_node_class(["SeedVR2Conditioning", "Apply SeedVR2", "SeedVR2Cond"])
    post_spec = resolve_node_class(["SeedVR2PostProcessing", "Post-Process SeedVR2", "SeedVR2Post"])

    if not (prep_spec and cond_spec and post_spec):
        found_keys = [k for k in getattr(nodes, "NODE_CLASS_MAPPINGS", {}) if "seedvr" in k.lower()]
        raise RuntimeError(
            f"Не найдены совместимые нативные узлы SeedVR2 в ядре ComfyUI. Доступные ключи: {found_keys}"
        )

    svr_scale = float(st.get("svrScale") or 2.0)
    svr_tile = int(st.get("svrTile") or 512)
    svr_color = st.get("svrColor") or "lab"

    h_in, w_in = proc_img.shape[1], proc_img.shape[2]
    new_w = max(16, int(round(w_in * svr_scale)))
    new_h = max(16, int(round(h_in * svr_scale)))
    resized_img = comfy.utils.common_upscale(
        proc_img.movedim(-1, 1), new_w, new_h, "lanczos", "disabled"
    ).movedim(1, -1)

    prep_res = invoke_node(prep_spec, resized_img) if prep_spec.is_v3_execute else invoke_node(prep_spec, image=resized_img)
    prep_img = prep_res[0] if isinstance(prep_res, (tuple, list)) else prep_res

    svr_model = None
    svr_vae = None
    try:
        if svr_model_name.lower().endswith(".gguf"):
            if gguf_loader_fn is None:
                raise RuntimeError("Модуль GGUF недоступен для загрузки GGUF-модели SeedVR2.")
            svr_model = gguf_loader_fn(svr_model_name)
        else:
            svr_model = nodes.UNETLoader().load_unet(svr_model_name, "default")[0]

        if use_external_vae:
            svr_vae = nodes.VAELoader().load_vae(svr_vae_name)[0]
        else:
            svr_vae = fallback_vae

        enc_res = unwrap_node_output(nodes.VAEEncodeTiled().encode(svr_vae, prep_img, svr_tile, 128, 4096, 8))
        svr_latent = enc_res[0] if isinstance(enc_res, (tuple, list)) else enc_res

        c_res = (
            invoke_node(cond_spec, svr_model, svr_latent)
            if cond_spec.is_v3_execute
            else invoke_node(cond_spec, model=svr_model, latent=svr_latent)
        )
        svr_pos, svr_neg = c_res[0], c_res[1]

        sampled_res = unwrap_node_output(
            nodes.common_ksampler(svr_model, seed, 1, 1.0, "euler", "simple", svr_pos, svr_neg, svr_latent, denoise=1.0)
        )
        sampled_latent = sampled_res[0] if isinstance(sampled_res, (tuple, list)) else sampled_res

        dec_res = unwrap_node_output(nodes.VAEDecodeTiled().decode(svr_vae, sampled_latent, svr_tile, 128, 4096, 8))
        dec_img = dec_res[0] if isinstance(dec_res, (tuple, list)) else dec_res

        p_res = (
            invoke_node(post_spec, dec_img, resized_img, svr_color)
            if post_spec.is_v3_execute
            else invoke_node(post_spec, image=dec_img, reference_image=resized_img, color_correction=svr_color)
        )
        post_img = p_res[0] if isinstance(p_res, (tuple, list)) else p_res
        return post_img[..., :3]
    finally:
        if svr_model is not None:
            del svr_model
        if use_external_vae and svr_vae is not None:
            del svr_vae
