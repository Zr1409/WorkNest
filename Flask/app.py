from flask import Flask, request, jsonify
from flask_cors import CORS
import os
import base64
import face_recognition
import cv2
import numpy as np
import cloudinary
import cloudinary.uploader
import cloudinary_config
import cloudinary.api


app = Flask(__name__)
CORS(app, resources={
    r"/api/*": {
        # Bản triển khai + MỌI cổng localhost (Vite tự chuyển sang 5174, 5175... khi 5173 đang bận)
        "origins": ["https://worknest2025.netlify.app",
                    r"^http://localhost:\d+$", r"^http://127\.0\.0\.1:\d+$"]
    }
})

# ===== Bộ nhớ đệm mã khuôn mặt đã đăng ký =====
# Trước đây mỗi lần xác thực (frontend gửi 1,5 giây/lần) đều tải lại 9 ảnh từ Cloudinary và mã hóa lại
# → mất ~11 giây/lần. Nay chỉ tính một lần cho mỗi tài khoản, giữ 30 phút; đăng ký lại thì xóa đệm.
import threading
import time

_FACE_CACHE_TTL = 30 * 60
_face_cache = {}            # user_id -> (thời điểm tạo, [mã khuôn mặt])
_face_cache_lock = threading.Lock()


def _registered_encodings(user_id):
    now = time.time()
    with _face_cache_lock:
        hit = _face_cache.get(user_id)
        if hit and now - hit[0] < _FACE_CACHE_TTL:
            return hit[1]
    import requests
    encodings_list = []
    result = cloudinary.api.resources(type="upload", prefix=f"worknest_face_auth/{user_id}/", max_results=50)
    for res in result.get("resources", []):
        try:
            img_resp = requests.get(res["secure_url"], timeout=15)
            reg_img = cv2.imdecode(np.frombuffer(img_resp.content, np.uint8), cv2.IMREAD_COLOR)
            if reg_img is None:
                continue
            rh, rw = reg_img.shape[:2]
            if max(rh, rw) > 480:
                rs = 480 / max(rh, rw)
                reg_img = cv2.resize(reg_img, (int(rw * rs), int(rh * rs)))
            encs = face_recognition.face_encodings(reg_img)
            if encs:
                encodings_list.append(encs[0])
        except Exception as e:
            print(f"[VERIFY-CLOUD] Lỗi xử lý ảnh từ Cloudinary: {e}")
    with _face_cache_lock:
        _face_cache[user_id] = (now, encodings_list)
    return encodings_list


def _forget_encodings(user_id):
    with _face_cache_lock:
        _face_cache.pop(user_id, None)

# Thư mục lưu ảnh đăng ký khuôn mặt
# REGISTERED_FACES_DIR = "local_face_auth"

# Tạo thư mục nếu chưa tồn tại
# os.makedirs(REGISTERED_FACES_DIR, exist_ok=True)


@app.route('/')
def index():
    return "Face Recognition API is running!"


# ==== API: Đăng ký khuôn mặt ====
@app.route('/api/register-face', methods=['POST'])
def register_face():
    data = request.get_json()
    user_id = data.get('userId')
    images = data.get('images')  # dạng {front: [], left: [], ...}

    total_images = sum(len(lst) for lst in images.values())
    print(f"[REGISTER] User: {user_id}")
    print(f"[REGISTER] Total images received: {total_images}")

    if total_images != 9:
        return jsonify({
            "success": False,
            "message": f"Không đủ ảnh. Hệ thống yêu cầu 9 ảnh, nhưng nhận được {total_images}."
        })

    # user_dir = os.path.join(REGISTERED_FACES_DIR, user_id)
    # os.makedirs(user_dir, exist_ok=True)
    uploaded_urls = []

    for direction, img_list in images.items():
        for idx, base64_img in enumerate(img_list):
            try:
                header, encoded = base64_img.split(",", 1)
                img_data = base64.b64decode(encoded)
                # Save local
                # filename = f"{direction}_{idx}.jpg"
                # filepath = os.path.join(user_dir, filename)
                # with open(filepath, "wb") as f:
                #     f.write(img_data)
                # Upload Cloudinary
                upload_result = cloudinary.uploader.upload(
                    img_data,
                    folder=f"worknest_face_auth/{user_id}",
                    public_id=f"{direction}_{idx}",
                    overwrite=True,
                    resource_type="image"
                )
                uploaded_urls.append(upload_result["secure_url"])
            except Exception as e:
                print(f"[REGISTER] Error saving image: {e}")

    _forget_encodings(user_id)  # ảnh mới → tính lại mã khuôn mặt ở lần xác thực sau
    return jsonify({
        "success": True,
        "message": f"Đã nhận {total_images} ảnh từ {user_id}"
    })


