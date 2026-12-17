import torch
import nodes
import comfy.model_management as mm
from .architecture_detector import ArchitectureSpec

def create_empty_latent(spec: ArchitectureSpec, width: int, height: int, batch: int) -> dict:
    b = max(1, int(batch))
    w = max(16, int(width))
    h = max(16, int(height))

    if spec.latent_channels == 32 and spec.downscale_ratio == 16:
        if hasattr(nodes, "EmptyFlux2LatentImage"):
            return nodes.EmptyFlux2LatentImage().generate(w, h, b)[0]
        return {
            "samples": torch.zeros(
                [b, 32, max(1, h // 16), max(1, w // 16)],
                device=mm.intermediate_device(),
            )
        }

    if spec.latent_channels == 4 and spec.downscale_ratio == 8 and hasattr(nodes, "EmptyLatentImage"):
        return nodes.EmptyLatentImage().generate(w, h, b)[0]

    lat_h = max(1, h // max(1, int(spec.downscale_ratio)))
    lat_w = max(1, w // max(1, int(spec.downscale_ratio)))
    return {
        "samples": torch.zeros(
            [b, int(spec.latent_channels), lat_h, lat_w],
            device=mm.intermediate_device(),
        )
    }
