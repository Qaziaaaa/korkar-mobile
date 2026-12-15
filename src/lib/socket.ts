import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "./api-client";
import { getAccessToken, type UserRole } from "./auth-storage";

const SOCKET_URL = API_BASE_URL.replace(/\/api\/v1\/?$/, "");

let socketInstance: Socket | null = null;
let lastToken: string | null = null;

export function getSocket(roleHint?: UserRole): Socket {
  const token = getAccessToken(roleHint);
  if (!socketInstance) {
    lastToken = token;
    socketInstance = io(SOCKET_URL, {
      transports: ["websocket"],
      autoConnect: true,
      auth: token ? { token } : undefined,
    });
  } else if (token !== lastToken) {
    lastToken = token;
    socketInstance.auth = token ? { token } : {};
    if (socketInstance.connected) {
      socketInstance.disconnect();
    }
    socketInstance.connect();
  } else if (token && !socketInstance.connected) {
    socketInstance.auth = { token };
    socketInstance.connect();
  }
  return socketInstance;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    lastToken = null;
  }
}

