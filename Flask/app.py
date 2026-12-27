import os

import numpy as np
from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.exceptions import RequestEntityTooLarge

import cloudinary_config  # Nạp cấu hình môi trường trước khi khởi tạo mô hình.
from face_engine import FaceEngine, InvalidFace, consistent_samples, decode_data_url, matches
from face_store import DIRECTIONS, FaceStore, LegacySamplesUnavailable


app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 13 * 1024 * 1024
CORS(app, resources={
    r"/api/*": {
        "origins": ["https://worknest.tranvandu.cv",
                    r"^http://localhost:\d+$", r"^http://127\.0\.0\.1:\d+$",
                    r"^http://\[::1\]:\d+$"]
    }
})

anti_spoof = os.environ.get("WORKNEST_FACE_ANTISPOOF", "0")
if anti_spoof not in ("0", "1"):
    raise RuntimeError("WORKNEST_FACE_ANTISPOOF phải là 0 hoặc 1.")
engine = FaceEngine(anti_spoof=anti_spoof == "1")
store = FaceStore(engine)


def _valid_user(value):
    return (isinstance(value, str) and 0 < len(value) <= 254
            and value == value.strip() and value.isprintable()
            and not any(char in value for char in "/\\?#") and value not in (".", ".."))


def _body():
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


@app.errorhandler(RequestEntityTooLarge)
def too_large(_):
    return jsonify(success=False, message="Dữ liệu ảnh quá lớn."), 413


@app.route("/")
def index():
    return "Face Recognition API is running!"


@app.route("/api/register-face", methods=["POST"])
def register_face():
    data = _body()
    user_id, images = data.get("userId"), data.get("images")
    if (not _valid_user(user_id) or not isinstance(images, dict)
            or set(images) != set(DIRECTIONS)
            or not all(isinstance(group, list) and len(group) == 3 for group in images.values())):
        return jsonify(success=False, message="Cần tài khoản và 3 ảnh cho mỗi hướng."), 400

    try:
        frames = [decode_data_url(item) for direction in DIRECTIONS for item in images[direction]]
        if len(set(frames)) != len(frames):
            raise InvalidFace("Ảnh bị lặp. Hãy kiểm tra camera và chụp lại đủ 3 hướng.")
        vectors = np.stack([engine.extract(frame, mirrored=True) for frame in frames])
        if not consistent_samples(vectors):
            raise InvalidFace("Các ảnh chưa khớp cùng một người. Hãy nhìn rõ vào camera và quay nhẹ.")
        if not store.create(user_id, vectors, frames):
            return jsonify(success=False, message="Tài khoản đã có mẫu khuôn mặt. Vui lòng đăng nhập lại.")
    except InvalidFace as error:
        return jsonify(success=False, message=str(error))
    except Exception:
        # Lỗi từ SDK có thể chứa URL có chữ ký hoặc dữ liệu tài khoản.
        return jsonify(success=False, message="Không thể kiểm tra hoặc lưu mẫu khuôn mặt."), 503
    return jsonify(success=True, message="Đã đăng ký khuôn mặt thành công.")


@app.route("/api/check-face-registered", methods=["GET"])
def check_face_registered():
    user_id = request.args.get("userId")
    if not _valid_user(user_id):
        return jsonify(success=False, message="Thiếu hoặc sai tham số userId"), 400
    try:
        registered = store.registered(user_id)
    except Exception:
        return jsonify(success=False, registered=False, message="Không thể kiểm tra mẫu đăng ký."), 503
    return jsonify(success=True, registered=registered)


@app.route("/api/verify-face", methods=["POST"])
def verify_face():
    data = _body()
    user_id = data.get("userId")
    if not _valid_user(user_id):
        return jsonify(success=False, message="Thiếu hoặc sai tham số userId.")
    try:
        probe = engine.extract(decode_data_url(data.get("image")))
        matched = matches(store.load(user_id), probe)
    except InvalidFace as error:
        return jsonify(success=False, message=str(error))
    except LegacySamplesUnavailable:
        return jsonify(success=False, message="Bộ ảnh đăng ký cũ chưa đủ rõ hoặc không nhất quán. Vui lòng liên hệ hỗ trợ."), 503
    except Exception:
        return jsonify(success=False, message="Không thể xử lý hoặc tải mẫu khuôn mặt."), 503
    if matched:
        return jsonify(success=True, message="Xác thực khuôn mặt thành công.")
    return jsonify(success=False, message="Không khớp khuôn mặt.")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_DEBUG") == "1"
    app.run(debug=debug, host="127.0.0.1" if debug else "0.0.0.0", port=port)
