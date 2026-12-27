interface EnvironmentConfig {
    API_URL: string;
    WEBSOCKET_URL: string;
    TIMEOUT: number;
    OAUTH_BASE_URL: string;
    PY_URL: string;
}

interface Config {
    development: EnvironmentConfig;
    production: EnvironmentConfig;
    current: EnvironmentConfig;
}

// Có thể đổi địa chỉ backend khi chạy dev: VITE_API_ORIGIN=http://localhost:8090 npm run dev
const DEV_ORIGIN: string = import.meta.env.VITE_API_ORIGIN || 'http://localhost:8080';
const PROD_ORIGIN: string =
    import.meta.env.VITE_API_ORIGIN || 'https://demo-production-2ca9.up.railway.app';
const FACE_ORIGIN = import.meta.env.VITE_FACE_API_ORIGIN?.replace(/\/+$/, '');

const config: Config = {
    development: {
        API_URL: `${DEV_ORIGIN}/api`,
        WEBSOCKET_URL: DEV_ORIGIN,
        TIMEOUT: 30000,
        OAUTH_BASE_URL: `${DEV_ORIGIN}/oauth2/authorization`,
        PY_URL: FACE_ORIGIN || 'http://localhost:5000'
    },
    production: {
        // Đặt khi build: VITE_API_ORIGIN=https://api.example.com VITE_FACE_API_ORIGIN=https://face.example.com npm run build
        // (Docker: build-arg). Không đặt thì dùng bản triển khai Railway hiện có.
        API_URL: `${PROD_ORIGIN}/api`,
        WEBSOCKET_URL: PROD_ORIGIN,
        TIMEOUT: 30000,
        OAUTH_BASE_URL: `${PROD_ORIGIN}/oauth2/authorization`,
        PY_URL: FACE_ORIGIN || 'https://flask-backend-production-9774.up.railway.app',
    },
    get current() {
        const env = process.env.NODE_ENV || 'development';
        return this[env as keyof Pick<Config, 'development' | 'production'>];
    }
};

export default config;
