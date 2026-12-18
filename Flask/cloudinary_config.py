import os

import cloudinary


def _load_dotenv(path=os.path.join(os.path.dirname(__file__), ".env")):
    """Nạp Flask/.env (KEY=VALUE) vào biến môi trường nếu chưa đặt; không cần thư viện ngoài."""
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())


_load_dotenv()

# Khóa Cloudinary lấy từ biến môi trường (trước đây ghi cứng trong mã nguồn).
cloudinary.config(
    cloud_name=os.environ["CLOUDINARY_CLOUD_NAME"],
    api_key=os.environ["CLOUDINARY_API_KEY"],
    api_secret=os.environ["CLOUDINARY_API_SECRET"],
    secure=True,
)
