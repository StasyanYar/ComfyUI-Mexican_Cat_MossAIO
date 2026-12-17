import sys
import types
import unittest
from dataclasses import dataclass

# Лёгкие заглушки ComfyUI для автономного запуска тестов вне сервера
if "folder_paths" not in sys.modules:
    fp = types.ModuleType("folder_paths")
    fp.get_full_path = lambda *a, **kw: None
    sys.modules["folder_paths"] = fp

if "nodes" not in sys.modules:
    nd = types.ModuleType("nodes")
    nd.NODE_CLASS_MAPPINGS = {}
    sys.modules["nodes"] = nd

if "comfy" not in sys.modules:
    comfy_mod = types.ModuleType("comfy")
    sd_mod = types.ModuleType("comfy.sd")
    sd_mod.CLIPType = types.SimpleNamespace(FLUX2=1, QWEN_IMAGE=2)
    mm_mod = types.ModuleType("comfy.model_management")
    mm_mod.intermediate_device = lambda: "cpu"
    utils_mod = types.ModuleType("comfy.utils")
    comfy_mod.sd = sd_mod
    comfy_mod.model_management = mm_mod
    comfy_mod.utils = utils_mod
    sys.modules["comfy"] = comfy_mod
    sys.modules["comfy.sd"] = sd_mod
    sys.modules["comfy.model_management"] = mm_mod
    sys.modules["comfy.utils"] = utils_mod

from core.architecture_detector import detect_architecture
from core.latent_factory import create_empty_latent
from core.model_cache import build_model_cache_key, get_cached_models, set_cached_models, clear_model_cache
from integrations.node_registry import resolve_node_class, invoke_node, clear_node_registry_cache
import nodes


class TestArchitectureAndCache(unittest.TestCase):
    def test_structural_detection_ignores_renamed_files(self):
        fake_model = types.SimpleNamespace(
            model=types.SimpleNamespace(
                latent_format=types.SimpleNamespace(latent_channels=32, downscale_ratio=16)
            )
        )
        spec = detect_architecture(model=fake_model, model_name="custom_renamed_file.gguf", vae_name="my_vae.safetensors")
        self.assertEqual(spec.family, "flux2_moss")
        self.assertEqual(spec.latent_channels, 32)
        self.assertEqual(spec.downscale_ratio, 16)

        lat = create_empty_latent(spec, width=1024, height=800, batch=2)
        self.assertEqual(tuple(lat["samples"].shape), (2, 32, 50, 64))

    def test_model_cache_hit_and_invalidation(self):
        clear_model_cache()
        st1 = {"model": "m1.gguf", "isGGUF": True, "clip": "c1.gguf", "vae": "v1.safetensors", "prompt": "cat"}
        st2 = {"model": "m1.gguf", "isGGUF": True, "clip": "c1.gguf", "vae": "v1.safetensors", "prompt": "dog"}
        st3 = {"model": "m2.gguf", "isGGUF": True, "clip": "c1.gguf", "vae": "v1.safetensors", "prompt": "dog"}

        k1 = build_model_cache_key(st1)
        k2 = build_model_cache_key(st2)
        k3 = build_model_cache_key(st3)
        self.assertEqual(k1, k2)
        self.assertNotEqual(k1, k3)

        set_cached_models(k1, "M_OBJ", "C_OBJ", "V_OBJ")
        self.assertEqual(get_cached_models(k2), ("M_OBJ", "C_OBJ", "V_OBJ"))
        self.assertIsNone(get_cached_models(k3))
        clear_model_cache()

    def test_node_registry_signature_validation(self):
        class DummyV3Node:
            @classmethod
            def execute(cls, image, strength=1.0):
                return (f"{image}:{strength}",)

        nodes.NODE_CLASS_MAPPINGS["DummyV3"] = DummyV3Node
        clear_node_registry_cache()
        spec = resolve_node_class(["DummyV3"], required_params=["image"])
        self.assertIsNotNone(spec)
        self.assertEqual(invoke_node(spec, "frame", strength=0.5), ("frame:0.5",))


if __name__ == "__main__":
    unittest.main()
