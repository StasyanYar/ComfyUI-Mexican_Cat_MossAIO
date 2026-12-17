import torch


def _generate_perlin_2d(
    height: int,
    width: int,
    scale: float,
    generator: torch.Generator,
    device: torch.device,
    octaves: int = 4,
    persistence: float = 0.5,
    lacunarity: float = 2.0,
) -> torch.Tensor:
    noise = torch.zeros((height, width), dtype=torch.float32, device=device)
    vectors = torch.tensor(
        [[1.0, 1.0], [-1.0, 1.0], [1.0, -1.0], [-1.0, -1.0]],
        dtype=torch.float32,
        device=device,
    )

    y = torch.linspace(0.0, 1.0, height + 1, dtype=torch.float32, device=device)[:-1]
    x = torch.linspace(0.0, 1.0, width + 1, dtype=torch.float32, device=device)[:-1]
    Y0, X0 = torch.meshgrid(y, x, indexing="ij")

    base_scale = max(1.0, float(scale))
    for octave in range(octaves):
        osc = base_scale * (lacunarity ** octave)
        X = X0 * osc
        Y = Y0 * osc
        xf = X - torch.floor(X)
        yf = Y - torch.floor(Y)
        u = xf * xf * (3.0 - 2.0 * xf)
        v = yf * yf * (3.0 - 2.0 * yf)

        idx00 = torch.randint(0, 4, (height, width), generator=generator, device=device)
        idx01 = torch.randint(0, 4, (height, width), generator=generator, device=device)
        idx10 = torch.randint(0, 4, (height, width), generator=generator, device=device)
        idx11 = torch.randint(0, 4, (height, width), generator=generator, device=device)

        g00 = vectors[idx00]
        g01 = vectors[idx01]
        g10 = vectors[idx10]
        g11 = vectors[idx11]

        n00 = g00[..., 0] * xf + g00[..., 1] * yf
        n01 = g01[..., 0] * xf + g01[..., 1] * (yf - 1.0)
        n10 = g10[..., 0] * (xf - 1.0) + g10[..., 1] * yf
        n11 = g11[..., 0] * (xf - 1.0) + g11[..., 1] * (yf - 1.0)

        x1 = n00 + u * (n10 - n00)
        x2 = n01 + u * (n11 - n01)
        noise = noise + (x1 + v * (x2 - x1)) * (persistence ** octave)

    norm_factor = 1.0 - (persistence ** octaves)
    if norm_factor > 0.0:
        noise = noise / norm_factor
    return noise


def apply_film_grain(
    image: torch.Tensor,
    intensity: float,
    scale: float,
    temperature: float,
    vignette: float,
    seed: int = 0,
) -> torch.Tensor:
    if image is None or image.ndim != 4:
        return image

    orig_dtype = image.dtype
    device = image.device
    batch_size, height, width, channels = image.shape
    result = image.to(dtype=torch.float32).clone()

    f_intensity = float(intensity)
    f_scale = float(scale)
    f_temp = float(temperature)
    f_vignette = float(vignette)
    base_seed = int(seed) & 0x7FFFFFFFFFFFFFFF

    vig_mask = None
    if f_vignette > 0.0:
        xv = torch.linspace(-1.0, 1.0, width, dtype=torch.float32, device=device)
        yv = torch.linspace(-1.0, 1.0, height, dtype=torch.float32, device=device)
        Yv, Xv = torch.meshgrid(yv, xv, indexing="ij")
        rad = torch.sqrt(Xv * Xv + Yv * Yv)
        rmax = float(rad.max().item())
        if rmax > 0.0:
            rad = rad / rmax
        vig_strength = max(0.0, min(1.0, f_vignette))
        vig_mask = (1.0 - rad * vig_strength).unsqueeze(-1)

    for b in range(batch_size):
        frame = result[b]
        if f_intensity > 0.0:
            gen = torch.Generator(device=device)
            gen.manual_seed((base_seed + b * 1000003) & 0x7FFFFFFFFFFFFFFF)
            noise = _generate_perlin_2d(height, width, f_scale, gen, device=device)
            nmin = float(noise.min().item())
            nmax = float(noise.max().item())
            if nmax > nmin:
                noise = (noise - nmin) / (nmax - nmin)
            noise = (noise * 2.0 - 1.0) * f_intensity
            rgb_slice = min(3, channels)
            frame[..., :rgb_slice] = torch.clamp(frame[..., :rgb_slice] + noise.unsqueeze(-1), 0.0, 1.0)

        if f_temp != 0.0 and channels >= 3:
            t = f_temp / 100.0
            if t > 0.0:
                frame[..., 0] = frame[..., 0] * (1.0 + t)
                frame[..., 1] = frame[..., 1] * (1.0 + t * 0.4)
            else:
                frame[..., 2] = frame[..., 2] * (1.0 - t)
            frame[..., :3] = torch.clamp(frame[..., :3], 0.0, 1.0)

        if vig_mask is not None:
            rgb_slice = min(3, channels)
            frame[..., :rgb_slice] = torch.clamp(frame[..., :rgb_slice] * vig_mask, 0.0, 1.0)

        result[b] = frame

    return result.to(dtype=orig_dtype)
