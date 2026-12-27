"""Nhận diện 1:1 trên CPU. Không lưu khung hình webcam."""
import base64
import binascii
import hashlib
import os
from pathlib import Path
from threading import Lock

# Đặt giới hạn trước khi OpenCV nạp bộ giải mã.
os.environ["OPENCV_IO_MAX_IMAGE_PIXELS"] = "4194304"
import cv2 as cv
import numpy as np

cv.setNumThreads(2)
MODELS = Path(__file__).resolve().parent / "models"
MAX_IMAGE_BYTES = 1024 * 1024
SAMPLES = 9
DIMENSIONS = 128
MIN_MATCHES = 5
MATCH_THRESHOLD = 0.45
CONSISTENCY_THRESHOLD = 0.363


class InvalidFace(ValueError):
    """Hướng dẫn có thể hiển thị trực tiếp để người dùng chụp lại."""


class MultipleFaces(InvalidFace):
    """Chỉ bộ ảnh cũ mới được xét thêm sau khi có đủ ảnh đối chiếu độc lập."""


def _select_face(faces, width, height, *, legacy_retry=False):
    if faces is None or len(faces) == 0:
        raise InvalidFace("Không tìm thấy khuôn mặt. Vui lòng nhìn vào camera.")
    if len(faces) == 1:
        return faces[0]
    if legacy_retry:
        # Chỉ xét mặt lớn ở giữa khi mọi vùng còn lại đều quá nhỏ để nhận diện.
        sizes = np.min(faces[:, 2:4], axis=1)
        largest = int(np.argmax(sizes))
        face = faces[largest]
        x, y, w, h = face[:4]
        others = np.delete(sizes, largest)
        if (sizes[largest] >= 96 and np.all(others < 64)
                and np.all(2 * others < sizes[largest])
                and width / 4 <= x + w / 2 <= 3 * width / 4
                and height / 4 <= y + h / 2 <= 3 * height / 4):
            return face
    raise MultipleFaces("Chỉ để một người trong khung hình.")


def decode_data_url(value):
    if isinstance(value, str):
        header, _, data = value.partition(",")
        if header in ("data:image/jpeg;base64", "data:image/png;base64") and len(data) <= 1400000:
            try:
                raw = base64.b64decode(data, validate=True)
                if 0 < len(raw) <= MAX_IMAGE_BYTES:
                    return raw
            except (ValueError, binascii.Error):
                pass
    raise InvalidFace("Ảnh không hợp lệ hoặc quá lớn. Vui lòng chụp lại.")


def _decode(raw):
    if not raw.startswith((b"\xff\xd8\xff", b"\x89PNG\r\n\x1a\n")) or len(raw) > MAX_IMAGE_BYTES:
        raise InvalidFace("Cần ảnh JPEG hoặc PNG hợp lệ.")
    try:
        frame = cv.imdecode(np.frombuffer(raw, np.uint8), cv.IMREAD_COLOR)
    except cv.error:
        frame = None
    if frame is None or min(frame.shape[:2]) < 80:
        raise InvalidFace("Ảnh quá nhỏ hoặc bị hỏng. Vui lòng chụp lại.")
    height, width = frame.shape[:2]
    # Chuẩn hóa độ phân giải cho YuNet, giữ nguyên tỉ lệ.
    scale = 320 / max(height, width)
    if min(height, width) * scale < 64:
        raise InvalidFace("Vui lòng đặt khuôn mặt trong khung camera.")
    return cv.resize(frame, None, fx=scale, fy=scale,
                     interpolation=cv.INTER_AREA if scale < 1 else cv.INTER_LINEAR)


def _model(filename, sha256):
    raw = (MODELS / filename).read_bytes()
    if hashlib.sha256(raw).hexdigest() != sha256:
        raise RuntimeError(f"Sai checksum của {filename}")
    return np.frombuffer(raw, np.uint8)


