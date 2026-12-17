import unittest
import numpy as np
import torch
from processing.film_grain import apply_film_grain


class TestFilmGrain(unittest.TestCase):
    def test_deterministic_with_same_seed(self):
        img = torch.full((2, 64, 64, 3), 0.5, dtype=torch.float32)
        out1 = apply_film_grain(img, intensity=0.15, scale=4.0, temperature=10.0, vignette=0.2, seed=42)
        out2 = apply_film_grain(img, intensity=0.15, scale=4.0, temperature=10.0, vignette=0.2, seed=42)
        self.assertEqual(out1.shape, img.shape)
        self.assertEqual(out1.dtype, img.dtype)
        self.assertTrue(torch.equal(out1, out2))

    def test_different_seeds_produce_different_grain(self):
        img = torch.full((1, 64, 64, 3), 0.5, dtype=torch.float32)
        out_a = apply_film_grain(img, intensity=0.2, scale=4.0, temperature=0.0, vignette=0.0, seed=101)
        out_b = apply_film_grain(img, intensity=0.2, scale=4.0, temperature=0.0, vignette=0.0, seed=202)
        self.assertFalse(torch.equal(out_a, out_b))

    def test_does_not_mutate_global_rng(self):
        img = torch.full((1, 32, 32, 3), 0.4, dtype=torch.float32)
        np.random.seed(12345)
        torch.manual_seed(12345)
        apply_film_grain(img, intensity=0.1, scale=3.0, temperature=5.0, vignette=0.1, seed=999)
        np_val = float(np.random.rand())
        th_val = float(torch.rand(1).item())

        np.random.seed(12345)
        torch.manual_seed(12345)
        self.assertAlmostEqual(np_val, float(np.random.rand()), places=7)
        self.assertAlmostEqual(th_val, float(torch.rand(1).item()), places=7)


if __name__ == "__main__":
    unittest.main()
