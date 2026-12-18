import api from "@/api/axiosConfig";
import { tr } from "@/lib/i18n";

export interface JobApplication {
    jobId: number;
    jobTitle: string;
    companyName: string;
    status: string;
}

import config from '@/config';

export interface CV {
    id: number;
    title: string;
    url: string;
    status: boolean;
    jobs?: JobApplication[];
    createdAt?: string;
    updatedAt?: string;
}

export interface ApiResponse<T> {
    message: string;
    status: number;
    data: T | null;
}

const cvService = {
    uploadCV: async (file: File, freelancerId: number): Promise<ApiResponse<string>> => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('freelancerId', freelancerId.toString());

        const response = await api.post('/pdf/cloudinary/upload', formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
            },
        });

        return {
            message: response.message || tr("cv.svc.uploaded"),
            status: response.status,
            data: response.url
        };
    },

    getCVsByFreelancerId: async (freelancerId: number): Promise<ApiResponse<CV[]>> => {
        const response = await api.get(`/pdf/cloudinary/freelancer/${freelancerId}`);
        return {
            message: response.message || tr("cv.svc.listed"),
            status: response.status,
            data: response.data
        };
    },

    deleteCV: async (cvId: number): Promise<ApiResponse<boolean>> => {
        const response = await api.delete(`/pdf/cloudinary/${cvId}`);
        return {
            message: response.message || tr("cv.svc.deleted"),
            status: response.status,
            data: true
        };
    },

    downloadCV: async (publicId: string): Promise<Blob> => {
        const response = await api.get(`/pdf/cloudinary/download?publicId=${encodeURIComponent(publicId)}`, {
            responseType: 'blob',
        });
        return response;
    },

    getPreviewUrl: (publicId: string): string => {
        return `${config.current.API_URL}/pdf/cloudinary/download?publicId=${encodeURIComponent(publicId)}`;
    },

    previewCV: async (publicId: string): Promise<string> => {
        try {
            const blob = await cvService.downloadCV(publicId);
            return URL.createObjectURL(blob);
        } catch (error) {
            console.error('Lỗi khi tạo preview CV:', error);
            throw error;
        }
    }
};

export default cvService;