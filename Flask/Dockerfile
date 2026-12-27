# Sử dụng Python 3.12 slim để image nhẹ hơn
FROM python:3.12-slim

# dlib cần trình biên dịch C++ và các thư viện toán, ảnh trên Linux.
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    cmake \
    libopenblas-dev \
    liblapack-dev \
    libjpeg-dev \
    libpng-dev \
    && rm -rf /var/lib/apt/lists/*

# Thiết lập thư mục làm việc
WORKDIR /app

# Copy file requirements trước để tận dụng cache
COPY requirements.txt .

# Chỉ biên dịch một tệp C++ mỗi lần để dlib không vượt giới hạn RAM của máy build.
RUN pip install --upgrade pip \
    && CMAKE_BUILD_PARALLEL_LEVEL=1 DLIB_NO_GUI_SUPPORT=ON DLIB_USE_CUDA=OFF \
       pip install --no-cache-dir -r requirements.txt \
    && pip check \
    && python -c "import cv2, face_recognition, requests"

# Copy toàn bộ source code vào container
COPY . .

# Cổng Gunicorn lắng nghe
EXPOSE 8080

# Chạy Flask qua Gunicorn
CMD ["gunicorn", "app:app", "--bind", "0.0.0.0:8080", "--timeout", "120"]
