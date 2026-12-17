import unittest
from spatial.coordinate_system import xyxy_top_left_to_yxyx_centered, scale_draft_to_resolution
from spatial.spatial_validation import parse_and_validate_draft
from spatial.spatial_layout import build_outputs_from_raw


class TestSpatialLayout(unittest.TestCase):
    def test_mixed_z_index_sorting_does_not_crash(self):
        raw = {
            "width": 1000,
            "height": 1000,
            "items": [
                {"id": "a", "label": "object", "caption": "top", "bbox": list((10, 10, 50, 50)), "z_index": "10"},
                {"id": "b", "label": "character", "caption": "bottom", "bbox": list((20, 20, 60, 60)), "z_index": -2},
                {"id": "c", "label": "text", "caption": "sign", "text": "HI", "bbox": list((30, 30, 70, 70)), "z_index": None},
                {"id": "d", "label": "object", "caption": "bad_z", "bbox": list((40, 40, 80, 80)), "z_index": "invalid"},
            ],
        }
        draft, warnings = parse_and_validate_draft(raw)
        ids = [it["id"] for it in draft["items"]]
        self.assertEqual(ids, ["b", "c", "d", "a"])
        self.assertTrue(any("Invalid z_index" in w for w in warnings))

    def test_coordinate_conversion_and_scaling(self):
        yxyx = xyxy_top_left_to_yxyx_centered([0, 0, 1000, 800], width=1000, height=800)
        self.assertEqual(yxyx, [-400, -500, 400, 500])

        raw = {
            "width": 500,
            "height": 500,
            "items": [{"id": "box1", "label": "object", "caption": "cat", "bbox": [100, 50, 250, 300]}],
        }
        scaled = scale_draft_to_resolution(raw, target_width=1000, target_height=1500)
        self.assertEqual(scaled["items"][0]["bbox"], [200, 150, 500, 900])

        prompt_str, _, _, draft, _ = build_outputs_from_raw(raw, width=1000, height=1500, summary_caption="scene")
        self.assertIn('"bbox_coord_space":"abs_centralized"', prompt_str)
        self.assertEqual(draft["width"], 1000)


if __name__ == "__main__":
    unittest.main()
