import SockJS from 'sockjs-client/dist/sockjs';
import * as Stomp from '@stomp/stompjs';
import { SignalRequest, SignalResponse } from './webRTCService';
import config from '@/config';
import { getAccessToken, refreshAccessToken } from '@/lib/authSession';
import { debugLog } from '@/lib/debugLog';
export const serverURL = config.current.WEBSOCKET_URL;
export interface MessageRequest {
    senderId: string;
    receiverId: string;
    content: string;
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

export interface UserStatusUpdate {
    userId: string;
    isOnline: boolean;
}

export interface WebSocketCallbacks {
    onMessageReceived: (message: MessageResponse) => void;
    onReadReceiptReceived: (receipt: ReadMessageRequest) => void;
    onStatusReceived: (status: UserStatusUpdate) => void;
    onConnectionEstablished: () => void;
    onConnectionLost: () => void;
}

class WebSocketService {
    private stompClient: Stomp.Client | null = null;
    private userId: string | null = null;
    private callbacks: WebSocketCallbacks | null = null;
    private connected: boolean = false;
    private reconnectAttempts: number = 0;
    private reconnectTimer: NodeJS.Timeout | null = null;
    private readonly MAX_RECONNECT_ATTEMPTS: number = 5;
    private callSubscriptions: Map<string, (response: SignalResponse) => void> = new Map();

    connect(userId: string, callbacks: WebSocketCallbacks): void {
        if (this.connected && this.stompClient && this.userId === userId) {
            this.callbacks = callbacks;
            callbacks.onConnectionEstablished();
            return;
        }

        if (this.stompClient) {
            this.disconnect();
        }

        this.reconnectAttempts = 0;
        this.userId = userId;
        this.callbacks = callbacks;

        // Mỗi lần (kết nối lại) tạo SockJS mới và gửi access token hiện tại
        const client: Stomp.Client = new Stomp.Client({
            webSocketFactory: () => new SockJS(`${serverURL}/ws`),
            reconnectDelay: 5000,
            heartbeatIncoming: 4000,
            heartbeatOutgoing: 4000,
            beforeConnect: async () => {
                const token = getAccessToken() ?? (await refreshAccessToken());
                client.connectHeaders = token ? { Authorization: `Bearer ${token}` } : {};
            },
        });

        // connect() có thể bị gọi lại trước khi client cũ kịp kết nối (StrictMode, đổi trang):
        // sự kiện của client đã bị thay thế thì bỏ qua và tự hủy, không đụng tới client mới.
        const isCurrent = () => this.stompClient === client;
        client.onConnect = () => {
            if (!isCurrent()) {
                void client.deactivate();
                return;
            }
            this.handleConnect();
        };
        client.onStompError = (frame) => {
            if (isCurrent()) this.handleStompError(frame);
        };
        client.onDisconnect = () => {
            if (isCurrent()) this.handleDisconnect();
        };

        this.stompClient = client;
        client.activate();
    }

    private handleConnect = (): void => {
        if (!this.stompClient || !this.userId || !this.callbacks) return;

        debugLog('Connected to WebSocket');
        this.connected = true;
        this.reconnectAttempts = 0;

        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }

        this.stompClient.publish({ destination: "/app/chat.connect" });

        this.stompClient.subscribe(`/queue/messages/${this.userId}`, (message) => {
            try {
                const receivedMessage = JSON.parse(message.body);
                this.callbacks?.onMessageReceived(receivedMessage);
            } catch (error) {
                console.error('Error processing message:', error);
            }
        });

        this.stompClient.subscribe(`/queue/read-receipts/${this.userId}`, (receipt) => {
            try {
                const readReceipt = JSON.parse(receipt.body);
                this.callbacks?.onReadReceiptReceived(readReceipt);
            } catch (error) {
                console.error('Error processing read receipt:', error);
            }
        });

        this.stompClient.subscribe('/topic/status', (status) => {
            try {
                const statusData = JSON.parse(status.body);
                const userId = Math.abs(Number(statusData)).toString();
                const isOnline = Number(statusData) > 0;

                this.callbacks?.onStatusReceived({
                    userId: userId,
                    isOnline: isOnline
                });
            } catch (error) {
                console.error('Error processing status:', error);
            }
        });

