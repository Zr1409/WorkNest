import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import api from "@/api/axiosConfig";
import websocketService from "@/pages/ChatComponents/websocketService";
import { clearSession, getAccessToken, revokeSession, saveTokens } from "@/lib/authSession";

export interface AuthUserInfo {
  userId?: number;
  role?: string;
  freelancerId?: number;
  clientId?: number;
  email?: string;
  lat?: number | null;
  lng?: number | null;
  [key: string]: unknown;
}

  export interface AuthSession {
    status: string;
    role: string | null;
  }

  export interface LoginPayload extends AuthUserInfo {
    accessToken?: string;
    refreshToken?: string;
  }

  export interface AuthContextValue {
    userInfo: AuthUserInfo | null;
    isLoggedIn: boolean;
    login: (data: LoginPayload) => void;
    logout: () => void;
    session: AuthSession;
    recheckSession: () => void;
  }

  const defaultAuthContext: AuthContextValue = {
    userInfo: null,
    isLoggedIn: false,
    login: () => { },
    logout: () => { },
    session: { status: "guest", role: null },
    recheckSession: () => { },
  };

  const AuthContext = createContext<AuthContextValue>(defaultAuthContext);

  export const useAuth = (): AuthContextValue => useContext(AuthContext);

  export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [userInfo, setUserInfo] = useState<AuthUserInfo | null>(null);
    // localStorage sửa được, nên vai trò chỉ tin khi server đã xác nhận
      const [session, setSession] = useState<AuthSession>(() => ({
        status: getAccessToken() ? "checking" : "guest",
        role: null,
      }));
      const [checkKey, setCheckKey] = useState(0);

      useEffect(() => {
  if (!getAccessToken()) return;
  let active = true;
  setSession({ status: "checking", role: null });
  api
    .get("/v1/auth/me")
    .then(({ data }) => {
      if (!active) return;
      let stored: AuthUserInfo = {};
      try {
        stored = JSON.parse(localStorage.getItem("userInfo") || "{}") ?? {};
      } catch {
        stored = {};
      }
        const verified: AuthUserInfo = {
          ...stored,
          userId: data.userId,
          role: data.role,
          freelancerId: data.freelancerId,
          clientId: data.clientId,
          email: data.email,
        };
        localStorage.setItem("userInfo", JSON.stringify(verified));
        // Cờ cũ không còn quyết định giao diện Admin
        localStorage.removeItem("adminRole");
        setUserInfo(verified);
        setSession({ status: "verified", role: data.role
      });
})
      .catch ((error: { response?: { status?: number } }) => {
  if (!active) return;
  const status = error.response?.status;
  if (status === 401 || status === 403) {
    clearSession();
    setIsLoggedIn(false);
    setUserInfo(null);
    setSession({ status: "guest", role: null });
  } else {
    // Mất mạng hoặc server lỗi: không đăng xuất, cũng không cấp quyền
    setSession({ status: "error", role: null });
  }
});
return () => {
  active = false;
};
  }, [checkKey]);

useEffect(() => {
  const authToken = localStorage.getItem("authToken");
  if (authToken) {
    setIsLoggedIn(true);
    const storedUserInfo = localStorage.getItem("userInfo");
    if (storedUserInfo) {
        try {
          const userInfoData = JSON.parse(storedUserInfo) as AuthUserInfo;
          setUserInfo(userInfoData);
          if (userInfoData.userId) {
            initializeWebSocketConnection(userInfoData.userId);
          }
        } catch {
          // Bỏ qua dữ liệu JSON lỗi
        }
      }
    }
  }, []);

  const login = (data: LoginPayload) => {
    setIsLoggedIn(true);
    saveTokens(data.accessToken, data.refreshToken);
    setSession({ status: "verified", role: data.role ?? null });

      const userInfoData: AuthUserInfo = {
        userId: data.userId,
        role: data.role,
        freelancerId: data.freelancerId,
        clientId: data.clientId,
        email: data.email,
        lat: data.lat,
        lng: data.lng,
      };

      setUserInfo(userInfoData);
    localStorage.setItem("userInfo", JSON.stringify(userInfoData));

    if (data.userId) {
      initializeWebSocketConnection(data.userId);
    }
  };

    const initializeWebSocketConnection = (userId: number) => {
      if (!websocketService.isConnected() && userId) {
        const callbacks = {
          // Không ghi nội dung tin nhắn ra console
          onMessageReceived: () => { },
          onReadReceiptReceived: () => { },
          onStatusReceived: () => { },
          onConnectionEstablished: () => { },
          onConnectionLost: () => { },
        };

        websocketService.connect(String(userId), callbacks);
      }
    };

    const logout = () => {
      revokeSession(); // thu hồi token phía server (gửi kèm token trước khi xóa)
      clearSession();
      setUserInfo(null);
      setSession({ status: "guest", role: null });
      if (websocketService.isConnected()) {
        websocketService.disconnect();
      }
      setIsLoggedIn(false);
    };

    return (
        <AuthContext.Provider
          value={{
            userInfo,
            isLoggedIn,
            login,
            logout,
            session,
            recheckSession: () => setCheckKey((key) => key + 1),
          }}
        >
          {children}
        </AuthContext.Provider>
        );
};
