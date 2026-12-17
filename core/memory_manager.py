import os
import gc
import ctypes
import torch
import comfy.model_management as mm


def release_python_objects(passes: int = 2) -> None:
    for _ in range(max(1, int(passes))):
        gc.collect()


def clear_cuda_cache() -> None:
    mm.soft_empty_cache()
    if torch.cuda.is_available():
        try:
            torch.cuda.empty_cache()
            torch.cuda.ipc_collect()
        except Exception:
            pass


def unload_comfy_models(keep_models=None) -> None:
    protected = [m for m in (keep_models or []) if m is not None]
    if not protected:
        mm.unload_all_models()
        return

    protected_ids = {id(m) for m in protected}
    for m in protected:
        patcher = getattr(m, "patcher", None)
        if patcher is not None:
            protected_ids.add(id(patcher))

    loaded_list = getattr(mm, "current_loaded_models", None)
    if not isinstance(loaded_list, list):
        return

    for i in range(len(loaded_list) - 1, -1, -1):
        loaded = loaded_list[i]
        mdl = getattr(loaded, "model", None)
        if mdl is not None and id(mdl) in protected_ids:
            continue
        try:
            loaded.model_unload()
        except Exception:
            pass
        try:
            loaded_list.pop(i)
        except Exception:
            pass



def trim_os_working_set() -> None:
    if os.name == "nt":
        try:
            handle = ctypes.windll.kernel32.GetCurrentProcess()
            ctypes.windll.psapi.EmptyWorkingSet(handle)
            ctypes.windll.kernel32.SetProcessWorkingSetSize(
                handle, ctypes.c_size_t(-1), ctypes.c_size_t(-1)
            )
        except Exception:
            pass


def cleanup_after_execution(
    clear_vram: bool = False,
    clear_ram: bool = False,
    hard_os_trim: bool = False,
    keep_models=None,
) -> None:
    if not (clear_vram or clear_ram or hard_os_trim):
        return

    if clear_ram:
        release_python_objects(passes=3)

    if clear_vram or clear_ram:
        unload_comfy_models(keep_models=keep_models)
        clear_cuda_cache()

    if hard_os_trim:
        release_python_objects(passes=2)
        trim_os_working_set()
