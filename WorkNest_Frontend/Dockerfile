# WorkNest Frontend — React + Vite, phục vụ bằng nginx
# Build: docker build --build-arg VITE_API_ORIGIN=https://api.example.com -t worknest-frontend .

FROM node:20-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_API_ORIGIN
ARG VITE_FACE_API_ORIGIN
ENV VITE_API_ORIGIN=${VITE_API_ORIGIN} \
    VITE_FACE_API_ORIGIN=${VITE_FACE_API_ORIGIN}
# vite build trực tiếp: script "build" chạy tsc trên tsconfig.json rỗng (không kiểm tra gì)
RUN npx vite build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost/ >/dev/null || exit 1
