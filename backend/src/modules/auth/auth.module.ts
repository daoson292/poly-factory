import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Post,
  Req,
  Res,
  UnauthorizedException,
  Body,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PositionKey, UserRole } from '@prisma/client';
import { ArrayMinSize, IsArray, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { Request, Response } from 'express';
import { AuditService } from '../../common/common.module';
import { CurrentUser, Public, RequestUser } from '../../common/decorators/auth.decorators';
import { buildUsersResponse } from '../../common/helpers/user-dto.helper';
import { PrismaService } from '../../database/prisma.service';

class DevLoginDto {
  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;
}

class OnboardingDto {
  @IsString()
  @MinLength(2)
  fullName!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(PositionKey, { each: true })
  positions!: PositionKey[];
}

function parseCookies(header?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  getGoogleAuthUrl(): string {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    const callbackUrl = this.config.get<string>('GOOGLE_CALLBACK_URL');
    if (!clientId || !callbackUrl) {
      throw new BadRequestException('Google OAuth chưa được cấu hình trên máy chủ này. Vui lòng dùng Dev Login ở môi trường local.');
    }
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      prompt: 'select_account',
      hd: 'fpt.edu.vn',
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async handleGoogleCallback(code: string) {
    const clientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret = this.config.get<string>('GOOGLE_CLIENT_SECRET');
    const callbackUrl = this.config.get<string>('GOOGLE_CALLBACK_URL');
    if (!clientId || !clientSecret || !callbackUrl) {
      throw new BadRequestException('Google OAuth chưa được cấu hình.');
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: callbackUrl,
        grant_type: 'authorization_code',
      }),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenRes.ok || !tokenJson.access_token) {
      throw new UnauthorizedException('Không nhận được mã xác thực từ Google.');
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const profile = (await userRes.json()) as { email?: string; verified_email?: boolean };
    const email = profile?.email?.toLowerCase().trim();
    if (!email || !profile.verified_email || !email.endsWith('@fpt.edu.vn')) {
      throw new ForbiddenException('Hệ thống chỉ cho phép email @fpt.edu.vn đã xác thực.');
    }
    return this.issueTokensForEmail(email);
  }

  async devLogin(dto: DevLoginDto) {
    if (this.config.get<string>('NODE_ENV') === 'production') {
      throw new ForbiddenException('Dev Login bị vô hiệu hóa ở môi trường production.');
    }

    let user = null;
    if (dto.email) {
      user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase().trim() } });
      if (!user) {
        throw new ForbiddenException(`Email "${dto.email}" chưa có trong danh sách Whitelist của xưởng.`);
      }
    } else if (dto.role) {
      user = await this.prisma.user.findFirst({
        where: { role: dto.role, status: 'ACTIVE' },
        orderBy: { createdAt: 'asc' },
      });
    }

    if (!user) {
      user = await this.prisma.user.findUnique({ where: { id: 'u-son' } });
    }
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản mẫu. Hãy chạy seed trước.');
    }
    return this.issueTokensForUserId(user.id);
  }

  private async issueTokensForEmail(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new ForbiddenException(`Email ${email} chưa có trong danh sách Whitelist. Liên hệ Trưởng nhóm để thêm vào xưởng.`);
    }
    return this.issueTokensForUserId(user.id);
  }

  async issueTokensForUserId(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { achievements: true },
    });
    if (!user) throw new UnauthorizedException('Tài khoản không tồn tại.');
    if (user.status === 'LOCKED') throw new ForbiddenException('Tài khoản đã bị khóa.');

    const accessToken = await this.jwtService.signAsync(
      { sub: user.id, role: user.role, tokenVersion: user.tokenVersion },
      { secret: this.config.get<string>('JWT_SECRET'), expiresIn: '2h' },
    );
    const refreshToken = await this.jwtService.signAsync(
      { sub: user.id, tokenVersion: user.tokenVersion },
      { secret: this.config.get<string>('JWT_REFRESH_SECRET'), expiresIn: '7d' },
    );

    const [formattedUser] = await buildUsersResponse(this.prisma, [user]);
    const permissions = await this.auditService.getEffectivePermissions(user.role);

    return { accessToken, refreshToken, user: formattedUser, permissions };
  }

  async refreshFromToken(refreshToken: string) {
    try {
      const payload = await this.jwtService.verifyAsync<{ sub: string; tokenVersion: number }>(refreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      });
      const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user || user.tokenVersion !== payload.tokenVersion || user.status === 'LOCKED') {
        throw new UnauthorizedException('Phiên làm mới không hợp lệ.');
      }
      return this.issueTokensForUserId(user.id);
    } catch {
      throw new UnauthorizedException('Phiên đăng nhập hết hạn, vui lòng đăng nhập lại.');
    }
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { achievements: true },
    });
    if (!user) throw new UnauthorizedException();
    const [formattedUser] = await buildUsersResponse(this.prisma, [user]);
    const permissions = await this.auditService.getEffectivePermissions(user.role);
    return { user: formattedUser, permissions };
  }

  async completeOnboarding(userId: string, dto: OnboardingDto) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        fullName: dto.fullName.trim(),
        positions: Array.from(new Set(dto.positions)),
        status: 'ACTIVE',
      },
      include: { achievements: true },
    });
    await this.auditService.log(user.email, 'ONBOARDING_COMPLETE', user.email, 'Hoàn tất kích hoạt tài khoản lần đầu');
    const [formattedUser] = await buildUsersResponse(this.prisma, [user]);
    return formattedUser;
  }

  async logoutAll(user: RequestUser) {
    await this.prisma.user.update({
      where: { id: user.id },
      data: { tokenVersion: { increment: 1 } },
    });
    await this.auditService.log(user.email, 'LOGOUT_ALL', user.email, 'Thu hồi toàn bộ phiên đăng nhập trên mọi thiết bị');
    return { ok: true };
  }

  async createZaloLinkCode(user: RequestUser) {
    const code = `PF-${Math.floor(100000 + Math.random() * 900000)}`;
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await this.prisma.zaloLinkCode.create({
      data: { code, userId: user.id, expiresAt },
    });
    return { code, expiresAt: expiresAt.toISOString() };
  }
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Get('google')
  googleRedirect(@Res() res: Response) {
    const url = this.authService.getGoogleAuthUrl();
    return res.redirect(url);
  }

  @Public()
  @Get('google/callback')
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    const code = String(req.query.code || '');
    const frontendUrl = this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173';
    try {
      const result = await this.authService.handleGoogleCallback(code);
      res.cookie('pf_refresh', result.refreshToken, {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      return res.redirect(`${frontendUrl}/login?token=${encodeURIComponent(result.accessToken)}`);
    } catch (err) {
      return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent((err as Error).message)}`);
    }
  }

  @Public()
  @Post('dev-login')
  async devLogin(@Body() dto: DevLoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.devLogin(dto);
    res.cookie('pf_refresh', result.refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return { accessToken: result.accessToken, user: result.user, permissions: result.permissions };
  }

  @Public()
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies['pf_refresh'];
    if (!token) throw new UnauthorizedException('Không có refresh token.');
    const result = await this.authService.refreshFromToken(token);
    res.cookie('pf_refresh', result.refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return { accessToken: result.accessToken, user: result.user, permissions: result.permissions };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('pf_refresh');
    return { ok: true };
  }

  @Post('logout-all')
  async logoutAll(@CurrentUser() user: RequestUser, @Res({ passthrough: true }) res: Response) {
    res.clearCookie('pf_refresh');
    return this.authService.logoutAll(user);
  }

  @Get('me')
  getMe(@CurrentUser() user: RequestUser) {
    return this.authService.getMe(user.id);
  }

  @Post('onboarding')
  completeOnboarding(@CurrentUser() user: RequestUser, @Body() dto: OnboardingDto) {
    return this.authService.completeOnboarding(user.id, dto);
  }

  @Post('zalo-link-code')
  createZaloLinkCode(@CurrentUser() user: RequestUser) {
    return this.authService.createZaloLinkCode(user);
  }
}

@Module({
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
