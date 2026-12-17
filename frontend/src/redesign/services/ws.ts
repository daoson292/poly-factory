import { getStoredToken } from './api';

type WsHandler = (event: string, data: unknown) => void;

class PolyWsClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private listeners = new Set<WsHandler>();
  private currentStationShiftId: string | null = null;
  private manuallyClosed = false;

  connect() {
    const token = getStoredToken();
    if (!token) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.manuallyClosed = false;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
    const socket = new WebSocket(url);

    socket.onopen = () => {
      if (this.currentStationShiftId) {
        socket.send(
          JSON.stringify({ event: 'subscribe_station', data: { shiftId: this.currentStationShiftId } }),
        );
      }
    };

    socket.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(String(msg.data)) as { event?: string; data?: unknown };
        if (parsed.event) {
          for (const cb of this.listeners) {
            cb(parsed.event, parsed.data);
          }
        }
      } catch {
        // ignore malformed frames
      }
    };

    socket.onclose = () => {
      this.ws = null;
      if (!this.manuallyClosed && getStoredToken()) {
        this.reconnectTimer = window.setTimeout(() => this.connect(), 2500);
      }
    };

    this.ws = socket;
  }

  disconnect() {
    this.manuallyClosed = true;
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  subscribeStation(shiftId: string | null) {
    this.currentStationShiftId = shiftId;
    if (this.ws?.readyState === WebSocket.OPEN) {
      if (shiftId) {
        this.ws.send(JSON.stringify({ event: 'subscribe_station', data: { shiftId } }));
      } else {
        this.ws.send(JSON.stringify({ event: 'unsubscribe_station', data: {} }));
      }
    }
  }

  onEvent(handler: WsHandler): () => void {
    this.listeners.add(handler);
    return () => {
      this.listeners.delete(handler);
    };
  }
}

export const wsClient = new PolyWsClient();
