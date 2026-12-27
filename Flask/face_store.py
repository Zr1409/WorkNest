"""Lưu ảnh đăng ký và mẫu SFace riêng tư. Ảnh đăng ký cũ chỉ được đọc."""
from collections import OrderedDict
import hashlib
import json
import logging
from threading import Lock
import time
from uuid import uuid4

import cloudinary.api
import cloudinary.uploader
import cloudinary.utils
from cloudinary.exceptions import NotFound
import numpy as np
import requests

from face_engine import (DIMENSIONS, MATCH_THRESHOLD, MAX_IMAGE_BYTES, MIN_MATCHES,
                         SAMPLES, InvalidFace, MultipleFaces, consistent_samples)

DIRECTIONS = ("front", "left", "right")
_SLOTS = tuple(f"{direction}_{i}" for direction in DIRECTIONS for i in range(3))
_RAW = {"resource_type": "raw", "type": "authenticated"}
_IMAGE = {"resource_type": "image", "type": "authenticated"}
_BINARY_BYTES = SAMPLES * DIMENSIONS * 4
_MAX_JSON_BYTES = 40 * 1024
_CACHE_TTL = 300
_CACHE_LIMIT = 128


def _user_key(user_id):
    return hashlib.sha256(user_id.encode("utf-8")).hexdigest()


def _template_id(user_id):
    return f"worknest_face_templates/sface-v1/{_user_key(user_id)}.json"


def _photo_folder(user_id):
    return f"worknest_face_auth/{user_id}"


def _encode_template(vectors, photo_prefix=None):
    data = {"model": "sface-v1", "vectors": vectors.tolist()}
    if photo_prefix:
        data["photo_prefix"] = photo_prefix
    payload = json.dumps(data, separators=(",", ":"), allow_nan=False).encode("utf-8")
    if len(payload) > _MAX_JSON_BYTES:
        raise ValueError("Bộ mẫu khuôn mặt quá lớn.")
    return payload


def _upload_photos(frames, folder, prefix, created):
    if len(frames) != SAMPLES:
        raise ValueError("Cần đủ 9 ảnh đăng ký.")
    for slot, raw in zip(_SLOTS, frames, strict=True):
        public_id = f"{prefix}/{slot}"
        ext = "png" if raw.startswith(b"\x89PNG") else "jpg"
        result = cloudinary.uploader.upload(
            raw, **_IMAGE, public_id=public_id, asset_folder=folder, display_name=slot,
            filename=f"{slot}.{ext}", overwrite=False, unique_filename=False, timeout=6
        )
        if (result.get("existing") or result.get("public_id") != public_id
                or not result.get("asset_id")):
            raise ValueError("Không thể xác nhận ảnh đăng ký mới.")
        created.append(result["asset_id"])
        if (result.get("resource_type") != "image" or result.get("type") != "authenticated"
                or result.get("asset_folder") != folder or result.get("bytes") != len(raw)):
            raise ValueError("Ảnh đăng ký không được lưu đúng định dạng riêng tư.")


def _discard_uncommitted(created):
    # Chỉ hoàn tác các tệp do lần thử này tạo, không xóa theo thư mục tài khoản.
    if not created:
        return
    try:
        result = cloudinary.api.delete_resources_by_asset_ids(created, timeout=6)
        deleted = result.get("deleted", {})
        if len(deleted) != len(created) or any(value != "deleted" for value in deleted.values()):
            raise ValueError("Chưa dọn đủ ảnh tạm.")
    except Exception:
        logging.getLogger(__name__).warning("Cần kiểm tra ảnh đăng ký chưa hoàn tất trên Cloudinary.")


def _signed_url(name, version):
    url, _ = cloudinary.utils.cloudinary_url(name, **_RAW, version=version,
                                            sign_url=True, secure=True)
    return url


def _list_assets(**options):
    result = cloudinary.api.resources(**options, timeout=5)
    if not isinstance(result.get("resources"), list) or result.get("next_cursor"):
        raise ValueError("Không thể xác định đầy đủ các mẫu đăng ký.")
    return result["resources"]


def _locate(user_id):
    name = _template_id(user_id)
    # Tìm cả tệp .bin của bản cũ để không mở đăng ký mới cho tài khoản đã có mẫu.
    stem = name.removesuffix(".json")
    items = _list_assets(**_RAW, prefix=stem + ".", max_results=2)
    if items:
        item = items[0]
        is_json = item["public_id"] == name and 0 < item["bytes"] <= _MAX_JSON_BYTES
        is_binary = item["public_id"] == stem + ".bin" and item["bytes"] == _BINARY_BYTES
        if len(items) != 1 or not (is_json or is_binary):
            raise ValueError("Mẫu khuôn mặt không hợp lệ.")
        return item, []

    prefix = _photo_folder(user_id) + "/"
    items = _list_assets(type="upload", prefix=prefix, max_results=50)
    slots = {prefix + slot for slot in _SLOTS}
    urls = {item["public_id"]: item["secure_url"] for item in items
            if item["public_id"] in slots}
    if items and len(urls) != SAMPLES:
        # Thiếu ảnh hoặc sai cấu trúc không đồng nghĩa tài khoản mới.
        raise ValueError("Bộ ảnh đăng ký cũ không đầy đủ.")
    return None, list(urls.values())


def _download(url, limit):
    with requests.get(url, stream=True, timeout=(3, 8)) as response:
        response.raise_for_status()
        content = response.raw.read(limit + 1, decode_content=True)
    if not content or len(content) > limit:
        raise ValueError("Dữ liệu đăng ký không hợp lệ.")
    return content


