import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Namespace, Socket } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from '../common/types';
import { serialize } from '../common/utils/serialize';

export const RealtimeEvents = {
  ORDER_CREATED: 'order:created',
  ORDER_UPDATED: 'order:updated',
  ORDER_STATUS: 'order:status',
  TABLE_UPDATED: 'table:updated',
  RESERVATION_CREATED: 'reservation:created',
  INVENTORY_LOW: 'inventory:low',
} as const;

export type RealtimeEvent = (typeof RealtimeEvents)[keyof typeof RealtimeEvents];

/**
 * Socket.IO gateway – namespace `/realtime`.
 * Clients connect with `io('http://host:4000/realtime', { auth: { token } })`.
 */
@WebSocketGateway({ namespace: '/realtime', cors: { origin: '*', credentials: false } })
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server: Namespace;

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  afterInit(): void {
    this.logger.log('Realtime gateway ready on namespace /realtime');
  }

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = this.extractToken(client);
      if (!token) throw new Error('Missing token');
      const payload = await this.jwt.verifyAsync<JwtPayload>(token);
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, name: true, role: true, isActive: true },
      });
      if (!user || !user.isActive) throw new Error('Inactive or unknown user');
      client.data.user = user;
      await client.join([`role:${user.role}`, `user:${user.id}`]);
      client.emit('connected', { userId: user.id, role: user.role });
    } catch (err) {
      client.emit('error', { message: 'Unauthorized' });
      client.disconnect(true);
    }
  }

  handleDisconnect(_client: Socket): void {
    // no-op; rooms are cleaned up automatically
  }

  @SubscribeMessage('ping')
  handlePing(): { event: string; data: { time: string } } {
    return { event: 'pong', data: { time: new Date().toISOString() } };
  }

  emit(event: RealtimeEvent, payload: unknown): void {
    if (!this.server) return;
    try {
      this.server.emit(event, serialize(payload));
    } catch (err) {
      this.logger.warn(`Failed to emit ${event}: ${(err as Error).message}`);
    }
  }

  private extractToken(client: Socket): string | undefined {
    const auth = client.handshake.auth as { token?: string } | undefined;
    let token = auth?.token ?? (client.handshake.query?.token as string | undefined);
    const header = client.handshake.headers?.authorization;
    if (!token && header) token = header;
    if (token?.startsWith('Bearer ')) token = token.slice(7);
    return token || undefined;
  }
}
