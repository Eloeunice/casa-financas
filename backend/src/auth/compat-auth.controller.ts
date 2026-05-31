import {
  Body,
  Controller,
  Post,
  HttpCode,
  HttpStatus,
  SerializeOptions,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { AuthEmailLoginDto } from './dto/auth-email-login.dto';
import { AuthRegisterLoginDto } from './dto/auth-register-login.dto';

@ApiTags('Auth (compat)')
@Controller('auth')
export class CompatAuthController {
  constructor(private readonly authService: AuthService) {}

  @SerializeOptions({ groups: ['me'] })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: AuthEmailLoginDto) {
    const result = await this.authService.validateLogin(dto);
    return {
      access_token: result.token,
      user: result.user,
    };
  }

  @SerializeOptions({ groups: ['me'] })
  @Post('register')
  @HttpCode(HttpStatus.OK)
  async register(@Body() dto: AuthRegisterLoginDto) {
    await this.authService.register(dto);
    const loginResult = await this.authService.validateLogin({
      email: dto.email,
      password: dto.password,
    });
    return {
      access_token: loginResult.token,
      user: loginResult.user,
    };
  }
}
