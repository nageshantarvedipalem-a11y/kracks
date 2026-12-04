import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { CartModule } from "../cart/cart.module";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";

@Module({
  imports: [JwtModule.register({}), CartModule],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