def _check_quality(aligned):
    gray = cv.cvtColor(aligned[16:96, 16:96], cv.COLOR_BGR2GRAY)
    if not 35 <= gray.mean() <= 225:
        raise InvalidFace("Vui lòng điều chỉnh ánh sáng để nhìn rõ mặt.")
    if cv.Laplacian(gray, cv.CV_32F).var() < 18:
        raise InvalidFace("Ảnh bị mờ. Hãy giữ yên và chờ camera lấy nét.")


def _live_score(net, crop):
    # Bản ONNX gốc của Open Model Zoo nhận RGB, kết quả thứ nhất là người thật.
    rgb = cv.cvtColor(cv.resize(crop, (128, 128)), cv.COLOR_BGR2RGB).astype(np.float32)
    rgb -= (151.2405, 119.5950, 107.8395)
    rgb /= (63.0105, 56.4570, 55.0035)
    net.setInput(rgb.transpose(2, 0, 1)[None])
    scores = net.forward().ravel()
    if (scores.shape != (2,) or not np.isfinite(scores).all() or np.any(scores < 0)
            or not np.isclose(scores.sum(), 1, atol=1e-4)):
        raise RuntimeError("Kết quả mô hình chống giả mạo không hợp lệ.")
    return float(scores[0])


class FaceEngine:
    def __init__(self, anti_spoof=False):
        # setInputSize, setInput và forward dùng chung trạng thái của từng mạng.
        self._lock = Lock()
        config = np.empty(0, np.uint8)
        self.detector = cv.FaceDetectorYN.create("onnx", _model(
            "face_detection_yunet_2023mar.onnx",
            "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4"
        ), config, (320, 320), 0.8, 0.3, 5000)
        self.recognizer = cv.FaceRecognizerSF.create("onnx", _model(
            "face_recognition_sface_2021dec.onnx",
            "0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79"
        ), config)
        self.anti_spoof = None
        if anti_spoof:
            self.anti_spoof = cv.dnn.readNetFromONNX(_model(
                "anti-spoof-mn3.onnx",
                "c4c99af04603b62d7e44f6f4daeb33e0daeccc696008c0b1d62f6f5cebbb3262"
            ))

    def extract(self, raw, *, mirrored=False, legacy=False, retry_background=False):
        frame = _decode(raw)
        if mirrored:
            # FaceCapture chụp ảnh phản chiếu, FaceRecognize chụp ảnh gốc.
            frame = cv.flip(frame, 1)
        height, width = frame.shape[:2]
        with self._lock:
            self.detector.setInputSize((width, height))
            _, faces = self.detector.detect(frame)
            face = _select_face(faces, width, height, legacy_retry=legacy and retry_background)
            x, y, w, h = np.rint(face[:4]).astype(int)
            crop = frame[max(0, y):min(height, y+h), max(0, x):min(width, x+w)]
            if min(crop.shape[:2]) < 64:
                raise InvalidFace("Hãy đưa khuôn mặt gần camera hơn.")
            aligned = self.recognizer.alignCrop(frame, face)
            _check_quality(aligned)
            if not legacy and self.anti_spoof is not None and _live_score(self.anti_spoof, crop) < 0.5:
                raise InvalidFace("Chưa xác nhận được người thật. Hãy nhìn trực tiếp vào camera.")
            vector = self.recognizer.feature(aligned).ravel().copy()
        norm = np.linalg.norm(vector)
        if vector.size != DIMENSIONS or not np.isfinite(norm) or norm < 1e-6:
            raise RuntimeError("Không thể trích xuất mẫu khuôn mặt.")
        return vector / norm


def consistent_samples(vectors):
    """Mỗi ảnh phải cùng nhóm với ít nhất 4 ảnh khác, không chỉ khớp với chính nó."""
    similarities = vectors @ vectors.T
    return bool(np.all(np.count_nonzero(similarities >= CONSISTENCY_THRESHOLD, axis=1) >= MIN_MATCHES))


def matches(templates, probe):
    return bool(np.count_nonzero(templates @ probe >= MATCH_THRESHOLD) >= MIN_MATCHES)
