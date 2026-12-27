"""Kiểm thử ngoại tuyến. Không truy cập tài khoản Cloudinary thật."""
import base64
import json
import os
import unittest
from unittest.mock import Mock, patch

with patch.dict(os.environ, CLOUDINARY_CLOUD_NAME="test", CLOUDINARY_API_KEY="test",
                CLOUDINARY_API_SECRET="test", WORKNEST_FACE_ANTISPOOF="0"):
    import app
    import face_engine as engine
    import face_store as storage

import cv2 as cv
import numpy as np


def jpeg(frame):
    return cv.imencode(".jpg", frame)[1].tobytes()


def data_url(raw):
    return "data:image/jpeg;base64," + base64.b64encode(raw).decode()


class FaceLoginTest(unittest.TestCase):
    def setUp(self):
        self.client = app.app.test_client()
        self.user = "face-test@example.invalid"
        self.name = storage._template_id(self.user)
        self.blank = np.zeros((128, 128, 3), dtype=np.uint8)
        self.frame = data_url(jpeg(self.blank))
        self.images = {d: [data_url(jpeg(self.blank + 3*k + i)) for i in range(3)]
                       for k, d in enumerate(storage.DIRECTIONS)}
        self.probe, self.other = np.eye(2, 128, dtype=np.float32)
        self.known = np.stack([self.probe] * 9)
        self.replace("face_store.uuid4", return_value=Mock(hex="batch"))
        self.folder = f"worknest_face_auth/{self.user}"
        self.prefix = f"worknest_face_auth/{storage._user_key(self.user)}/batch"
        self.payload = storage._encode_template(self.known, self.prefix)
        self.saved = {"public_id": self.name, "type": "authenticated", "resource_type": "raw",
                      "bytes": len(self.payload), "version": 1}
        self.legacy = [{"public_id": f"worknest_face_auth/{self.user}/{d}_{i}",
                        "secure_url": f"https://example.invalid/{d}_{i}.jpg"}
                       for d in storage.DIRECTIONS for i in range(3)]
        self.replace("app.store", storage.FaceStore(app.engine))
        self.resources = self.replace("face_store.cloudinary.api.resources", return_value={"resources": []})
        self.write_json = Mock(return_value=self.saved)
        self.upload = self.replace("face_store.cloudinary.uploader.upload", side_effect=self.mock_upload)
        self.lookup = self.replace("face_store.cloudinary.api.resource")
        self.delete = self.replace("face_store.cloudinary.api.delete_resources_by_asset_ids",
                                   side_effect=lambda ids, **kw: {"deleted": dict.fromkeys(ids, "deleted")})
        self.get = self.replace("face_store.requests.get")
        self.read = self.get.return_value.__enter__.return_value.raw.read
        self.read.return_value = self.payload

    def mock_upload(self, payload, **options):
        if options["resource_type"] == "raw":
            return self.write_json(payload, **options)
        return {"public_id": options["public_id"], "asset_id": "id-" + options["display_name"],
                "resource_type": "image", "type": "authenticated", "bytes": len(payload),
                "asset_folder": options["asset_folder"]}

    def replace(self, name, *args, **kwargs):
        obj = patch(name, *args, **kwargs)
        self.addCleanup(obj.stop)
        return obj.start()

    def check(self):
        return self.client.get("/api/check-face-registered", query_string={"userId": self.user})

    def register(self):
        return self.client.post("/api/register-face", json={"userId": self.user, "images": self.images})

    def verify(self):
        return self.client.post("/api/verify-face", json={"userId": self.user, "image": self.frame})

    def test_status_new_legacy_and_template(self):
        self.assertEqual(self.check().json, {"success": True, "registered": False})
        self.resources.side_effect = [{"resources": []}, {"resources": self.legacy},
                                      {"resources": [self.saved]}]
        for _ in range(2):
            self.assertEqual(self.check().json, {"success": True, "registered": True})

    def test_partial_legacy_set_is_not_treated_as_new_account(self):
        self.resources.side_effect = [{"resources": []}, {"resources": self.legacy[:8]}]
        result = self.check()
        self.assertEqual(result.status_code, 503)
        self.assertFalse(result.json["success"])

    def test_lookup_failure_is_not_a_new_registration(self):
        self.resources.side_effect = TimeoutError()
        result = self.check()
        self.assertEqual(result.status_code, 503)
        self.assertFalse(result.json["success"])

    def test_invalid_listing_cannot_open_registration(self):
        for response in ({}, {"resources": None}, {"resources": [], "next_cursor": "more"}):
            self.resources.return_value = response
            self.assertEqual(self.check().status_code, 503)

    def test_missing_image_rejected_before_upload(self):
        self.images["front"].pop()
        self.assertEqual(self.register().status_code, 400)
        self.upload.assert_not_called()

    def test_invalid_payload(self):
        for value in (None, [], {"userId": ["invalid"]}, {"userId": "../bad"}):
            result = self.client.post("/api/register-face", json=value)
            self.assertEqual(result.status_code, 400)
            self.assertFalse(result.json["success"])
        self.upload.assert_not_called()
        self.resources.assert_not_called()

    def test_body_limit(self):
        with patch.dict(app.app.config, MAX_CONTENT_LENGTH=100):
            self.assertEqual(self.register().status_code, 413)
        self.upload.assert_not_called()

    def test_invalid_base64_or_image(self):
        for self.frame in ("data:image/jpeg;base64,%$!", data_url(b"broken"), "invalid", 1):
            self.assertFalse(self.verify().json["success"])
        self.resources.assert_not_called()

    def test_repeated_frame_rejected(self):
        self.images["front"][2] = self.images["left"][0]
        self.assertFalse(self.register().json["success"])
        self.upload.assert_not_called()

    def test_blank_frame_does_not_authenticate_or_register(self):
        self.assertFalse(self.verify().json["success"])
        self.assertFalse(self.register().json["success"])
        self.resources.assert_not_called()
        self.upload.assert_not_called()

    def test_rejects_multiple_faces_and_small_faces(self):
        detector = self.replace("app.engine.detector")
        for boxes in (np.ones((2, 15)), np.ones((1, 15))):
            detector.detect.return_value = (1, boxes)
            result = self.verify()
            self.assertEqual(result.status_code, 200)
            self.assertFalse(result.json["success"])
        self.resources.assert_not_called()

    def test_low_light_overexposure_and_blur(self):
        for level in (10, 245, 127):
            with self.assertRaises(engine.InvalidFace):
                engine._check_quality(self.blank + level)

    def test_mixed_identities_rejected_before_upload(self):
        self.replace("app.engine.extract", side_effect=[self.probe] * 8 + [self.other])
        self.assertFalse(self.register().json["success"])
        self.upload.assert_not_called()

    def test_enrollment_saves_nine_private_originals_and_reloads_only_json(self):
        extract = self.replace("app.engine.extract", return_value=self.probe)
        png = cv.imencode(".png", self.blank)[1].tobytes()
        self.images["right"][2] = "data:image/png;base64," + base64.b64encode(png).decode()
        self.assertTrue(self.register().json["success"])
        self.assertEqual(extract.call_count, 9)
        self.assertTrue(all(call.kwargs["mirrored"] for call in extract.call_args_list))
        self.assertEqual(self.upload.call_count, 10)
        for index, call in enumerate(self.upload.call_args_list[:-1]):
            direction = storage.DIRECTIONS[index // 3]
            slot = f"{direction}_{index % 3}"
            options = call.kwargs
            self.assertEqual(options["resource_type"], "image")
            self.assertEqual(options["type"], "authenticated")
            self.assertEqual(options["public_id"], f"{self.prefix}/{slot}")
            self.assertEqual(options["asset_folder"], self.folder)
            self.assertEqual(options["display_name"], slot)
            self.assertEqual(options["filename"], slot + (".png" if index == 8 else ".jpg"))
            self.assertNotIn(self.user, options["public_id"])
            self.assertFalse(options["overwrite"])
            self.assertEqual(call.args[0], engine.decode_data_url(self.images[direction][index % 3]))
        args, options = self.upload.call_args
        self.assertNotIn(self.user.encode(), args[0])
        self.assertEqual(json.loads(args[0]), {"model": "sface-v1", "vectors": self.known.tolist(),
                                             "photo_prefix": self.prefix})
        self.assertTrue(options["public_id"].endswith(".json"))
        self.assertEqual(options["filename"], "sface.json")
        self.assertEqual(options["type"], "authenticated")
        self.assertEqual(options["resource_type"], "raw")
        self.assertNotIn(self.user, options["public_id"])
        self.assertFalse(options["overwrite"])
        self.assertIn("/raw/authenticated/s--", self.get.call_args.args[0])
        self.resources.return_value = {"resources": [self.saved]}
        self.assertTrue(self.verify().json["success"])
        self.assertFalse(extract.call_args.kwargs.get("mirrored", False))
        self.assertEqual(self.get.call_count, 2)
        self.get.reset_mock()
        self.assertTrue(self.verify().json["success"])
        self.get.assert_not_called()
        self.assertEqual(self.upload.call_count, 10)
        self.delete.assert_not_called()

    def test_existing_template_or_legacy_enrollment_is_not_replaced(self):
        self.replace("app.engine.extract", return_value=self.probe)
        self.resources.side_effect = [{"resources": [self.saved]}, {"resources": []},
                                      {"resources": self.legacy}]
        for _ in range(2):
            self.assertFalse(self.register().json["success"])
        self.upload.assert_not_called()

    def test_concurrent_registration_cannot_finish_login(self):
        self.replace("app.engine.extract", return_value=self.probe)
        self.write_json.return_value = {**self.saved, "existing": True}
        self.assertFalse(self.register().json["success"])
        self.assertCountEqual(self.delete.call_args.args[0], ["id-" + s for s in storage._SLOTS])

    def test_failed_photo_upload_does_not_publish_template(self):
        self.replace("app.engine.extract", return_value=self.probe)

        def fail_after_four(payload, **options):
            if options.get("display_name") == "left_1":
                raise TimeoutError()
            return self.mock_upload(payload, **options)

        self.upload.side_effect = fail_after_four
        response = self.register()
        self.assertEqual(response.status_code, 503)
        self.assertFalse(response.json["success"])
        self.write_json.assert_not_called()
        self.assertEqual(self.delete.call_args.args[0], ["id-front_0", "id-front_1", "id-front_2", "id-left_0"])

    def test_existing_photo_never_deleted_or_used(self):
        self.replace("app.engine.extract", return_value=self.probe)
        self.upload.side_effect = [{"existing": True, "public_id": self.prefix + "/front_0",
                                    "asset_id": "unrelated"}]
        self.assertEqual(self.register().status_code, 503)
        self.write_json.assert_not_called()
        self.delete.assert_not_called()

    def test_public_instead_of_authenticated_image_fails_closed(self):
        self.replace("app.engine.extract", return_value=self.probe)
        self.upload.side_effect = lambda data, **kw: {**self.mock_upload(data, **kw), "type": "upload"}
        self.assertEqual(self.register().status_code, 503)
        self.write_json.assert_not_called()
        self.assertEqual(self.delete.call_args.args[0], ["id-front_0"])

    def test_unexpected_folder_never_finishes_enrollment(self):
        self.replace("app.engine.extract", return_value=self.probe)
        self.upload.side_effect = lambda data, **kw: {**self.mock_upload(data, **kw), "asset_folder": ""}
        self.assertEqual(self.register().status_code, 503)
        self.write_json.assert_not_called()
        self.assertEqual(self.delete.call_args.args[0], ["id-front_0"])

    def test_old_json_without_photo_prefix_still_verifies_without_saving_login_frame(self):
        self.replace("app.engine.extract", return_value=self.probe)
        original = storage._encode_template(self.known)
        self.resources.return_value = {"resources": [{**self.saved, "bytes": len(original)}]}
        self.read.return_value = original
        self.assertTrue(self.verify().json["success"])
        self.upload.assert_not_called()
        self.delete.assert_not_called()

    def test_failed_template_upload_cleans_only_confirmed_uncommitted_photos(self):
        self.replace("app.engine.extract", return_value=self.probe)
        self.write_json.side_effect = TimeoutError()
        self.lookup.side_effect = storage.NotFound("missing")
        self.assertEqual(self.register().status_code, 503)
        self.assertEqual(len(self.delete.call_args.args[0]), 9)

    def test_lost_response_after_template_upload_keeps_photos(self):
        self.replace("app.engine.extract", return_value=self.probe)
        self.write_json.side_effect = TimeoutError()
        self.lookup.return_value = self.saved
        self.assertEqual(self.register().status_code, 503)
        self.delete.assert_not_called()

    def test_incomplete_upload_does_not_finish_login(self):
        self.replace("app.engine.extract", return_value=self.probe)
        self.write_json.side_effect = [TimeoutError(), {}, self.saved]
        self.read.return_value = b"incomplete"
        for _ in range(3):
            result = self.register()
            self.assertEqual(result.status_code, 503)
            self.assertFalse(result.json["success"])

    def test_corrupt_templates_fail_closed(self):
        self.replace("app.engine.extract", return_value=self.probe)
        for raw in (b"short", self.payload + b"x", storage._encode_template(np.zeros_like(self.known)),
                    storage._encode_template(self.known[:8]), self.payload.replace(b"1.0", b"NaN"),
                    self.payload.replace(b"sface-v1", b"other-v1")):
            self.resources.return_value = {"resources": [{**self.saved, "bytes": len(raw)}]}
            self.read.return_value = raw
            self.assertEqual(self.verify().status_code, 503)

    def test_existing_binary_template_still_works_and_cannot_be_replaced(self):
        self.replace("app.engine.extract", return_value=self.probe)
        binary = {**self.saved, "public_id": self.name.removesuffix(".json") + ".bin",
                  "bytes": self.known.nbytes}
        self.resources.return_value = {"resources": [binary]}
        self.read.return_value = self.known.astype("<f4").tobytes()
        self.assertTrue(self.check().json["registered"])
        self.assertTrue(binary["public_id"].startswith(self.resources.call_args.kwargs["prefix"]))
        self.assertFalse(self.register().json["success"])
        self.upload.assert_not_called()
        self.assertTrue(self.verify().json["success"])

    def test_json_round_trip_preserves_float32_vectors(self):
        values = np.random.default_rng(7).standard_normal(128).astype(np.float32)
        expected = np.stack([values / np.linalg.norm(values)] * 9)
        raw = storage._encode_template(expected)
        self.resources.return_value = {"resources": [{**self.saved, "bytes": len(raw)}]}
        self.read.return_value = raw
        actual = app.store.load(self.user)
        self.assertEqual(actual.dtype, np.float32)
        np.testing.assert_array_equal(actual, expected)

    def test_ambiguous_or_oversized_template_rejected_before_download(self):
        for listing in ([self.saved, self.saved], [{**self.saved, "bytes": storage._MAX_JSON_BYTES + 1}]):
            self.resources.return_value = {"resources": listing}
            self.assertEqual(self.check().status_code, 503)
        self.get.assert_not_called()

    def test_loads_legacy_images_without_upload_or_deletion(self):
        extract = self.replace("app.engine.extract", return_value=self.probe)
        self.resources.side_effect = [{"resources": []}, {"resources": self.legacy}]
        self.assertTrue(self.verify().json["success"])
        self.assertEqual(self.get.call_count, 9)
        self.assertTrue(all(call.kwargs == {"mirrored": True, "legacy": True}
                            for call in extract.call_args_list[1:]))
        self.upload.assert_not_called()

    def test_fewer_than_five_usable_legacy_images_are_insufficient(self):
        self.replace("app.engine.extract", side_effect=[self.probe] * 5 + [engine.InvalidFace()] * 5)
        self.resources.side_effect = [{"resources": []}, {"resources": self.legacy}]
        result = self.verify()
        self.assertEqual(result.status_code, 503)
        self.assertFalse(result.json["success"])
        self.assertIn("ảnh đăng ký cũ", result.json["message"])

    def test_only_legacy_retry_can_use_one_large_centered_face_with_tiny_background(self):
        main = [80, 80, 140, 160]
        tiny = [12, 12, 28, 30]
        boxes = np.array([tiny, main])
        with self.assertRaises(engine.MultipleFaces):
            engine._select_face(boxes, 320, 320)
        chosen = engine._select_face(boxes, 320, 320, legacy_retry=True)
        np.testing.assert_array_equal(chosen, main)
        for pair in ([main, [5, 5, 70, 75]], [tiny, [5, 5, 100, 100]],
                     [tiny, tiny], [[90, 80, 110, 110], [5, 5, 58, 58]]):
            with self.assertRaises(engine.MultipleFaces):
                engine._select_face(np.array(pair), 320, 320, legacy_retry=True)

    def test_legacy_retry_requires_two_clean_references_and_five_matches(self):
        self.resources.side_effect = [{"resources": []}, {"resources": self.legacy}]
        extract = self.replace("app.engine.extract", side_effect=(
            [self.probe] * 3 + [engine.MultipleFaces()] * 7 + [self.probe] * 3 + [self.other] * 4
        ))
        self.assertTrue(self.verify().json["success"])
        self.assertEqual(self.get.call_count, 9)
        self.assertEqual(len(app.store.load(self.user)), 5)
        self.assertTrue(all(call.kwargs.get("retry_background")
                            for call in extract.call_args_list[-7:]))
        self.upload.assert_not_called()

    def test_legacy_retry_does_not_use_other_recovered_frames_as_references(self):
        self.resources.side_effect = [{"resources": []}, {"resources": self.legacy}]
        self.replace("app.engine.extract", side_effect=(
            [self.probe] * 3 + [engine.MultipleFaces()] * 7 + [self.other] * 7
        ))
        self.assertEqual(self.verify().status_code, 503)
        self.upload.assert_not_called()

    def test_one_clean_legacy_reference_cannot_start_recovery(self):
        self.resources.side_effect = [{"resources": []}, {"resources": self.legacy}]
        extract = self.replace("app.engine.extract", side_effect=(
            [self.probe] * 2 + [engine.MultipleFaces()] * 8
        ))
        self.assertEqual(self.verify().status_code, 503)
        self.assertEqual(extract.call_count, 10)

    def test_match_mismatch_and_storage_outage(self):
        self.replace("app.engine.extract", return_value=self.probe)
        known = self.replace("app.store.load")
        for count in (0, 1, 4, 5, 9):
            known.return_value = np.stack([self.probe] * count + [self.other] * (9 - count))
            self.assertEqual(self.verify().json["success"], count >= 5)
        known.side_effect = TimeoutError()
        self.assertEqual(self.verify().status_code, 503)

    def test_expired_cache_does_not_authenticate_on_outage(self):
        self.replace("app.engine.extract", return_value=self.probe)
        self.resources.return_value = {"resources": [self.saved]}
        self.assertTrue(self.verify().json["success"])
        self.resources.side_effect = TimeoutError()
        with patch("face_store.time.monotonic", return_value=float("inf")):
            self.assertEqual(self.verify().status_code, 503)

    def test_real_anti_spoof_network_has_expected_output(self):
        model = engine.FaceEngine(anti_spoof=True)
        score = engine._live_score(model.anti_spoof, self.blank)
        self.assertTrue(0 <= score <= 1)

    def test_anti_spoof_rejection_stops_before_comparison(self):
        detector = self.replace("app.engine.detector")
        detector.detect.return_value = (1, np.array([[5, 5, 120, 120] + [0] * 11]))
        self.replace("app.engine.recognizer")
        self.replace("face_engine._check_quality")
        net = Mock()
        net.forward.return_value = np.array([[0.1, 0.9]])
        self.replace("app.engine.anti_spoof", net)
        for result in (self.verify(), self.register()):
            self.assertEqual(result.status_code, 200)
            self.assertFalse(result.json["success"])
        self.resources.assert_not_called()
        self.upload.assert_not_called()

    def test_invalid_anti_spoof_score_is_not_accepted(self):
        net = Mock()
        for scores in ([np.nan, 0], [1.2, -0.2], [0.8], [1.0, 1.0]):
            net.forward.return_value = np.array([scores])
            with self.assertRaises(RuntimeError):
                engine._live_score(net, self.blank)


if __name__ == "__main__":
    unittest.main()
