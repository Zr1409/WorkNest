import axios, { type AxiosRequestConfig } from 'axios';
import { notification } from '@/lib/notify';
import config from '@/config';
import { endSession, getAccessToken, refreshAccessToken } from '@/lib/authSession';
import { tr } from "@/lib/i18n";
const axiosInstance = axios.create({
    baseURL: config.current.API_URL,
    timeout: config.current.TIMEOUT,
    headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
         "ngrok-skip-browser-warning": "true"
    }
});

// Mỗi request gửi kèm:
//  - X-Lang: ngôn ngữ đang chọn để backend trả dữ liệu đúng ngôn ngữ (vi | en | ko | ja | zhcn);
//  - Authorization: token đăng nhập (nếu có) để backend biết người dùng hiện tại.
axiosInstance.interceptors.request.use((cfg) => {
    try {
        if (!cfg.headers['X-Lang']) cfg.headers['X-Lang'] = localStorage.getItem('language') || 'vi';
    } catch {
        /* localStorage bị chặn: backend dùng mặc định vi */
    }
    const token = getAccessToken();
    if (token && !cfg.headers.Authorization) {
        cfg.headers.Authorization = `Bearer ${token}`;
    }
    return cfg;
});

// interceptor response
axiosInstance.interceptors.response.use(
    (response) => {
        return response.data;
    },
    async (error) => {
        if (axios.isCancel(error)) return Promise.reject(error);
        const { response } = error;
        const originalRequest = error.config;

        if (response) {
            switch (response.status) {
                case 400:

                    break;

                case 401: {
                    // Token hết hạn: xin token mới một lần rồi gửi lại request
                    const sentToken = Boolean(originalRequest?.headers?.Authorization);
                    if (sentToken && !originalRequest._authRetry) {
                        originalRequest._authRetry = true;
                        const fresh = await refreshAccessToken();
                        if (fresh) {
                            originalRequest.headers.Authorization = `Bearer ${fresh}`;
                            return axiosInstance(originalRequest);
                        }
                        notification.warning({
                            message: tr('api.sessionExpiredTitle'),
                            description: tr('api.sessionExpiredDesc')
                        });
                        endSession();
                    }
                    break;
                }

                case 403:
                    notification.error({
                        message: tr('api.forbiddenTitle'),
                        description: tr('api.forbiddenDesc')
                    });
                    break;

                case 404:
                    notification.error({
                        message: tr('api.notFoundTitle'),
                        description: tr('api.notFoundDesc')
                    });
                    break;

                case 500:
                   
                    break;

                case 417:
                    break;

                default:
                    notification.error({
                        message: tr('api.errorTitle'),
                        description: response.data.message || tr('api.tryAgain')
                    });
            }
        } else {
            // lỗi mạng
            notification.error({
                key: 'api-network-error',
                message: tr('api.networkTitle'),
                description: tr('api.networkDesc')
            });
        }

        return Promise.reject(error);
    }
);

// API methods.
// Interceptor phản hồi đã trả về `response.data` (thân JSON, thường là ResponseObject { message, status, data }),
// nên kiểu trả về là thân JSON chứ không phải AxiosResponse.
// Legacy endpoints return both ResponseObject bodies and raw arrays/scalars. Keep this
// boundary permissive until endpoint services receive concrete response types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ApiBody = any;
const api = {
    get: (url: string, cfg: AxiosRequestConfig = {}): Promise<ApiBody> => axiosInstance.get(url, cfg),
    post: (url: string, data?: unknown, cfg: AxiosRequestConfig = {}): Promise<ApiBody> => axiosInstance.post(url, data, cfg),
    put: (url: string, data?: unknown, cfg: AxiosRequestConfig = {}): Promise<ApiBody> => axiosInstance.put(url, data, cfg),
    delete: (url: string, cfg: AxiosRequestConfig = {}): Promise<ApiBody> => axiosInstance.delete(url, cfg),
    patch: (url: string, data?: unknown, cfg: AxiosRequestConfig = {}): Promise<ApiBody> => axiosInstance.patch(url, data, cfg),
};

// cách sử dụng
// import api from './api/axiosConfig';
// const fetchData = async () => {
//     try {
//       const response = await api.get('/users'); (hoặc post, put, delete, patch)
//       console.log(response);
//     } catch (error) {
//       
//       console.log(error);
//     }
//   };


export default api;