        this.callSubscriptions.forEach((callback, userId) => {
            this.subscribeToCallInternal(userId, callback);
        });

        this.callbacks.onConnectionEstablished();
    }

    private handleStompError = (frame: Stomp.IFrame): void => {
        console.error('STOMP Error:', frame?.headers?.message ?? frame);
        // Server từ chối CONNECT thường do access token hết hạn: làm mới để lần kết nối lại dùng token mới
        void refreshAccessToken();
        this.handleDisconnect();
    }

    private handleDisconnect = (): void => {
        this.connected = false;

        this.callbacks?.onConnectionLost();

        if (this.reconnectAttempts < this.MAX_RECONNECT_ATTEMPTS) {
            this.reconnectAttempts++;
            debugLog(`Attempting to reconnect (Attempt ${this.reconnectAttempts})`);

            this.reconnectTimer = setTimeout(() => {
                if (this.userId && this.callbacks) {
                    this.connect(this.userId, this.callbacks);
                }
            }, 5000 * this.reconnectAttempts);
        }
    }

    subscribeToCall(userId: string, callback: (response: SignalResponse) => void): void {
        this.callSubscriptions.set(userId, callback);

        if (this.connected && this.stompClient) {
            this.subscribeToCallInternal(userId, callback);
        }
    }
    updateCallbacks(callbacks: WebSocketCallbacks): void {
        if (this.connected) {
            this.callbacks = callbacks;
            callbacks.onConnectionEstablished();
        }
    }
    private subscribeToCallInternal(userId: string, callback: (response: SignalResponse) => void): void {
        if (!this.stompClient) return;

        this.stompClient.subscribe(`/queue/call/${userId}`, (message) => {
            try {
                const signalResponse = JSON.parse(message.body);
                callback({
                    ...signalResponse,
                    senderId: String(signalResponse.senderId),
                    receiverId: String(signalResponse.receiverId)
                });
            } catch (error) {
                console.error('Error processing call signal:', error);
            }
        });
    }

    // Send WebRTC signal
    sendSignal(request: SignalRequest): void {
        if (!this.stompClient || !this.connected) {
            console.error('Cannot send signal: WebSocket not connected');
            return;
        }

        this.stompClient.publish({
            destination: "/app/chat.signal",
            body: JSON.stringify(request)
        });
    }

    // Send message
    sendMessage(receiverId: string, content: string): void {
        if (!this.stompClient || !this.userId || !this.connected) {
            console.error('Cannot send message: WebSocket not connected');
            return;
        }

        const messageRequest: MessageRequest = {
            senderId: this.userId,
            receiverId: receiverId,
            content: content
        };

        this.stompClient.publish({
            destination: "/app/chat.send",
            body: JSON.stringify(messageRequest)
        });
    }

    // Mark message as read
    markAsRead(senderId: string): void {
        if (!this.stompClient || !this.userId || !this.connected) {
            console.error('Cannot mark as read: WebSocket not connected');
            return;
        }

        const readRequest: ReadMessageRequest = {
            receiverId: this.userId,
            senderId: senderId
        };

        this.stompClient.publish({
            destination: "/app/chat.read",
            body: JSON.stringify(readRequest)
        });
    }

    // Disconnect
    disconnect(): void {
        const client = this.stompClient;
        if (!client) return;
        // Bỏ tham chiếu trước để mọi sự kiện muộn của client này bị bỏ qua
        this.stompClient = null;

        if (this.connected && client.connected) {
            client.publish({ destination: "/app/chat.disconnect" });
        }
        // Hủy cả client đang kết nối dở (trước đây chỉ hủy khi đã kết nối → rò rỉ kết nối)
        void client.deactivate();
        this.connected = false;

        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }

        debugLog("WebSocket disconnected");
    }

    // Check connection status
    isConnected(): boolean {
        return this.connected;
    }
}

const websocketService = new WebSocketService();
export default websocketService;
