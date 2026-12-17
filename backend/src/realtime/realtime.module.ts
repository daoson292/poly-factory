import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { IncomingMessage } from 'http';
import { Server, WebSocket } from 'ws';

interface AuthenticatedSocket extends WebSocket {
  userId?: string;
  userRole?: string;
  stationShiftId?: string;
}

@WebSocketGateway({ path: '/ws' })
@Injectable()
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly clients = new Set<AuthenticatedSocket>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async handleConnection(client: AuthenticatedSocket, req: IncomingMessage) {
    client.on('error', (err) => {
      this.logger.warn(`WS client error: ${err.message}`);
      this.clients.delete(client);
    });
    try {
      const url = new URL(req.url || '/ws', 'http://localhost');
      const token = url.searchParams.get('token');
      if (!token) {
        client.close(4001, 'Missing token');
        return;
      }
      const payload = await this.jwtService.verifyAsync(token, {
        secret: this.config.get<string>('JWT_SECRET'),
      });
      client.userId = payload.sub;
      client.userRole = payload.role;
      this.clients.add(client);
    } catch {
      client.close(4001, 'Invalid token');
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    this.clients.delete(client);
  }

  @SubscribeMessage('subscribe_station')
  handleSubscribeStation(client: AuthenticatedSocket, data: { shiftId?: string }) {
    if (data?.shiftId) {
      client.stationShiftId = data.shiftId;
    }
  }

  @SubscribeMessage('unsubscribe_station')
  handleUnsubscribeStation(client: AuthenticatedSocket) {
    client.stationShiftId = undefined;
  }

  private sendJson(client: WebSocket, event: string, data: unknown) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify({ event, data }));
    }
  }

  emitToAll(event: string, data: unknown) {
    for (const client of this.clients) {
      this.sendJson(client, event, data);
    }
  }

  emitToUsers(userIds: string[], event: string, data: unknown) {
    const idSet = new Set(userIds);
    for (const client of this.clients) {
      if (client.userId && idSet.has(client.userId)) {
        this.sendJson(client, event, data);
      }
    }
  }

  emitQrRotated(shiftId: string, payload: { shiftId: string; code: string; expiresInSec: number }) {
    for (const client of this.clients) {
      if (client.stationShiftId === shiftId) {
        this.sendJson(client, 'qr:rotated', payload);
      }
    }
  }
}

@Global()
@Module({
  providers: [RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
