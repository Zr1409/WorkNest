import { createContext, useCallback, useContext, useState, useEffect, useRef, type ReactNode } from "react";
import api from "@/api/axiosConfig";
import websocketService from "@/pages/ChatComponents/websocketService";
import { clearSession, getAccessToken, revokeSession, saveTokens } from "@/lib/authSession";
import { takeReturnTo } from "@/lib/returnTo";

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
    userId: number;
    email: string;
    accessToken: string;
    refreshToken?: string;
  }

  interface PendingLogin {
    data: LoginPayload;
    path: "/face-recognize" | "/face-capture";
    setupProfile: boolean;
  }

  function profileAfterLogin({ data, path, setupProfile }: PendingLogin) {
    if (!setupProfile && path !== "/face-capture") return undefined;
    if (data.freelancerId) return "/settingsfreelancer";
    if (data.clientId) return "/client/profile";
    return "/";
  }

  export interface AuthContextValue {
    userInfo: AuthUserInfo | null;
    isLoggedIn: boolean;
    beginFaceLogin: (data: LoginPayload, setupProfile?: boolean) => void;
    faceStep: { email: string; path: PendingLogin["path"]; profilePath?: string } | null;
    startFaceCapture: () => void;
    completeFaceLogin: () => boolean;
    logout: () => void;
    session: AuthSession;
    recheckSession: () => void;
  }

  const defaultAuthContext: AuthContextValue = {
    userInfo: null,
    isLoggedIn: false,
    beginFaceLogin: () => { },
    faceStep: null,
    startFaceCapture: () => { },
    completeFaceLogin: () => false,
    logout: () => { },
    session: { status: "guest", role: null },
    recheckSession: () => { },
  };

  const AuthContext = createContext<AuthContextValue>(defaultAuthContext);

  export const useAuth = (): AuthContextValue => useContext(AuthContext);

  export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [userInfo, setUserInfo] = useState<AuthUserInfo | null>(null);
    // Không lưu token xuống trình duyệt hoặc mở WebSocket khi chưa qua bước khuôn mặt.
    const [pending, setPending] = useState<PendingLogin | null>(null);
    // Chặn phản hồi đến muộn ngay khi người dùng thoát, trước lần render tiếp theo.
    const activeLogin = useRef<LoginPayload | null>(null);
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

  const beginFaceLogin = (data: LoginPayload, setupProfile = false) => {
    if (!data?.accessToken || !data.email || !data.userId) throw new Error("Invalid login response");
    // Có thể còn userInfo của tài khoản trước ngay cả khi token đã hết phiên.
    clearSession();
    websocketService.disconnect();
    setUserInfo(null);
    setIsLoggedIn(false);
    setSession({ status: "guest", role: null });
    activeLogin.current = data;
    setPending({ data, path: "/face-recognize", setupProfile });
  };

  const startFaceCapture = useCallback(() => {
    setPending(current => current && { ...current, path: "/face-capture" });
  }, []);

  const completeFaceLogin = useCallback(() => {
    if (!pending || pending.data !== activeLogin.current) return false;
    const { data } = pending;
    activeLogin.current = null;
    setPending(null);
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
    initializeWebSocketConnection(data.userId);
    return true;
  }, [pending]);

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
      activeLogin.current = null;
      if (pending) takeReturnTo();
      revokeSession(pending?.data.accessToken);
      setPending(null);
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
            beginFaceLogin,
            faceStep: pending && {
              email: pending.data.email,
              path: pending.path,
              profilePath: profileAfterLogin(pending),
            },
            startFaceCapture,
            completeFaceLogin,
            logout,
            session,
            recheckSession: () => setCheckKey((key) => key + 1),
          }}
        >
          {children}
        </AuthContext.Provider>
        );
};
