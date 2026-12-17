import importlib
from typing import Any, Optional
from .node_registry import resolve_node_class, invoke_node

def run_llm_text_generation(
    clip: Any,
    clip_name: str,
    user_text: str,
    system_prompt: str,
    max_length: int,
    temperature: float,
    seed: int,
    ref_tensor: Optional[Any] = None,
) -> str:
    if not hasattr(clip, "generate"):
        raise RuntimeError(
            f"Выбранный CLIP ({clip_name}) не поддерживает генерацию текста (нужен LLM-энкодер вроде Qwen, Gemma или Llama)."
        )

    tgen_spec = resolve_node_class(["TextGenerateV2", "TextGenerate", "Generate Text"])
    if tgen_spec is None:
        try:
            tgen_mod = importlib.import_module("comfy_extras.nodes_llm")
            tgen_cls = getattr(tgen_mod, "TextGenerateV2", None)
            if tgen_cls is not None:
                from .node_registry import _validate_node_candidate
                tgen_spec = _validate_node_candidate("TextGenerateV2", tgen_cls)
        except Exception:
            tgen_spec = None

    if tgen_spec is None:
        raise RuntimeError("Не найден совместимый встроенный модуль TextGenerateV2 в ядре ComfyUI.")

    sampling_mode = {
        "sampling_mode": "on",
        "temperature": float(temperature),
        "top_k": 64,
        "top_p": 0.95,
        "min_p": 0.05,
        "repetition_penalty": 1.05,
        "presence_penalty": 0.0,
        "seed": int(seed),
    }
    exec_kwargs = dict(
        clip=clip,
        prompt=user_text,
        max_length=int(max_length),
        sampling_mode=sampling_mode,
        thinking=False,
        use_default_template=True,
        mtp="auto",
        system_prompt=system_prompt,
    )
    if ref_tensor is not None:
        exec_kwargs["image"] = ref_tensor

    args = invoke_node(tgen_spec, **exec_kwargs)
    return (args[0] if isinstance(args, (tuple, list)) else str(args)).strip()