def _read_template(item):
    url = _signed_url(item["public_id"], item["version"])
    data = _download(url, item["bytes"])
    if len(data) != item["bytes"]:
        raise ValueError("Dữ liệu mẫu bị thiếu.")
    if item["public_id"].endswith(".bin"):
        vectors = np.frombuffer(data, dtype="<f4").reshape(SAMPLES, DIMENSIONS)
    else:
        document = json.loads(data)
        if not isinstance(document, dict) or document.get("model") != "sface-v1":
            raise ValueError("Sai định dạng mẫu khuôn mặt.")
        values = np.asarray(document["vectors"])
        if values.dtype.kind not in "fiu":
            raise ValueError("Mẫu khuôn mặt phải chứa dữ liệu số.")
        vectors = values.astype(np.float32)
    if (vectors.shape != (SAMPLES, DIMENSIONS) or not np.isfinite(vectors).all()
            or not np.allclose(np.linalg.norm(vectors, axis=1), 1, atol=1e-4)
            or not consistent_samples(vectors)):
        raise ValueError("Bộ mẫu khuôn mặt bị hỏng.")
    return vectors


class LegacySamplesUnavailable(ValueError):
    """Bộ ảnh cũ chưa đủ tin cậy để đối chiếu."""


def _legacy_templates(urls, engine):
    vectors = []
    retry_frames = []
    for url in urls:
        raw = _download(url, MAX_IMAGE_BYTES)
        try:
            vectors.append(engine.extract(raw, mirrored=True, legacy=True))
        except MultipleFaces:
            retry_frames.append(raw)
        except InvalidFace:
            continue
    if 2 <= len(vectors) < MIN_MATCHES and retry_frames:
        # Chỉ dùng ảnh một mặt làm mốc. Ảnh thử lại không được xác nhận lẫn nhau.
        references = np.stack(vectors)
        for raw in retry_frames:
            try:
                candidate = engine.extract(raw, mirrored=True, legacy=True, retry_background=True)
            except InvalidFace:
                continue
            if np.count_nonzero(references @ candidate >= MATCH_THRESHOLD) >= 2:
                vectors.append(candidate)
    if len(vectors) < MIN_MATCHES:
        raise LegacySamplesUnavailable("Không đủ ảnh cũ có khuôn mặt rõ.")
    vectors = np.stack(vectors)
    if not consistent_samples(vectors):
        raise LegacySamplesUnavailable("Các ảnh đăng ký cũ không nhất quán.")
    return vectors


class FaceStore:
    def __init__(self, engine):
        self.engine = engine
        self._cache = OrderedDict()
        self._lock = Lock()

    def registered(self, user_id):
        item, old = _locate(user_id)
        if not item and not old:
            with self._lock:
                self._cache.pop(_template_id(user_id), None)
            return False
        return True

    def create(self, user_id, vectors, frames):
        if self.registered(user_id):
            return False
        name = _template_id(user_id)
        folder = _photo_folder(user_id)
        # Cloudinary dynamic folders cho phép giữ email trong Media Library, ngoài URL tải ảnh.
        prefix = f"worknest_face_auth/{_user_key(user_id)}/{uuid4().hex}"
        payload = _encode_template(vectors, prefix)
        # Chỉ JSON đánh dấu đã đăng ký. Hai yêu cầu đồng thời không dùng chung ảnh.
        created = []
        try:
            _upload_photos(frames, folder, prefix, created)
        except Exception:
            _discard_uncommitted(created)
            raise
        try:
            result = cloudinary.uploader.upload(
                payload, filename="sface.json", **_RAW, public_id=name, asset_folder="worknest_face_templates/sface-v1", overwrite=False,
                unique_filename=False, timeout=15
            )
        except Exception:
            # Mất phản hồi sau khi ghi có thể xảy ra. Chỉ dọn ảnh khi chắc chắn chưa có JSON.
            try:
                cloudinary.api.resource(name, **_RAW, timeout=5)
            except NotFound:
                _discard_uncommitted(created)
            except Exception:
                logging.getLogger(__name__).warning("Chưa xác định được trạng thái lưu mẫu SFace.")
            raise
        if result.get("existing"):
            _discard_uncommitted(created)
            return False
        if (result.get("public_id") != name or result.get("bytes") != len(payload)
                or result.get("type") != "authenticated" or result.get("resource_type") != "raw"):
            raise ValueError("Chưa xác nhận lưu mẫu.")
        # Chỉ hoàn tất khi đường dẫn có chữ ký đọc được đúng bộ mẫu vừa đăng ký.
        if _download(_signed_url(name, result["version"]), len(payload)) != payload:
            raise ValueError("Không đọc lại được mẫu đã lưu.")
        return True

    def load(self, user_id):
        key = _template_id(user_id)
        with self._lock:
            now = time.monotonic()
            while self._cache and next(iter(self._cache.values()))[0] <= now:
                self._cache.popitem(last=False)
            if key in self._cache:
                return self._cache[key][1]

        item, old = _locate(user_id)
        if item:
            vectors = _read_template(item)
        elif old:
            vectors = _legacy_templates(old, self.engine)
        else:
            raise ValueError("Tài khoản chưa có mẫu khuôn mặt.")

        with self._lock:
            self._cache.pop(key, None)
            self._cache[key] = (time.monotonic() + _CACHE_TTL, vectors)
            if len(self._cache) > _CACHE_LIMIT:
                self._cache.popitem(last=False)
        return vectors
