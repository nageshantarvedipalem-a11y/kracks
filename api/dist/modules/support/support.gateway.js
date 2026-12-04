"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SupportGateway = void 0;
const websockets_1 = require("@nestjs/websockets");
const jwt_1 = require("@nestjs/jwt");
let SupportGateway = class SupportGateway {
    jwt;
    server;
    constructor(jwt) {
        this.jwt = jwt;
    }
    async handleConnection(client) {
        const token = client.handshake.auth?.token || client.handshake.headers.cookie?.match(/kracs_access=([^;]+)/)?.[1];
        if (!token)
            return client.disconnect();
        try {
            await this.jwt.verifyAsync(token, { secret: process.env.JWT_ACCESS_SECRET });
        }
        catch {
            client.disconnect();
        }
    }
    join(client, body) {
        client.join(`ticket:${body.ticketId}`);
        return { ok: true };
    }
    message(body) {
        this.server.to(`ticket:${body.ticketId}`).emit("message", { ...body, createdAt: new Date().toISOString() });
        return { ok: true };
    }
};
exports.SupportGateway = SupportGateway;
__decorate([
    (0, websockets_1.WebSocketServer)(),
    __metadata("design:type", Function)
], SupportGateway.prototype, "server", void 0);
__decorate([
    (0, websockets_1.SubscribeMessage)("join"),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Function, Object]),
    __metadata("design:returntype", void 0)
], SupportGateway.prototype, "join", null);
__decorate([
    (0, websockets_1.SubscribeMessage)("message"),
    __param(0, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SupportGateway.prototype, "message", null);
exports.SupportGateway = SupportGateway = __decorate([
    (0, websockets_1.WebSocketGateway)({ namespace: "/support", cors: { origin: true, credentials: true } }),
    __metadata("design:paramtypes", [jwt_1.JwtService])
], SupportGateway);
//# sourceMappingURL=support.gateway.js.map