# ==== API: Kiểm tra đã đăng ký khuôn mặt chưa ====
@app.route('/api/check-face-registered', methods=['GET'])
def check_face_registered():
    user_id = request.args.get("userId")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Thiếu tham số userId"
        }), 400
    # Check local
    # user_dir = os.path.join(REGISTERED_FACES_DIR, user_id)
    # local_registered = os.path.exists(user_dir) and len(os.listdir(user_dir)) >= 9  # bạn đang lưu đúng 9 ảnh
    # Check Cloudinary
    try:
        result = cloudinary.api.resources(type="upload", prefix=f"worknest_face_auth/{user_id}/")
        cloud_registered = len(result.get("resources", [])) >= 9
    except Exception as e:
        print(f"[CHECK] Cloudinary error: {e}")
        cloud_registered = False

    # registered = local_registered or cloud_registered
    registered = cloud_registered
    return jsonify({
        "success": True,
        "registered": registered
    })


# ==== API: Xác thực khuôn mặt ====
@app.route('/api/verify-face', methods=['POST'])
def verify_face():
    data = request.get_json()
    user_id = data.get('userId')
    image_data = data.get('image')

    print(f"[VERIFY] User: {user_id}")

    if not image_data:
        return jsonify({
            "success": False,
            "message": "Không có ảnh gửi lên."
        })

    try:
        # Chuyển ảnh base64 → OpenCV image
        try:
            header, encoded = image_data.split(",", 1)
            img_bytes = base64.b64decode(encoded)
            nparr = np.frombuffer(img_bytes, np.uint8)

            frame = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

            if frame is None:
                print("[VERIFY] Lỗi giải mã ảnh: frame is None")
                return jsonify({
                    "success": False,
                    "message": "Ảnh không hợp lệ hoặc đã bị hỏng (frame None)."
                })
        except Exception as decode_error:
            print(f"[VERIFY] Lỗi giải mã ảnh base64: {decode_error}")
            return jsonify({
                "success": False,
                "message": "Không thể giải mã ảnh base64."
            })

        # Ảnh lớn → thu nhỏ cạnh dài còn 480px (nhận diện nhanh hơn nhiều, độ chính xác gần như không đổi)
        h, w = frame.shape[:2]
        if max(h, w) > 480:
            scale = 480 / max(h, w)
            frame = cv2.resize(frame, (int(w * scale), int(h * scale)))

        # Mã hóa khuôn mặt từ ảnh xác thực
        unknown_encodings = face_recognition.face_encodings(frame)
        if not unknown_encodings:
            return jsonify({
                "success": False,
                "message": "Không tìm thấy khuôn mặt trong ảnh xác thực."
            })

        unknown_encoding = unknown_encodings[0]
        matches_found = 0
        total_registered = 0

        # ===== So sánh với ảnh Local =====
        # user_dir = os.path.join(REGISTERED_FACES_DIR, user_id)
        # if os.path.exists(user_dir):
        #     for filename in os.listdir(user_dir):
        #         filepath = os.path.join(user_dir, filename)
        #         try:
        #             image = face_recognition.load_image_file(filepath)
        #             encodings = face_recognition.face_encodings(image)
        #
        #             if not encodings:
        #                 continue
        #
        #             total_registered += 1
        #             if face_recognition.compare_faces([encodings[0]], unknown_encoding)[0]:
        #                 matches_found += 1
        #         except Exception as img_err:
        #             print(f"[VERIFY-LOCAL] Lỗi xử lý {filename}: {img_err}")

        # ===== So sánh với ảnh đã đăng ký (dùng bộ nhớ đệm) =====
        try:
            registered = _registered_encodings(user_id)
            total_registered = len(registered)
            if registered:
                matches = face_recognition.compare_faces(registered, unknown_encoding, tolerance=0.6)
                matches_found = sum(1 for m in matches if m)
        except Exception as e:
            print(f"[VERIFY] Cloudinary API error: {e}")

        if total_registered == 0:
            return jsonify({
                "success": False,
                "message": "Tài khoản chưa có ảnh khuôn mặt đăng ký."
            })

        print(f"[VERIFY] Matches found: {matches_found}/{total_registered}")

        if matches_found >= min(5, total_registered // 2 + 1):
            return jsonify({
                "success": True,
                "message": "Xác thực khuôn mặt thành công."
            })
        else:
            return jsonify({
                "success": False,
                "message": "Không khớp khuôn mặt."
            })

    except Exception as e:
        print(f"[VERIFY] Lỗi tổng quát: {e}")
        return jsonify({
            "success": False,
            "message": "Lỗi xử lý ảnh xác thực."
        })


# ==== Chạy server ====
if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    # debug=True mở trình gỡ lỗi Werkzeug (chạy mã Python từ trình duyệt) — chỉ bật khi FLASK_DEBUG=1 trên máy dev
    debug = os.environ.get('FLASK_DEBUG') == '1'
    app.run(debug=debug, host='127.0.0.1' if debug else '0.0.0.0', port=port)
