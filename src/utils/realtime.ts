export type RealtimeScope = 'admin' | 'public';

export interface RealtimeEvent<TPayload = Record<string, unknown>> {
  type: string;
  payload: TPayload;
  sentAt?: string;
}

type RealtimeListener = (event: RealtimeEvent) => void;

const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const API_HOST = isLocalHost ? 'localhost' : window.location.hostname;
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? `http://${API_HOST}:3002/api`;

const buildRealtimeUrl = (scope: RealtimeScope) => {
  const baseUrl = new URL(API_BASE);

  baseUrl.protocol = baseUrl.protocol === 'https:' ? 'wss:' : 'ws:';
  baseUrl.pathname = `${baseUrl.pathname.replace(/\/$/, '')}/realtime/${scope}`;
  baseUrl.search = '';

  if (scope === 'admin') {
    const token = localStorage.getItem('adminToken');

    if (token) {
      baseUrl.searchParams.set('token', token);
    }
  }

  return baseUrl.toString();
};

class RealtimeClient {
  private scope: RealtimeScope;
  private socket: WebSocket | null = null;
  private listeners = new Set<RealtimeListener>();
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private shouldReconnect = true;
  private reconnectAttempts = 0;

  constructor(scope: RealtimeScope) {
    this.scope = scope;
  }

  connect() {
    if (this.socket && this.socket.readyState <= WebSocket.OPEN) {
      return;
    }

    this.shouldReconnect = true;

    try {
      this.socket = new WebSocket(buildRealtimeUrl(this.scope));
    } catch (error) {
      console.error('Erro ao iniciar WebSocket:', error);
      this.scheduleReconnect();
      return;
    }

    this.socket.onopen = () => {
      this.reconnectAttempts = 0;
      this.startHeartbeat();
    };

    this.socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as RealtimeEvent;
        this.emit(data);
      } catch (error) {
        console.error('Erro ao ler evento em tempo real:', error);
      }
    };

    this.socket.onerror = () => {
      this.socket?.close();
    };

    this.socket.onclose = () => {
      this.stopHeartbeat();
      this.socket = null;
      this.scheduleReconnect();
    };
  }

  disconnect() {
    this.shouldReconnect = false;
    this.stopHeartbeat();

    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.socket?.close();
    this.socket = null;
  }

  subscribe(listener: RealtimeListener) {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: RealtimeEvent) {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private scheduleReconnect() {
    if (!this.shouldReconnect || this.reconnectTimer) {
      return;
    }

    const delay = Math.min(1000 * 2 ** this.reconnectAttempts, 15_000);
    this.reconnectAttempts += 1;

    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private startHeartbeat() {
    this.stopHeartbeat();

    this.heartbeatTimer = window.setInterval(() => {
      if (this.socket?.readyState === WebSocket.OPEN) {
        this.socket.send(JSON.stringify({ type: 'ping' }));
      }
    }, 25_000);
  }

  private stopHeartbeat() {
    if (!this.heartbeatTimer) {
      return;
    }

    window.clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
  }
}

export const adminRealtime = new RealtimeClient('admin');
export const publicRealtime = new RealtimeClient('public');
