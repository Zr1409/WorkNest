FROM python:3.12-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && pip check
COPY app.py cloudinary_config.py face_engine.py face_store.py ./
COPY models/ ./models/

ENV HOME=/home/worknest
RUN mkdir -p "$HOME" && chown 10001:10001 "$HOME" && chmod 700 "$HOME"
USER 10001
RUN test -w "$HOME" && python -c "import cv2, requests; from face_engine import FaceEngine; FaceEngine(anti_spoof=True)"
EXPOSE 8080
CMD ["sh", "-c", "exec gunicorn app:app --bind 0.0.0.0:${PORT:-8080} --workers 1 --threads 4 --timeout 120"]
