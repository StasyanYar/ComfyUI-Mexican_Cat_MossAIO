import unittest
from camera.camera_math import normalize_camera_params, compute_camera_position
from camera.camera_semantics import describe_camera_space


class TestCamera3D(unittest.TestCase):
    def test_normalize_bounds_and_nan(self):
        pose = normalize_camera_params(yaw=540.0, pitch=-120.0, dist=0.05, roll=float("nan"))
        self.assertEqual(pose.yaw, -180.0)
        self.assertEqual(pose.pitch, -85.0)
        self.assertEqual(pose.distance, 0.3)
        self.assertEqual(pose.roll, 0.0)

    def test_position_and_semantics(self):
        pose = normalize_camera_params(0.0, 0.0, 1.0, 0.0)
        self.assertEqual(compute_camera_position(pose), (0.0, 0.0, 1.0))

        cam_line, vis, neg = describe_camera_space(0.0, 0.0, 1.0, 0.0)
        self.assertIn("front view", cam_line)
        self.assertIn("both eyes", vis)
        self.assertIn("back view", neg)

        cam_rear, _, _ = describe_camera_space(175.0, 60.0, 2.5, 15.0)
        self.assertIn("rear view", cam_rear)
        self.assertIn("bird's-eye", cam_rear)
        self.assertIn("Dutch angle", cam_rear)


if __name__ == "__main__":
    unittest.main()
