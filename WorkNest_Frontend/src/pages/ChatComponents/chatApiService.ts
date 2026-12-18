import api from "@/api/axiosConfig";
import { debugLog } from '@/lib/debugLog';

export interface ConversationSummary {
    userId: string;
    name: string;
    avatar?: string;
    lastMessage: string;
    timestamp: Date;
    unreadCount: number;
    isOnline: boolean;
    lastSeen: string | null;
}

interface ConversationApiResponse extends Omit<ConversationSummary, 'timestamp'> {
    timestamp: string | number | Date;
}

export interface MessageResponse {
    id: string;
    senderId: string;
    senderName: string;
    senderAvatar: string;
    receiverId: string;
    content: string;
    timestamp: string;
    isRead: boolean;
}

export interface ReadMessageRequest {
    receiverId: string;
    senderId: string;
}

export interface FreelancerJob {
    id: number;
    title: string;
    status: string;
}

export interface FreelancerForClient {
    userId: number;
    fullName: string;
    avatar: string;
    rating: number;
    jobs: FreelancerJob[];
}

export interface AdminUser {
    id: number;
    firstName: string;
    lastName: string;
    phoneNumber: string;
    province: string;
    country: string;
    title: string;
    introduction: string;
    image: string;
    role: string;
}

class ChatApiService {
    private readonly API_PATH = '/chat';
    private readonly API_FREELANCER_PATH = '/v1/freelancers';
    private readonly API_USERS_PATH = '/users';

    async getConversations(userId: string): Promise<ConversationSummary[]> {
        try {
            const result = await api.get(`${this.API_PATH}/conversations/${userId}`);

            return result.data.map((conversation: ConversationApiResponse) => ({
                ...conversation,
                timestamp: new Date(conversation.timestamp)
            }));
        } catch (error) {
            console.error('Error fetching conversations:', error);
            throw error;
        }
    }

    async getMessages(currentUserId: string, otherUserId: string): Promise<MessageResponse[]> {
        try {
            const result = await api.get(`${this.API_PATH}/messages/${currentUserId}/${otherUserId}`);
            return result.data;
        } catch (error) {
            console.error('Error fetching messages:', error);
            throw error;
        }
    }

    async markMessagesAsRead(readRequest: ReadMessageRequest): Promise<void> {
        try {
            await api.post(`${this.API_PATH}/messages/read`, readRequest);
        } catch (error) {
            console.error('Error marking messages as read:', error);
            throw error;
        }
    }

    async uploadAttachment(file: File, recipientId: string | number): Promise<string> {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('recipientId', String(recipientId));
        const response = await api.post(`${this.API_PATH}/attachments/upload`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
        return response.url;
    }

    async getFreelancersForClient(clientId: string | number): Promise<FreelancerForClient[]> {
        try {
            const result = await api.get(`${this.API_FREELANCER_PATH}/client/${clientId}`);
            debugLog('Freelancers for client:', result.data);
            if (result.status === 200) {
                return result.data || [];
            } else {
                throw new Error('Failed to fetch freelancers, status not 200');
            }
        } catch (error) {
            console.error('Error fetching freelancers for client:', error);
            throw error;
        }
    }

    async getActiveAdmins(): Promise<AdminUser[]> {
        try {
            const result = await api.get(`${this.API_USERS_PATH}/admins/active`);
            debugLog('Active admins:', result.data);
            return result.data || [];
        } catch (error) {
            console.error('Error fetching active admins:', error);
            throw error;
        }
    }
}

const chatApiService = new ChatApiService();
export default chatApiService;
