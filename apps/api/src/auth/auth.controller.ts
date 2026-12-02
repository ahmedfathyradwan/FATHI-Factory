import {
  Controller,
  ForbiddenException,
  Get,
  Post,
  Req,
  Res,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { AUTH_COOKIE, buildCookieOptions } from './auth.constants';
import { Public } from '../common/public.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    if (process.env.AUTH_DISABLED !== 'false') {
      throw new ForbiddenException('تسجيل الدخول معطّل مؤقتًا');
    }

    const { token, username } = await this.authService.login(dto);
    res.cookie(AUTH_COOKIE, token, buildCookieOptions());
    return { username };
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(AUTH_COOKIE, { path: '/' });
    return { ok: true };
  }

  @Get('me')
  me(@Req() req: Request & { user?: { id: number; username: string } }) {
    return {
      ...(req.user ?? { id: 0, username: 'زائر' }),
      authDisabled: process.env.AUTH_DISABLED !== 'false',
    };
  }
}
