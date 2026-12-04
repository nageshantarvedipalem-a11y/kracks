import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway, WebSocketServer } from "@nestjs/websockets";
import { JwtService } from "@nestjs/jwt";
import type { Server, Socket } from "socket.io";

@WebSocketGateway({ namespace: "/support", cors: { origin: true, credentials: true } })
export class SupportGateway {
  @WebSocketServer()
  server!: Server;

  constructor(private readonly jwt: JwtService) {}

  async handleConnection(client: Socket) {
    const token = client.handshake.auth?.token || client.handshake.headers.cookie?.match(/kracs_access=([^;]+)/)?.[1];
    if (!token) return client.disconnect();
    try {
      await this.jwt.verifyAsync(token, { secret: process.env.JWT_ACCESS_SECRET });
    } catch {
      client.disconnect();
    }
  }

  @SubscribeMessage("join")
  join(@ConnectedSocket() client: Socket, @MessageBody() body: { ticketId: string }) {
    client.join(`ticket:${body.ticketId}`);
    return { ok: true };
  }

  @SubscribeMessage("message")
  message(@MessageBody() body: { ticketId: string; body: string; senderId: string }) {
    this.server.to(`ticket:${body.ticketId}`).emit("message", { ...body, createdAt: new Date().toISOString() });
    return { ok: true };
  }
}
