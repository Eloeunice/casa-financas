import { Body, Controller, HttpCode, HttpStatus, Post, SerializeOptions } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthService } from '../auth/auth.service';
import { AuthGoogleService } from './auth-google.service';
import { AuthGoogleLoginDto } from './dto/auth-google-login.dto';

@ApiTags('Auth (compat)')
@Controller('auth/google')
export class CompatAuthGoogleController {
  constructor(
    private readonly authService: AuthService,
    private readonly authGoogleService: AuthGoogleService,
  ) {}

  @SerializeOptions({ groups: ['me'] })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: AuthGoogleLoginDto) {
    const socialData = await this.authGoogleService.getProfileByToken(dto);
    const result = await this.authService.validateSocialLogin('google', socialData);
    return {
      access_token: result.token,
      user: result.user,
    };
  }
}
