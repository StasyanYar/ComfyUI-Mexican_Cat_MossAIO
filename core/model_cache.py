import threading
from typing import Any, Optional, Tuple

_CACHE_LOCK = threading.Lock()
_CACHED_BUNDLE: Optional[Tuple[Tuple[Any, ...], Tuple[Any, Any, Any]]] = None


def build_model_cache_key(st: dict) -> Tuple[Any, ...]:
    loras_sig = []
    for lr in (st.get("loras") or []):
        if isinstance(lr, dict) and lr.get("on") and lr.get("name") and lr.get("name") != "None":
            w = float(lr.get("weight") or 1.0)
            if w != 0.0:
                loras_sig.append((str(lr["name"]), round(w, 4)))

    turbo_on = bool(st.get("turboLoraOn", True))
    turbo_name = str(st.get("turboLora") or "None") if turbo_on else "None"
    turbo_w = round(float(st.get("turboLoraWeight") if st.get("turboLoraWeight") is not None else 1.0), 4) if turbo_on else 0.0

    slg_on = bool(st.get("slgOn"))
    slg_sig = (
        slg_on,
        str(st.get("slgDouble") or "") if slg_on else "",
        str(st.get("slgSingle") or "22") if slg_on else "",
        round(float(st.get("slgStart") if st.get("slgStart") is not None else 0.0), 4) if slg_on else 0.0,
        round(float(st.get("slgEnd") if st.get("slgEnd") is not None else 0.5), 4) if slg_on else 0.0,
    )

    shift_on = bool(st.get("shiftOn"))
    shift_sig = (
        shift_on,
        round(float(st.get("shiftVal") if st.get("shiftVal") is not None else 5.0), 4) if shift_on else 0.0,
        str(st.get("shiftSampling") or "flow") if shift_on else "",
    )

    return (
        str(st.get("model") or ""),
        bool(st.get("isGGUF")),
        str(st.get("clip") or "None"),
        str(st.get("vae") or "Baked / Auto"),
        turbo_name,
        turbo_w,
        tuple(loras_sig),
        slg_sig,
        shift_sig,
    )


def get_cached_models(cache_key: Tuple[Any, ...]) -> Optional[Tuple[Any, Any, Any]]:
    with _CACHE_LOCK:
        if _CACHED_BUNDLE is not None and _CACHED_BUNDLE[0] == cache_key:
            return _CACHED_BUNDLE[1]
    return None


def set_cached_models(cache_key: Tuple[Any, ...], model: Any, clip: Any, vae: Any) -> None:
    global _CACHED_BUNDLE
    with _CACHE_LOCK:
        _CACHED_BUNDLE = (cache_key, (model, clip, vae))


def clear_model_cache() -> None:
    global _CACHED_BUNDLE
    with _CACHE_LOCK:
        _CACHED_BUNDLE = None
